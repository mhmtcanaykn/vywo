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

// Records every text that is missing, at the moment it is asked for. The page keeps
// such a list too, but a reload empties it (B-31). Call it before the page opens.
exports.watchTexts = async (page) => {
  const found = new Set();
  await page.exposeFunction('vywoMissing', (key) => void found.add(key));
  await page.addInitScript(() => {
    let i18n;
    Object.defineProperty(window, 'VYWO_I18N', {
      configurable: true,
      get: () => i18n,
      set: (value) => {
        i18n = value;
        const add = value.missing.add.bind(value.missing);
        value.missing.add = (key) => {
          window.vywoMissing(key);
          return add(key);
        };
      },
    });
  });
  // The page's own list is read as well. If that fails, the test fails.
  const read = async () => {
    for (const key of await page.evaluate(() => [...window.VYWO_I18N.missing])) found.add(key);
    return [...found];
  };
  // Only what the page reported by itself. Reading the page's list would hide a broken report (B-34).
  read.recorded = () => [...found];
  return read;
};

// lang: the saved language. Tests that check texts must not depend on the default
// language, so it is always set. null opens the page like the first time.
exports.run = (suite, cases, { limit = 4 } = {}) =>
  describe(suite, { concurrency: limit }, () => {
    let browser;
    before(async () => (browser = await exports.launch()));
    after(() => browser.close());
    for (const c of cases) {
      test(c.name, async () => {
        const { theme = 'dark', width = 1280, height = 860, route = 'ana', lang = 'tr', options = {} } = c;
        const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: theme, permissions: ['clipboard-read', 'clipboard-write'], ...options });
        const page = await ctx.newPage();
        page.setDefaultTimeout(5000);
        if (lang) await page.addInitScript((v) => localStorage.getItem('vywo-language') ?? localStorage.setItem('vywo-language', v), lang);
        const click = page.click.bind(page);
        page.click = async (selector, ...rest) => {
          await click(selector, ...rest);
          await settle(page, selector.match(/\.side a\[href="#(\w+)"\]/)?.[1]);
        };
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
          const missingTexts = await exports.watchTexts(page);
          await page.goto(`${HTML}#${route}`);
          await page.waitForFunction(() => window.vywo);
          await c.fn(t);
          const missing = await missingTexts();
          if (missing.length) problems.push(`eksik çeviri: ${missing.join(', ')}`);
        } catch (e) {
          const state = await page.evaluate(() => `${location.hash} link="${document.querySelector('#link').value}" ${document.querySelector('#composer').dataset.now}`).catch(() => '');
          problems.push(`durdu: ${e.message.split('\n').slice(0, 3).join(' | ')} [${state}]`);
        }
        await ctx.close();
        if (problems.length) throw new Error([...new Set(problems)].slice(0, 14).join('\n'));
      });
    }
  });

// Runs in the page: Turkish interface texts that are still there in English.
// The sample media have texts of their own in both languages, so their Turkish
// titles count too. English texts may contain names such as Kaş.
exports.leftovers = () => {
  const { en, tr } = window.VYWO_LOCALES;
  const known = new Set();
  for (const key in tr.text) {
    if (JSON.stringify(tr.text[key]) !== JSON.stringify(en.text[key])) for (const text of [tr.text[key]].flatMap((x) => (typeof x === 'string' ? x : Object.values(x)))) known.add(text);
  }
  Object.values(en.text).flatMap((x) => (typeof x === 'string' ? x : Object.values(x))).forEach((text) => known.delete(text));
  const data = [window.VYWO_SAMPLES, window.VYWO_EXT_DATA];
  const samples = new Set(['Türkçe', 'Dil']);
  const collect = (v) => {
    if (typeof v === 'string') samples.add(v);
    else if (v && typeof v === 'object') Object.values(v).forEach(collect);
  };
  data.forEach(collect);
  Object.values(en.text).filter((x) => typeof x === 'string').forEach(collect);
  const longest = [...samples].filter((s) => /[^\x00-\x7f]/.test(s)).sort((a, b) => b.length - a.length);
  const texts = [document.title];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) if (!walk.currentNode.parentElement.closest('script, style')) texts.push(walk.currentNode.data);
  for (const el of document.querySelectorAll('[aria-label], [title], [placeholder], [aria-valuetext]')) {
    for (const name of ['aria-label', 'title', 'placeholder', 'aria-valuetext']) if (el.hasAttribute(name)) texts.push(el.getAttribute(name));
  }
  return [...new Set(texts.map((s) => s.trim()))].filter((text) => {
    if (known.has(text) || /undefined|null|NaN|\{\w+\}/.test(text)) return true;
    return /[çğıöşüÇĞİÖŞÜ]/.test(longest.reduce((rest, s) => rest.replaceAll(s, ''), text));
  }).slice(0, 8);
};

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
