import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright';

/*
 * Browser setup: run `npm run setup:browser` once (installs the Chromium build that matches the pinned Playwright).
 * GT_CHROMIUM_PATH is an optional override only; it is not needed after setup.
 */
export const root = path.resolve(import.meta.dirname, '..');
export const site = path.join(root, 'temp', 'ux-review');
export const evidence = path.join(root, 'ux-review', 'evidence');

/** Serves the built review harness on a random localhost port. */
export async function startHarness() {
  const server = http.createServer((request, response) => {
    const pathname = new URL(request.url || '/', 'http://localhost').pathname;
    const file = path.resolve(site, pathname === '/' ? 'index.html' : pathname.slice(1));
    if (!file.startsWith(site + path.sep) || !fs.existsSync(file)) {
      response.writeHead(404);
      response.end('Not found');
      return;
    }
    response.setHeader('Content-Type', file.endsWith('.js') ? 'text/javascript' : 'text/html');
    fs.createReadStream(file).pipe(response);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  const executablePath = process.env.GT_CHROMIUM_PATH || undefined;
  const browser = await chromium.launch({ headless: true, executablePath });
  return {
    base,
    browser,
    async close() {
      await browser.close();
      await new Promise((resolve) => server.close(resolve));
    }
  };
}

/** Opens one harness state with runtime-error collection. */
export async function openState(harness, options) {
  const { tool = 'find', mode = 'inline', theme = 'light', width = 760, height = 1000, args = {}, reducedMotion = 'reduce', extra = {} } = options;
  const page = await harness.browser.newPage({ viewport: { width, height }, colorScheme: theme, reducedMotion });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  const params = new URLSearchParams({ tool, mode, theme, args: JSON.stringify(args), ...extra });
  await page.goto(harness.base + '/?' + params, { waitUntil: 'networkidle' });
  await page.locator('[data-testid="surface-heading"], [role="tab"]').first().waitFor({ timeout: 15000 });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  return { page, errors };
}
