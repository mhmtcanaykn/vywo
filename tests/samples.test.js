// Sample media and folders follow the language. What the user typed or chose does not.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { run, ready, ALP } = require('./lib');
const { run: runExtension } = require('./extension-lib');

const SWITCH = { en: 'tr', tr: 'en' };
const each = (name, fn, more = {}) => ['en', 'tr'].map((lang) => ({ name: `${name} (${lang})`, lang, ...more, fn: (t) => fn(t, { lang }) }));
const setMode = (page, mode) => page.evaluate((m) => window.VYWO_I18N.setMode(m), mode);
const TITLES = {
  alps: ['A Morning in the Alps', 'Alpler’de bir sabah'],
  bogaz: ['Bosphorus at Night', 'Boğaz’da gece çekimi'],
  kahve: ['The Complete V60 Brewing Guide', 'V60 ile filtre kahve, baştan sona'],
  piyano: ['2 Hours of Piano for Deep Focus', 'Odaklanmak için iki saat piyano'],
  kapadokya: ['Hot Air Balloons Over Cappadocia', 'Kapadokya’da balon turu'],
  orman: ['Solo Camping in the Rain', 'Yağmurda tek başına kamp'],
  podcast: ['Episode 42: The Art of Sound Design', 'Bölüm 42: Sesin tasarımı'],
  deniz: ['Scuba Diving in Kaş', 'Kaş’ta tüplü dalış'],
};
const at = { en: 0, tr: 1 };
const FOLDER = { en: 'D:\\Videos\\VYWO', tr: 'D:\\Videolar\\VYWO' };

test('örnekler: her başlık, kanal ve klasörün iki dilde metni var, kimlikler sabit', () => {
  const dir = path.join(__dirname, '../VYWO/06_UI_Design');
  const window = {};
  vm.runInNewContext(['Locales/en', 'Locales/tr', 'Locales/i18n', 'Desktop_App/samples', 'Browser_Extension/data'].map((f) => fs.readFileSync(path.join(dir, `${f}.js`), 'utf8')).join('\n'), { window, Intl, encodeURIComponent });
  const { VYWO_SAMPLES: samples, VYWO_EXT_DATA: data, VYWO_LOCALES: locales } = window;
  const say = (lang, message) => {
    const i18n = window.createI18n({ locales });
    i18n.setMode(lang);
    const text = i18n.say(message);
    assert.deepEqual([...i18n.missing], []);
    return text;
  };
  for (const [key, titles] of Object.entries(TITLES)) assert.deepEqual(['en', 'tr'].map((l) => say(l, samples.media[key].title)), titles, key);
  const all = [...Object.values(samples.media), ...Object.values(data.media)];
  for (const media of all) for (const name of ['title', 'by']) assert.notEqual(say('en', media[name]), say('tr', media[name]), `${media.key}.${name}`);
  for (const folder of samples.folders) assert.notEqual(say('en', folder), say('tr', folder));
  // Both prototypes show the same sample media, matched by its id and never by its title.
  for (const key in samples.media) if (data.media[key]) assert.deepEqual([data.media[key].key, data.media[key].title], [key, samples.media[key].title]);
  const { list } = samples.links['https://example.org/liste/evde-kahve'];
  assert.notEqual(say('en', list.title), say('tr', list.title));
});

run('örnekler, masaüstü', [
  ...each('ekranlardaki örnekler iki dilde, kimlikler ve sıra aynı', async (t, { lang }) => {
    const { page } = t;
    const next = SWITCH[lang];
    await t.speed(0.001);
    const ids = () => page.evaluate(() => window.vywo.engine.jobs.map((j) => [j.id, j.key, j.fmt, j.q, j.state]));
    const before = await ids();
    for (const l of [lang, next, lang]) {
      await setMode(page, l);
      const titles = (keys) => keys.map((k) => TITLES[k][at[l]]);
      const texts = (sel) => page.locator(sel).allTextContents();
      t.eq((await texts('#page-indirmeler h3')).sort(), titles(['alps', 'bogaz', 'kapadokya', 'kahve', 'piyano', 'deniz']).sort(), `${l}: kuyruk`);
      const shelf = await texts('#shelf h3');
      for (const title of titles(['deniz', 'podcast', 'orman', 'kahve', 'piyano', 'kapadokya'])) t.ok(shelf.includes(title), `${l}: kütüphanede ${title}`);
      t.ok((await texts('#hist td b')).includes(TITLES.bogaz[at[l]]), `${l}: geçmiş`);
      t.eq(await page.inputValue('#st-name'), `${TITLES.deniz[at[l]]} (${{ en: 'clip', tr: 'kesit' }[l]})`, `${l}: Studio adı`);
      t.ok((await page.textContent('#studio-file')).startsWith(TITLES.deniz[at[l]]), `${l}: Studio dosyası`);
      t.eq([await page.inputValue('#folder'), await page.inputValue('#set-folder')], [FOLDER[l], FOLDER[l]], `${l}: klasör`);
      await page.evaluate(() => document.querySelector('#log-open').click());
      t.has(await page.textContent('#log-text'), TITLES.alps[at[l]], `${l}: günlük`);
      await page.evaluate(() => document.querySelector('#logbox').close());
      t.eq(await ids(), before, `${l}: kimlik, seçim, sıra`);
    }
  }),
  ...each('önizleme, bildirim ve arama yeni dildeki başlığı kullanır', async (t, { lang }) => {
    const { page } = t;
    const next = SWITCH[lang];
    await page.fill('#link', ALP);
    await ready(page);
    t.eq(await t.text('#pv-title'), TITLES.alps[at[lang]], 'önizleme');
    await setMode(page, next);
    t.eq(await t.text('#pv-title'), TITLES.alps[at[next]], 'dil değişince önizleme');
    t.has(await t.text('#pv-by'), { en: 'Mountain Journal', tr: 'Dağ Günlüğü' }[next], 'kanal');
    await page.click('#submit');
    await setMode(page, lang);
    t.has(await t.text('.toast p'), TITLES.alps[at[lang]], 'bildirim');
    await page.click('.side a[href="#kutuphane"]');
    await page.fill('#lib-q', { en: 'cappadocia', tr: 'kapadokya' }[lang]);
    t.eq(await page.locator('#shelf h3').allTextContents(), [TITLES.kapadokya[at[lang]]], 'arama');
    await setMode(page, next);
    t.eq(await page.inputValue('#lib-q'), { en: 'cappadocia', tr: 'kapadokya' }[lang], 'yazılan arama değişmez');
  }),
  ...each('kullanıcının yazdığı ad, bağlantı ve seçtiği klasör değişmez', async (t, { lang }) => {
    const { page } = t;
    const next = SWITCH[lang];
    await t.speed(0.001);
    await page.click('.side a[href="#ayarlar"]');
    const chosen = { en: 'D:\\Music', tr: 'D:\\Müzik' }[lang];
    await page.selectOption('#set-folder', chosen);
    await page.click('.side a[href="#studio"]');
    // Exactly a sample title, but typed by the user.
    const name = TITLES.kahve[at[lang]];
    await page.fill('#st-name', name);
    await setMode(page, next);
    t.eq(await page.inputValue('#st-name'), name, 'Studio adı');
    await page.click('#editor [type=submit]');
    await page.click('.side a[href="#ana"]');
    await page.click('#batch-open');
    const typed = 'example.org/Boğaz’da gece çekimi'.replace(/ /g, '-');
    await page.fill('#batch-text', `https://${typed}`);
    await page.click('#batch-ok');
    for (const l of [next, lang, next]) {
      await setMode(page, l);
      t.eq([await page.inputValue('#folder'), await page.inputValue('#set-folder')], [chosen, chosen], `${l}: seçilen klasör`);
      t.eq(await page.evaluate(() => window.vywo.engine.jobs.slice(-2).map((j) => window.VYWO_I18N.say(j.title)).map(decodeURI)), [name, typed], `${l}: dosya adı ve bağlantı`);
    }
    t.eq(await page.evaluate(() => window.VYWO_I18N.say(window.vywo.engine.jobs.at(-1).folder)), chosen, 'işin klasörü');
  }),
], { limit: 3 });

runExtension('örnekler, eklenti', [
  ...each('eklentide aynı başlıklar, yineleme denetimi ve FIFO dil değişince bozulmaz', async (t, { lang }) => {
    const { page } = t;
    const next = SWITCH[lang];
    await t.speed(0.001);
    t.eq(await t.text('.media-card h3'), TITLES.alps[at[lang]], 'kart');
    await page.evaluate(() => { const { ext } = window.vywoExt; ext.setWorld({ bridge: false }); });
    const ask = (key) => page.evaluate((k) => window.vywoExt.ext.request('popup', [k]), key);
    const set = (l) => page.evaluate((m) => window.vywoExt.ext.setPref({ language: m }), l);
    await ask('kahve');
    await set(next);
    await ask('alps');
    await set(lang);
    await ask('podcast');
    await set(next);
    await ask('kahve'); // the same request, made in the other language
    const waiting = () => page.evaluate(() => window.vywoExt.ext.outbox.map((e) => e.job.key));
    t.eq(await waiting(), ['kahve', 'alps', 'podcast'], 'bekleyenler, yineleme yok');
    await page.click('.popup [data-id=downloads]');
    t.eq(await page.locator('.popup [data-request] b').allTextContents(), ['kahve', 'alps', 'podcast'].map((k) => TITLES[k][at[next]]), 'bekleyenlerin başlıkları');
    await t.speed(1);
    await page.evaluate(() => { const { ext } = window.vywoExt; ext.setWorld({ bridge: true }); ext.connect(); });
    await t.until(() => window.vywoExt.ext.conn === 'connected');
    await t.speed(0.001);
    t.eq((await t.jobs()).map(([key]) => key), ['kahve', 'alps', 'podcast'], 'gönderim sırası');
    await set(lang);
    await ask('alps');
    t.eq((await t.jobs()).length, 3, 'kuyruktaki medya yeniden eklenmez');
    t.eq(await page.locator('.popup [data-job] b').allTextContents(), ['kahve', 'alps', 'podcast'].map((k) => TITLES[k][at[lang]]), 'kuyruktaki başlıklar');
  }),
  ...each('video sayfasındaki başlık dil değişince güncellenir', async (t, { lang }) => {
    const { page } = t;
    for (const l of [lang, SWITCH[lang]]) {
      await page.evaluate((m) => window.vywoExt.ext.setPref({ language: m }), l);
      t.eq([await t.text('.web-title'), await t.text('.web-by')], [TITLES.alps[at[l]], ['Mountain Journal', 'Dağ Günlüğü'][at[l]]], l);
    }
  }, { at: 'overlay/01' }),
], { limit: 3 });
