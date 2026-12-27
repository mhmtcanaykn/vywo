// Shared helpers for the browser tests. Setup is described in TESTING.md.
// VYWO_HTML points the same tests at another copy of the prototype.
const { describe, test, before, after } = require('node:test');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const file = process.env.VYWO_HTML || path.join(__dirname, '../VYWO/06_UI_Design/Desktop_App.html');
const HTML = pathToFileURL(path.resolve(file)).href;
exports.HTML = HTML;

// Uses the installed Chrome, then Edge. VYWO_BROWSER can name another program.
exports.launch = async () => {
  let chromium;
  try {
    ({ chromium } = require('playwright-core'));
  } catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND') throw error;
    throw new Error('Test paketleri kurulu değil. tests klasöründe "npm ci" çalıştır.');
  }
  if (process.env.VYWO_BROWSER) return chromium.launch({ executablePath: process.env.VYWO_BROWSER });
  const reasons = [];
  for (const channel of ['chrome', 'msedge']) {
    try {
      return await chromium.launch({ channel });
    } catch (error) {
      reasons.push(`${channel}: ${error.message.split('\n')[0]}`);
    }
  }
  throw new Error(`Tarayıcı açılamadı. ${reasons.join(' | ')}`);
};

// The browser reports a changed address a moment later, and only then does the
// next screen open. Clicks wait for that, so tests never read the old screen.
const settle = (page, name = '') =>
  page.waitForFunction((n) => {
    const next = document.getElementById(`page-${n || location.hash.slice(1)}`);
    return !next || !next.hidden;
  }, name);
exports.settle = settle;

// After a new window size, styles follow at once, but resize and media query
// events only arrive with the next frame. A busy computer can take hundreds of
// milliseconds for that, so a test waits for the frame and not for a fixed time.
exports.painted = (page) =>
  page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));

exports.run = (suite, cases, { limit = 4 } = {}) =>
  describe(suite, { concurrency: limit }, () => {
    let browser;
    before(async () => (browser = await exports.launch()));
    after(() => browser.close());
    for (const c of cases) {
      test(c.name, async () => {
        const { theme = 'dark', width = 1280, height = 860, route = 'ana', options = {} } = c;
        const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: theme, permissions: ['clipboard-read', 'clipboard-write'], ...options });
        const page = await ctx.newPage();
        page.setDefaultTimeout(5000);
        const click = page.click.bind(page);
        page.click = async (selector, ...rest) => {
          await click(selector, ...rest);
          await settle(page, selector.match(/\.side a\[href="#(\w+)"\]/)?.[1]);
        };
        const problems = [];
        page.on('console', (m) => m.type() === 'error' && problems.push(`konsol: ${m.text()}`));
        page.on('pageerror', (e) => problems.push(`hata: ${e.message}`));
        page.on('requestfailed', (r) => problems.push(`yüklenemedi: ${r.url().slice(0, 100)}`));
        const t = {
          page,
          ok: (value, text) => value || problems.push(text),
          eq: (a, b, text) => JSON.stringify(a) === JSON.stringify(b) || problems.push(`${text}: beklenen ${JSON.stringify(b)}, gelen ${JSON.stringify(a)}`),
          has: (text, part, label) => String(text).includes(part) || problems.push(`${label}: "${part}" yok, gelen "${String(text).slice(0, 160)}"`),
          text: (sel) => page.locator(sel).first().innerText(),
          speed: (n) => page.evaluate((v) => (window.vywo.engine.speedup = v), n),
          focus: () => page.evaluate(() => { const e = document.activeElement; return e.id || e.dataset?.act || e.textContent.trim().slice(0, 40) || e.tagName; }),
          until: (fn, arg) => page.waitForFunction(fn, arg, { timeout: 8000 }),
          problems,
        };
        try {
          await page.goto(`${HTML}#${route}`);
          await page.waitForFunction(() => window.vywo);
          await c.fn(t);
        } catch (e) {
          const state = await page.evaluate(() => `${location.hash} link="${document.querySelector('#link').value}" ${document.querySelector('#composer').dataset.now}`).catch(() => '');
          problems.push(`durdu: ${e.message.split('\n').slice(0, 3).join(' | ')} [${state}]`);
        }
        await ctx.close();
        if (problems.length) throw new Error([...new Set(problems)].slice(0, 14).join('\n'));
      });
    }
  });

exports.ALP = 'https://example.org/alpler';
// Pages of one browser share the clipboard, so only one test may use it at a time.
let clipboard = Promise.resolve();
const alone = (fn) => (clipboard = clipboard.catch(() => {}).then(fn));
exports.alone = alone;
exports.paste = (page, text) =>
  alone(async () => {
    await page.evaluate((v) => navigator.clipboard.writeText(v), text);
    await page.focus('#link');
    await page.keyboard.press('Control+A');
    await page.keyboard.press('Control+V');
  });
exports.ready = (page) => page.waitForSelector('#composer[data-now=ready]');
