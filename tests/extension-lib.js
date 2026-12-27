// Runner for the browser extension prototype. Uses the same browser setup as lib.js.
const { describe, test, before, after } = require('node:test');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { launch, watchTexts } = require('./lib');

const file = process.env.VYWO_EXTENSION_HTML || path.join(__dirname, '../VYWO/06_UI_Design/Browser_Extension.html');
exports.HTML = pathToFileURL(path.resolve(file)).href;

// lang: the saved language, null for the first start. See lib.js.
// at: "view/scenario", for example "overlay/17"
exports.run = (suite, cases, { limit = 4 } = {}) =>
  describe(suite, { concurrency: limit }, () => {
    let browser;
    before(async () => (browser = await launch()));
    after(() => browser.close());
    for (const c of cases) {
      test(c.name, async () => {
        const { theme = 'dark', width = 1280, height = 900, at = 'popup/01', lang = 'tr', options = {} } = c;
        const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: theme, ...options });
        const page = await ctx.newPage();
        page.setDefaultTimeout(5000);
        if (lang) await page.addInitScript((v) => localStorage.getItem('vywo-extension') ?? localStorage.setItem('vywo-extension', JSON.stringify({ language: v })), lang);
        // Leaving a page while a font is loading cancels the request, which would look like a missing file.
        const reload = page.reload.bind(page);
        page.reload = async (...args) => {
          await page.evaluate(() => document.fonts.ready.then(() => {}));
          return reload(...args);
        };
        const problems = [];
        page.on('console', (m) => m.type() === 'error' && problems.push(`konsol: ${m.text()}`));
        page.on('pageerror', (e) => problems.push(`hata: ${e.message}`));
        page.on('request', (r) => /^(file|data|blob):/.test(r.url()) || problems.push(`ağ isteği: ${r.url().slice(0, 100)}`));
        page.on('requestfailed', (r) => problems.push(`yüklenemedi: ${r.url().slice(0, 100)}`));
        const t = {
          page,
          problems,
          ok: (value, text) => value || problems.push(text),
          eq: (a, b, text) => JSON.stringify(a) === JSON.stringify(b) || problems.push(`${text}: beklenen ${JSON.stringify(b)}, gelen ${JSON.stringify(a)}`),
          has: (text, part, label) => String(text).includes(part) || problems.push(`${label}: "${part}" yok, gelen "${String(text).slice(0, 160)}"`),
          text: (sel) => page.locator(sel).first().innerText(),
          count: (sel) => page.locator(sel).count(),
          pick: (sel, label) => page.locator(`${sel} label`, { hasText: label }).first().click(),
          view: (name) => page.click(`.sh-views [data-view=${name}]`),
          speed: (n) => page.evaluate((v) => (window.vywoExt.engine.speedup = v), n),
          jobs: () => page.evaluate(() => window.vywoExt.engine.jobs.map((j) => [j.key, j.fmt, j.q, j.state])),
          until: (fn, arg) => page.waitForFunction(fn, arg, { timeout: 8000 }),
          focus: () => page.evaluate(() => { const e = document.activeElement; return e.dataset.a || e.dataset.o || e.dataset.c || e.dataset.w || e.id || e.tagName; }),
          open: async (at) => {
            await page.goto(`${exports.HTML}#${at}`);
            await page.waitForFunction(() => window.vywoExt);
          },
        };
        try {
          const missingTexts = await watchTexts(page);
          await t.open(at);
          await c.fn(t);
          const missing = await missingTexts();
          if (missing.length) problems.push(`eksik çeviri: ${missing.join(', ')}`);
        } catch (e) {
          problems.push(`durdu: ${e.message.split('\n').slice(0, 3).join(' | ')}`);
        }
        await ctx.close();
        if (problems.length) throw new Error([...new Set(problems)].slice(0, 14).join('\n'));
      });
    }
  });
