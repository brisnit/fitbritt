// A small Playwright wrapper: one persistent browser profile per "device", found by visible labels the way a person would.
const { chromium, webkit } = require('playwright');
const fs = require('fs');
const path = require('path');

const PROFILES = path.join(__dirname, '.profiles');
const SHOTS = path.join(__dirname, '.shots');

exports.open = [];
exports.start = async (kind, { name, fresh = true } = {}) => {
  const dir = path.join(PROFILES, `${kind}-${name}`);
  if (fresh) fs.rmSync(dir, { recursive: true, force: true });
  const touch = kind === 'webkit' || process.env.TOUCH === '1';
  const options = { headless: true, viewport: { width: 390, height: 844 }, hasTouch: touch, acceptDownloads: true };
  const ctx = kind === 'webkit'
    ? await webkit.launchPersistentContext(dir, options)
    : await chromium.launchPersistentContext(dir, { ...options, channel: 'chrome' });
  const page = ctx.pages()[0] ?? (await ctx.newPage());
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  const control = (label, exact) => page.getByRole('button', { name: label, exact })
    .or(page.getByRole('link', { name: label, exact }))
    .or(page.getByRole('switch', { name: label, exact }))
    .or(page.getByRole('checkbox', { name: label, exact }));
  const press = async (target) => { await target.scrollIntoViewIfNeeded(); if (touch) await target.tap(); else await target.click(); };

  const device = {
    name, page, ctx, errors,
    async ready() {
      await page.waitForLoadState('load');
      await page.waitForFunction(() => (document.getElementById('root')?.innerText ?? '').trim().length > 0, null, { timeout: 20000 });
      await page.waitForTimeout(800);
    },
    async tap(label, { exact = false } = {}) {
      const c = control(label, exact);
      await c.last().waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
      if (await c.count()) return press(c.last());
      return press(page.getByText(label, { exact }).last());
    },
    async fill(label, value) { await page.getByLabel(label, { exact: true }).last().fill(value); },
    text: () => page.innerText('body'),
    wait: (ms) => page.waitForTimeout(ms),
    async shot(file) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, `${kind}-${file}.png`) }); },
  };
  exports.open.push(device);
  return device;
};
