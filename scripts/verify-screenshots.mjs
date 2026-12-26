import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const prefix = process.argv[2] || 'phase2';
const baseUrl = process.argv[3] || 'http://127.0.0.1:4310';
const demoMode = process.argv.includes('--demo');
const themeArg = process.argv.find((a) => a.startsWith('--theme='))?.split('=')[1];

const viewports = [
  { name: '1920', width: 1920, height: 1080 },
  { name: '1440', width: 1440, height: 900 },
  { name: '1366x768', width: 1366, height: 768 },
  { name: '768', width: 768, height: 1024 },
  { name: '390', width: 390, height: 844 },
];

async function run() {
  const outDir = path.join(root, 'docs', 'screenshots');
  await fs.mkdir(outDir, { recursive: true });

  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    for (const vp of viewports) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        deviceScaleFactor: 1,
      });
      const page = await context.newPage();
      await page.goto(baseUrl, { waitUntil: 'networkidle' });

      if (demoMode) {
        const demoBtn = page.getByRole('button', { name: /demo/i });
        if ((await demoBtn.count()) > 0) {
          const pressed = await demoBtn.first().getAttribute('aria-pressed');
          if (pressed !== 'true') await demoBtn.first().click();
        }
      }
      if (themeArg) {
        await page.evaluate((t) => {
          document.documentElement.setAttribute('data-theme', t);
        }, themeArg);
      }

      await page.waitForTimeout(450);

      const telemetry = await page.evaluate(() => {
        const doc = document.documentElement;
        const grid = document.querySelector('[data-testid="dashboard-grid"]');
        const cols = Array.from(document.querySelectorAll('[data-zone]')).map((el) => {
          const r = el.getBoundingClientRect();
          return {
            zone: el.getAttribute('data-zone'),
            w: Math.round(r.width),
            h: Math.round(r.height),
          };
        });
        return {
          scrollWidth: doc.scrollWidth,
          clientWidth: doc.clientWidth,
          scrollHeight: doc.scrollHeight,
          clientHeight: doc.clientHeight,
          gridHeight: grid ? Math.round(grid.getBoundingClientRect().height) : 0,
          cols,
        };
      });

      const filePath = path.join(outDir, `${prefix}-${vp.name}.png`);
      await page.screenshot({ path: filePath, fullPage: vp.width < 1200 });
      console.log(
        `[shot] ${prefix}-${vp.name}.png | overflowX=${telemetry.scrollWidth - telemetry.clientWidth}px | scrollH=${telemetry.scrollHeight}/${telemetry.clientHeight} | gridH=${telemetry.gridHeight} | cols=${JSON.stringify(telemetry.cols)}`,
      );
      await context.close();
    }
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
