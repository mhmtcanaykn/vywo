// The shared language module and the two dictionaries, without a browser.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const dir = path.join(__dirname, '../VYWO/06_UI_Design');
const read = (file) => fs.readFileSync(path.join(dir, file), 'utf8');
const load = () => {
  const window = {};
  vm.runInNewContext(['en', 'tr', 'i18n'].map((f) => read(`Locales/${f}.js`)).join('\n'), { window, Intl });
  return window;
};
const create = ({ mode = 'en', system = '', extra } = {}) => {
  const window = load();
  const locales = { ...window.VYWO_LOCALES, ...extra };
  const i18n = window.createI18n({ locales, system: () => system });
  i18n.setMode(mode);
  return i18n;
};
const { en, tr } = load().VYWO_LOCALES;
const forms = (entry) => (typeof entry === 'string' ? [entry] : Object.values(entry));
const params = (text) => [...new Set([...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort();
const GB = 1024 ** 3;

test('i18n: iki sözlükte aynı anahtarlar aynı sırada var', () => {
  assert.deepEqual(Object.keys(tr.text), Object.keys(en.text));
});

test('i18n: hiçbir anahtar iki kez yazılmamış', () => {
  // An object keeps only the last one, so the source is read.
  for (const [lang, { text }] of [['en', en], ['tr', tr]]) {
    const keys = [...read(`Locales/${lang}.js`).matchAll(/^\s*'([\w.]+)':/gm)].map((m) => m[1]);
    assert.deepEqual(keys, Object.keys(text), lang);
  }
});

test('i18n: metinler dolu, HTML içermez ve parametreleri iki dilde aynı', () => {
  for (const key in en.text) {
    const wanted = params(forms(en.text[key]).join(' '));
    for (const [lang, { text }] of [['en', en], ['tr', tr]]) {
      for (const form of forms(text[key])) {
        assert.ok(typeof form === 'string' && form.trim(), `${lang} ${key} boş`);
        assert.doesNotMatch(form, /[<>]|&\w+;/, `${lang} ${key} HTML içeriyor`);
        assert.equal(form, form.trim(), `${lang} ${key} boşlukla başlıyor veya bitiyor`);
      }
      assert.deepEqual(params(forms(text[key]).join(' ')), wanted, `${lang} ${key} parametreleri`);
    }
  }
});

test('i18n: çoğul metinlerde dilin bütün biçimleri ve count var', () => {
  for (const { locale, text } of [en, tr]) {
    const needed = new Intl.PluralRules(locale).resolvedOptions().pluralCategories;
    for (const key in text) {
      if (typeof text[key] === 'string') continue;
      for (const name of needed) assert.ok(text[key][name], `${locale} ${key}.${name}`);
      assert.ok(params(text[key].other).includes('count'), `${locale} ${key} count`);
    }
  }
});

test('i18n: sözlükteki her anahtar kullanılıyor', () => {
  const files = ['Desktop_App.html', 'Browser_Extension.html', 'Desktop_App/app.js', 'Desktop_App/engine.js', 'Desktop_App/samples.js',
    ...['model', 'ui', 'popup', 'overlay', 'preview'].map((f) => `Browser_Extension/${f}.js`), 'Locales/i18n.js'];
  const source = files.map(read).join('\n');
  // Keys that the sources put together from a state, a name or a theme.
  const built = [/^(format|state|profile|options\.tag|jobs|connection|scenario|navigation|corner|parts|sample)\./, /^theme\.\w+Name$/];
  for (const key in en.text) assert.ok(source.includes(key) || built.some((b) => b.test(key)), `kullanılmayan anahtar: ${key}`);
});

test('i18n: açık metin anahtarlarının hepsi tanımlı', () => {
  // data-i18n and T('...') take whole keys, so each one can be looked up.
  const files = ['Desktop_App.html', 'Browser_Extension.html', 'Desktop_App/app.js', ...['model', 'ui', 'popup', 'overlay', 'preview'].map((f) => `Browser_Extension/${f}.js`)];
  let count = 0;
  for (const file of files) {
    const source = read(file);
    const keys = [
      ...[...source.matchAll(/data-i18n="([^"$]+)"/g)].map((m) => m[1]),
      ...[...source.matchAll(/data-i18n-attr="([^"$]+)"/g)].flatMap((m) => m[1].split(' ').map((p) => p.split('=')[1])),
      ...[...source.matchAll(/\b(?:T|H|msg|mark|stub|logged)\('([^'$]+)'/g)].map((m) => m[1]),
    ];
    count += keys.length;
    for (const key of keys) assert.ok(Object.hasOwn(en.text, key), `${file}: ${key}`);
  }
  assert.ok(count > 400, `yalnızca ${count} anahtar bulundu`);
});

test('i18n: eksik çeviri İngilizceye döner, hiç olmayan anahtar boş veya undefined olmaz', () => {
  const text = { ...tr.text };
  delete text['common.cancel'];
  text['common.retry'] = '';
  const i18n = create({ mode: 'tr', extra: { tr: { ...tr, text } } });
  assert.equal(i18n.t('common.cancel'), 'Cancel');
  assert.equal(i18n.t('common.retry'), 'Retry');
  assert.equal(i18n.t('common.close'), 'Kapat');
  assert.equal(i18n.t('no.such'), 'no.such');
  assert.equal(i18n.t('toString'), 'toString');
  assert.deepEqual([...i18n.missing], ['tr:common.cancel', 'tr:common.retry', 'tr:no.such', 'en:no.such', 'tr:toString', 'en:toString']);
  for (const nothing of [undefined, null]) assert.equal(i18n.say(nothing), '');
});

test('i18n: İngilizceye dönen çoğul metin İngilizce kuralla seçilir', () => {
  const text = { ...tr.text };
  delete text['library.summary'];
  const i18n = create({ mode: 'tr', extra: { tr: { ...tr, text } } });
  assert.equal(i18n.t('library.summary', { count: 1, size: '1 MB' }), '1 file, 1 MB');
  assert.equal(i18n.t('library.summary', { count: 3, size: '1 MB' }), '3 files, 1 MB');
});

test('i18n: eksik parametre görünmez, kayda geçer', () => {
  const i18n = create();
  assert.equal(i18n.t('queue.cancelled'), 'Cancelled: ');
  assert.deepEqual([...i18n.missing], ['en:queue.cancelled{title}']);
});

test('i18n: kayıt yoksa veya bozuksa İngilizce', () => {
  for (const saved of [undefined, null, '', 'fr', 'TR', 'toString', 5, {}]) {
    const i18n = create({ mode: saved, system: 'tr-TR' });
    assert.deepEqual([i18n.mode, i18n.lang], ['en', 'en'], String(saved));
  }
});

test('i18n: sistem dili bulunur, desteklenmeyen dil İngilizce olur', () => {
  const cases = { tr: 'tr', 'tr-TR': 'tr', 'TR-tr': 'tr', tr_TR: 'tr', 'tr-CY': 'tr', en: 'en', 'en-US': 'en', 'en-GB': 'en', 'de-DE': 'en', trv: 'en', 'zh-Hans-CN': 'en', '': 'en' };
  for (const [system, lang] of Object.entries(cases)) assert.equal(create({ mode: 'system', system }).lang, lang, system);
  assert.equal(create({ mode: 'system', system: undefined }).lang, 'en');
  // An explicit choice wins over the system.
  assert.equal(create({ mode: 'en', system: 'tr-TR' }).lang, 'en');
  assert.equal(create({ mode: 'tr', system: 'en-US' }).lang, 'tr');
});

test('i18n: çoğullar iki dilde doğru', () => {
  const said = (mode, key, counts) => counts.map((count) => create({ mode }).t(key, { count }));
  assert.deepEqual(said('en', 'overlay.toolbarCount', [1, 3]), ['VYWO extension, 1 download', 'VYWO extension, 3 downloads']);
  assert.deepEqual(said('tr', 'overlay.toolbarCount', [1, 3]), ['VYWO eklentisi, 1 indirme', 'VYWO eklentisi, 3 indirme']);
  assert.deepEqual(said('en', 'batch.added', [0, 1, 2, 1200]), ['0 links added to the queue.', '1 link added to the queue.', '2 links added to the queue.', '1,200 links added to the queue.']);
  assert.deepEqual(said('tr', 'outbox.sendWhenConnected', [1, 2]), ['Bağlanınca gönderilecek.', '2 istek bağlanınca gönderilecek.']);
});

test('i18n: sayı, boyut, hız, yüzde, tarih ve saat dile göre yazılır', () => {
  const at = new Date(2026, 11, 5, 16, 4, 9);
  const all = (mode) => {
    const i = create({ mode });
    const space = (s) => s.replace(/\s/g, ' ');
    return [i.bytes(1.5 * GB), i.bytes(3.25 * 1024 ** 2), i.bytes(850 * 1024 ** 2), i.bytes(1200 * GB), i.speed(9.5 * 1024 ** 2), i.percent(0.42), i.number(1234.5, 2, 0),
      i.date(at, { day: 'numeric', month: 'long' }), i.time(at), i.timeWithSeconds(at)].map(space);
  };
  assert.deepEqual(all('en'), ['1.5 GB', '3.3 MB', '850 MB', '1,200 GB', '9.5 MB/s', '42%', '1,234.5', 'December 5', '4:04 PM', '4:04:09 PM']);
  assert.deepEqual(all('tr'), ['1,5 GB', '3,3 MB', '850 MB', '1.200 GB', '9,5 MB/s', '%42', '1.234,5', '5 Aralık', '16:04', '16:04:09']);
});

test('i18n: parametreler HTML şablonunda metin kalır', () => {
  const i18n = create();
  const title = '<img src=x onerror=alert(1)> & "x" {count}';
  assert.equal(i18n.t('queue.cancelled', { title }), `Cancelled: ${title}`);
  assert.doesNotMatch(i18n.html('queue.cancelled', { title }), /[<>"]/);
});

test('i18n: ileti dil değişince yeniden söylenir', () => {
  const i18n = create();
  const message = [{ key: 'connection.again' }, { key: 'desk.screenOpened', params: { screen: { key: 'navigation.settings' } } }];
  assert.equal(i18n.say(message), 'Reconnected. Settings opened in the desktop app.');
  i18n.setMode('tr');
  assert.equal(i18n.say(message), 'Yeniden bağlandı. Masaüstünde Ayarlar açıldı.');
});

test('i18n: değişiklik yalnızca görünen dil değişince duyurulur', () => {
  const i18n = create({ system: 'en-US' });
  let calls = 0;
  i18n.on(() => (calls += 1));
  assert.equal(i18n.setMode('system'), false);
  assert.equal(i18n.setMode('en'), false);
  assert.equal(i18n.setMode('tr'), true);
  assert.equal(calls, 1);
});

test('i18n: üçüncü dil tek sözlükle eklenir, eksikleri İngilizce kalır', () => {
  const de = { name: 'Deutsch', locale: 'de-DE', text: { 'common.cancel': 'Abbrechen' } };
  const i18n = create({ mode: 'system', system: 'de-AT', extra: { de } });
  assert.equal(i18n.lang, 'de');
  assert.equal(i18n.t('common.cancel'), 'Abbrechen');
  assert.equal(i18n.t('common.close'), 'Close');
  assert.deepEqual(JSON.parse(JSON.stringify(i18n.choices().map(([value]) => value))), ['en', 'tr', 'de', 'system']);
});

test('i18n: slogan çevrilmez, dil adları her dilde aynıdır', () => {
  assert.deepEqual([en.name, tr.name], ['English', 'Türkçe']);
  for (const { text } of [en, tr]) assert.ok(!Object.values(text).flatMap(forms).some((s) => /Videos You Want/.test(s)));
});
