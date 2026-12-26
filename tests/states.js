// Every screen and state worth checking: [name, route, async setup(page)]
const { ALP, ready } = require('./lib');
const link = (url, step) => async (p) => {
  await p.fill('#link', url);
  await p.waitForSelector(`#composer[data-now=${step}]`);
};
const empty = async (p) => {
  await p.click('.proto');
  await p.click('#sc-empty');
};
const go = (route) => async (p) => {
  await empty(p);
  await p.evaluate((r) => (location.hash = r), route);
  await p.waitForSelector(`#page-${route}:not([hidden])`);
};
module.exports = [
  ['ana', 'ana', null],
  ['ana, profil', 'ana', (p) => p.click('#profile-edit')],
  ['ana, inceleniyor', 'ana', async (p) => { await p.evaluate(() => (window.vywo.engine.speedup = 0.01)); await link(ALP, 'checking')(p); }],
  ['ana, önizleme', 'ana', async (p) => { await link(ALP, 'ready')(p); await p.click('.more summary'); }],
  ['ana, ses', 'ana', link('https://ses.example/bolum-42', 'ready')],
  ['ana, liste', 'ana', link('https://example.org/liste/evde-kahve', 'ready')],
  ['ana, listeden tek video', 'ana', async (p) => { await link('https://example.org/liste/evde-kahve', 'ready')(p); await p.click('#list-row'); }],
  ['ana, geçersiz', 'ana', async (p) => { await p.fill('#link', 'alpler videosu'); await p.press('#link', 'Enter'); }],
  ['ana, medya yok', 'ana', link('https://example.org/iletisim', 'failed')],
  ['ana, giriş istiyor', 'ana', link('https://example.org/uyelere-ozel/dalis', 'failed')],
  ['ana, boş', 'ana', empty],
  ['indirmeler', 'indirmeler', (p) => p.click('.why summary')],
  ['indirmeler, duraklatılmış', 'indirmeler', (p) => p.click('#hold')],
  ['indirmeler, bildirim', 'indirmeler', (p) => p.click('#clear-waiting')],
  ['indirmeler, işleniyor', 'indirmeler', async (p) => {
    await p.evaluate(() => (window.vywo.engine.speedup = 40));
    await p.waitForFunction(() => window.vywo.engine.jobs.some((j) => j.state === 'processing'));
    await p.evaluate(() => (window.vywo.engine.speedup = 0.001));
  }],
  ['indirmeler, boş', 'ana', go('indirmeler')],
  ['indirmeler, toplu girişte hata', 'indirmeler', async (p) => {
    await go('ana')(p);
    await p.click('#batch-open');
    await p.fill('#batch-text', 'https://example.org/iletisim\nhttps://example.org/uyelere-ozel/dalis');
    await p.click('#batch-ok');
    await p.evaluate(() => (location.hash = 'indirmeler'));
    await p.waitForFunction(() => window.vywo.engine.inState('failed').length === 2);
  }],
  ['indirmeler, biri sürerken sıra duraklatılmış', 'indirmeler', async (p) => {
    await p.click('#hold');
    await p.click('[data-group=running] [data-act=resume]');
  }],
  ['indirmeler, duraklatılmışken yeniden deneme', 'indirmeler', async (p) => { await p.click('#hold'); await p.click('[data-act=retry]'); }],
  ['indirmeler, seçenekli iş', 'ana', async (p) => {
    await empty(p);
    await link(ALP, 'ready')(p);
    await p.click('.more summary');
    for (const id of ['subs', 'edit', 'sponsor']) await p.click(`label:has(#opt-${id})`);
    await p.click('#submit');
    await p.evaluate(() => (location.hash = 'indirmeler'));
    await p.waitForFunction(() => window.vywo.engine.speed() > 0);
  }],
  ['kütüphane', 'kutuphane', null],
  ['kütüphane, sonuç yok', 'kutuphane', (p) => p.fill('#lib-q', 'olmayan')],
  ['kütüphane, boş', 'ana', go('kutuphane')],
  ['studio, kes', 'studio', null],
  ['studio, dönüştür', 'studio', (p) => p.locator('#st-tool label', { hasText: 'Dönüştür' }).click()],
  ['studio, ses', 'studio', (p) => p.locator('#st-tool label', { hasText: 'Ses çıkar' }).click()],
  ['studio, ses dosyası', 'kutuphane', async (p) => { await p.click('#shelf li:has-text("Bölüm 42") [data-act=edit]'); await p.waitForSelector('#page-studio:not([hidden])'); }],
  ['studio, dosya seç', 'studio', (p) => p.click('#studio-other')],
  ['geçmiş', 'gecmis', null],
  ['geçmiş, boş', 'ana', go('gecmis')],
  ['eklentiler', 'eklentiler', (p) => p.click('.line-more summary')],
  ['ayarlar', 'ayarlar', null],
  ['ayarlar, hız sınırı', 'ayarlar', (p) => p.selectOption('#set-rate', '5')],
  ['toplu ekle', 'ana', async (p) => { await p.click('#batch-open'); await p.fill('#batch-text', 'https://example.org/a\nbozuk'); }],
  ['kapatma sorusu', 'ana', (p) => p.click('[data-win=close]')],
  ['günlük', 'ayarlar', (p) => p.click('#log-open')],
  ['senaryolar', 'ana', (p) => p.click('.proto')],
  ['menü açık', 'ana', (p) => p.click('#nav-toggle')],
];
module.exports.ready = ready;
