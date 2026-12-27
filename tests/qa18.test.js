// Findings of QA 1.8 (B-28 to B-31), sample data in two languages, and the look of
// the menu and the notifications.
const { describe, test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { run, painted, ready, launch, watchTexts, HTML, ALP } = require('./lib');
const { run: runExtension, HTML: EXTENSION } = require('./extension-lib');

const SWITCH = { en: 'tr', tr: 'en' };
const COMBOS = ['en', 'tr'].flatMap((lang) => ['light', 'dark'].map((theme) => ({ lang, theme })));
const both = (name, fn, more = {}) => COMBOS.map((c) => ({ name: `${name} (${c.lang}, ${c.theme})`, ...c, ...more, fn: (t) => fn(t, c) }));
const each = (name, fn, more = {}) => ['en', 'tr'].map((lang) => ({ name: `${name} (${lang})`, lang, ...more, fn: (t) => fn(t, { lang }) }));
const setMode = (page, mode) => page.evaluate((m) => window.VYWO_I18N.setMode(m), mode);
const setPref = (page, patch) => page.evaluate((p) => window.vywoExt.ext.setPref(p), patch);

/* Keyboard focus in the extension (B-28) --------------------------------------- */

const summary = '.bulk > summary';
const open = (page) => page.evaluate(() => document.querySelector('.bulk').open);
const onSummary = (page) => page.evaluate(() => document.activeElement.matches('.bulk > summary'));
// The next stop of the keyboard, there and back.
const around = async (t) => {
  await t.page.keyboard.press('Tab');
  const next = await t.focus();
  await t.page.keyboard.press('Shift+Tab');
  const back = await onSummary(t.page);
  await t.page.keyboard.press('Shift+Tab');
  const previous = await t.focus();
  await t.page.keyboard.press('Tab');
  return [next, back, previous];
};
runExtension('eklenti, B-28', [
  ...both('B-28 toplu profil başlığı Enter, Boşluk, dil ve temada odağı korur', async (t, { lang, theme }) => {
    const { page } = t;
    // Reached with the keyboard, not with focus().
    await page.focus('.x-tabs [aria-selected=true]');
    for (let i = 0; i < 12 && !(await onSummary(page)); i += 1) await page.keyboard.press('Tab');
    t.ok(await onSummary(page), 'Tab ile ulaşılır');
    const other = { light: 'dark', dark: 'light' }[theme];
    // Nothing is selected yet, so "Clear Selection" is still in the tab order, but unavailable.
    for (const [key, isOpen] of [['', false], ['Enter', true], ['Space', false], ['Space', true]]) {
      if (key) await page.keyboard.press(key);
      const label = isOpen ? 'açık' : 'kapalı';
      t.eq([await open(page), await onSummary(page)], [isOpen, true], `${label}: ${key || 'başlangıç'}`);
      const order = [isOpen ? 'profile' : 'pick', true, 'none'];
      t.eq(await around(t), order, `${label}: Tab sırası`);
      await setPref(page, { language: SWITCH[lang] });
      t.eq([await open(page), await onSummary(page)], [isOpen, true], `${label}: dil`);
      t.eq(await around(t), order, `${label}: dilden sonra Tab sırası`);
      await setPref(page, { theme: other });
      t.eq([await open(page), await onSummary(page)], [isOpen, true], `${label}: tema`);
      await setPref(page, { language: lang, theme: 'system' });
      t.eq([await open(page), await onSummary(page)], [isOpen, true], `${label}: geri dönünce`);
    }
  }, { at: 'popup/02' }),
  { name: 'B-28 sistem dili değişince toplu profil başlığı odağı korur', lang: 'system', at: 'popup/02', options: { locale: 'en-US' }, fn: async (t) => {
    const { page } = t;
    await page.focus(summary);
    await page.keyboard.press('Enter');
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'language', { configurable: true, get: () => 'tr-TR' });
      dispatchEvent(new Event('languagechange'));
    });
    t.eq(await page.getAttribute('html', 'lang'), 'tr', 'dil');
    t.eq([await open(page), await onSummary(page)], [true, true], 'odak');
  } },
  ...each('B-28 her odaklanabilir öğe dil değişince odakta kalır', async (t, { lang }) => {
    const { page } = t;
    // Every stop of every screen: what had the focus must be the same control afterwards.
    for (const at of ['popup/01', 'popup/02', 'popup/07', 'popup/08', 'popup/11', 'popup/19', 'desktop/08']) {
      await page.evaluate((a) => { location.hash = `#${a}`; }, at);
      await page.waitForFunction((n) => window.vywoExt.shell.scenario === n, Number(at.slice(-2)) - 1);
      await t.speed(0.001);
      for (const settings of at === 'popup/01' ? [false, true] : [false]) {
        await page.evaluate((on) => { const { ext } = window.vywoExt; ext.popup.settings = on; ext.popup.bulk = true; ext.changed(); }, settings);
        const lost = await page.evaluate((next) => {
          const { ext } = window.vywoExt;
          const all = () => [...document.querySelectorAll('.ext :is(button, input, select, summary, [tabindex])')].filter((e) => e.checkVisibility());
          const now = ext.prefs.language;
          const out = [];
          for (let i = 0; i < all().length; i += 1) {
            const el = all()[i];
            el.focus();
            if (document.activeElement !== el) continue;
            ext.setPref({ language: next });
            if (all().indexOf(document.activeElement) !== i) out.push(`${el.tagName} ${JSON.stringify(el.dataset)}`);
            ext.setPref({ language: now });
          }
          return out;
        }, SWITCH[lang]);
        t.eq(lost, [], `${at}${settings ? ', ayarlar' : ''}: odağı kaybolanlar`);
      }
    }
  }),
], { limit: 3 });

/* Narrow preview at 150% (B-29) -------------------------------------------------- */

// Scrolls like a person would and clicks where the control is drawn.
const reach = (page) => page.evaluate(() => {
  const popup = document.querySelector('.popup');
  const missed = [];
  const cut = [];
  for (const el of popup.querySelectorAll('button, summary, select, label:has(> input)')) {
    if (!el.checkVisibility()) continue;
    el.scrollIntoView({ block: 'center', inline: 'center' });
    const b = el.getBoundingClientRect();
    const p = popup.getBoundingClientRect();
    const name = `${el.dataset.a || el.tagName} "${(el.getAttribute('aria-label') || el.textContent).trim().slice(0, 24)}"`;
    if (b.left < p.left - 1 || b.right > p.right + 1) cut.push(`${name} ${Math.round(b.right - p.right)}`);
    if (!el.contains(document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2))) missed.push(name);
  }
  return { cut, missed, inner: popup.scrollWidth - popup.clientWidth, page: document.scrollingElement.scrollWidth - innerWidth };
});
runExtension('eklenti, B-29', both('B-29 dar pencerede bütün kontrollere ulaşılır', async (t) => {
  const { page } = t;
  for (const outer of [320, 380]) {
    await page.setViewportSize({ width: outer, height: 600 });
    for (const at of ['popup/20', 'popup/02', 'popup/01', 'popup/08']) {
      await page.evaluate((a) => { location.hash = `#${a}`; }, at);
      await page.waitForFunction((n) => window.vywoExt.shell.scenario === n, Number(at.slice(-2)) - 1);
      for (const width of ['320', '380']) {
        await page.click(`#sh-width label:has([value="${width}"])`);
        for (const scale of ['1', '1.5']) {
          await page.click(`#sh-scale label:has([value="${scale}"])`);
          await painted(page);
          const label = `dış ${outer}, ${at}, ${width} px, ${scale}`;
          const r = await reach(page);
          t.eq(r.cut, [], `${label}: kırpılanlar`);
          t.eq(r.missed, [], `${label}: tıklanamayanlar`);
          t.eq([r.inner, r.page], [0, 0], `${label}: iç ve sayfa taşması`);
          if (scale === '1.5') {
            const size = await page.evaluate(() => { const p = document.querySelector('.popup'); return [p.offsetWidth, getComputedStyle(p).zoom, getComputedStyle(p.querySelector('.btn')).fontSize]; });
            t.eq(size.slice(0, 2), [Number(width), '1.5'], `${label}: seçilen genişlik ve ölçek korunur`);
          }
        }
      }
    }
    // Real mouse and keyboard on the control the audit could not reach.
    await page.click('.popup [data-a=settings]');
    t.ok(await t.count('.popup [data-a=settings-close]'), `dış ${outer}: ayarlar fareyle açılır`);
    await page.keyboard.press('Escape');
    t.eq(await t.focus(), 'settings', `dış ${outer}: odak ayar düğmesinde`);
    t.ok(await page.evaluate(() => { const b = document.activeElement.getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth; }), `dış ${outer}: odaktaki düğme görünür`);
    await page.keyboard.press('Enter');
    t.ok(await t.count('.popup [data-a=settings-close]'), `dış ${outer}: ayarlar klavyeyle açılır`);
    await page.keyboard.press('Escape');
  }
}), { limit: 2 });

/* Keyboard focus at 150% (B-33) --------------------------------------------------- */

// What is wrong with the place of the focused control. Nothing here scrolls.
const hidden = () => {
  const el = document.activeElement;
  const area = el.closest('.slot-in');
  if (!area) return 'odak pencerede değil';
  const a = area.getBoundingClientRect();
  const [start, end] = [a.left + area.clientLeft, a.left + area.clientLeft + area.clientWidth];
  const inside = (r, name) => (r.left < start - 1 || r.right > end + 1 ? `${name} ${Math.round(r.left - start)}..${Math.round(r.right - start)} / ${area.clientWidth}` : '');
  const box = el.closest('label') || el;
  const text = [...box.querySelectorAll('*'), box].flatMap((e) => [...e.childNodes]).filter((n) => n.nodeType === 3 && n.data.trim() && !n.parentElement.closest('option, .vh')).map((n) => {
    const r = document.createRange();
    r.selectNodeContents(n);
    return r.getBoundingClientRect();
  }).filter((r) => r.width).sort((x, y) => x.left - y.left);
  const out = [];
  const b = box.getBoundingClientRect();
  const own = el.getBoundingClientRect();
  if (b.width + 12 <= area.clientWidth) out.push(inside(b, 'kontrol ve etiket'));
  else {
    if (own.width + 12 <= area.clientWidth) out.push(inside(own, 'kontrol'));
    if (el.matches('[role=switch]')) out.push(...text.map((r) => inside(r, 'anahtarın etiketi')));
    // A text wider than the area shows its beginning, any other one is seen whole.
    for (const r of text.slice(0, 1)) out.push(inside({ left: r.left, right: Math.min(r.right, r.left + 60) }, 'metnin başı'));
    if (el.matches('button') && text.length && text.at(-1).right - text[0].left + 12 <= area.clientWidth) out.push(inside({ left: text[0].left, right: text.at(-1).right }, 'metin'));
  }
  const y = own.top + own.height / 2;
  if (y < 0 || y > innerHeight) out.push(`dikeyde dışarıda ${Math.round(y)}`);
  if (scrollX || document.scrollingElement.scrollWidth > innerWidth) out.push('sayfa yana kayıyor');
  return out.filter(Boolean).join(', ');
};
// The browser needs a moment to scroll. What is still hidden after a second is a finding.
const seen = async (t, label) => {
  const { page } = t;
  const at = await page.evaluate(() => `${document.activeElement.tagName} ${JSON.stringify({ ...document.activeElement.dataset })} ${document.activeElement.value || ''}`);
  await page.waitForFunction(`!(${hidden})()`, null, { timeout: 1000 }).catch(() => {});
  t.eq(await page.evaluate(hidden), '', `${label}: ${at}`);
};
const inPopup = (page) => page.evaluate(() => Boolean(document.activeElement.closest('.popup')));
runExtension('eklenti, B-33', [
  ...both('B-33 %150 ölçekte odaklanan kontrol ve etiketi görünür', async (t) => {
    const { page } = t;
    for (const width of ['320', '380']) {
      await page.setViewportSize({ width: Number(width), height: 600 });
      const start = async (at, settings = false) => {
        await page.evaluate((a) => { location.hash = '#popup/03'; location.hash = `#${a}`; }, at);
        await page.waitForFunction((n) => window.vywoExt.shell.scenario === n, Number(at.slice(-2)) - 1);
        await page.click(`#sh-width label:has([value="${width}"])`);
        await page.click('#sh-scale label:has([value="1.5"])');
        await page.evaluate((on) => { const { ext } = window.vywoExt; ext.popup.settings = on; ext.popup.bulk = true; ext.changed(); }, settings);
        // The last control before the extension, so Tab enters it like a user does.
        await page.focus('#sh-scale input:checked');
      };
      // Arrow keys, from the left edge. This is how the audit found it.
      await start('popup/20');
      for (let i = 0; i < 8 && (await t.focus()) !== 'tab'; i += 1) await page.keyboard.press('Tab');
      t.eq(await t.focus(), 'tab', `${width}: sekmeye Tab ile ulaşılır`);
      for (const key of ['ArrowRight', 'ArrowLeft', 'End', 'Home']) {
        await page.keyboard.press(key);
        await seen(t, `${width}, sekme, ${key}`);
      }
      for (const [at, settings] of [['popup/20', false], ['popup/02', false], ['popup/08', false], ['popup/02', true]]) {
        await start(at, settings);
        const label = `${width}, ${at}${settings ? ', ayarlar' : ''}`;
        let stops = 0;
        for (let i = 0; i < 60; i += 1) {
          await page.keyboard.press('Tab');
          if (await inPopup(page)) { stops += 1; await seen(t, `${label}, Tab`); } else if (stops) break;
        }
        t.ok(stops >= 5, `${label}: ${stops} durak`);
        let back = 0;
        for (let i = 0; i < 60; i += 1) {
          await page.keyboard.press('Shift+Tab');
          if (await inPopup(page)) { back += 1; await seen(t, `${label}, Shift+Tab`); } else if (back) break;
        }
        t.eq(back, stops, `${label}: geri dönüşte aynı duraklar`);
      }
      // Choices change with the arrows, and every change draws the window again.
      await start('popup/02', true);
      for (const name of ['theme', 'corner', 'profile', 'fmt']) {
        await page.focus(`.popup [data-c=${name}]:checked`);
        for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft']) {
          await page.keyboard.press(key);
          await seen(t, `${width}, ${name}, ${key}`);
        }
      }
    }
  }),
  ...each('B-33 seçimden sonra odak görünür kalır, fare tıklaması kaydırmaz, geniş pencere değişmez', async (t) => {
    const { page } = t;
    await page.setViewportSize({ width: 320, height: 600 });
    await page.click('#sh-width label:has([value="320"])');
    await page.click('#sh-scale label:has([value="1.5"])');
    await page.focus('.popup [data-a=scan]');
    await page.evaluate(() => (document.querySelector('.slot-in').scrollLeft = 0));
    await page.keyboard.press('Tab');
    await seen(t, 'Tümünü seç');
    await page.keyboard.press('Enter');
    await seen(t, 'Enter sonrası');
    await page.keyboard.press('Tab');
    t.eq(await t.focus(), 'none', 'Seçimi temizle');
    await seen(t, 'Seçimi temizle');
    // A press on a half visible tab: it must not move away before the button is released.
    await page.evaluate(() => { document.querySelector('.slot-in').scrollLeft = 0; document.querySelector('.popup [data-id=downloads]').scrollIntoView({ block: 'center', inline: 'nearest' }); document.querySelector('.slot-in').scrollLeft = 0; });
    const b = await page.locator('.popup [data-id=downloads]').boundingBox();
    await page.mouse.move(b.x + 20, b.y + b.height / 2);
    await page.mouse.down();
    await painted(page);
    t.eq(await page.evaluate(() => document.querySelector('.slot-in').scrollLeft), 0, 'basılıyken yerinde');
    await page.mouse.up();
    t.eq(await page.getAttribute('.popup [data-id=downloads]', 'aria-selected'), 'true', 'tıklama sekmeyi açar');
    // With enough room, 150% looks as before: a switch stands at the right edge.
    await page.setViewportSize({ width: 1280, height: 1000 });
    await page.evaluate(() => { const { ext } = window.vywoExt; ext.popup.settings = true; ext.changed(); });
    await painted(page);
    t.eq(await page.evaluate(() => [...document.querySelectorAll('.opt')].every((e) => Math.abs(e.offsetWidth - e.parentElement.clientWidth) <= 1)), true, 'geniş pencerede satır genişliği');
    t.eq(await page.evaluate(() => { const s = document.querySelector('.slot-in'); return s.scrollWidth - s.clientWidth; }), 0, 'geniş pencerede kaydırma yok');
  }, { at: 'popup/02' }),
], { limit: 2 });

/* Announcements (B-30) ------------------------------------------------------------ */

// Writes down everything the live region says from now on.
const listen = (page) => page.evaluate(() => {
  window.spoken = [];
  new MutationObserver(() => { const s = document.querySelector('#live').textContent; if (s) window.spoken.push(s); }).observe(document.querySelector('#live'), { childList: true, characterData: true, subtree: true });
});
const spoken = (page) => page.evaluate(() => window.spoken);
const live = (page) => page.evaluate(() => document.querySelector('#live').textContent);
const ADDED = { en: 'Added to queue.', tr: 'Kuyruğa eklendi.' };
runExtension('eklenti, B-30', [
  ...each('B-30 dil değişince eski duyuru kalmaz ve yinelenmez', async (t, { lang }) => {
    const { page } = t;
    const next = SWITCH[lang];
    await t.speed(0.001);
    await listen(page);
    await page.click('.popup [data-a=get]');
    await page.waitForFunction((s) => document.querySelector('#live').textContent === s, ADDED[lang]);
    await page.selectOption('#sh-language', next);
    await page.waitForTimeout(150);
    t.eq(await t.text('.note .text'), ADDED[next], 'görünen mesaj');
    t.eq([await live(page), await spoken(page)], ['', [ADDED[lang]]], 'duyuru');
    // A language change just before the announcement: it is made once, in the new language.
    await page.evaluate((l) => { window.spoken.length = 0; const { ext } = window.vywoExt; ext.setPref({ language: l === 'en' ? 'tr' : 'en' }); ext.scan(); ext.setPref({ language: l }); }, lang);
    await page.waitForTimeout(150);
    t.eq(await spoken(page), [{ en: 'Scanning the page.', tr: 'Sayfa taranıyor.' }[lang]], 'bekleyen duyuru');
  }),
  ...each('B-30 erişilebilir adlar dil değişince güncellenir', async (t, { lang }) => {
    const { page } = t;
    const names = () => page.evaluate(() => [...document.querySelectorAll('[aria-label], [aria-valuetext]')].map((e) => e.getAttribute('aria-label') || e.getAttribute('aria-valuetext')));
    for (const at of ['popup/08', 'overlay/08', 'desktop/08']) {
      const read = async (l) => {
        await page.evaluate(([a, m]) => { window.vywoExt.ext.setPref({ language: m }); location.hash = '#popup/03'; location.hash = `#${a}`; }, [at, l]);
        await page.waitForFunction((a) => window.vywoExt.shell.scenario === 7 && window.vywoExt.shell.view === a.split('/')[0], at);
        return names();
      };
      const wanted = await read(SWITCH[lang]);
      await read(lang);
      await setPref(page, { language: SWITCH[lang] });
      t.eq(await names(), wanted, `${at}: adlar`);
    }
  }),
], { limit: 3 });
const READY = { en: /^Preview ready: A Morning in the Alps, /, tr: /^Önizleme hazır: Alpler’de bir sabah, / };
run('masaüstü, B-30', each('B-30 dil değişince eski duyuru kalmaz ve yinelenmez', async (t, { lang }) => {
  const { page } = t;
  await page.fill('#link', ALP);
  await ready(page);
  await page.waitForFunction(() => document.querySelector('#live').textContent.includes('MP4'));
  t.ok(READY[lang].test(await live(page)), `ilk duyuru: ${await live(page)}`);
  await listen(page);
  await setMode(page, SWITCH[lang]);
  await page.waitForTimeout(150);
  t.eq([await live(page), await spoken(page)], ['', []], 'duyuru');
  t.ok(READY[SWITCH[lang]].test(`${{ en: 'Preview ready: ', tr: 'Önizleme hazır: ' }[SWITCH[lang]]}${await t.text('#pv-title')}, `), 'görünen başlık yeni dilde');
}));

/* The test runner itself (B-31) ------------------------------------------------------ */

describe('koşucu, B-31', () => {
  let browser;
  before(async () => (browser = await launch()));
  after(() => browser.close());
  // A component made while the page runs, and a text without its parameter.
  const breakTexts = () => {
    document.body.insertAdjacentHTML('beforeend', '<button data-i18n="qa.absent"></button>');
    window.VYWO_I18N.apply();
    window.VYWO_I18N.t('queue.cancelled');
  };
  const wanted = ['en:qa.absent', 'en:queue.cancelled{title}'];
  for (const [name, url, isReady] of [['masaüstü', HTML, () => window.vywo], ['eklenti', EXTENSION, () => window.vywoExt]]) {
    test(`B-31 eksik çeviri yenilemeden sonra da kayıtta kalır (${name})`, async () => {
      const page = await browser.newPage();
      const missing = await watchTexts(page);
      await page.goto(url);
      await page.waitForFunction(isReady);
      assert.deepEqual(await missing(), [], 'ilk çizim');
      await page.evaluate(breakTexts);
      // The page's own list is not read before the reload: that would copy it and
      // pass even if nothing had been recorded at once (B-34).
      assert.deepEqual(missing.recorded(), wanted, 'yenilemeden önce, anında');
      await page.evaluate(() => document.fonts.ready.then(() => {}));
      await page.reload();
      await page.waitForFunction(isReady);
      assert.equal(await page.evaluate(() => window.VYWO_I18N.missing.size), 0, 'sayfanın kendi listesi boşalır');
      assert.deepEqual(await missing(), wanted, 'yenilemeden sonra');
      await page.close();
      await assert.rejects(missing(), 'okunamayan liste boş sayılmaz');
    });
    test(`B-34 anlık kayıt kapalıysa eksik çeviri yenilemede kaybolur ve denetim bunu görür (${name})`, async () => {
      const page = await browser.newPage();
      const missing = await watchTexts(page);
      await page.goto(url);
      await page.waitForFunction(isReady);
      await page.evaluate(() => { window.vywoMissing = () => {}; });
      await page.evaluate(breakTexts);
      assert.deepEqual(await page.evaluate(() => [...window.VYWO_I18N.missing]), wanted, 'sayfa eksikleri gördü');
      assert.throws(() => assert.deepEqual(missing.recorded(), wanted), 'yenilemeden önceki denetim düşer');
      await page.evaluate(() => document.fonts.ready.then(() => {}));
      await page.reload();
      await page.waitForFunction(isReady);
      const after = await missing();
      assert.throws(() => assert.deepEqual(after, wanted), 'yenilemeden sonraki denetim düşer');
      assert.deepEqual(after, [], 'kayıt kayboldu');
      await page.close();
    });
  }
});

/* English texts (B-32) ------------------------------------------------------------------ */

test('B-32 düzeltilen İngilizce metinler sözlükte ve HTML içinde', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const dir = path.join(__dirname, '../VYWO/06_UI_Design');
  const window = {};
  require('node:vm').runInNewContext(fs.readFileSync(path.join(dir, 'Locales/en.js'), 'utf8'), { window });
  const { text } = window.VYWO_LOCALES.en;
  const wanted = {
    'media.loginDone': 'Scan Again',
    'download.lastProfile': 'Last Used Profile',
    'download.batch': 'Add Multiple Links',
    'history.unfinished': 'Incomplete',
    'studio.exact': 'Frame-accurate',
    'studio.untouched': 'Your original file stays unchanged.',
    'studio.pick': 'Choose a file to trim or convert, or extract audio from it.',
    'job.detailsLater': 'Details load when this download starts',
  };
  for (const [key, value] of Object.entries(wanted)) assert.equal(text[key], value, key);
  assert.deepEqual({ ...text['history.summary'] }, { one: '{count} Recent Activity', other: '{count} Recent Activities' });
  const old = /I Signed In|signed in in|its turn comes|convert or extract its|Last used profile|Bulk Add|Unfinished|Exact frame|The original file does not change/;
  for (const file of ['Locales/en.js', 'Desktop_App.html', 'Browser_Extension.html']) assert.doesNotMatch(fs.readFileSync(path.join(dir, file), 'utf8'), old, file);
});

/* Menu and notifications ------------------------------------------------------------------ */

// Contrast of what is really drawn: the text or icon against the nearest filled background.
const contrast = (page, sel, against) => page.evaluate(([s, other]) => {
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgb = (v) => { c.clearRect(0, 0, 1, 1); c.fillStyle = v; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data]; };
  const lum = (x) => { const [r, g, b] = x.map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const el = document.querySelector(s);
  let ground = el;
  while (rgb(getComputedStyle(ground).backgroundColor)[3] < 255) ground = ground.parentElement;
  const [a, b] = [rgb(getComputedStyle(el)[other]), rgb(getComputedStyle(ground).backgroundColor)].map((x) => lum(x.slice(0, 3)));
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}, [sel, against]);
const rgbOf = (page, sel, prop) => page.evaluate(([s, p]) => getComputedStyle(document.querySelector(s))[p].match(/\d+/g).slice(0, 3).map(Number), [sel, prop]);
run('masaüstü, görünüm', [
  ...both('bildirim temaya uyar, okunur ve hiçbir düğmeyi örtmez', async (t, { theme }) => {
    const { page } = t;
    for (const width of [1280, 760]) {
      await page.setViewportSize({ width, height: 800 });
      await page.fill('#link', ALP);
      await ready(page);
      await page.click('#submit');
      await page.waitForSelector('.toast.ok');
      const ground = await rgbOf(page, '.toast', 'backgroundColor');
      t.eq(ground.every((v) => (theme === 'dark' ? v < 64 : v > 230)), true, `${width}: zemin ${ground}`);
      const [r, g, b] = await rgbOf(page, '.toast > .i', 'color');
      t.ok(g > r && g > b, `${width}: başarı ikonu yeşil`);
      for (const [sel, min] of [['.toast p', 4.5], ['.toast .btn', 4.5], ['.toast .icon-btn', 4.5], ['.toast > .i', 3]]) {
        const value = await contrast(page, sel, 'color');
        t.ok(value >= min, `${width}: ${sel} ${value.toFixed(2)}`);
      }
      // The page can be scrolled so far that nothing stays under the message.
      const covered = await page.evaluate(() => {
        const box = document.querySelector('.toasts').getBoundingClientRect();
        return [...document.querySelectorAll('.page:not([hidden]) :is(button, a, select, input:not([type=radio], [type=checkbox]))')].filter((e) => e.checkVisibility()).filter((e) => {
          e.scrollIntoView({ block: 'center' });
          const a = e.getBoundingClientRect();
          return a.left < box.right && a.right > box.left && a.top < box.bottom && a.bottom > box.top;
        }).map((e) => e.id || e.textContent.trim());
      });
      t.eq(covered, [], `${width}: örtülenler`);
      const r2 = await page.evaluate(() => { const a = document.querySelector('.toast').getBoundingClientRect(); return a.left >= 0 && a.right <= innerWidth && a.top >= 0 && a.bottom <= innerHeight; });
      t.ok(r2, `${width}: bildirim pencerede`);
      await page.click('.toast .icon-btn');
    }
  }),
  ...both('yan menüde seçili öğe ve klavye odağı ayrı ayrı görünür', async (t) => {
    const { page } = t;
    const look = () => page.evaluate(() => {
      const at = document.activeElement;
      const now = document.querySelector('.side a[aria-current]');
      const s = (e) => { const c = getComputedStyle(e); return { ring: c.outlineStyle === 'none' ? 0 : parseFloat(c.outlineWidth), ringColor: c.outlineColor, color: c.color, ground: c.backgroundColor }; };
      return { side: at.matches('.side a'), same: at === now, at: s(at), now: s(now) };
    });
    await page.focus('.side a');
    const seen = [];
    await page.keyboard.press('Shift+Tab');
    for (let i = 0; i < 10; i += 1) {
      await page.keyboard.press('Tab');
      const v = await look();
      if (!v.side) { if (seen.length) break; continue; }
      seen.push(v);
      t.ok(v.at.ring >= 2, `${i}: odak halkası`);
      t.ok(v.at.ringColor !== v.now.color, `${i}: halka seçili öğenin renginden ayrı`);
      if (!v.same) t.ok(v.at.ground !== v.now.ground && v.now.ring === 0, `${i}: seçili öğenin zemini ayrı, halkası yok`);
      const ratio = await contrast(page, '.side a:focus', 'outlineColor');
      t.ok(ratio >= 3, `${i}: halka kontrastı ${ratio.toFixed(2)}`);
    }
    t.ok(seen.length >= 6 && seen.some((v) => v.same) && seen.some((v) => !v.same), `Tab ile ${seen.length} menü öğesi`);
    t.eq(await page.locator('.side a[aria-current=page]').count(), 1, 'tek seçili öğe');
  }),
], { limit: 3 });
