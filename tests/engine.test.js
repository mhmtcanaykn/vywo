// Queue state transitions, on the engine alone. No browser and no packages.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = process.env.VYWO_HTML || path.join(__dirname, '../VYWO/06_UI_Design/Desktop_App.html');
const source = fs.readFileSync(path.join(path.dirname(html), 'Desktop_App/engine.js'), 'utf8');

const setup = (t, settings = {}) => {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout'] });
  const window = {};
  vm.runInNewContext(source, { window, setInterval, clearInterval, setTimeout, clearTimeout, Date, Math, DOMException });
  const engine = window.createEngine({ media: {}, links: {} }, { parallel: 2, rate: 0, cookies: '', ...settings });
  const add = (extra) => engine.add({ title: 'iş', fmt: 'mp4', q: 720, size: 50 * 1024 ** 2, ...extra });
  const until = (fn) => {
    for (let i = 0; i < 400 && !fn(); i += 1) t.mock.timers.tick(500);
    assert.ok(fn(), 'beklenen duruma ulaşılmadı');
  };
  return { engine, add, until, tick: (ms) => t.mock.timers.tick(ms) };
};

test('bekliyor, hazırlanıyor, iniyor, işleniyor, tamamlandı', (t) => {
  const { engine, add, until } = setup(t);
  const seen = [];
  const finished = [];
  engine.on('change', () => engine.jobs[0].state !== seen.at(-1) && seen.push(engine.jobs[0].state));
  engine.on('finish', (j) => finished.push(j.id));
  const job = add();
  until(() => job.state === 'done');
  assert.deepEqual(seen, ['preparing', 'downloading', 'processing', 'done']);
  assert.deepEqual(finished, [job.id]);
  assert.equal(job.got, job.size);
});

test('eşzamanlı sınır aşılmaz, sıradaki iş boşalan yere geçer', (t) => {
  const { engine, add, until } = setup(t);
  const list = [add(), add(), add(), add()];
  let most = 0;
  engine.on('change', () => (most = Math.max(most, engine.inState('preparing', 'downloading', 'processing').length)));
  assert.deepEqual(list.map((j) => j.state), ['preparing', 'preparing', 'waiting', 'waiting']);
  until(() => list.every((j) => j.state === 'done'));
  assert.equal(most, 2);
});

test('hata, yeniden deneme ve kaldığı yerden sürme', (t) => {
  const { engine, add, until } = setup(t);
  const failed = [];
  engine.on('fail', (j) => failed.push(j.error));
  const job = add({ fail: { at: 0.45, kind: 'network' } });
  until(() => job.state === 'failed');
  assert.deepEqual(failed, ['network']);
  const got = job.got;
  engine.retry(job.id);
  assert.equal(job.state, 'preparing');
  assert.equal(job.attempt, 2);
  until(() => job.state === 'downloading');
  assert.ok(job.got >= got);
  until(() => job.state === 'done');
});

test('duraklatılan iş ilerlemez, sürdürünce tamamlanır', (t) => {
  const { engine, add, until, tick } = setup(t);
  const job = add();
  until(() => job.got > 0);
  engine.pause(job.id);
  const got = job.got;
  tick(5000);
  assert.deepEqual([job.state, job.got, job.speed], ['paused', got, 0]);
  engine.resume(job.id);
  until(() => job.state === 'done');
});

test('kesit ve hazırlanan iş duraklatılamaz', (t) => {
  const { engine, add, until } = setup(t);
  const job = add({ clip: { a: 0, b: 5 } });
  engine.pause(job.id);
  assert.equal(job.state, 'preparing');
  until(() => job.state === 'downloading');
  engine.pause(job.id);
  assert.equal(job.state, 'downloading');
});

test('Tümünü duraklat bekleyenleri tutar, Tümünü sürdür bırakır', (t) => {
  const { engine, add, until, tick } = setup(t);
  const list = [add(), add(), add()];
  until(() => list[1].state === 'downloading');
  engine.pauseAll();
  tick(5000);
  assert.deepEqual(list.map((j) => j.state), ['paused', 'paused', 'waiting']);
  engine.resumeAll();
  assert.deepEqual(list.map((j) => j.state), ['downloading', 'downloading', 'waiting']);
  until(() => list.every((j) => j.state === 'done'));
});

test('yer yokken sürdürülen iş sıranın başına geçer', (t) => {
  const { engine, add, until } = setup(t, { parallel: 1 });
  const [first, second, third] = [add(), add(), add()];
  until(() => first.state === 'downloading');
  engine.pause(first.id);
  assert.equal(second.state, 'preparing');
  engine.resume(first.id);
  assert.deepEqual([...engine.inState('waiting').map((j) => j.id)], [first.id, third.id]);
});

test('kesit inerken Tümünü duraklat yeni işi de bekletir', (t) => {
  const { engine, add, until, tick } = setup(t);
  const clip = add({ clip: { a: 0, b: 5 } });
  until(() => clip.state === 'downloading');
  engine.pauseAll();
  const next = add();
  until(() => clip.state === 'done');
  tick(5000);
  assert.deepEqual([next.state, engine.held], ['waiting', true]);
  engine.resumeAll();
  assert.equal(next.state, 'preparing');
});

test('silinen iş geri alınınca yerine döner', (t) => {
  const { engine, add, until } = setup(t);
  const list = [add(), add(), add()];
  until(() => list[0].state === 'downloading');
  const undo = engine.remove([list[0].id]);
  assert.equal(list[2].state, 'preparing');
  undo();
  assert.deepEqual([...engine.jobs.map((j) => j.id)], list.map((j) => j.id));
  assert.equal(list[0].state, 'waiting');
  until(() => list.every((j) => j.state === 'done'));
});

test('bekleme, son kesit bitince veya hata alınca sona erer', (t) => {
  for (const extra of [{}, { fail: { at: 0.5, kind: 'network' } }]) {
    const { engine, add, until } = setup(t);
    const clip = add({ clip: { a: 0, b: 5 }, ...extra });
    until(() => clip.state === 'downloading');
    engine.pauseAll();
    assert.equal(engine.held, true);
    until(() => ['done', 'failed'].includes(clip.state));
    assert.equal(engine.held, false);
    assert.equal(add().state, 'preparing');
    t.mock.timers.reset();
  }
});

test('bekleme, duraklatılmış veya sıradaki iş varken kesit bitse de sürer', (t) => {
  const { engine, add, until } = setup(t);
  const [clip, other] = [add({ clip: { a: 0, b: 5 } }), add()];
  until(() => other.state === 'downloading' && clip.state === 'downloading');
  engine.pauseAll();
  until(() => clip.state === 'done');
  assert.deepEqual([other.state, engine.held], ['paused', true]);
});

test('duraklatılmış kuyrukta yeniden deneme sırada bekler', (t) => {
  const { engine, add, until, tick } = setup(t);
  const [bad, other] = [add({ fail: { at: 0.1, kind: 'network' } }), add({ size: 5e9 })];
  until(() => bad.state === 'failed');
  engine.pauseAll();
  engine.retry(bad.id);
  tick(5000);
  assert.deepEqual([bad.state, bad.attempt, other.state, engine.held], ['waiting', 2, 'paused', true]);
  engine.resumeAll();
  assert.equal(bad.state, 'preparing');
});

test('silinen sıra, bekleme kendiliğinden bittikten sonra da bekleyerek geri gelir', (t) => {
  const { engine, add, until, tick } = setup(t, { parallel: 1 });
  const [clip, next] = [add({ clip: { a: 0, b: 5 } }), add()];
  until(() => clip.state === 'downloading');
  engine.pauseAll();
  const undo = engine.remove([next.id]);
  until(() => clip.state === 'done');
  undo();
  tick(5000);
  assert.deepEqual([next.state, engine.held], ['waiting', true]);
});

test('kullanıcının sürdürdüğü kuyruk geri almayla yeniden durmaz', (t) => {
  const { engine, add, until } = setup(t);
  const list = [add(), add()];
  until(() => list[1].state === 'downloading');
  engine.pauseAll();
  const undo = engine.remove([list[0].id]);
  engine.resumeAll();
  undo();
  assert.equal(engine.held, false);
});
