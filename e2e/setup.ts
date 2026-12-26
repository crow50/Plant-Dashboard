import type { Page } from '@playwright/test';

/** Through both setup steps, with a zone picked by hand and no starter Areas ticked away. */
export async function createGarden(page: Page, zone = '9b') {
  await page.getByLabel('Hardiness Zone').selectOption(zone);
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('radio', { name: 'A few pots or a windowsill' }).check();
  await page.getByRole('button', { name: 'Create Garden' }).click();
}

// Hourly readings for the stub: `of(n)` is the temperature through the nth night from tonight, 60°F otherwise.
export function hourly(of: (night: number) => number | undefined) {
  const pad = (n: number) => String(n).padStart(2, '0');
  const now = new Date();
  const tonight = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getHours() < 9 ? 1 : 0), 12);
  const time: string[] = [];
  const temperature_2m: number[] = [];
  for (let day = -1; day <= 4; day++) {
    for (let hour = 0; hour < 24; hour++) {
      const d = new Date(tonight.getFullYear(), tonight.getMonth(), tonight.getDate() + day, 12);
      time.push(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(hour)}:00`);
      temperature_2m.push(of(hour >= 18 ? day : hour <= 9 ? day - 1 : NaN) ?? 60);
    }
  }
  return { time, temperature_2m };
}
