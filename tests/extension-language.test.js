// Language of the extension prototype, keyboard focus (B-25) and long messages (B-26).
const { run } = require('./extension-lib');
const { painted } = require('./lib');

const SWITCH = { en: 'tr', tr: 'en' };
const setLanguage = (page, language) => page.evaluate((v) => window.vywoExt.ext.setPref({ language: v }), language);
const prefs = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('vywo-extension')));
const now = (page) => page.evaluate(() => [document.documentElement.lang, document.querySelector('.x-tabs [data-id=downloads] span').textContent, document.querySelector('.sh-views a').textContent]);
const EN = ['en', 'Downloads', 'Extension Popup'];
const TR = ['tr', 'İndirmeler', 'Eklenti penceresi'];
const COMBOS = ['en', 'tr'].flatMap((lang) => ['light', 'dark'].map((theme) => ({ lang, theme })));
const both = (name, fn, more = {}) => COMBOS.map((c) => ({ name: `${name} (${c.lang}, ${c.theme})`, ...c, ...more, fn: (t) => fn(t, c) }));
const each = (name, fn, more = {}) => ['en', 'tr'].map((lang) => ({ name: `${name} (${lang})`, lang, ...more, fn: (t) => fn(t, { lang }) }));

run('eklenti dili, tercih', [
  { name: 'ilk açılış İngilizcedir, sistem Türkçe olsa da', lang: null, options: { locale: 'tr-TR' }, fn: async (t) => t.eq(await now(t.page), EN, 'görünen dil') },
  { name: 'ayarlardan seçilir, kaydedilir, yenilenince kalır', lang: null, fn: async (t) => {
    const { page } = t;
    await page.click('[data-a=settings]');
    await page.focus('.popup [data-c=language]');
    await page.selectOption('.popup [data-c=language]', 'tr');
    t.eq(await t.focus(), 'language', 'odak dil ayarında kalır');
    t.eq(await t.text('.x-head h2'), 'Ayarlar', 'açık ekran değişmez');
    t.eq((await prefs(page)).language, 'tr', 'kayıt');
    await page.reload();
    await page.waitForFunction(() => window.vywoExt);
    t.eq(await now(page), TR, 'yenilenince');
    t.eq(await page.title(), 'VYWO tarayıcı eklentisi, prototip', 'sayfa adı');
  } },
  ...[['tr-TR', TR], ['en-GB', EN], ['fr-FR', EN]].map(([locale, wanted]) => ({
    name: `sistem varsayılanı ${locale} için ${wanted[0]}`, lang: 'system', options: { locale }, fn: async (t) => {
      t.eq(await now(t.page), wanted, 'görünen dil');
      t.eq(await t.page.inputValue('#sh-language'), 'system', 'ayar');
      await t.page.selectOption('#sh-language', SWITCH[wanted[0]]);
      await t.page.reload();
      await t.page.waitForFunction(() => window.vywoExt);
      t.eq((await now(t.page))[0], SWITCH[wanted[0]], 'açık seçim');
    },
  })),
  { name: 'ayarlar sıfırlanınca dil kalır, diğerleri döner', lang: 'tr', fn: async (t) => {
    const { page } = t;
    await page.evaluate(() => window.vywoExt.ext.setPref({ corner: 'bl', quick: false }));
    await page.click('[data-a=settings]');
    await page.click('[data-a=reset]');
    await page.click('[data-a=reset-yes]');
    const p = await prefs(page);
    t.eq([p.language, p.corner, p.quick], ['tr', 'tr', true], 'tercihler');
  } },
  { name: 'depolama kapalıyken dil yine değişir', lang: null, fn: async (t) => {
    const { page } = t;
    await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get: () => { throw new DOMException('blocked', 'SecurityError'); } }));
    await page.reload();
    await page.waitForFunction(() => window.vywoExt);
    t.eq(await now(page), EN, 'ilk dil');
    await page.selectOption('#sh-language', 'tr');
    t.eq(await now(page), TR, 'seçilen dil');
  } },
]);

run('eklenti dili, akış', [
  ...both('adlarla medya seç, indir, duraklat, sürdür', async (t, { lang }) => {
    const { page } = t;
    const L = { en: ['Quick Download', 'Added to queue.', 'Downloads', 'Pause', 'Resume'], tr: ['Hızlı indir', 'Kuyruğa eklendi.', 'İndirmeler', 'Duraklat', 'Sürdür'] }[lang];
    const popup = page.locator('.popup');
    await popup.getByRole('button', { name: L[0] }).click();
    t.eq(await t.text('.note .text'), L[1], 'mesaj');
    await popup.getByRole('tab', { name: new RegExp(L[2]) }).click();
    await popup.getByRole('button', { name: `${L[3]}: ${{ en: 'A Morning in the Alps', tr: 'Alpler’de bir sabah' }[lang]}` }).click();
    await popup.getByRole('button', { name: `${L[4]}: ${{ en: 'A Morning in the Alps', tr: 'Alpler’de bir sabah' }[lang]}` }).click();
    t.eq((await t.jobs())[0][3], 'downloading', 'iş sürer');
  }),
  ...both('bağlantısız istekler dil değişince sırayla kalır ve gönderilir', async (t, { lang }) => {
    const { page } = t;
    const boxes = () => page.evaluate(() => window.vywoExt.ext.outbox.map((e) => [e.id, e.job.key, e.job.fmt, e.job.q, e.state]));
    await page.evaluate(() => { const { ext } = window.vywoExt; ext.setWorld({ bridge: false }); for (const key of ['kahve', 'alps', 'podcast']) ext.request('popup', [key]); });
    const before = await boxes();
    const wait = {
      en: 'Could not connect. 3 requests will be sent when the connection is back.',
      tr: 'Bağlantı kurulamadı. 3 istek, bağlantı kurulunca gönderilir.',
    };
    t.eq(await t.text('.note .text'), wait[lang], 'mesaj');
    for (const next of [SWITCH[lang], lang]) {
      await setLanguage(page, next);
      t.eq(await boxes(), before, 'bekleyenler');
      t.eq(await t.text('.note .text'), wait[next], 'açık mesaj yeni dilde');
    }
    await page.evaluate(() => window.vywoExt.ext.setWorld({ bridge: true }));
    await t.until(() => window.vywoExt.engine.jobs.length === 3);
    t.eq((await t.jobs()).map((j) => j[0]), ['kahve', 'alps', 'podcast'], 'sıra');
    t.eq(await t.text('.note .text'), { en: 'Reconnected. 3 requests were added to the queue.', tr: 'Yeniden bağlandı. 3 istek kuyruğa aktarıldı.' }[lang], 'sonuç');
  }, { at: 'popup/02' }),
  ...each('süren indirme ve seçimler korunur', async (t, { lang }) => {
    const { page } = t;
    await page.evaluate(() => { const { ext } = window.vywoExt; ext.choose('alps', { fmt: 'webm' }); ext.choose('alps', { q: 720 }); });
    const state = () => page.evaluate(() => { const { ext, engine } = window.vywoExt; return [ext.plan('alps'), engine.jobs.map((j) => [j.id, j.state]), ext.popup.tab, document.querySelector('.popup select[data-c=q]').value]; });
    await t.speed(0.05);
    const before = await state();
    const got = () => page.evaluate(() => window.vywoExt.engine.jobs[0].got);
    const start = await got();
    for (const next of [SWITCH[lang], lang]) { await setLanguage(page, next); t.eq(await state(), before, `${next} dilinde`); }
    await t.speed(1);
    await page.waitForFunction((g) => window.vywoExt.engine.jobs[0].got > g, start);
    t.ok((await got()) > start, 'indirme ilerler');
  }, { at: 'popup/08' }),
  ...each('video sayfası, menü ve oynatıcı', async (t, { lang }) => {
    const { page } = t;
    await page.click('.controls [data-w=play]');
    await page.waitForFunction(() => window.vywoExt.ext.player.at > 0.5);
    await page.click('.ov-btn');
    await page.focus('.ov-panel [data-o=audio]');
    const at = await page.evaluate(() => window.vywoExt.ext.player.at);
    const next = SWITCH[lang];
    await setLanguage(page, next);
    t.eq([await page.getAttribute('.controls [data-w=play]', 'aria-label'), await t.text('.ov-panel [data-o=audio]'), await page.getAttribute('.web-ext', 'aria-label')],
      { en: ['Pause', 'Audio Only', 'VYWO extension'], tr: ['Duraklat', 'Yalnızca ses', 'VYWO eklentisi'] }[next], 'adlar');
    t.ok(await page.evaluate((a) => window.vywoExt.ext.player.at >= a && window.vywoExt.ext.player.playing, at), 'oynatma konumu korunur');
    t.eq(await t.focus(), 'audio', 'odak');
    await page.keyboard.press('Escape');
    t.eq(await t.count('.ov-panel'), 0, 'Escape menüyü kapatır');
  }, { at: 'overlay/01' }),
  { name: 'senaryolar ve önizleme denetimleri iki dilde', lang: 'en', at: 'desktop/09', fn: async (t) => {
    const { page } = t;
    const names = () => page.locator('#sc option').allTextContents();
    const en = await names();
    t.eq([en.length, en[0], en[23]], [24, '01 · Single media detected', '24 · Reconnected successfully'], 'İngilizce');
    t.has(await t.text('.desk'), 'Downloads do not continue while the app is closed.', 'masaüstü');
    await page.selectOption('#sh-language', 'tr');
    const tr = await names();
    t.eq([tr[0], tr[23], tr.filter((n, i) => n === en[i]).length], ['01 · Tek medya algılandı', '24 · Yeniden bağlantı başarılı', 0], 'Türkçe');
    t.has(await t.text('.desk'), 'Uygulama kapalıyken indirmeler ilerlemez.', 'masaüstü');
    t.eq(await page.inputValue('#sc'), '8', 'seçili senaryo');
  } },
  { name: '100 dil değişikliği olay dinleyicisi eklemez', lang: 'en', at: 'overlay/08', fn: async (t) => {
    const { page } = t;
    await page.click('[data-w=popup]');
    const count = await page.evaluate(() => {
      const old = EventTarget.prototype.addEventListener;
      let added = 0;
      EventTarget.prototype.addEventListener = function add(...args) { added += 1; return old.apply(this, args); };
      for (let i = 0; i < 100; i += 1) window.vywoExt.ext.setPref({ language: i % 2 ? 'en' : 'tr' });
      EventTarget.prototype.addEventListener = old;
      return added;
    });
    t.eq(count, 0, 'eklenen dinleyici');
  } },
]);

// Where the focus is, without anything that depends on the language.
const place = (page) => page.evaluate(() => {
  const e = document.activeElement;
  const { a = '', o = '', c = '', id = '', w = '' } = e.dataset;
  return [e.tagName, a, o, c, id, w, e.type === 'radio' ? '' : e.value || '', e.closest('.popup') ? 'popup' : e.closest('.ov') ? 'overlay' : 'page'];
});
const schemes = async (t, theme, check) => {
  for (const scheme of [theme === 'dark' ? 'light' : 'dark', theme]) {
    await t.page.emulateMedia({ colorScheme: scheme });
    await t.page.waitForFunction((s) => document.documentElement.dataset.shell === s, scheme);
    t.ok(await t.page.evaluate((s) => [...document.querySelectorAll('#stage [data-theme]')].every((e) => e.dataset.theme === s), scheme), `tema ${scheme} her yerde`);
    await check(`tema ${scheme}`);
  }
};
const languages = async (t, lang, check) => {
  for (const next of [SWITCH[lang], lang]) { await setLanguage(t.page, next); await check(`dil ${next}`); }
};
run('eklenti, B-25', [
  ...both('B-25 klavyeyle tema değişince odak tema seçiminde kalır', async (t, { theme }) => {
    const { page } = t;
    await page.click('[data-a=settings]');
    await page.focus('.popup [data-c=theme][value=system]');
    for (const [key, value] of [['ArrowRight', 'light'], ['ArrowRight', 'dark'], ['ArrowLeft', 'light'], ['ArrowLeft', 'system']]) {
      await page.keyboard.press(key);
      t.eq(await page.evaluate(() => [document.activeElement.dataset.c, document.activeElement.value, document.activeElement.checked]), ['theme', value, true], `${key} sonrası odak`);
      t.eq(await page.evaluate(() => document.querySelector('.popup').dataset.theme), value === 'system' ? theme : value, 'tema uygulanır');
    }
    await page.keyboard.press('Tab');
    t.eq(await t.focus(), 'language', 'Tab sıradaki ayara geçer');
    await page.keyboard.press('Shift+Tab');
    t.eq(await t.focus(), 'theme', 'Shift+Tab geri döner');
  }),
  ...both('B-25 tema ve dil değişince popup odağı kalır', async (t, { lang, theme }) => {
    const { page } = t;
    for (const sel of ['[data-a=get]', '[role=tab][aria-selected=true]', '[data-a=settings]', '[data-c=fmt]:checked', 'select[data-c=q]']) {
      await page.locator(`.popup ${sel}`).first().focus();
      const before = await place(page);
      const check = async (when) => t.eq(await place(page), before, `${sel}, ${when}`);
      await schemes(t, theme, check);
      await languages(t, lang, check);
    }
  }),
  ...both('B-25 sayfadaki popup ve video menüsü açık kalır', async (t, { lang, theme }) => {
    const { page } = t;
    await page.click('[data-w=popup]');
    await page.focus('.popup [data-a=settings]');
    let before = await place(page);
    let check = async (when) => t.eq([await page.isVisible('.web-popup'), ...(await place(page))], [true, ...before], `popup, ${when}`);
    await schemes(t, theme, check);
    await languages(t, lang, check);
    await page.keyboard.press('Escape');
    t.eq([await page.isVisible('.web-popup'), await t.focus()], [false, 'popup'], 'Escape popup penceresini kapatır, odak simgeye döner');
    await page.focus('.ov-btn');
    before = await place(page);
    check = async (when) => t.eq(await place(page), before, `video düğmesi, ${when}`);
    await schemes(t, theme, check);
    await page.keyboard.press('Enter');
    await page.focus('.ov-panel [data-o=get]');
    before = await place(page);
    check = async (when) => t.eq([await t.count('.ov-panel'), ...(await place(page))], [1, ...before], `menü, ${when}`);
    await schemes(t, theme, check);
    await languages(t, lang, check);
    await page.keyboard.press('Escape');
    t.eq([await t.count('.ov-panel'), await t.focus()], [0, 'toggle'], 'Escape menüyü kapatır');
  }, { at: 'overlay/01' }),
  { name: 'B-25 iki tema yan yanayken tema ve dil değişikliği odağı korur', at: 'popup/01', lang: 'en', fn: async (t) => {
    const { page } = t;
    await page.check('#sh-compare');
    await page.locator('.popup').nth(1).locator('[data-a=get]').focus();
    const which = () => page.evaluate(() => document.activeElement.closest('.popup')?.dataset.theme);
    for (const theme of ['light', 'dark', 'system']) { await page.evaluate((v) => window.vywoExt.ext.setPref({ theme: v }), theme); t.eq([await which(), await t.focus()], ['dark', 'get'], theme); }
    await setLanguage(page, 'tr');
    t.eq([await which(), await t.focus()], ['dark', 'get'], 'dil');
    t.eq(await page.locator('.slot-name').allTextContents(), ['Açık tema', 'Koyu tema'], 'adlar');
  } },
]);

/* Long messages (B-26). The first group shows messages the program really makes.
   The second one is a stress test with made-up text that is far longer. */
const box = (page) => page.evaluate(() => {
  const r = (sel) => { const e = document.querySelector(`.popup ${sel}`); if (!e) return null; const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); };
  const p = document.querySelector('.popup');
  const text = p.querySelector('.x-note .text');
  const covered = [...p.querySelectorAll('.x-foot .btn, .x-note button, .x-banner .btn')].filter((e) => {
    e.scrollIntoView({ block: 'nearest' });
    const b = e.getBoundingClientRect();
    return !e.contains(document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2));
  }).map((e) => e.textContent.trim() || e.getAttribute('aria-label'));
  return {
    popup: r(':scope') || (() => { const b = p.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); })(),
    foot: r('.x-foot .btn'), covered, height: p.offsetHeight, inner: p.scrollHeight - p.clientHeight,
    scrolls: Boolean(text) && text.scrollHeight > text.clientHeight + 1, focusable: text?.tabIndex === 0, size: text && getComputedStyle(text).fontSize,
  };
});
const verify = (t, before, after, name) => {
  t.ok(after.height <= 600, `${name}: pencere ${after.height} px`);
  t.ok(after.inner <= 0, `${name}: pencerenin içi ${after.inner} px taşıyor`);
  t.eq(after.covered, [], `${name}: örtülen düğmeler`);
  t.eq(after.size, '13px', `${name}: yazı boyutu`);
  if (before.foot && after.foot) {
    t.eq(after.foot, before.foot, `${name}: ana düğmenin yeri`);
    t.ok(after.foot[3] <= after.popup[3], `${name}: ana düğme pencerenin içinde`);
  }
  t.eq(after.focusable, after.scrolls, `${name}: yalnızca kaydırılan metin odak alır`);
};
const SIZES = [['380', '1'], ['320', '1'], ['380', '1.5'], ['320', '1.5']];
const REAL = [
  ['bekleyen istekler', 'popup/22', () => { const { ext } = window.vywoExt; ext.setWorld({ bridge: false }); ext.request('popup', ext.allowed(), { force: true }); }],
  ['kapalı uygulama', 'popup/01', () => { const { ext } = window.vywoExt; ext.setWorld({ app: false }); ext.request('popup', ['alps']); }],
  ['uyumsuz sürüm', 'popup/02', () => { const { ext } = window.vywoExt; ext.setWorld({ protocol: false }); ext.request('popup', ['alps', 'kahve']); }],
  ['aktarılamayan', 'popup/22', () => { const { ext } = window.vywoExt; ext.setWorld({ intake: false }); ext.request('popup', ext.allowed()); }],
  ['uzun başlık iptali', 'popup/19', () => { const { ext, engine } = window.vywoExt; ext.request('popup', ['uzun']); ext.cancel(engine.jobs[0].id); }],
  ['toplu ekleme, bir bölümü kuyrukta', 'popup/22', () => { const { ext } = window.vywoExt; ext.request('popup', ['alps'], { force: true }); ext.selectAll(true); ext.request('popup', ext.allowed(), { force: true }); }],
];
run('eklenti, B-26', [
  ...both('B-26 gerçek mesajlar düğmeleri yerinden oynatmaz', async (t) => {
    const { page } = t;
    await page.setViewportSize({ width: 1280, height: 1300 });
    for (const [name, at, make] of REAL) {
      for (const [width, scale] of SIZES) {
        await page.evaluate((a) => { location.hash = `#${a}`; }, 'popup/10');
        await page.evaluate((a) => { location.hash = `#${a}`; }, at);
        await page.waitForFunction((n) => window.vywoExt.shell.scenario === n, Number(at.slice(-2)) - 1);
        await t.speed(0.001);
        await page.click(`#sh-width label:has([value="${width}"])`);
        await page.click(`#sh-scale label:has([value="${scale}"])`);
        await painted(page);
        // The connection banner is part of the state, not of the message.
        await page.evaluate(make);
        const label = `${name}, ${width} px, ${scale}`;
        t.ok(await t.count('.note .text'), `${label}: mesaj var`);
        const after = await box(page);
        await page.evaluate(() => { const { ext } = window.vywoExt; ext.popup.note = null; ext.changed(); });
        verify(t, await box(page), after, label);
        // Only a title of 160 characters may need scrolling.
        t.ok(!after.scrolls || at === 'popup/19', `${label}: gerçek mesaj kaydırmadan okunur`);
      }
    }
  }),
  ...both('B-26 yapay uzun mesaj kendi alanında kayar, klavye ve fareyle okunur', async (t) => {
    const { page } = t;
    await page.setViewportSize({ width: 1280, height: 1300 });
    for (const [width, scale] of SIZES) {
      await page.click(`#sh-width label:has([value="${width}"])`);
      await page.click(`#sh-scale label:has([value="${scale}"])`);
      for (const at of ['01', '02', '19']) {
        await page.selectOption('#sc', String(Number(at) - 1));
        await page.click(`#sh-width label:has([value="${width}"])`);
        const before = await box(page);
        for (const length of [120, 300, 360, 1200]) {
          for (const text of ['uzun ileti '.repeat(length / 11), 'x'.repeat(length)]) {
            await page.evaluate((s) => { const { ext } = window.vywoExt; ext.popup.note = { tone: 'bad', text: s, actions: ['drop'] }; ext.changed(); }, text);
            verify(t, before, await box(page), `senaryo ${at}, ${width} px, ${scale}, ${length} karakter`);
          }
        }
        // Keyboard: Tab reaches the text, End shows its last line.
        await page.focus('.note .text');
        await page.keyboard.press('End');
        await page.waitForFunction(() => { const e = document.querySelector('.note .text'); return e.scrollTop + e.clientHeight >= e.scrollHeight - 1; });
        await page.evaluate(() => (document.querySelector('.note .text').scrollTop = 0));
        await page.hover('.note .text');
        await page.mouse.wheel(0, 4000);
        await page.waitForFunction(() => document.querySelector('.note .text').scrollTop > 0);
        await page.keyboard.press('Tab');
        t.eq(await t.focus(), 'drop', 'metinden sonra mesajın düğmesi');
        await page.evaluate(() => { const { ext } = window.vywoExt; ext.popup.note = null; ext.changed(); });
      }
    }
  }),
  ...each('B-26 okunurken dil değişince odak metinde kalır, uzun soru düğmeleri örtmez', async (t, { lang }) => {
    const { page } = t;
    await page.evaluate(() => { const { ext } = window.vywoExt; ext.popup.note = { tone: 'bad', text: [{ key: 'overlay.heldText' }, 'x '.repeat(400)], actions: [] }; ext.changed(); });
    await page.focus('.note .text');
    await setLanguage(page, SWITCH[lang]);
    t.ok(await page.evaluate(() => document.activeElement.matches('.note .text')), 'odak metinde');
    t.eq(await page.getAttribute('.note .text', 'aria-label'), { en: 'Message text', tr: 'Mesaj metni' }[SWITCH[lang]], 'alan adı');
    await page.evaluate(() => { const { ext } = window.vywoExt; ext.popup.note = null; ext.popup.ask = { kind: 'again', wants: [1, 2], fresh: [1], text: 'x '.repeat(600) }; ext.changed(); });
    const after = await box(page);
    t.eq([after.covered, after.inner <= 0, after.height <= 600], [[], true, true], 'uzun soru');
    t.eq(await page.locator('.ask .btn').evaluateAll((all) => all.every((e) => e.getBoundingClientRect().bottom <= document.querySelector('.popup').getBoundingClientRect().bottom)), true, 'soru düğmeleri pencerede');
  }, { at: 'popup/02' }),
  ...each('video butonundaki mesajlar kesilmez', async (t) => {
    const { page } = t;
    const keys = ['jobs.added', 'jobs.already', 'jobs.retrying', 'outbox.refused', 'connection.failedLost', 'connection.failedClosed', 'connection.failedMismatch', 'connection.connectingShort', 'desk.opened'];
    const messages = [...keys.map((key) => ({ key })), { key: 'desk.screenOpened', params: { screen: { key: 'navigation.home' } } }, { key: 'outbox.sent', params: { count: 12 } }];
    for (const text of messages) {
      const cut = await page.evaluate((m) => { const { ext } = window.vywoExt; ext.overlay = { mode: 'ok', ask: null, text: m }; ext.changed(); const e = document.querySelector('.ov-text'); e.style.transition = 'none'; return [e.textContent, e.scrollWidth - e.clientWidth]; }, text);
      t.ok(cut[1] <= 0, `kesilen metin: ${cut[0]} (${cut[1]} px)`);
    }
  }, { at: 'overlay/01', options: { reducedMotion: 'reduce' } }),
]);
