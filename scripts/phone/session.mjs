// One turn on the Android test phone over wireless adb, driving Chrome on it: takes the shared
// lock, serves this working copy's build to the phone, opens a tab of its own, and on the way out
// clears what it stored and gives the phone back. See docs/phone-testing.md.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from '@playwright/test';

const APP_PORT = 4180;
const CDP_PORT = 9333;
const CHROME = 'com.android.chrome';
// The lock and the remembered address are shared with every project that uses the phone (see
// rocket-junkie's scripts/device/phone), so they live outside this repository.
const SERIAL_FILE = path.join(
  process.env.XDG_CONFIG_HOME ?? path.join(homedir(), '.config'),
  'android-test-phone',
  'serial',
);
const LOCK = process.env.PHONE_LOCK ?? path.join(homedir(), 'claude-workspace', '.phone-lock');

const LOCK_MINUTES = 60;
const NO_UNTIL_EXPIRES_MS = 2 * 60 * 60 * 1000;

function lockExpiresAt(owner) {
  const until = existsSync(owner)
    ? readFileSync(owner, 'utf8').split('\n').find(line => line.startsWith('until '))
    : undefined;
  const parsed = until ? Date.parse(until.slice('until '.length)) : NaN;
  return Number.isNaN(parsed) ? statSync(LOCK).mtimeMs + NO_UNTIL_EXPIRES_MS : parsed;
}

/**
 * Takes the phone and returns how to give it back. The lock is the authority: a free phone is taken at
 * once, without waiting for any other session to answer. A lock already claimed under this name is used
 * and left in place, so a turn of several runs never looks free in between. A lock held by someone else
 * is waited for, never removed, unless it has expired: its `until` line has passed, or, for a lock made
 * without one, two hours have passed since the lock directory last changed. The first line of `owner` is
 * the holder's name alone, which the other projects' scripts compare too.
 */
function takeLock(who) {
  const owner = path.join(LOCK, 'owner');
  try {
    mkdirSync(LOCK);
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    const held = existsSync(owner) ? readFileSync(owner, 'utf8').trim() : 'an unnamed holder';
    if (held.split('\n')[0] === who) return () => {};
    if (Date.now() < lockExpiresAt(owner)) {
      throw new Error(
        `The phone is taken (${held.replaceAll('\n', ', ')}). Wait for it to clear or expire, or ask them; do not remove their lock.`,
      );
    }
    console.error(`Taking over the expired phone lock of: ${held.split('\n')[0]}`);
    rmSync(LOCK, { recursive: true, force: true });
    mkdirSync(LOCK);
  }
  const now = new Date();
  const until = new Date(now.getTime() + LOCK_MINUTES * 60 * 1000);
  writeFileSync(
    owner,
    `${who}\nPlant Dashboard phone test\nsince ${now.toISOString()}\nuntil ${until.toISOString()}\n`,
  );
  // Gives it back only while it is still ours: after an expiry someone else may have taken it over.
  return () => {
    const first = existsSync(owner) ? readFileSync(owner, 'utf8').split('\n')[0] : undefined;
    if (first === who) rmSync(LOCK, { recursive: true, force: true });
  };
}

/** Retries until `attempt` returns something truthy. */
async function eventually(what, attempt, seconds = 30) {
  const end = Date.now() + seconds * 1000;
  let last;
  do {
    try {
      const result = await attempt();
      if (result) return result;
    } catch (error) {
      last = error;
    }
    await sleep(500);
  } while (Date.now() < end);
  throw new Error(`Gave up waiting for ${what}${last ? `: ${last.message}` : ''}`);
}

/**
 * Runs `walk` against the app on the phone. PHONE_OWNER names who is using it. The phone's
 * "IP address & Port" comes from PHONE_SERIAL or the remembered file. PHONE_URL tests a deployed
 * address instead of the local build.
 */
export async function onPhone(walk) {
  const owner = process.env.PHONE_OWNER;
  if (!owner) throw new Error('Set PHONE_OWNER to your session or your name (docs/phone-testing.md)');
  const serial =
    process.env.PHONE_SERIAL ??
    (existsSync(SERIAL_FILE) ? readFileSync(SERIAL_FILE, 'utf8').split('\n')[0].trim() : '');
  if (!serial) throw new Error(`Set PHONE_SERIAL, or put the phone's ip:port in ${SERIAL_FILE}`);
  const url = process.env.PHONE_URL ?? `http://localhost:${APP_PORT}`;
  const local = !process.env.PHONE_URL;
  const { origin } = new URL(url);
  if (local && !existsSync('dist/index.html')) throw new Error('Run `npm run build` first');

  const run = (args, options) =>
    execFileSync('adb', ['-s', serial, ...args], {
      encoding: 'utf8',
      timeout: 60_000,
      maxBuffer: 32 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
      ...options,
    });
  const shell = command => run(['shell', command]);
  const focus = () => shell('dumpsys window').match(/mCurrentFocus=.*/)?.[0] ?? '';

  const undo = [takeLock(owner)];
  try {
    execFileSync('adb', ['connect', serial], { timeout: 30_000, stdio: 'ignore' });
    if (run(['get-state']).trim() !== 'device') throw new Error(`${serial} is not connected`);
    if (shell('dumpsys window').includes('mDreamingLockscreen=true')) {
      throw new Error('The phone is locked. Ask its owner to unlock it.');
    }

    if (local) {
      const server = spawn(
        process.execPath,
        ['node_modules/vite/bin/vite.js', 'preview', '--port', `${APP_PORT}`, '--strictPort'],
        { stdio: 'ignore' },
      );
      undo.push(() => server.kill());
      await eventually('the preview server', async () => {
        if (server.exitCode !== null) throw new Error(`is port ${APP_PORT} taken?`);
        return (await fetch(url)).ok;
      });
      run(['reverse', `tcp:${APP_PORT}`, `tcp:${APP_PORT}`]);
      undo.push(() => run(['reverse', '--remove', `tcp:${APP_PORT}`]));
    }
    run(['forward', `tcp:${CDP_PORT}`, 'localabstract:chrome_devtools_remote']);
    undo.push(() => run(['forward', '--remove', `tcp:${CDP_PORT}`]));

    // Tabs already open at this address belong to someone else (the owner, another session). If Chrome
    // is already running, they are noted before ours opens, and are never driven, cleared or closed (#192).
    const connect = () => chromium.connectOverCDP(`http://127.0.0.1:${CDP_PORT}`);
    const atOrigin = context => context.pages().filter(tab => tab.url().startsWith(origin));
    let browser = await connect().catch(() => undefined);
    const notOurs = new Set(browser ? atOrigin(browser.contexts()[0]) : []);
    shell(`am start -a android.intent.action.VIEW -d '${url}' -p ${CHROME}`);
    undo.push(() => shell('input keyevent KEYCODE_HOME'));
    await sleep(3000);
    if (/firstrun/i.test(focus())) {
      throw new Error('Chrome is asking to be set up. Its terms are for the owner to accept.');
    }

    browser ??= await eventually('Chrome on the phone', connect);
    undo.push(() => browser.close());
    const context = browser.contexts()[0];
    // Only a tab we opened is ever touched: the others are not ours to read, drive or close.
    const ownTabs = () => atOrigin(context).filter(tab => !notOurs.has(tab));
    // The one in front is the one real touches reach.
    const page = await eventually('the tab', async () => {
      for (const tab of ownTabs()) {
        if ((await tab.evaluate(() => document.visibilityState)) === 'visible') return tab;
      }
      if (notOurs.size > 0 && ownTabs().length === 0) {
        throw new Error(`${origin} is already open in another tab and no tab of ours opened. Leaving it alone.`);
      }
    });
    page.setDefaultTimeout(30_000);
    const problems = [];
    page.on('pageerror', error => problems.push(error.message));
    page.on('console', message => message.type() === 'error' && problems.push(message.text()));

    const cdp = await context.newCDPSession(page);
    const clear = () => cdp.send('Storage.clearDataForOrigin', { origin, storageTypes: 'all' });
    if (local) {
      // This address is only ever ours, so anything on it is left from a run that was cut off.
      await clear();
      await page.reload();
    } else {
      await page
        .getByRole('heading', { name: 'Set up your Garden' })
        .waitFor()
        .catch(() => {
          throw new Error(`${origin} already holds a Garden on the phone; leaving it alone.`);
        });
    }
    undo.push(async () => {
      await clear();
      for (const tab of ownTabs()) await tab.close();
    });

    const shots = process.env.PHONE_SHOTS ?? mkdtempSync(path.join(tmpdir(), 'phone-'));
    mkdirSync(shots, { recursive: true });

    /** What the screen shows, system bars and keyboard included. */
    async function shot(name) {
      await sleep(700);
      const png = run(['exec-out', 'screencap', '-p'], { encoding: 'buffer' });
      writeFileSync(path.join(shots, `${name}.png`), png);
    }

    const screenXml = () => {
      // Removed first: a dump that fails must not leave the last screen to be read as this one.
      shell('rm -f /sdcard/phone-ui.xml; uiautomator dump /sdcard/phone-ui.xml');
      return run(['exec-out', 'cat', '/sdcard/phone-ui.xml']);
    };
    undo.push(() => shell('rm -f /sdcard/phone-ui.xml'));

    const keyboardShown = () => shell('dumpsys input_method').includes('mInputShown=true');
    const hideKeyboard = async () => {
      await page.evaluate(() => document.activeElement?.blur());
      await eventually('the keyboard to close', () => !keyboardShown());
    };

    /**
     * A real touch on the middle of `locator`. Chrome shows Android none of the page's elements,
     * so the point on screen is worked out from where the page puts it: the page fills the bottom
     * of Chrome's web view, under the toolbar while that is showing. The keyboard is closed first,
     * since it would cover the page.
     */
    async function tap(locator) {
      await hideKeyboard();
      await locator.evaluate(element => element.scrollIntoView({ block: 'center' }));
      await sleep(500);
      const at = await locator.evaluate(element => {
        const box = element.getBoundingClientRect();
        const view = window.visualViewport;
        return {
          x: box.x + box.width / 2 - view.offsetLeft,
          y: box.y + box.height / 2 - view.offsetTop,
          width: window.innerWidth,
          height: window.innerHeight,
        };
      });
      const bounds = await eventually('Chrome\'s web view', () =>
        screenXml()
          .split('<node')
          .find(node => node.includes('resource-id="com.android.chrome:id/compositor_view_holder"'))
          ?.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/),
      );
      const [left, , right, bottom] = bounds.slice(1).map(Number);
      const scale = (right - left) / at.width;
      const x = Math.round(left + at.x * scale);
      const y = Math.round(bottom - (at.height - at.y) * scale);
      shell(`input tap ${x} ${y}`);
      await sleep(1000);
    }

    /**
     * Waits for Android's own screen, pickers and dialogs included, to show this text. Trimmed,
     * because Chrome pads the options of a list that has groups.
     */
    const see = text =>
      eventually(`"${text}" on screen`, () =>
        [...screenXml().matchAll(/ text="([^"]*)"/g)].some(([, shown]) => shown.trim() === text),
      );

    const back = async () => {
      shell('input keyevent KEYCODE_BACK');
      await sleep(800);
    };

    /** Cuts the phone off from the app's server for the length of `during`. */
    async function offline(during) {
      if (local) run(['reverse', '--remove', `tcp:${APP_PORT}`]);
      else await context.setOffline(true);
      try {
        await during();
      } finally {
        if (local) run(['reverse', `tcp:${APP_PORT}`, `tcp:${APP_PORT}`]);
        else await context.setOffline(false);
      }
    }

    /** How far the page runs off the side of the screen, in CSS pixels. */
    const overflow = () =>
      page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

    try {
      await walk({ page, shot, tap, see, shell, keyboardShown, hideKeyboard, back, offline, overflow });
    } catch (error) {
      await shot('failure').catch(() => {});
      throw error;
    } finally {
      console.log(`Screenshots: ${shots}`);
    }
    if (problems.length) throw new Error(`Errors on the page:\n${problems.join('\n')}`);
  } finally {
    // Newest first, and each on its own: one that fails must not keep the lock held.
    for (const step of undo.reverse()) {
      try {
        await step();
      } catch (error) {
        console.error('Cleanup:', error.message);
      }
    }
  }
}
