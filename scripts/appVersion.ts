// The version Settings shows (issue #120): the date and short id of the commit being built.
import { execFileSync } from 'node:child_process';

function git(...args: string[]) {
  try {
    return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

export function appVersion() {
  // Cloudflare's build names the commit itself.
  const commit = process.env.WORKERS_CI_COMMIT_SHA || git('rev-parse', 'HEAD');
  const date = git('log', '-1', '--format=%cs') || new Date().toISOString().slice(0, 10);
  return commit ? `${date} (${commit.slice(0, 7)})` : date;
}
