import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const APP_URL = process.env['E2E_APP_URL'] ?? 'http://localhost:5173';
const SCREENSHOT_DIR = path.resolve(import.meta.dirname, '../../docs/screenshots');

async function main() {
  await fs.mkdir(SCREENSHOT_DIR, { recursive: true });
  const browser = await chromium.launch({ channel: 'msedge' });

  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();

    await page.goto(`${APP_URL}/login`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: /Sign in to Stub/i }).waitFor();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01-login-desktop.png') });

    await page.setViewportSize({ width: 375, height: 812 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01-login-mobile.png') });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.getByRole('button', { name: /Fill Attendee/i }).click();
    await page.getByRole('button', { name: /Enter Box Office/i }).click();

    await page.getByRole('heading', { name: /What's On/i }).waitFor();
    await page.getByText('Midnight Raga & Modular Synths').waitFor();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02-events-desktop.png') });

    await page.setViewportSize({ width: 375, height: 812 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02-events-mobile.png') });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.getByRole('button', { name: /Book tickets for Midnight Raga/i }).click();
    const sheet = page.getByRole('dialog');
    await sheet.waitFor();
    await sheet.getByRole('button', { name: /Increase tickets/i }).click();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '03-booking-sheet.png') });

    await sheet.getByRole('button', { name: /Confirm 2 Tickets/i }).click();
    await sheet.getByText('CONFIRMED').waitFor();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '04-booking-confirmed.png') });
    await sheet.getByRole('button', { name: /Close/i }).click();

    await page.getByRole('link', { name: /My Bookings/i }).click();
    await page.getByRole('heading', { name: /My Bookings/i }).waitFor();
    await page.getByText('Midnight Raga & Modular Synths').first().waitFor();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '05-my-bookings.png') });

    await page
      .getByRole('button', { name: /Cancel Booking/i })
      .first()
      .click();
    const modal = page.getByRole('dialog');
    await modal.getByRole('button', { name: /Confirm Cancellation/i }).click();
    await page.getByLabel('Status stamp: VOID').first().waitFor();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '06-booking-void.png') });

    await page.getByRole('button', { name: /Sign out/i }).click();
    await page.getByRole('button', { name: /Fill Admin/i }).click();
    await page.getByRole('button', { name: /Enter Box Office/i }).click();
    await page.getByRole('link', { name: /Backstage/i }).click();
    await page.getByRole('heading', { name: /Backstage Ledger/i }).waitFor();
    await page.getByText('STUB-101').first().waitFor();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '07-admin-backstage.png') });

    process.stdout.write('Playwright E2E + 9 screenshots succeeded\n');
  } finally {
    await browser.close();
  }
}

await main();
