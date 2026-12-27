// Rules of the extension prototype without a browser: formats, duplicates, connection, preferences.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const dir = path.join(__dirname, '../VYWO/06_UI_Design');
const files = ['Locales/en.js', 'Locales/tr.js', 'Locales/i18n.js', 'Desktop_App/samples.js', 'Desktop_App/engine.js', 'Browser_Extension/data.js', 'Browser_Extension/model.js'];
const code = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');

// The clock only moves when a test says so.
const create = (saved, scenario = 1) => {
  const jobs = new Map();
  let id = 0;
  const window = {};
  const add = (every) => (fn, ms) => (jobs.set(++id, { fn, ms, at: ms, every }), id);
  const clear = (n) => jobs.delete(n);
  vm.runInNewContext(code, { window, setTimeout: add(false), setInterval: add(true), clearTimeout: clear, clearInterval: clear });
  const store = new Map(saved === undefined ? [] : [['vywo-extension', saved]]);
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const ext = window.createExtension({ samples: window.VYWO_SAMPLES, data: window.VYWO_EXT_DATA, createEngine: window.createEngine, storage });
  ext.apply(scenario - 1);
  const pass = (ms) => {
    for (let t = 0; t < ms; t += 50) {
      for (const [n, job] of [...jobs]) {
        if (!jobs.has(n) || (job.at -= 50) > 0) continue;
        if (job.every) job.at = job.ms;
        else jobs.delete(n);
        job.fn();
      }
    }
  };
  const i18n = window.createI18n({ locales: window.VYWO_LOCALES });
  i18n.setMode('tr');
  return { ext, pass, jobs, store, say: i18n.say };
};
const plain = (value) => JSON.parse(JSON.stringify(value));
const list = (ext) => plain(ext.engine.jobs.map((j) => [j.key, j.fmt, j.q, j.state]));

test('eklenti: seçilen her kalite medyada gerçekten var', () => {
  const { ext } = create();
  for (const media of Object.values(ext.data.media)) {
    for (const fmt of ext.FORMATS) {
      for (const q of ['best', ...ext.QUALITIES.video, ...ext.QUALITIES.audio]) {
        const r = ext.resolve(media, { fmt, q });
        if (media.block) assert.equal(r, null);
        else assert.ok(media.formats[r.fmt].includes(r.q), `${media.key} ${fmt} ${q}`);
      }
    }
  }
});

test('eklenti: profil biçimi ve kaliteyi belirler, elle seçim özel profil olur', () => {
  const { ext } = create();
  ext.choose('alps', { profile: 'balanced' });
  assert.deepEqual(plain(ext.plan('alps')), { fmt: 'mp4', q: 1080, best: false });
  ext.choose('alps', { fmt: 'webm' });
  assert.equal(ext.choiceOf('alps').profile, 'custom');
  assert.equal(ext.plan('alps').q, 1080, 'görüntü biçimi değişince kalite kalır');
  ext.choose('alps', { fmt: 'm4a' });
  assert.deepEqual(plain(ext.plan('alps')), { fmt: 'm4a', q: 256, best: true });
});

test('eklenti: bilinmeyen boyut uydurulmaz', () => {
  const { ext } = create(undefined, 18);
  assert.equal(ext.sizeOf(ext.data.media.yayin, ext.plan('yayin')), null);
  assert.ok(ext.sizeOf(ext.data.media.alps, { fmt: 'mp4', q: 720 }) > 0);
});

test('eklenti: süren aynı iş hiçbir ayarla ikinci kez eklenmez', () => {
  for (const prefs of [{}, { warn: false }, { quick: false }, { warn: false, quick: false }]) {
    const { ext } = create();
    ext.setPref(prefs);
    ext.request('popup', ['alps'], { force: true });
    for (const from of ['popup', 'overlay', 'popup']) ext.request(from, ['alps'], { force: true });
    ext.request('overlay', ['alps']);
    assert.equal(ext.engine.jobs.length, 1, JSON.stringify(prefs));
  }
});

test('eklenti: yineleme sorusu yanıtlanmadan iş eklenmez', () => {
  const { ext } = create(undefined, 15);
  ext.request('popup', ['alps']);
  assert.equal(ext.popup.ask.kind, 'again');
  ext.answer('popup', 'no');
  assert.equal(ext.engine.jobs.length, 1);
  ext.request('popup', ['alps']);
  ext.answer('popup', 'all');
  ext.answer('popup', 'all');
  assert.equal(ext.engine.jobs.length, 2);
});

test('eklenti: uyarı kapalıysa biten medya sormadan yeniden iner', () => {
  const { ext } = create(undefined, 15);
  ext.setPref({ warn: false });
  ext.request('popup', ['alps']);
  assert.equal(ext.popup.ask, null);
  assert.equal(ext.engine.jobs.length, 2);
});

test('eklenti: hızlı indirme kapalıysa önce onay sorulur', () => {
  const { ext } = create();
  ext.setPref({ quick: false });
  ext.request('overlay', ['alps']);
  assert.equal(ext.overlay.mode, 'ask');
  assert.equal(ext.engine.jobs.length, 0);
  ext.answer('overlay', 'all');
  assert.equal(ext.engine.jobs.length, 1);
  assert.equal(ext.overlay.mode, 'ok');
});

test('eklenti: iki yüzeyin soruları birbirini silmez', () => {
  const { ext } = create(undefined, 17);
  assert.ok(ext.popup.ask && ext.overlay.ask);
  assert.equal(ext.overlay.mode, 'ask');
  ext.answer('popup', 'no');
  assert.ok(ext.overlay.ask);
});

test('eklenti: başarısız iş yeniden istenince aynı iş sürer', () => {
  const { ext } = create(undefined, 16);
  ext.request('popup', ['alps']);
  assert.deepEqual(list(ext), [['alps', 'mp4', 2160, 'preparing']]);
});

test('eklenti: toplu indirme her medyada var olan kaliteyi seçer', () => {
  const { ext } = create(undefined, 22);
  assert.equal(ext.selected.size, 6, 'korumalı medya seçilmez');
  ext.choose('bulk', { profile: 'balanced' });
  ext.request('popup', [...ext.selected]);
  assert.deepEqual(list(ext).map((j) => j.slice(0, 3)), [
    ['alps', 'mp4', 1080], ['kahve', 'mp4', 1080], ['kapadokya', 'mp4', 1080],
    ['podcast', 'mp3', 320], ['tren', 'mp4', 720], ['yayin', 'mp4', 1080],
  ]);
  assert.equal(ext.selected.size, 0);
});

test('eklenti: toplu indirmede yalnızca yeniler seçilebilir', () => {
  const { ext } = create(undefined, 22);
  ext.request('popup', ['alps'], { fmt: 'mp3' });
  ext.selectAll(true);
  ext.request('popup', [...ext.selected]);
  assert.equal(ext.popup.ask.kind, 'again');
  ext.answer('popup', 'fresh');
  assert.equal(ext.engine.jobs.filter((j) => j.key === 'alps').length, 1);
  assert.equal(ext.engine.jobs.length, 6);
});

test('eklenti: korumalı içerik hiçbir yoldan kuyruğa girmez', () => {
  const { ext } = create(undefined, 6);
  for (const from of ['popup', 'overlay']) {
    ext.request(from, ['film'], { force: true });
    ext.request(from, ['film'], { fmt: 'mp3', force: true });
    ext.openDesktop(from, 'Ana ekran', 'film');
  }
  ext.selectAll(true);
  assert.equal(ext.engine.jobs.length, 0);
  assert.equal(ext.desktop.media, null);
  assert.equal(ext.selected.size, 0);
});

test('eklenti: bağlantı yokken istek bekler ve yalnızca bir kez gönderilir', () => {
  const { ext, pass } = create(undefined, 11);
  const before = ext.engine.jobs.length;
  ext.request('overlay', ['alps']);
  ext.request('overlay', ['alps']);
  assert.equal(ext.engine.jobs.length, before);
  assert.equal(ext.overlay.mode, 'error');
  ext.connect();
  ext.connect();
  pass(1300);
  assert.equal(ext.conn, 'connected');
  assert.equal(ext.engine.jobs.filter((j) => j.key === 'alps').length, 1);
  assert.equal(ext.pending(), null);
});

test('eklenti: vazgeçilen istek bağlantı gelince gönderilmez', () => {
  const { ext, pass } = create(undefined, 11);
  ext.request('popup', ['alps']);
  ext.drop();
  ext.connect();
  pass(1300);
  assert.equal(ext.engine.jobs.some((j) => j.key === 'alps'), false);
});

/* Requests that wait for the desktop ------------------------------------- */

const waits = (ext) => plain(ext.outbox.map((e) => [e.job.key, e.job.fmt, e.job.q, e.state]));
const reconnect = ({ ext, pass }) => {
  ext.setWorld({ app: true, bridge: true, protocol: true });
  if (ext.conn !== 'connecting') ext.connect();
  pass(1300);
  assert.equal(ext.conn, 'connected');
};
// Ten different requests: seven media would not be enough, so format is part of it.
const TEN = [['alps', 'mp4'], ['kahve', 'webm'], ['podcast', 'mp3'], ['alps', 'mp3'], ['kapadokya', 'mp4'], ['kahve', 'm4a'], ['tren', 'mp4'], ['alps', 'webm'], ['podcast', 'm4a'], ['kapadokya', 'mp3']];

test('B-20 üç farklı istek kaybolmadan, istendiği sırayla gönderilir', () => {
  const t = create(undefined, 2);
  const { ext } = t;
  ext.setWorld({ bridge: false });
  for (const key of ['kahve', 'alps', 'podcast']) ext.request('popup', [key]);
  assert.deepEqual(waits(ext).map((w) => w[0]), ['kahve', 'alps', 'podcast']);
  assert.equal(new Set(ext.outbox.map((e) => e.id)).size, 3, 'kimlikler benzersiz');
  assert.equal(ext.engine.jobs.length, 0);
  reconnect(t);
  assert.deepEqual(list(ext).map((j) => j[0]), ['kahve', 'alps', 'podcast']);
  assert.equal(ext.outbox.length, 0);
});

test('B-20 on farklı istek sırayla ve tam olarak bir kez gönderilir', () => {
  const t = create(undefined, 2);
  const { ext } = t;
  ext.setPref({ warn: false });
  ext.setWorld({ app: false });
  TEN.forEach(([key, fmt], i) => {
    ext.choose(key, { fmt });
    ext.request(i % 2 ? 'overlay' : 'popup', [key]);
  });
  assert.deepEqual(waits(ext).map((w) => w.slice(0, 2)), TEN);
  assert.equal(ext.openCount(), 10);
  reconnect(t);
  assert.deepEqual(list(ext).map((j) => j.slice(0, 2)), TEN);
  ext.setWorld({ bridge: false });
  reconnect(t);
  ext.connect();
  assert.equal(ext.engine.jobs.length, 10, 'yeniden bağlanma kopya oluşturmaz');
});

test('B-20 bekleyen istek, gönderildiği andaki profil, biçim ve kaliteyi korur', () => {
  const t = create(undefined, 1);
  const { ext } = t;
  ext.setWorld({ bridge: false });
  ext.choose('alps', { fmt: 'webm' });
  ext.choose('alps', { q: 720 });
  ext.request('popup', ['alps']);
  ext.choose('alps', { fmt: 'mp3' });
  // The defaults change to another real profile while the request waits (B-27).
  ext.choose('prefs', { profile: 'saver' });
  assert.deepEqual(plain([ext.prefs.profile, ext.prefs.fmt, ext.prefs.q]), ['saver', 'mp4', 480]);
  assert.deepEqual(plain(ext.resolve(ext.data.media.alps, ext.prefs)), { fmt: 'mp4', q: 480, best: false });
  assert.deepEqual(plain([ext.outbox[0].profile, waits(ext)]), ['custom', [['alps', 'webm', 720, 'waiting']]]);
  ext.scan();
  reconnect(t);
  assert.deepEqual(list(ext).map((j) => j.slice(0, 3)), [['alps', 'webm', 720]]);
});

test('B-20 bağlanırken gelen yeni istek sıranın sonuna eklenir', () => {
  const { ext, pass } = create(undefined, 2);
  ext.setWorld({ app: false });
  ext.request('popup', ['tren']);
  ext.setWorld({ app: true });
  assert.equal(ext.conn, 'connecting');
  pass(300);
  ext.request('overlay', ['alps']);
  ext.request('popup', ['kahve']);
  assert.deepEqual(waits(ext).map((w) => w[0]), ['tren', 'alps', 'kahve']);
  pass(1300);
  assert.deepEqual(list(ext).map((j) => j[0]), ['tren', 'alps', 'kahve']);
});

test('B-20 başarısız bağlantı denemesi bekleyenleri silmez', () => {
  const t = create(undefined, 2);
  t.ext.setWorld({ bridge: false });
  t.ext.request('popup', ['alps']);
  t.ext.request('popup', ['kahve']);
  for (let i = 0; i < 3; i += 1) {
    t.ext.connect();
    t.pass(1300);
    assert.equal(t.ext.conn, 'lost');
  }
  assert.equal(t.ext.outbox.length, 2);
  reconnect(t);
  assert.equal(t.ext.engine.jobs.length, 2);
});

test('B-20 istekler tek tek ve topluca iptal edilir', () => {
  const t = create(undefined, 2);
  const { ext } = t;
  ext.setWorld({ bridge: false });
  for (const key of ['alps', 'kahve', 'podcast', 'tren']) ext.request('popup', [key]);
  ext.drop(ext.outbox[1].id);
  assert.deepEqual(waits(ext).map((w) => w[0]), ['alps', 'podcast', 'tren']);
  ext.drop();
  assert.equal(ext.outbox.length, 0);
  ext.request('popup', ['kahve']);
  reconnect(t);
  assert.deepEqual(list(ext).map((j) => j[0]), ['kahve']);
});

test('B-20 toplu istekte her medya ayrı bekler, mesajdan iptal yalnızca onları iptal eder', () => {
  const t = create(undefined, 2);
  const { ext } = t;
  ext.setWorld({ bridge: false });
  ext.request('popup', ['podcast']);
  ext.request('popup', ['alps', 'kahve', 'tren']);
  assert.equal(ext.outbox.length, 4);
  ext.drop(ext.popup.note.ids);
  assert.deepEqual(waits(ext).map((w) => w[0]), ['podcast']);
  ext.request('popup', ['alps', 'kahve', 'tren']);
  reconnect(t);
  assert.deepEqual(list(ext).map((j) => j[0]), ['podcast', 'alps', 'kahve', 'tren']);
});

test('B-20 aynı istek ikinci kez sıraya girmez, başka biçim önce sorulur', () => {
  const t = create(undefined, 1);
  const { ext } = t;
  ext.setWorld({ bridge: false });
  ext.request('popup', ['alps']);
  ext.request('popup', ['alps']);
  ext.request('overlay', ['alps'], { force: true });
  assert.equal(ext.outbox.length, 1);
  ext.choose('alps', { fmt: 'mp3' });
  ext.request('popup', ['alps']);
  assert.match(t.say(ext.popup.ask.text), /zaten gönderilmeyi bekliyor: MP4/);
  assert.equal(ext.outbox.length, 1);
  ext.answer('popup', 'all');
  assert.deepEqual(waits(ext).map((w) => w[1]), ['mp4', 'mp3']);
  reconnect(t);
  assert.equal(ext.engine.jobs.length, 2);
});

test('B-20 masaüstünde zaten süren iş, bekleyen istekle ikinci kez eklenmez', () => {
  const t = create(undefined, 1);
  const { ext } = t;
  ext.setWorld({ bridge: false });
  ext.request('popup', ['alps']);
  const { job } = ext.outbox[0];
  ext.engine.add({ ...job }); // started in the desktop app meanwhile
  reconnect(t);
  assert.equal(ext.engine.jobs.length, 1);
  assert.equal(ext.outbox.length, 0);
});

test('B-20 aktarılamayan istek listede kalır, yeniden gönderilince bir kez eklenir', () => {
  const t = create(undefined, 2);
  const { ext } = t;
  ext.setWorld({ bridge: false });
  ext.request('popup', ['alps']);
  ext.request('popup', ['kahve']);
  ext.setWorld({ intake: false });
  reconnect(t);
  assert.equal(ext.engine.jobs.length, 0);
  assert.deepEqual(waits(ext).map((w) => [w[0], w[3]]), [['alps', 'failed'], ['kahve', 'failed']]);
  assert.match(t.say(ext.popup.note.text), /2 istek masaüstüne aktarılamadı/);
  ext.request('popup', ['alps']);
  assert.equal(ext.outbox.length, 2, 'aynı istek yeniden denenir, çoğalmaz');
  ext.setWorld({ intake: true });
  ext.resend(ext.outbox[1].id);
  assert.deepEqual(list(ext).map((j) => j[0]), ['kahve']);
  ext.setWorld({ bridge: false });
  reconnect(t);
  assert.deepEqual(list(ext).map((j) => j[0]), ['kahve', 'alps']);
  assert.equal(ext.outbox.length, 0);
});

test('B-20 masaüstünün onaylamadığı kısım kalır, onayladığı gider', () => {
  const t = create(undefined, 2);
  const { ext } = t;
  ext.setWorld({ bridge: false });
  for (const key of ['alps', 'kahve', 'tren']) ext.request('popup', [key]);
  const { addAll } = ext.engine;
  ext.engine.addAll = (jobs) => addAll(jobs.filter((j) => j.key !== 'kahve'));
  reconnect(t);
  ext.engine.addAll = addAll;
  assert.deepEqual(list(ext).map((j) => j[0]), ['alps', 'tren']);
  assert.deepEqual(waits(ext), [['kahve', 'mp4', 1080, 'failed']]);
});

test('B-20 ekran açma isteği bekleyen indirmelerin yerini almaz', () => {
  const t = create(undefined, 9);
  const { ext } = t;
  ext.request('popup', ['alps']);
  ext.openDesktop('popup', 'settings');
  t.pass(1300);
  assert.equal(ext.desktop.screen, 'settings');
  assert.equal(ext.engine.jobs.filter((j) => j.key === 'alps').length, 1);
});

test('B-20 binlerce istek ve iptal bekleme listesinde veya zamanlayıcıda iz bırakmaz', () => {
  const { ext, pass, jobs } = create(undefined, 1);
  ext.setWorld({ bridge: false });
  pass(1300);
  const before = jobs.size;
  for (let i = 0; i < 2000; i += 1) {
    ext.request('popup', ['alps']);
    ext.drop();
  }
  pass(200); // announcements
  assert.equal(ext.outbox.length, 0);
  assert.equal(jobs.size, before);
});

test('B-21 yalnızca iptal işlemi bekleyen isteği iptal eder', () => {
  const t = create(undefined, 2);
  const { ext } = t;
  ext.setWorld({ bridge: false });
  ext.request('overlay', ['alps']);
  ext.request('popup', ['kahve']);
  const before = JSON.stringify(ext.outbox);
  ext.toggleMenu(false);
  ext.toggleMenu(true);
  ext.toggleMenu(false);
  ext.scan();
  t.pass(3000);
  for (const patch of [{ theme: 'light' }, { corner: 'bl' }, { overlay: false }, { profile: 'audio' }, { quick: false }]) ext.setPref(patch);
  ext.resetPrefs();
  ext.toggleSite(ext.page.site);
  ext.toggleSite(ext.page.site);
  ext.selectAll(true);
  assert.equal(JSON.stringify(ext.outbox), before);
});

test('eklenti: bağlantı kesilince iş masaüstünde sürer, eklenti son bilineni gösterir', () => {
  const { ext, pass } = create(undefined, 8);
  ext.setWorld({ bridge: false });
  const [seen] = ext.jobs();
  const at = seen.got;
  pass(3000);
  assert.ok(ext.engine.jobs[0].got > at);
  assert.equal(ext.jobs()[0].got, at);
  ext.cancel(seen.id);
  ext.pause(seen.id);
  assert.equal(ext.engine.jobs.length, 3, 'bağlantısız denetim çalışmaz');
  ext.setWorld({ bridge: true });
  pass(1300);
  assert.equal(ext.jobs(), ext.engine.jobs);
});

test('eklenti: uygulama kapanınca iş durur, açılınca sürer, duraklatılan duraklı kalır', () => {
  const { ext, pass, jobs } = create(undefined, 8);
  const [first, second] = ext.engine.jobs;
  pass(3000);
  ext.pause(second.id);
  ext.setWorld({ app: false });
  const at = first.got;
  pass(3000);
  assert.equal(first.got, at);
  assert.equal(jobs.size, 0, 'zamanlayıcı kalmamalı');
  ext.setWorld({ app: true });
  pass(2500);
  assert.ok(first.got > at);
  assert.equal(second.state, 'paused');
});

test('eklenti: otomatik bağlantı kapalıysa kendiliğinden bağlanmaz', () => {
  const { ext, pass } = create(undefined, 9);
  ext.setPref({ auto: false });
  ext.setWorld({ app: true });
  pass(2000);
  assert.equal(ext.conn, 'closed');
  ext.connect();
  pass(1300);
  assert.equal(ext.conn, 'connected');
});

test('eklenti: sürüm uyumsuzken bağlantı kurulmaz, güncelleme çözer', () => {
  const { ext, pass } = create(undefined, 12);
  ext.connect();
  pass(1300);
  assert.equal(ext.conn, 'mismatch');
  ext.updateDesktop();
  pass(1300);
  assert.equal(ext.conn, 'connected');
});

test('eklenti: iptal geri alınır', () => {
  const { ext } = create(undefined, 14);
  ext.cancel(ext.engine.jobs[0].id);
  assert.equal(ext.engine.jobs.length, 0);
  ext.undo();
  assert.deepEqual(list(ext), [['alps', 'mp4', 2160, 'paused']]);
});

test('eklenti: tercihler saklanır, bozuk kayıt varsayılana döner', () => {
  const { ext, store } = create();
  ext.setPref({ corner: 'bl', warn: false });
  ext.choose('prefs', { profile: 'saver' });
  ext.toggleSite('example.org');
  const again = create(store.get('vywo-extension')).ext.prefs;
  assert.deepEqual([again.corner, again.warn, again.profile, again.fmt, again.q, plain(again.sites)], ['bl', false, 'saver', 'mp4', 480, ['example.org']]);

  const fresh = plain(create().ext.prefs);
  assert.deepEqual(fresh, { language: 'en', theme: 'system', overlay: true, corner: 'tr', profile: 'best', fmt: 'mp4', q: 'best', quick: true, warn: true, auto: true, sites: [] });
  for (const bad of ['{', 'null', '[]', '7', '{"corner":"middle","warn":"no","sites":[3],"profile":"toString","q":5}']) {
    assert.deepEqual(plain(create(bad).ext.prefs), fresh, bad);
  }
  ext.resetPrefs();
  assert.deepEqual(JSON.parse(store.get('vywo-extension')), fresh);
});

test('eklenti: 24 senaryo açılır, boşta zamanlayıcı kalmaz', () => {
  const { ext, jobs } = create();
  assert.equal(ext.data.scenarios.length, 24);
  for (let i = 0; i < 24; i += 1) ext.apply(i);
  ext.apply(0);
  assert.equal(jobs.size, 0);
});
