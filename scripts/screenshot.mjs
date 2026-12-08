import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(__dirname, '..', 'docs', 'screenshots');

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
await page.goto('http://127.0.0.1:4173/', {
  waitUntil: 'networkidle',
  timeout: 60_000,
});
await page.waitForSelector('.kpi-grid', { timeout: 30_000 });
await page.screenshot({
  path: path.join(out, 'dashboard-desktop.png'),
  fullPage: true,
});
await page.setViewportSize({ width: 390, height: 844 });
await page.goto('http://127.0.0.1:4173/', {
  waitUntil: 'networkidle',
  timeout: 60_000,
});
await page.waitForSelector('.period-switch select', { timeout: 30_000 });
await page.screenshot({
  path: path.join(out, 'dashboard-mobile.png'),
  fullPage: true,
});
await browser.close();
console.log('Screenshots saved to docs/screenshots/');