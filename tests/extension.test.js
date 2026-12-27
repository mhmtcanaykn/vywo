// What a user does in the extension prototype: popup, button on the video, connection.
const { run } = require('./extension-lib');
const { painted } = require('./lib');

const cases = [
  { name: 'popup: seçilen biçim ve kalite kuyruğa aynen gider', fn: async (t) => {
    const { page } = t;
    await t.pick('.popup .seg', 'WebM');
    await page.selectOption('.popup select[data-c=q]', '720');
    t.ok(await page.isChecked('.popup [value=custom]'), 'elle seçim özel profil olmalı');
    t.has(await t.text('.popup .x-body .sum'), 'WebM · 720p', 'özet');
    await page.click('[data-a=get]');
    t.eq((await t.jobs()).map((j) => j.slice(0, 3)), [['alps', 'webm', 720]], 'iş');
    t.has(await t.text('.note'), 'Kuyruğa eklendi', 'mesaj');
    t.has(await t.text('[data-a=tab][data-id=downloads]'), '1', 'sekme sayısı');
    await page.click('.note [data-a=tab]');
    t.has(await t.text('.job-meta'), 'WebM · 720p', 'indirme satırı');
  } },
  { name: 'popup: kaliteler medyaya ve biçime göre değişir', at: 'popup/02', fn: async (t) => {
    const { page } = t;
    const options = () => page.locator('.popup .x-body select[data-c=q] option').allInnerTexts();
    await page.click('[data-a=detail][data-id=kapadokya]');
    t.eq(await options(), ['En iyi mevcut (1080p)', '1080p', '720p', '480p', '360p'], 'MP4');
    t.has(await t.text('.x-body'), '1440p yalnızca WebM', 'daha yüksek kalite ipucu');
    await t.pick('.popup .seg', 'WebM');
    t.eq((await options())[1], '1440p', 'WebM');
    await page.click('[data-a=list]');
    await page.click('[data-a=detail][data-id=podcast]');
    t.ok(await page.isDisabled('.popup input[value=mp4]'), 'ses kaydında MP4 seçilmemeli');
    t.eq((await options()).slice(1), ['320 kbps', '256 kbps', '192 kbps', '128 kbps'], 'MP3');
    t.has(await t.text('.x-body'), 'görüntü yok', 'açıklama');
  } },
  { name: 'popup: çift tıklama tek iş oluşturur', fn: async (t) => {
    const top = () => t.page.evaluate(() => document.querySelector('[data-a=get]').getBoundingClientRect().top);
    const before = await top();
    await t.page.dblclick('[data-a=get]');
    t.eq(await top(), before, 'mesaj düğmeyi kaydırmamalı');
    t.eq((await t.jobs()).length, 1, 'iş sayısı');
    t.has(await t.text('.note'), 'Zaten kuyrukta', 'mesaj');
  } },
  { name: 'popup: çoklu seçim ve toplu indirme', at: 'popup/02', fn: async (t) => {
    const { page } = t;
    t.has(await t.text('.x-body'), 'yinelenen 2 medya birleştirildi', 'yineleme');
    t.eq(await page.getAttribute('[data-a=bulk-go]', 'aria-disabled'), 'true', 'seçim yokken düğme');
    await page.click('[data-a=all]');
    t.has(await t.text('.x-foot'), '6 seçili', 'tümü');
    t.has(await t.text('.x-foot'), '1 boyut bilinmiyor', 'bilinmeyen boyut');
    await page.click('[data-a=none]');
    t.has(await t.text('.x-foot'), '0 seçili', 'temizlenmiş');
    await page.click('.entry:has([data-id=alps]) label');
    await page.click('.entry:has([data-id=tren]) label');
    await page.click('[data-a=bulk]');
    await t.pick('.bulk .chips', 'Dengeli');
    t.has(await t.text('.entry:has([data-id=tren])'), '720p', 'kalitesi düşük medya');
    await page.click('[data-a=bulk-go]');
    t.eq((await t.jobs()).map((j) => j.slice(0, 3)), [['alps', 'mp4', 1080], ['tren', 'mp4', 720]], 'işler');
    t.has(await t.text('.note'), '2 medya kuyruğa eklendi', 'mesaj');
  } },
  { name: 'kuyruk: duraklat, sürdür, iptal et, geri al', at: 'popup/14', fn: async (t) => {
    const { page } = t;
    const at = await t.text('.pct');
    t.eq(at, '%42', 'yüzde');
    await page.click('[data-a=resume]');
    await t.until(() => document.querySelector('.facts').textContent.includes('MB/s'));
    t.has(await t.text('.facts'), 'kaldı', 'kalan süre');
    t.eq(await t.focus(), 'pause', 'odak aynı düğmede kalmalı');
    await page.click('[data-a=pause]');
    t.eq((await t.jobs())[0][3], 'paused', 'duraklatılmış');
    await page.click('[data-a=cancel]');
    t.has(await t.text('.x-body'), 'Kuyruk boş', 'boş');
    await page.click('[data-a=undo]');
    t.eq((await t.jobs())[0][3], 'paused', 'geri alınmış');
  } },
  { name: 'kuyruk: başarısız iş yeniden denenir ve tamamlanır', at: 'popup/16', fn: async (t) => {
    await t.page.click('[data-a=retry]');
    await t.speed(60);
    await t.until(() => window.vywoExt.engine.jobs[0].state === 'done');
    t.has(await t.text('.x-body'), 'İndirildi', 'sonuç');
    t.eq(await t.count('.track'), 0, 'biten işte çubuk olmamalı');
  } },
  { name: 'kuyruk: boyutu bilinmeyen işte yüzde ve kalan süre yazmaz', at: 'popup/18', fn: async (t) => {
    const { page } = t;
    t.has(await t.text('.x-body .sum'), 'Boyut bilinmiyor', 'özet');
    await page.click('[data-a=get]');
    await page.click('#stage [data-a=tab][data-id=downloads]');
    await t.until(() => document.querySelector('.facts').textContent.includes('indi'));
    t.eq(await t.text('.pct').catch(() => ''), '', 'yüzde');
    t.ok(!(await t.text('.facts')).includes('kaldı'), 'kalan süre yazmamalı');
    t.eq(await page.getAttribute('.job .track', 'aria-valuenow'), null, 'çubuk değeri');
  } },
  { name: 'eşitleme: popup, video butonu ve masaüstü aynı işi gösterir', at: 'overlay/01', fn: async (t) => {
    const { page } = t;
    await page.click('.ov-btn');
    await page.selectOption('.ov-panel [data-c=q]', '480');
    await t.speed(0.01); // keeps the short first states on screen while they are read
    await page.click('[data-o=get]');
    t.has(await t.text('.ov-btn'), 'Kuyruğa eklendi', 'buton');
    await page.click('[data-w=popup]');
    t.has(await t.text('.popup .tag'), 'Hazırlanıyor', 'popup etiketi');
    t.eq(await page.inputValue('.popup select[data-c=q]'), '480', 'popup aynı seçimi göstermeli');
    await page.click('.popup [data-a=tab][data-id=downloads]');
    await t.speed(1);
    await page.waitForSelector('.job.downloading');
    await page.click('.popup [data-a=pause]');
    await page.keyboard.press('Escape'); // closes the popup
    await page.keyboard.press('Escape'); // closes the success message, which the slow clock keeps open
    await t.until(() => document.querySelector('.ov-text').textContent === 'Duraklatıldı');
    await t.view('desktop');
    t.has(await t.text('.desk .job-meta'), 'MP4 · 480p · Duraklatıldı', 'masaüstü');
    t.has(await t.text('.desk-log'), 'Kuyruğa eklendi', 'kayıt');
  } },
  { name: 'video butonu: genişler, menü açılır, başarıdan sonra küçülür', at: 'overlay/01', fn: async (t) => {
    const { page } = t;
    const width = async () => (await page.locator('.ov-btn').boundingBox()).width;
    t.ok((await width()) <= 44, 'başta küçük');
    await page.hover('.ov-btn');
    await t.until(() => document.querySelector('.ov-btn').offsetWidth > 130);
    await page.mouse.move(5, 5);
    await t.until(() => document.querySelector('.ov-btn').offsetWidth <= 44);
    await page.click('.ov-btn');
    await page.click('[data-o=audio]');
    t.eq((await t.jobs())[0].slice(0, 3), ['alps', 'mp3', 256], 'yalnızca ses');
    await page.mouse.move(5, 5);
    await page.evaluate(() => document.activeElement.blur());
    await t.until(() => window.vywoExt.ext.overlay.mode === 'idle' && document.querySelector('.ov-btn').offsetWidth <= 44);
  } },
  { name: 'video butonu: sürüklenir, köşeye oturur, konumu hatırlar', at: 'overlay/01', fn: async (t) => {
    const { page } = t;
    const drag = async (fx, fy) => {
      const b = await page.locator('.ov-btn').boundingBox();
      const p = await page.locator('.web-player').boundingBox();
      await page.mouse.move(b.x + 15, b.y + 15);
      await page.mouse.down();
      await page.mouse.move(p.x + p.width * fx, p.y + p.height * fy, { steps: 6 });
      await page.mouse.up();
      await painted(page);
      return page.evaluate(() => [window.vywoExt.ext.prefs.corner, window.vywoExt.ext.overlay.mode]);
    };
    t.eq(await drag(0.1, 0.8), ['bl', 'idle'], 'sol alt, menü açılmadan');
    t.eq(await drag(0.9, 0.8), ['br', 'idle'], 'sağ alt');
    t.eq(await drag(0.2, 0.2), ['tl', 'idle'], 'sol üst');
    await page.reload();
    t.ok(await page.locator('.ov.tl').count(), 'yenilenince konum kalmalı');
    await page.click('.ov-btn');
    await page.click('.place label:nth-of-type(4)');
    t.eq(await page.evaluate(() => window.vywoExt.ext.prefs.corner), 'br', 'menüden konum');
  } },
  { name: 'video butonu: oynatıcı denetimlerini hiçbir köşede örtmez', at: 'overlay/01', fn: async (t) => {
    const { page } = t;
    for (const width of [1280, 760, 480, 360]) {
      await page.setViewportSize({ width, height: 900 });
      for (const [corner, state] of ['tl', 'tr', 'bl', 'br'].flatMap((c) => ['menü', 'bekleyen', 'hata'].map((s) => [c, s]))) {
        const covered = await page.evaluate(([c, s]) => {
          const { ext } = window.vywoExt;
          ext.setPref({ corner: c });
          if (s !== 'menü') { ext.setWorld({ bridge: false }); ext.request('overlay', ['alps']); }
          if (s !== 'hata') ext.toggleMenu(true);
          const bar = document.querySelector('.controls').getBoundingClientRect();
          const hit = ['.ov-btn', '.ov-panel'].filter((sel) => {
            const r = document.querySelector(sel).getBoundingClientRect();
            return r.bottom > bar.top + 1 && r.top < bar.bottom - 1;
          });
          const r = document.querySelector('.ov-panel').getBoundingClientRect();
          if (r.left < 0 || r.right > innerWidth) hit.push('menü taşıyor');
          if (r.top < document.querySelector('.web-player').getBoundingClientRect().top - 1) hit.push('menü yukarı taşıyor');
          ext.drop();
          ext.toggleMenu(false);
          return hit;
        }, [corner, state]);
        t.eq(covered, [], `${width} ${corner} ${state}`);
      }
    }
  } },
  { name: 'video butonu: tam ekranda gizlenir', at: 'overlay/01', fn: async (t) => {
    const { page } = t;
    await page.click('[data-w=full]');
    await t.until(() => document.fullscreenElement && !document.querySelector('.ov-btn'));
    await page.evaluate(() => document.exitFullscreen());
    await page.waitForSelector('.ov-btn');
  } },
  { name: 'video butonu: bir sitede kapanır, diğerinde kalır', at: 'overlay/01', fn: async (t) => {
    const { page } = t;
    await page.click('.ov-btn');
    await page.click('[data-o=site]');
    t.eq(await t.count('.ov-btn'), 0, 'bu sitede');
    t.has(await t.text('#hint'), 'example.org için kapatıldı', 'önizleme notu');
    await t.open('overlay/06');
    await page.reload();
    t.eq(await t.count('.ov-btn'), 1, 'başka sitede');
    await t.open('popup/06');
    await page.click('[data-a=settings]');
    await page.click('[data-a=site-on][data-id="example.org"]');
    t.eq(await page.evaluate(() => window.vywoExt.ext.prefs.sites), [], 'yeniden açıldı');
  } },
  { name: 'video butonu: yinelemede sorar, vazgeçince iş eklenmez', at: 'overlay/17', fn: async (t) => {
    const { page } = t;
    t.has(await t.text('.ov-panel'), 'daha önce indirildi: MP4 · 1080p', 'uyarı');
    await page.click('.ov-panel [data-id=no]');
    t.eq((await t.jobs()).length, 1, 'vazgeçildi');
    await page.click('.ov-btn');
    await page.click('[data-o=get]');
    await page.click('.ov-panel [data-id=all]');
    t.eq((await t.jobs()).length, 2, 'onaylandı');
  } },
  { name: 'bağlantı: kesilince istek bekler, bağlanınca gider', at: 'overlay/08', fn: async (t) => {
    const { page } = t;
    await page.evaluate(() => window.vywoExt.ext.setWorld({ bridge: false }));
    await page.click('.ov-btn');
    await page.click('[data-o=get]');
    t.has(await t.text('.ov-panel'), 'Bağlantı kurulamadı', 'hata');
    await page.click('[data-o=retry]');
    await t.until(() => document.querySelector('.ov-panel [data-o=retry]') && window.vywoExt.ext.conn === 'lost');
    t.eq((await t.jobs()).length, 3, 'köprü kapalıyken iş yok');
    await page.evaluate(() => { window.vywoExt.ext.world.bridge = true; });
    await page.click('[data-o=retry]');
    await t.until(() => window.vywoExt.engine.jobs.some((j) => j.key === 'alps'));
    t.has(await t.text('.ov-btn'), 'Kuyruğa eklendi', 'başarı');
  } },
  { name: 'bağlantı: kapalı uygulama popup’tan açılır', at: 'popup/09', fn: async (t) => {
    const { page } = t;
    t.has(await t.text('.x-head'), 'Uygulama kapalı', 'gösterge');
    await page.click('#stage [data-a=tab][data-id=downloads]');
    t.eq(await page.getAttribute('.job [data-a=cancel]', 'aria-disabled'), 'true', 'denetim kapalı');
    await page.click('[data-a=open-app]');
    await t.until(() => window.vywoExt.ext.conn === 'connected');
    t.has(await t.text('.x-head'), 'Bağlı', 'gösterge');
    await t.until(() => document.querySelector('.facts').textContent.includes('MB/s'));
  } },
  { name: 'bağlantı: 24. senaryoda yeniden bağlanır', at: 'popup/11', fn: async (t) => {
    await t.speed(0.25); // connecting lasts 1.2 s, a busy computer must not miss it
    await t.page.selectOption('#sc', '23');
    t.has(await t.text('.banner'), 'bağlanılıyor', 'önce');
    await t.page.waitForSelector('.note.ok', { timeout: 10000 });
    t.has(await t.text('.note'), 'Yeniden bağlandı', 'sonra');
    t.eq(await t.count('.banner'), 0, 'uyarı kalkmalı');
  } },
  { name: 'bağlantı: medya masaüstünde açılır', at: 'desktop/01', fn: async (t) => {
    await t.page.click('.popup [data-a=desktop]');
    t.has(await t.text('.desk-media'), 'Alpler’de bir sabah', 'masaüstü');
    t.eq((await t.jobs()).length, 0, 'kuyruğa girmemeli');
    await t.page.click('.popup [data-a=settings]');
    await t.page.click('.popup [data-a=app-settings]');
    t.has(await t.text('.desk-bar'), 'Ayarlar', 'ayarlar ekranı');
  } },
  { name: 'medya: korumalı içerikte bütün indirmeler kapalı', at: 'popup/06', fn: async (t) => {
    const { page } = t;
    t.has(await t.text('.x-body'), 'desteklenmiyor', 'açıklama');
    for (const a of ['get', 'desktop']) {
      t.eq(await page.getAttribute(`[data-a=${a}]`, 'aria-disabled'), 'true', a);
      await page.click(`[data-a=${a}]`, { force: true });
    }
    await t.view('overlay');
    await page.click('.ov-btn');
    t.eq(await t.count('.ov-panel .btn'), 0, 'menüde indirme yok');
    t.eq((await t.jobs()).length, 0, 'iş yok');
  } },
  { name: 'medya: tarama, boş sonuç ve oturum', at: 'popup/04', fn: async (t) => {
    const { page } = t;
    t.has(await t.text('.x-body'), 'Medya aranıyor', 'tarama');
    await page.click('[data-s=go-on]');
    await page.waitForSelector('.media-card');
    await page.selectOption('#sc', '2');
    t.has(await t.text('.x-body'), 'Medya bulunamadı', 'boş');
    t.eq(await t.text('.x-foot'), '', 'indirme düğmesi yok');
    await page.selectOption('#sc', '6');
    await page.click('.blank-state [data-a=scan]');
    await page.waitForSelector('.media-card');
    t.has(await t.text('.media-card'), 'Kaş’ta tüplü dalış', 'oturumdan sonra');
  } },
  { name: 'ayarlar: kaydedilir, yenilenince kalır, sıfırlanır', fn: async (t) => {
    const { page } = t;
    await page.click('[data-a=settings]');
    await t.pick('.set', 'Koyu');
    t.eq(await page.getAttribute('.popup', 'data-theme'), 'dark', 'tema');
    for (const c of ['overlay', 'quick', 'warn', 'auto']) await page.click(`.popup [data-c=${c}]`);
    await t.pick('.set .chips', 'Veri tasarrufu');
    await page.reload();
    await page.click('[data-a=settings]');
    for (const c of ['overlay', 'quick', 'warn', 'auto']) t.ok(!(await page.isChecked(`.popup [data-c=${c}]`)), `${c} kapalı kalmalı`);
    t.eq(await page.inputValue('.popup select[data-c=q]'), '480', 'profil kalitesi');
    await page.click('[data-a=reset]');
    t.eq(await t.focus(), 'reset-yes', 'onay odağı');
    await page.click('[data-a=reset-yes]');
    for (const c of ['overlay', 'quick', 'warn', 'auto']) t.ok(await page.isChecked(`.popup [data-c=${c}]`), `${c} açılmalı`);
    t.ok(await page.isChecked('.popup [data-c=theme][value=system]'), 'tema sistem olmalı');
  } },
  { name: 'tema: açık, koyu, sistem ve yan yana', fn: async (t) => {
    const { page } = t;
    const themes = () => page.locator('.popup').evaluateAll((list) => list.map((e) => [e.dataset.theme, getComputedStyle(e).backgroundColor]));
    const LIGHT = ['light', 'rgb(248, 249, 252)'];
    const DARK = ['dark', 'rgb(16, 16, 20)'];
    await t.pick('.sh', 'Açık');
    t.eq(await themes(), [LIGHT], 'açık');
    await t.pick('.sh', 'Koyu');
    t.eq(await themes(), [DARK], 'koyu');
    await t.pick('.sh', 'Sistem');
    await page.emulateMedia({ colorScheme: 'light' });
    await t.until(() => document.querySelector('.popup').dataset.theme === 'light');
    await page.click('#sh-compare');
    t.eq(await themes(), [LIGHT, DARK], 'yan yana');
    await page.locator('.popup').first().locator('[data-a=tab][data-id=downloads]').click();
    t.eq(await t.count('.popup [data-id=downloads][aria-selected=true]'), 2, 'iki kopya aynı durumda');
  } },
  { name: 'klavye: sekmeler, ayarlar ve Escape', fn: async (t) => {
    const { page } = t;
    await page.focus('.popup [role=tab][aria-selected=true]');
    await page.keyboard.press('ArrowRight');
    t.eq(await page.evaluate(() => document.activeElement.dataset.id), 'downloads', 'ok tuşu');
    await page.keyboard.press('Home');
    await page.focus('.popup [data-a=settings]');
    await page.keyboard.press('Enter');
    t.eq(await t.focus(), 'H2', 'başlığa geçmeli');
    await page.keyboard.press('Escape');
    t.eq(await t.focus(), 'settings', 'düğmeye dönmeli');
    const order = [];
    for (let i = 0; i < 9; i += 1) {
      await page.keyboard.press('Tab');
      order.push(await t.focus());
    }
    t.eq(order.slice(0, 7), ['tab', 'scan', 'profile', 'fmt', 'q', 'get', 'desktop'], 'Tab sırası');
  } },
  { name: 'klavye: video menüsü açılır, Escape butona döner', at: 'overlay/01', fn: async (t) => {
    const { page } = t;
    await page.focus('.ov-btn');
    await page.keyboard.press('Enter');
    t.eq(await t.focus(), 'fmt', 'ilk alan');
    await page.keyboard.press('Escape');
    t.eq(await t.focus(), 'toggle', 'butona dönmeli');
    t.eq(await t.count('.ov-panel'), 0, 'menü kapanmalı');
    await page.focus('[data-w=popup]');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    t.eq(await t.focus(), 'popup', 'araç çubuğuna dönmeli');
  } },
  { name: 'B-20 bekleyenler İndirmeler sekmesinde sayılır, tek tek ve topluca iptal edilir', at: 'popup/02', fn: async (t) => {
    const { page } = t;
    await page.evaluate(() => window.vywoExt.ext.setWorld({ bridge: false }));
    for (const key of ['alps', 'kahve', 'podcast', 'tren']) {
      await page.click(`[data-a=detail][data-id=${key}]`);
      await page.click('[data-a=get]');
      await page.click('[data-a=list]');
    }
    t.has(await t.text('.entry:has([data-id=alps])'), 'Bekliyor', 'medya listesi');
    t.eq(await t.text('#stage [data-id=downloads] .count'), '4', 'sekme sayısı');
    await page.click('#stage [data-id=downloads]');
    const titles = () => page.locator('[data-request] b').allInnerTexts();
    const all = await titles();
    t.eq(all.length, 4, 'satırlar');
    t.has(await t.text('.x-body h3'), 'Gönderilmeyi bekleyen 4', 'başlık');
    t.has(await t.text('[data-request] .job-meta'), 'Bağlantı bekliyor', 'durum');
    await page.click('[data-request]:nth-child(2) [data-a=unsend]');
    t.eq(await titles(), all.filter((_, i) => i !== 1), 'tek iptal');
    t.has(await t.text('.note'), `İstek iptal edildi: ${all[1]}`, 'mesaj');
    await page.click('[data-a=unsend-all]');
    t.eq([await t.count('[data-request]'), await page.evaluate(() => window.vywoExt.ext.outbox.length)], [0, 0], 'tümü');
    t.eq((await t.jobs()).length, 0, 'masaüstüne iş gitmemeli');
  } },
  { name: 'B-20 popup ve video butonu aynı bekleme listesini kullanır', at: 'overlay/01', fn: async (t) => {
    const { page } = t;
    await page.evaluate(() => window.vywoExt.ext.setWorld({ bridge: false }));
    await page.click('.ov-btn');
    await page.click('[data-o=get]');
    await page.click('[data-o=close]');
    t.has(await t.text('.ov-btn'), 'Bekliyor', 'video butonu');
    t.eq(await t.text('.web-ext b'), '1', 'araç çubuğu sayısı');
    await page.click('[data-w=popup]');
    await page.click('.popup [data-id=downloads]');
    await page.click('[data-a=unsend]');
    await page.keyboard.press('Escape');
    t.eq(await page.evaluate(() => window.vywoExt.ext.outbox.length), 0, 'popup iptali');
    t.has(await page.locator('.ov-btn').textContent(), 'VYWO ile indir', 'iptal video butonunda da görünür');
    // The other way round: asked for in the popup, cancelled on the video.
    await page.evaluate(() => window.vywoExt.ext.request('popup', ['alps']));
    await page.click('.ov-btn');
    await page.click('.ov-panel [data-o=unsend]');
    t.eq(await page.evaluate(() => [window.vywoExt.ext.outbox.length, window.vywoExt.ext.popup.note]), [0, null], 'video butonundan iptal');
  } },
  { name: 'B-20 aktarılamayan istek görünür kalır ve yeniden gönderilir', at: 'desktop/02', fn: async (t) => {
    const { page } = t;
    await page.uncheck('[data-world=bridge]');
    await page.click('[data-a=all]');
    await page.click('[data-a=bulk-go]');
    t.has(await t.text('.note'), '6 istek', 'bekleyen sayısı');
    await page.uncheck('[data-world=intake]');
    await page.check('[data-world=bridge]');
    await t.until(() => window.vywoExt.ext.conn === 'connected');
    t.has(await t.text('.note'), '6 istek masaüstüne aktarılamadı', 'mesaj');
    await page.click('.note [data-a=tab]');
    t.eq(await page.locator('[data-request]', { hasText: 'Aktarılamadı' }).count(), 6, 'satırlar');
    await page.check('[data-world=intake]');
    await page.click('[data-request] [data-a=resend]');
    t.eq([await t.count('[data-request]'), (await t.jobs()).length], [5, 1], 'tek istek');
    await page.uncheck('[data-world=bridge]');
    await page.check('[data-world=bridge]');
    await t.until(() => window.vywoExt.engine.jobs.length === 6);
    t.eq(await t.count('[data-request]'), 0, 'yeniden bağlanınca kalanlar');
    t.eq(new Set((await t.jobs()).map(String)).size, 6, 'kopya yok');
  } },
  { name: 'B-20 video butonunda reddedilen istek yeniden gönderilir', at: 'overlay/01', fn: async (t) => {
    const { page } = t;
    await page.evaluate(() => window.vywoExt.ext.setWorld({ intake: false }));
    await page.click('.ov-btn');
    await page.click('[data-o=get]');
    t.has(await t.text('.ov-panel'), 'Aktarılamadı', 'hata');
    await t.until(() => { const e = document.querySelector('.ov-text'); return e.offsetWidth > 60 && e.scrollWidth <= e.clientWidth; }); // the whole text shows
    await page.click('.ov-panel [data-o=resend]');
    t.eq((await t.jobs()).length, 0, 'yine reddedildi');
    await page.evaluate(() => window.vywoExt.ext.setWorld({ intake: true }));
    await page.click('.ov-panel [data-o=resend]');
    t.eq([(await t.jobs()).length, await page.evaluate(() => window.vywoExt.ext.outbox.length)], [1, 0], 'gönderildi');
  } },
  { name: 'B-20 sayfa yenilenince bekleme listesi boş başlar', fn: async (t) => {
    const { page } = t;
    await page.evaluate(() => { const { ext } = window.vywoExt; ext.setWorld({ bridge: false }); ext.request('popup', ['alps']); });
    await page.reload();
    await t.until(() => window.vywoExt);
    t.eq(await page.evaluate(() => [window.vywoExt.ext.outbox.length, Object.keys(localStorage).some((k) => localStorage[k].includes('outbox'))]), [0, false], 'yalnızca bu oturum');
  } },
  { name: 'B-21 popup: mesaj, sekme, ayar, tarama, tema ve görünüm isteği iptal etmez', at: 'popup/02', fn: async (t) => {
    const { page } = t;
    await page.evaluate(() => window.vywoExt.ext.setWorld({ bridge: false }));
    const ask = async () => { await page.click('[data-a=all]'); await page.click('[data-a=bulk-go]'); };
    const kept = async (what) => t.eq(await page.evaluate(() => window.vywoExt.ext.outbox.length), 6, what);
    await ask();
    await page.click('[data-a=note-close]');
    t.eq(await t.count('.note'), 0, 'mesaj kapanır');
    await kept('mesajı kapatma');
    await ask();
    await kept('aynı seçimi yeniden isteme');
    await page.keyboard.press('Escape');
    await kept('Escape');
    await page.click('#stage [data-id=downloads]');
    await page.click('#stage [data-id=media]');
    await kept('sekme');
    await page.click('[data-a=settings]');
    await page.locator('.popup label:has([data-c=theme][value=light])').click();
    await page.click('[data-a=settings-close]');
    await kept('ayarlar ve tema');
    await page.click('[data-a=scan]');
    await t.until(() => document.querySelector('.entry'));
    await kept('yeniden tarama');
    for (const view of ['overlay', 'desktop', 'components', 'popup']) await t.view(view);
    await kept('görünüm');
    await page.click('#stage [data-id=downloads]');
    t.eq(await t.count('[data-request] [data-a=unsend]'), 6, 'mesaj kapalıyken de iptal edilebilir');
  } },
  { name: 'B-21 video menüsü: kapatma, düğme ve Escape isteği iptal etmez', at: 'overlay/01', fn: async (t) => {
    const { page } = t;
    await page.evaluate(() => window.vywoExt.ext.setWorld({ bridge: false }));
    await page.click('.ov-btn');
    await page.click('[data-o=get]');
    const kept = async (what) => t.eq(await page.evaluate(() => window.vywoExt.ext.outbox.length), 1, what);
    const closings = [['kapat düğmesi', () => page.click('[data-o=close]')], ['Escape', () => page.keyboard.press('Escape')], ['video butonu', () => page.click('.ov-btn')]];
    for (const [name, close] of closings) {
      await close();
      t.eq(await t.count('.ov-panel'), 0, `${name}: menü`);
      await kept(name);
      await page.click('.ov-btn');
    }
    await page.click('.ov-panel [data-o=unsend]');
    t.eq(await page.evaluate(() => window.vywoExt.ext.outbox.length), 0, 'açık iptal');
  } },
  ...['380', '320'].flatMap((width) => ['1', '1.5'].map((scale) => ({ name: `B-22 mesajlar ana düğmeyi kaydırmaz, çift tıklama tek iş oluşturur, ${width} px ×${scale}`, fn: async (t) => {
    const { page } = t;
    const place = (sel) => page.evaluate((s) => {
      const r = document.querySelector(s).getBoundingClientRect();
      return [r.top, r.left, r.height];
    }, sel);
    // Less than half a pixel cannot be seen: the browser rounds heights to 1/64 px.
    const still = async (sel, before, text) => {
      const now = await place(sel);
      t.ok(now.every((v, i) => Math.abs(v - before[i]) < 0.5), `${text}: beklenen ${before}, gelen ${now}`);
    };
    for (const at of ['popup/01', 'popup/02', 'popup/18', 'popup/19', 'popup/20', 'popup/22']) {
      for (const online of [true, false]) for (const delay of [0, 60]) {
        await t.open(at);
        await page.click('[data-s=reset]'); // a new simulation every time
        await page.locator(`label:has([name=sh-width][value="${width}"])`).click();
        await page.locator(`label:has([name=sh-scale][value="${scale}"])`).click();
        const what = `${at} ${width} px ×${scale} ${online ? 'bağlı' : 'bağlantısız'} ${delay} ms`;
        if (!online) await page.evaluate(() => window.vywoExt.ext.setWorld({ bridge: false }));
        const bulk = ['popup/02', 'popup/20', 'popup/22'].includes(at);
        if (bulk && at !== 'popup/22') await page.click('[data-a=all]');
        const sel = bulk ? '[data-a=bulk-go]' : '[data-a=get]';
        await page.locator(sel).scrollIntoViewIfNeeded();
        const before = await place(sel);
        const { x, y, width: w, height: h } = await page.locator(sel).boundingBox();
        await page.mouse.move(x + w / 2, y + h / 2);
        await page.mouse.down({ clickCount: 1 });
        await page.mouse.up({ clickCount: 1 });
        await still(sel, before, `${what}: ilk mesaj`);
        const count = () => page.evaluate(() => window.vywoExt.engine.jobs.length + window.vywoExt.ext.outbox.length);
        const first = await count();
        if (delay) await page.waitForTimeout(delay); // the pause of a real double click
        await page.mouse.down({ clickCount: 2 });
        await page.mouse.up({ clickCount: 2 });
        await still(sel, before, `${what}: ikinci mesaj`);
        t.eq(first, bulk ? 6 : 1, `${what}: iş`);
        t.eq([await count(), await page.evaluate(() => window.vywoExt.ext.popup.tab)], [first, 'media'], `${what}: çift tıklama`);
        const covered = await page.evaluate(() => [...document.querySelectorAll('.x-foot .btn, .note button')].filter((el) => {
          el.scrollIntoView({ block: 'nearest' });
          const r = el.getBoundingClientRect();
          return !el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
        }).map((el) => el.textContent));
        t.eq(covered, [], `${what}: örtülen düğme`);
        await page.click('[data-a=note-close]');
        await still(sel, before, `${what}: mesaj kapanınca`);
      }
    }
  } }))),
  { name: 'B-22 çift tıklamanın ikinci tıklaması yeni gelen düğmeyi çalıştırmaz', at: 'popup/02', fn: async (t) => {
    const { page } = t;
    await page.evaluate(() => { const { ext } = window.vywoExt; ext.setWorld({ bridge: false }); for (const k of ['alps', 'kahve', 'podcast']) ext.request('popup', [k]); });
    await page.click('#stage [data-id=downloads]');
    await page.dblclick('[data-request] [data-a=unsend]');
    t.eq(await t.count('[data-request]'), 2, 'yalnızca tıklanan istek iptal olur');
    await t.open('popup/17');
    await page.evaluate(() => { const { ext } = window.vywoExt; ext.answer('popup', 'no'); ext.setPref({ quick: false, warn: false }); });
    await page.dblclick('[data-a=get]');
    t.eq((await t.jobs()).length, 1, 'onay sorusu çift tıklamayla geçilmez');
    t.ok(await t.count('.ask'), 'soru açık kalır');
    await page.evaluate(() => window.vywoExt.ext.resetPrefs());
    await t.open('overlay/01');
    await page.click('.ov-btn');
    await page.dblclick('[data-o=get]');
    t.eq([(await t.jobs()).length, await page.evaluate(() => window.vywoExt.ext.player.playing)], [1, false], 'video butonu');
  } },
  { name: 'B-22 klavyeyle art arda basış tek iş oluşturur ve odak düğmede kalır', at: 'popup/22', fn: async (t) => {
    const { page } = t;
    await page.focus('[data-a=bulk-go]');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    t.eq((await t.jobs()).length, 6, 'iş sayısı');
    t.eq(await t.focus(), 'bulk-go', 'odak');
  } },
  { name: 'dinleyiciler: ekran ve istek değişimleri dinleyici biriktirmez', at: 'overlay/01', fn: async (t) => {
    const { page } = t;
    const total = await page.evaluate(() => {
      const add = EventTarget.prototype.addEventListener;
      const remove = EventTarget.prototype.removeEventListener;
      const seen = { n: 0 };
      EventTarget.prototype.addEventListener = function (...a) { seen.n += 1; return add.apply(this, a); };
      EventTarget.prototype.removeEventListener = function (...a) { seen.n -= 1; return remove.apply(this, a); };
      const { ext } = window.vywoExt;
      for (let i = 0; i < 200; i += 1) {
        ext.setWorld({ bridge: false });
        ext.request(i % 2 ? 'overlay' : 'popup', ['alps']);
        ext.toggleMenu(true);
        ext.drop();
        ext.toggleMenu(false);
      }
      return seen.n;
    });
    t.eq(total, 0, 'eklenen dinleyici');
  } },
  { name: 'erişilebilirlik: hareket azaltılınca animasyon çalışmaz', at: 'popup/10', options: { reducedMotion: 'reduce' }, fn: async (t) => {
    t.eq(await t.page.evaluate(() => document.getAnimations().length), 0, 'animasyon');
  } },
  { name: 'başarım: boşta çizim yok, görünmeyen oynatıcı durur', at: 'overlay/01', fn: async (t) => {
    const { page } = t;
    await page.click('.controls [data-w=play]');
    await t.until(() => window.vywoExt.ext.player.at > 0);
    for (const view of ['popup', 'overlay', 'desktop', 'components']) {
      await t.view(view);
      t.eq(await page.evaluate(() => window.vywoExt.ext.player.playing), false, `${view}: oynatma`);
      await page.waitForTimeout(150);
      const changes = await page.evaluate(() => new Promise((done) => {
        let n = 0;
        const seen = new MutationObserver((list) => (n += list.length));
        seen.observe(document, { subtree: true, childList: true, characterData: true, attributes: true });
        setTimeout(() => done(n), 900);
      }));
      t.eq(changes, 0, `${view}: boşta DOM değişikliği`);
    }
  } },
];
for (const theme of ['dark', 'light']) run(`eklenti akışları, ${theme}`, cases.map((c) => ({ ...c, name: `${c.name} (${theme})`, theme })));
