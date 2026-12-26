// The fixed list of pages and states. Order matters: a shot starts from the state the one
// before it left. File name is NN-<id>.png, NN being the position here.
import type { Page } from '@playwright/test';
import { IDS, backupFile } from './fixture';

export interface Shot {
  id: string;
  /** Said in the manifest, so a reviewer knows what it is looking at. */
  what: string;
  /** Opens the page, from whatever state the one before left. */
  open: (page: Page) => Promise<void>;
  /** Text that must be on screen before the picture is taken, so a blank page is never saved. */
  ready: string | RegExp;
}

const go = (path: string) => (page: Page) => page.goto(path).then(() => undefined);

export const SHOTS: Shot[] = [
  {
    id: 'welcome',
    what: 'First launch on a new device: create a Garden (step 1 of 2) or restore a backup.',
    open: go('/'),
    ready: 'Restore from a backup file',
  },
  {
    id: 'setup-step-2',
    what: 'Setup step 2 of 2: what kind of growing space, with starter Areas to tick.',
    open: async page => {
      await page.getByLabel('Hardiness Zone').selectOption('9b');
      await page.getByRole('button', { name: 'Next' }).click();
    },
    ready: 'A few pots or a windowsill',
  },
  {
    id: 'today',
    what: 'Today tab of the restored Garden (Back Forty, zone 9a), no Plants or Tasks yet.',
    open: async page => {
      // Restores the fixed Garden from a backup file, the way an owner moves to a new phone.
      await page.goto('/');
      await page.getByLabel('Restore from a backup file').setInputFiles({
        name: 'back-forty.json',
        mimeType: 'application/json',
        buffer: backupFile(),
      });
      await page.getByRole('button', { name: 'Restore', exact: true }).click();
      // The "Imported 12 records" notice sits over the page until it is dismissed.
      await page.getByRole('button', { name: 'OK', exact: true }).click();
    },
    ready: 'Go to Garden',
  },
  {
    id: 'garden',
    what: 'Garden tab: the six Areas, one nested under Raised beds.',
    open: go('/garden'),
    ready: 'Herb bed',
  },
  {
    id: 'area',
    what: 'One Area (Raised beds) with its nested Bed 1.',
    open: go(`/garden/areas/${IDS.raisedBeds}`),
    ready: 'Bed 1',
  },
  {
    id: 'area-new',
    what: 'The new Area form.',
    open: go('/garden/areas/new'),
    ready: 'New Area',
  },
  {
    id: 'shed',
    what: 'Shed tab: five Supplies, one low on stock and one expired.',
    open: go('/shed'),
    ready: 'Neem oil',
  },
  {
    id: 'supply-low',
    what: 'One Supply that is low on stock (Neem oil).',
    open: go(`/shed/${IDS.lowSupply}`),
    ready: 'Neem oil',
  },
  {
    id: 'supply-new',
    what: 'The new Supply form.',
    open: go('/shed/new'),
    ready: 'New Supply',
  },
  {
    id: 'settings',
    what: 'Settings tab (the version line is masked: it changes with every build).',
    open: go('/settings'),
    ready: /Version/,
  },
  {
    id: 'guides',
    what: 'The Guides screen: every built-in guide with what is signed off.',
    open: go('/guides'),
    ready: 'Partly signed off',
  },
  {
    id: 'guide',
    what: 'One built-in guide read on its own (Blueberry).',
    open: go('/guides/blueberry'),
    ready: 'Sources',
  },
];
