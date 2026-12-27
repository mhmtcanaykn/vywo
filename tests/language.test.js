// Language of the desktop prototype: choice, storage, and what a change must not touch.
const { run, ready, settle, HTML, ALP } = require('./lib');

const SWITCH = { en: 'tr', tr: 'en' };
const setMode = (page, mode) => page.evaluate((m) => window.VYWO_I18N.setMode(m), mode);
const saved = (page) => page.evaluate(() => localStorage.getItem('vywo-language'));
const choose = async (page, value) => { await page.focus('#set-language'); await page.selectOption('#set-language', value); };
const now = (page) => page.evaluate(() => [document.documentElement.lang, document.querySelector('.side a[href="#indirmeler"] .lbl').textContent]);
const EN = ['en', 'Downloads'];
const TR = ['tr', 'İndirmeler'];

run('dil, tercih', [
  { name: 'ilk açılış İngilizcedir, sistem Türkçe olsa da', lang: null, options: { locale: 'tr-TR' }, fn: async (t) => {
    t.eq(await now(t.page), EN, 'görünen dil');
    t.eq(await saved(t.page), null, 'seçim yapılmadan kayıt yok');
    await t.page.click('.side a[href="#ayarlar"]');
    t.eq(await t.page.inputValue('#set-language'), 'en', 'ayar');
    t.eq(await t.page.locator('#set-language option').allTextContents(), ['English', 'Türkçe', 'System default'], 'seçenekler');
  } },
  { name: 'Türkçe seçilir, kaydedilir ve yenilenince kalır', lang: null, route: 'ayarlar', options: { locale: 'en-US' }, fn: async (t) => {
    await choose(t.page, 'tr');
    t.eq(await now(t.page), TR, 'görünen dil');
    t.eq(await t.page.locator('#set-language option').allTextContents(), ['English', 'Türkçe', 'Sistem varsayılanı'], 'seçenekler');
    t.eq(await t.focus(), 'set-language', 'odak ayarda kalır');
    await t.page.reload();
    await t.page.waitForFunction(() => window.vywo);
    t.eq([await saved(t.page), ...(await now(t.page))], ['tr', ...TR], 'yenilenince');
    await choose(t.page, 'en');
    await t.page.reload();
    await t.page.waitForFunction(() => window.vywo);
    t.eq(await now(t.page), EN, 'İngilizceye dönünce');
  } },
  ...[['tr-TR', TR], ['en-GB', EN], ['de-DE', EN]].map(([locale, wanted]) => ({
    name: `sistem varsayılanı ${locale} için ${wanted[0]}`, lang: 'system', route: 'ayarlar', options: { locale }, fn: async (t) => {
      t.eq(await now(t.page), wanted, 'görünen dil');
      t.eq(await t.page.inputValue('#set-language'), 'system', 'ayar');
      await choose(t.page, SWITCH[wanted[0]]); // an explicit choice wins over the system
      await t.page.reload();
      await t.page.waitForFunction(() => window.vywo);
      t.eq((await now(t.page))[0], SWITCH[wanted[0]], 'açık seçim');
    },
  })),
  { name: 'bozuk kayıt İngilizce açılır', lang: 'xx-<b>', fn: async (t) => t.eq(await now(t.page), EN, 'görünen dil') },
  { name: 'depolama kapalıyken dil yine değişir', lang: null, fn: async (t) => {
    const { page } = t;
    await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get: () => { throw new DOMException('blocked', 'SecurityError'); } }));
    await page.reload();
    await page.waitForFunction(() => window.vywo);
    t.eq(await now(page), EN, 'ilk dil');
    await page.click('.side a[href="#ayarlar"]');
    await choose(page, 'tr');
    t.eq(await now(page), TR, 'seçilen dil');
  } },
]);

const COMBOS = ['en', 'tr'].flatMap((lang) => ['light', 'dark'].map((theme) => ({ lang, theme })));
const both = (name, fn, more = {}) => COMBOS.map((c) => ({ name: `${name} (${c.lang}, ${c.theme})`, ...c, ...more, fn: (t) => fn(t, c) }));
const each = (name, fn, more = {}) => ['en', 'tr'].map((lang) => ({ name: `${name} (${lang})`, lang, ...more, fn: (t) => fn(t, { lang }) }));

const NAMES = {
  en: { minimize: 'Minimize', paste: 'Paste Link', pause: /^Pause: /, cancel: /^Cancel: /, play: 'Play', from: 'Clip start', search: 'Search library' },
  tr: { minimize: 'Simge durumuna küçült', paste: 'Yapıştır', pause: /^Duraklat: /, cancel: /^İptal et: /, play: 'Oynat', from: 'Kesit başlangıcı', search: 'Kütüphanede ara' },
};
run('dil, akış', [
  // The same steps as a user, found by accessible names of the language.
  ...both('bağlantı ekle, duraklat, sürdür', async (t, { lang }) => {
    const { page } = t;
    const L = { en: ['Media link', 'Add to Queue', 'Downloads', 'Resume'], tr: ['Medya bağlantısı', 'Kuyruğa ekle', 'İndirmeler', 'Sürdür'] }[lang];
    await page.getByRole('textbox', { name: L[0] }).fill(ALP);
    await ready(page);
    await page.getByRole('button', { name: L[1], exact: true }).click();
    await page.getByRole('link', { name: L[2] }).first().click();
    await settle(page, 'indirmeler');
    const card = page.locator('[data-group=running] li').first();
    await card.getByRole('button', { name: NAMES[lang].pause }).click();
    await card.getByRole('button', { name: new RegExp(`^${L[3]}: `) }).click();
    await card.getByRole('button', { name: NAMES[lang].pause }).waitFor();
  }),
  ...each('simge düğmelerinin erişilebilir adları', async (t, { lang }) => {
    const { page } = t;
    const n = NAMES[lang];
    const there = async (where, role, name) => t.ok(await where.getByRole(role, { name }).count(), `${role} "${name}" yok`);
    await there(page, 'button', n.minimize);
    await there(page, 'button', n.paste);
    await page.click('.side a[href="#indirmeler"]');
    await there(page.locator('#page-indirmeler'), 'button', n.cancel);
    await page.click('.side a[href="#kutuphane"]');
    await there(page, 'searchbox', n.search);
    await page.click('.side a[href="#studio"]');
    await there(page, 'button', n.play);
    await there(page, 'slider', n.from);
  }),
  ...each('sayılar ve tarihler', async (t, { lang }) => {
    const { page } = t;
    const [percent, size] = { en: [/^\d+%$/, /^\d+(\.\d+)? [MG]B \/ \d+(\.\d+)? [MG]B$/], tr: [/^%\d+$/, /^\d+(,\d+)? [MG]B \/ \d+(,\d+)? [MG]B$/] }[lang];
    await page.click('.side a[href="#indirmeler"]');
    const card = page.locator('[data-group=running] li').nth(1);
    t.ok(percent.test(await card.locator('.pct').innerText()), 'yüzde');
    t.ok(size.test(await card.locator('.facts .mono').first().innerText()), `boyut ${await card.locator('.facts .mono').first().innerText()}`);
    await page.click('.side a[href="#gecmis"]');
    t.eq(await page.locator('.day').first().innerText(), { en: 'Today', tr: 'Bugün' }[lang], 'gün');
    t.ok({ en: /\d:\d\d.(AM|PM)$/, tr: /^\d\d:\d\d$/ }[lang].test(await page.locator('td.mono').first().innerText()), 'saat');
  }),
]);

run('dil, korunan durum', [
  ...both('yazılan bağlantı, seçimler, imleç ve odak', async (t, { lang, theme }) => {
    const { page } = t;
    await page.fill('#link', ALP);
    await ready(page);
    await page.click('#fmt label:has([value=mp4])');
    await page.click('#quality label:has([value="720"])');
    await page.click('.more summary');
    await page.fill('#clip-a', '00:01.5');
    await page.fill('#clip-b', '1:');
    await page.click('label:has(#opt-subs)');
    const state = () => page.evaluate(() => ({
      link: document.querySelector('#link').value, step: document.querySelector('#composer').dataset.now,
      picks: [...document.querySelectorAll('#composer input[type=radio]:checked')].map((e) => e.value),
      clip: [document.querySelector('#clip-a').value, document.querySelector('#clip-b').value, document.querySelector('#clip-b').getAttribute('aria-invalid')],
      subs: document.querySelector('#opt-subs').checked, more: document.querySelector('.more').open, hash: location.hash, theme: document.documentElement.dataset.theme,
      focus: document.activeElement.id, caret: [document.activeElement.selectionStart, document.activeElement.selectionEnd],
    }));
    await page.evaluate(() => { const e = document.querySelector('#link'); e.focus(); e.setSelectionRange(3, 9); });
    const before = await state();
    t.eq([before.picks.includes('720'), before.theme, before.caret], [true, theme, [3, 9]], 'başlangıç');
    const error = { en: 'Enter the time as mm:ss. Example: 01:45', tr: 'Süreyi dk:sn olarak yaz. Örnek: 01:45' };
    t.eq(await t.text('#clip-msg'), error[lang], 'hata');
    for (const next of [SWITCH[lang], lang]) {
      await setMode(page, next);
      t.eq(await state(), before, `${next} diline geçince`);
      t.eq(await t.text('#clip-msg'), error[next], 'açık hata yeni dilde');
    }
    await page.focus('#quality :checked');
    await setMode(page, SWITCH[lang]);
    t.eq(await page.evaluate(() => [document.activeElement.name, document.activeElement.value]), ['quality', '720'], 'yeniden çizilen kalitede odak');
  }),
  ...both('süren indirme, sıra ve odak', async (t, { lang }) => {
    const { page } = t;
    await page.click('.side a[href="#indirmeler"]');
    const jobs = () => page.evaluate(() => window.vywo.engine.jobs.map((j) => [j.id, j.title, j.fmt, j.q, j.state]));
    const got = () => page.evaluate(() => window.vywo.engine.inState('downloading').map((j) => j.got));
    await t.speed(0.05);
    const before = [await jobs(), await got()];
    await page.focus('[data-group=running] [data-act=pause]');
    const names = { en: ['Active', 'Pause'], tr: ['Aktif', 'Duraklat'] };
    for (const next of [SWITCH[lang], lang]) {
      await setMode(page, next);
      t.eq(await jobs(), before[0], 'işler ve sıraları');
      t.eq([(await page.locator('[data-group=running] h2').first().innerText()).split(/\s/)[0], await page.locator('[data-group=running] .label').first().innerText()], names[next], 'metinler');
      t.eq(await t.focus(), 'pause', 'odak aynı düğmede');
    }
    await t.speed(1);
    await page.waitForFunction((b) => window.vywo.engine.jobs.some((j) => j.state === 'downloading' && j.got > b), before[1][0]);
    await page.keyboard.press('Enter');
    t.eq((await jobs())[0][4], 'paused', 'düğme çalışır');
  }),
  ...each('Studio oynarken dil değişir', async (t, { lang }) => {
    const { page } = t;
    await page.click('.side a[href="#studio"]');
    await page.fill('#st-a', '00:10.5');
    await page.press('#st-a', 'Tab');
    const form = () => page.evaluate(() => ['#st-a', '#st-b', '[name=st-tool]:checked', '[name=st-mode]:checked'].map((s) => document.querySelector(s).value));
    await page.click('#st-play');
    const before = await form();
    const play = { en: 'Pause', tr: 'Duraklat' };
    for (const next of [SWITCH[lang], lang]) {
      await setMode(page, next);
      t.eq(await form(), before, 'kesit ve araç');
      t.eq(await page.getAttribute('#st-play', 'aria-label'), play[next], 'oynatma sürer');
      t.eq(await t.focus(), 'st-play', 'odak');
    }
    t.ok((await page.inputValue('#st-name')).includes({ en: 'clip', tr: 'kesit' }[lang]), 'önerilen ad dile uyar');
    await page.fill('#st-name', 'Benim adım');
    await setMode(page, SWITCH[lang]);
    t.eq(await page.inputValue('#st-name'), 'Benim adım', 'elle yazılan ad kalır');
  }),
  ...each('açık bildirim, soru, günlük ve bağlantı hatası', async (t, { lang }) => {
    const { page } = t;
    const other = SWITCH[lang];
    await page.fill('#link', 'x');
    await page.press('#link', 'Enter');
    const invalid = { en: 'This is not a web link. The address must start with http:// or https://.', tr: 'Bu bir web bağlantısı değil. Adres http:// veya https:// ile başlamalı.' };
    t.eq(await t.text('#link-msg'), invalid[lang], 'hata');
    await setMode(page, other);
    t.eq(await t.text('#link-msg'), invalid[other], 'hata yeni dilde');
    await setMode(page, lang);
    await page.click('.side a[href="#indirmeler"]');
    await page.click('#clear-waiting');
    const toast = { en: ['Queue cleared.', 'Undo'], tr: ['Sıra temizlendi.', 'Geri al'] };
    const read = async () => [await t.text('.toast p'), await t.text('.toast .btn')];
    t.eq(await read(), toast[lang], 'bildirim');
    await setMode(page, other);
    t.eq(await read(), toast[other], 'bildirim yeni dilde');
    await page.click('.toast .btn');
    t.ok(await page.evaluate(() => window.vywo.engine.inState('waiting').length), 'geri alma çalışır');
    await page.click('[data-win=close]');
    const quit = { en: 'Minimize to Tray', tr: 'Tepsiye küçült' };
    await setMode(page, lang);
    t.eq(await t.text('#ask-f [value=tray]'), quit[lang], 'soru yeni dilde');
    t.ok(await page.evaluate(() => document.querySelector('#ask').contains(document.activeElement)), 'odak soruda');
    await page.keyboard.press('Escape');
    t.ok(!(await page.isVisible('#ask')), 'Escape kapatır');
    await page.click('.side a[href="#ayarlar"]');
    await page.click('#log-open');
    const log = { en: 'Local bridge is open', tr: 'Yerel köprü açık' };
    for (const next of [other, lang]) {
      await setMode(page, next);
      t.has(await page.textContent('#log-text'), log[next], 'günlük');
    }
  }),
  ...each('başarısız inceleme ekranı', async (t, { lang }) => {
    const { page } = t;
    await page.fill('#link', 'https://example.org/iletisim');
    await page.waitForSelector('#composer[data-now=failed]');
    const title = { en: 'No Downloadable Media Found on This Page', tr: 'Bu sayfada indirilebilir medya bulunamadı' };
    await page.focus('#check-again');
    await setMode(page, SWITCH[lang]);
    t.eq(await t.text('#link-fail h2'), title[SWITCH[lang]], 'başlık');
    t.eq(await t.focus(), 'check-again', 'odak');
  }),
]);

const TARGETS = [
  ['ana', '#link'], ['ana', '#theme-toggle'], ['indirmeler', '[data-group=failed] [data-act=retry]'], ['indirmeler', '.why summary'],
  ['kutuphane', '#lib-q'], ['kutuphane', '#shelf [data-act=edit]'], ['gecmis', '#page-gecmis [data-act=copy]'], ['ayarlar', '#set-language'], ['ayarlar', '[name=set-theme]:checked'], ['eklentiler', '.line-more summary'],
];
run('dil, B-25', both('B-25 tema ve dil değişince odak aynı denetimde kalır', async (t, { lang, theme }) => {
  const { page } = t;
  const id = () => page.evaluate(() => { const e = document.activeElement; return [e.tagName, e.id, e.dataset.act || '', e.closest('[data-id]')?.dataset.id || '', e.name || '']; });
  for (const [route, sel] of TARGETS) {
    await page.evaluate((r) => (location.hash = r), route);
    await settle(page, route);
    await page.locator(sel).first().focus();
    const before = await id();
    t.ok(before[0] !== 'BODY', `${route} ${sel}: odak alındı`);
    for (const scheme of [theme === 'dark' ? 'light' : 'dark', theme]) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.waitForFunction((s) => document.documentElement.dataset.theme === s, scheme);
      t.eq(await id(), before, `${route} ${sel}: tema ${scheme}`);
    }
    for (const next of [SWITCH[lang], lang]) {
      await setMode(page, next);
      t.eq(await id(), before, `${route} ${sel}: dil ${next}`);
    }
  }
  // The order of the controls after a change.
  await page.evaluate(() => (location.hash = 'ayarlar'));
  await settle(page, 'ayarlar');
  await page.focus('#set-language');
  await setMode(page, SWITCH[lang]);
  await page.keyboard.press('Tab');
  t.eq(await t.focus(), 'set-motion', 'Tab');
  await page.keyboard.press('Shift+Tab');
  t.eq(await t.focus(), 'set-language', 'Shift+Tab');
}));

run('dil, sınırlar', [
  { name: '100 dil değişikliği olay dinleyicisi, düğüm veya zamanlayıcı bırakmaz', lang: 'en', route: 'indirmeler', options: { reducedMotion: 'reduce' }, fn: async (t) => {
    const { page } = t;
    await page.evaluate(() => document.querySelector('#sc-empty').click());
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Performance.enable');
    const read = async () => {
      await cdp.send('HeapProfiler.collectGarbage');
      const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
      return [m.JSEventListeners, m.Nodes];
    };
    const flip = (n) => page.evaluate((count) => { for (let i = 0; i < count; i += 1) window.VYWO_I18N.setMode(i % 2 ? 'en' : 'tr'); }, n);
    await flip(2);
    const before = await read();
    await flip(100);
    const after = await read();
    t.ok(after[0] <= before[0], `dinleyici ${before[0]} → ${after[0]}`);
    // Repeated counts differ by up to 12 nodes without growing.
    t.ok(after[1] <= before[1] + 30, `düğüm ${before[1]} → ${after[1]}`);
  } },
  { name: 'başka dilde açılış İngilizce metin göstermez', lang: 'tr', fn: async (t) => {
    const { page } = t;
    // Every frame of a new start: what is visible must not be the English draft of the page.
    await page.addInitScript(() => {
      window.flashes = [];
      const look = () => {
        const el = document.querySelector('.side .lbl');
        if (el && getComputedStyle(el).visibility === 'visible' && el.textContent === 'Home') window.flashes.push(performance.now());
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    await page.evaluate(() => document.fonts.ready.then(() => {}));
    await page.goto(`${HTML}?again#ana`);
    await page.waitForFunction(() => window.vywo);
    await page.waitForTimeout(200);
    t.eq(await page.evaluate(() => window.flashes.length), 0, 'İngilizce kare');
    t.eq(await page.evaluate(() => getComputedStyle(document.body).visibility), 'visible', 'sayfa görünür');
  } },
]);
