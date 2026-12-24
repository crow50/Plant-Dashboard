// Empties this run's folder and writes manifest.json, so nothing stale is ever read as current.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { SHOTS } from './shots';
import { NOW } from './fixture';

export const LABEL = process.env.SHOTS_LABEL ?? 'latest';
export const DIR = `screenshots/${LABEL}`;
export const VIEWPORTS = {
  phone: '390x844 at 2x, touch, full page',
  desktop: '1280x800 at 1x, full page',
} as const;

export default function globalSetup() {
  rmSync(DIR, { recursive: true, force: true });
  mkdirSync(DIR, { recursive: true });
  writeFileSync(
    `${DIR}/manifest.json`,
    JSON.stringify(
      {
        app: 'Plant Dashboard',
        label: LABEL,
        clock: NOW,
        viewports: VIEWPORTS,
        shots: SHOTS.map(({ id, what }, i) => ({ file: `${String(i + 1).padStart(2, '0')}-${id}.png`, what })),
      },
      null,
      2,
    ) + '\n',
  );
}
