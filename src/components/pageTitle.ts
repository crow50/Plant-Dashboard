// What the browser, its history and a screen reader call each screen (issue #184).
const TITLES: [RegExp, string][] = [
  [/^\/$/, 'Today'],
  [/^\/garden$/, 'Garden'],
  [/^\/garden\/areas\/new$/, 'New Area'],
  [/^\/garden\/areas\/[^/]+\/edit$/, 'Edit Area'],
  [/^\/garden\/areas\/[^/]+\/soil\/new$/, 'New soil test'],
  [/^\/garden\/areas\/[^/]+\/soil\/[^/]+$/, 'Soil test'],
  [/^\/garden\/areas\/[^/]+$/, 'Area'],
  [/^\/plants\/new$/, 'Add a Plant'],
  [/^\/plants\/[^/]+$/, 'Plant'],
  [/^\/guides$/, 'Plant Guides'],
  [/^\/guides\/new$/, 'New Plant Guide'],
  [/^\/guides\/[^/]+$/, 'Plant Guide'],
  [/^\/shed$/, 'Shed'],
  [/^\/shed\/new$/, 'New Supply'],
  [/^\/shed\/[^/]+\/edit$/, 'Edit Supply'],
  [/^\/shed\/[^/]+$/, 'Supply'],
  [/^\/settings$/, 'Settings'],
];

export const APP_TITLE = 'Plant Dashboard';

export function pageTitle(pathname: string): string {
  const hit = TITLES.find(([pattern]) => pattern.test(pathname));
  return hit ? `${hit[1]} · ${APP_TITLE}` : APP_TITLE;
}
