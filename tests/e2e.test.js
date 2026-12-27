const { run, paste, alone, ready, settle, ALP } = require('./lib');
const jobs = (t) => t.page.evaluate(() => window.vywo.engine.jobs.map((j) => [window.VYWO_I18N.say(j.title), j.state, j.fmt, j.q]));
const group = (name) => `[data-group=${name}]`;
const cardOf = (name, title) => `${group(name)} li:has(h3:text-is("${title}"))`;

const acceptance = async (t) => {
  const { page } = t;
  t.eq(await t.focus(), 'link', 'açılışta odak');
  // Bağlantı ekle
  // This state lasts 1.5 s, so the wait starts first: a busy computer must not miss it.
  const checking = page.waitForSelector('#composer[data-now=checking] .checking');
  checking.catch(() => {}); // reported below
  await paste(page, ALP);
  t.ok(await checking, 'inceleme durumu görünmedi');
  await ready(page);
  t.eq(await t.text('#pv-title'), 'Alpler’de bir sabah', 'önizleme başlığı');
  t.eq(await t.text('#pv-time'), '12:48', 'önizleme süresi');
  t.ok(await page.evaluate(() => document.querySelector('#pv-img').naturalWidth > 0), 'küçük resim yüklenmedi');
  t.eq(await page.locator('#quality .tile').count(), 6, 'kalite sayısı');
  // Kalite seç
  await page.locator('#quality .tile', { hasText: '720p' }).click();
  t.has(await t.text('#sum'), 'MP4 · 720p · yaklaşık 145 MB', 'seçim özeti');
  t.eq(await page.inputValue('#folder'), 'D:\\Videolar\\VYWO', 'hedef klasör');
  await page.click('#submit');
  t.has(await t.text('#toasts'), 'Kuyruğa eklendi', 'bildirim');
  t.eq(await page.inputValue('#link'), '', 'alan temizlenmedi');
  t.eq(await t.focus(), 'link', 'ekledikten sonra odak');
  t.has(await t.text('#sum'), 'MP4 · 720p', 'son profil güncellenmedi');
  // Kuyruktan izle
  await page.click('#toasts .btn');
  await page.waitForSelector('#page-indirmeler:not([hidden])');
  t.eq(await t.focus(), 't-indirmeler', 'kuyruğa geçince odak');
  t.eq((await jobs(t)).at(-1), ['Alpler’de bir sabah', 'waiting', 'mp4', 720], 'kuyruk kaydı');
  // At this speed the state is short. The page itself slows down when it is reached,
  // because a busy computer can be too late to see it from outside.
  await page.evaluate(() => {
    const { engine } = window.vywo;
    const job = engine.jobs.at(-1);
    engine.on('change', () => {
      if (window.slowed || job.state !== 'downloading') return;
      window.slowed = true;
      engine.speedup = 1;
    });
    engine.speedup = 40;
  });
  await t.until(() => window.slowed);
  const id = await page.evaluate(() => window.vywo.engine.jobs.at(-1).id);
  const card = `${group('running')} li[data-id="${id}"]`;
  const read = () => page.evaluate((s) => { const li = document.querySelector(s); return { v: Number(li.querySelector('.track').getAttribute('aria-valuenow')), facts: li.querySelector('.facts').textContent, pct: li.querySelector('.pct').textContent }; }, card);
  await t.until((s) => / MB\/s/.test(document.querySelector(s)?.querySelector('.facts').textContent), card);
  const a = await read();
  await page.waitForTimeout(1300);
  const b = await read();
  t.ok(b.v > a.v || b.facts !== a.facts, `ilerleme akmıyor: ${JSON.stringify([a, b])}`);
  t.ok(/\d+ MB \/ \d+ MB.*MB\/s.*\d\d:\d\d kaldı/.test(b.facts), `hız ve kalan süre: ${b.facts}`);
  t.ok(/^%\d+$/.test(b.pct), `yüzde: ${b.pct}`);
  t.ok(await page.isVisible(`${card} [data-act=pause]`) && await page.isVisible(`${card} [data-act=cancel]`), 'işlem düğmeleri yok');
  await t.speed(40);
  await t.until((i) => window.vywo.engine.find(i).state === 'done', id);
  t.ok(await page.isVisible(`${group('done')} li[data-id="${id}"]`), 'tamamlananlarda yok');
  // Hata ve yeniden deneme
  await page.click('.side a[href="#ana"]');
  await paste(page, 'https://example.org/kapadokya');
  await ready(page);
  await page.click('#submit');
  await page.click('.side a[href="#indirmeler"]');
  const kid = await page.evaluate(() => window.vywo.engine.jobs.at(-1).id);
  await t.until((i) => window.vywo.engine.find(i).state === 'failed', kid);
  const failed = `${group('failed')} li[data-id="${kid}"]`;
  t.has(await t.text(`${failed} .why`), 'Bağlantı kesildi. İnternetini kontrol edip yeniden dene. İndirme %45 noktasından sürer.', 'hata metni');
  await page.click(`${failed} summary`);
  t.has(await t.text(`${failed} pre`), 'WinError 10054', 'teknik ayrıntı');
  await t.speed(2);
  await page.click(`${failed} [data-act=retry]`);
  await t.until((i) => window.vywo.engine.find(i).state === 'downloading', kid);
  t.has(await t.text(`${group('running')} li[data-id="${kid}"] .facts`), '2. deneme', 'deneme sayısı');
  t.ok(await page.evaluate((i) => window.vywo.engine.find(i).got / window.vywo.engine.find(i).size >= 0.45, kid), 'kaldığı yerden sürmedi');
  await t.speed(40);
  await t.until((i) => window.vywo.engine.find(i).state === 'done', kid);
  await page.click('.side a[href="#kutuphane"]');
  t.eq(await t.text('#shelf li:first-child h3'), 'Kapadokya’da balon turu', 'kütüphanede ilk kayıt');
  await page.click('.side a[href="#gecmis"]');
  const today = (await page.locator('#hist tbody').first().innerText()).replace(/\s+/g, ' ');
  t.ok(today.includes('Tamamlandı') && today.includes('Başarısız'), `geçmiş: ${today.slice(0, 200)}`);
};

const cases = [
  { name: 'kabul akışı, koyu', theme: 'dark', fn: acceptance },
  { name: 'kabul akışı, açık', theme: 'light', fn: acceptance },
  { name: 'kabul akışı, 480 px', theme: 'dark', width: 480, height: 900, fn: async (t) => {
    const { page } = t;
    await paste(page, ALP); await ready(page);
    await page.locator('#quality .tile', { hasText: '480p' }).click();
    await page.click('#submit');
    await page.click('#nav-toggle');
    await page.click('.side a[href="#indirmeler"]');
    await page.waitForSelector('#page-indirmeler:not([hidden])');
    t.eq(await t.focus(), 't-indirmeler', 'odak');
    t.eq((await jobs(t)).at(-1), ['Alpler’de bir sabah', 'waiting', 'mp4', 480], 'kuyruk kaydı');
    await page.click(`${group('failed')} [data-act=retry]`);
    t.eq((await jobs(t)).find((j) => j[0].startsWith('Kapadokya'))[1], 'waiting', 'yeniden deneme sıraya girmeli');
  } },
  { name: 'yalnızca klavye ile ekleme', fn: async (t) => {
    const { page } = t; const k = page.keyboard;
    await k.type(ALP);
    await ready(page);
    const tabTo = async (test) => { for (let i = 0; i < 40; i += 1) { if (await page.evaluate(test)) return; await k.press('Tab'); } t.ok(false, `Tab ile ulaşılamadı: ${test}`); };
    await tabTo(() => document.activeElement.name === 'quality');
    await k.press('ArrowRight');
    t.has(await t.text('#sum'), '720p', 'ok tuşuyla kalite');
    await tabTo(() => document.activeElement.id === 'submit');
    await k.press('Enter');
    t.eq((await jobs(t)).at(-1).slice(1), ['waiting', 'mp4', 720], 'kuyruk');
    await page.evaluate(() => document.querySelector('.side a[href="#indirmeler"]').focus());
    await k.press('Enter');
    await settle(page, 'indirmeler');
    await tabTo(() => document.activeElement.dataset.act === 'pause');
    await k.press('Enter');
    t.eq(await t.focus(), 'resume', 'duraklatınca odak aynı düğmede kalmalı');
    await k.press('Enter');
    // Boş yer sıradakine geçti: iş sıranın başına döner, odak onunla gider.
    t.eq(await page.evaluate(() => document.activeElement.closest('[data-group]').dataset.group), 'waiting', 'odak işle birlikte sıraya gitmeli');
    t.eq(await t.focus(), 'down', 'odak kullanılabilir düğmede olmalı');
    t.has(await t.text('#toasts'), 'Sıranın başına alındı', 'bildirim');
    await tabTo(() => document.activeElement.dataset.act === 'retry');
    await k.press('Enter');
    t.ok((await t.focus()) !== 'BODY', 'yeniden deneyince odak kayboldu');
  } },
  { name: 'bağlantı alanı: boş, geçersiz, tamamlanan adres', fn: async (t) => {
    const { page } = t;
    await page.press('#link', 'Enter');
    t.eq(await t.text('#link-msg'), 'Önce bir bağlantı ekle.', 'boş');
    await page.fill('#link', 'alpler videosu');
    t.eq(await page.locator('#link-msg').innerText(), '', 'yazınca hata silinmeli');
    await page.press('#link', 'Enter');
    t.has(await t.text('#link-msg'), 'Bu bir web bağlantısı değil', 'geçersiz');
    t.eq(await page.getAttribute('#link', 'aria-invalid'), 'true', 'aria-invalid');
    t.eq(await t.focus(), 'link', 'odak');
    await page.fill('#link', 'example.org/alpler');
    await ready(page);
    t.eq(await page.inputValue('#link'), ALP, 'https eklenmeli');
    await page.click('#link-clear');
    t.eq(await page.getAttribute('#composer', 'data-now'), 'idle', 'temizle');
    t.ok(await page.isVisible('#paste'), 'Yapıştır düğmesi geri gelmeli');
    await page.fill('#link', 'javascript:alert(1)');
    await page.press('#link', 'Enter');
    t.has(await t.text('#link-msg'), 'Bu bir web bağlantısı değil', 'javascript: reddedilmeli');
  } },
  { name: 'yapıştır düğmesi ve pencereye yapıştırma', route: 'gecmis', fn: async (t) => {
    const { page } = t;
    const copied = () => page.evaluate((v) => navigator.clipboard.writeText(v), ALP);
    await alone(async () => {
      await copied();
      await page.focus('#t-gecmis');
      await page.keyboard.press('Control+V');
    });
    await page.waitForSelector('#page-ana:not([hidden])');
    await ready(page);
    t.eq(await t.focus(), 'link', 'odak');
    await page.click('#link-clear');
    await alone(async () => {
      await copied();
      await page.click('#paste');
      await t.until(() => document.querySelector('#link').value);
    });
    await ready(page);
  } },
  { name: 'Enter: inceleme bitince son profille ekler', fn: async (t) => {
    const { page } = t;
    await page.fill('#link', ALP);
    await page.press('#link', 'Enter');
    t.has(await t.text('#check-note'), 'İnceleme bitince MP4 · 1080p olarak inecek.', 'not');
    await t.until(() => window.vywo.engine.jobs.length === 7);
    t.eq((await jobs(t)).at(-1).slice(1), ['waiting', 'mp4', 1080], 'kuyruk');
    await t.speed(0.3); // checking takes 5 seconds, so a busy computer can still reach the button
    await page.fill('#link', ALP);
    await page.waitForSelector('#composer[data-now=checking]');
    await page.click('#check-stop');
    await page.waitForTimeout(5500);
    t.eq(await page.getAttribute('#composer', 'data-now'), 'idle', 'vazgeçince önizleme gelmemeli');
  } },
  { name: 'inceleme hataları ve çerez ayarı', fn: async (t) => {
    const { page } = t;
    await page.fill('#link', 'https://example.org/iletisim');
    await page.waitForSelector('#composer[data-now=failed]');
    t.has(await t.text('#link-fail'), 'indirilebilir medya bulunamadı', 'medya yok');
    t.ok(!(await page.isVisible('#submit')), 'hata durumunda ekleme düğmesi görünmemeli');
    await page.fill('#link', 'https://example.org/uyelere-ozel/dalis');
    await page.waitForSelector('#link-fail:has-text("giriş istiyor")');
    await page.click('#link-fail a');
    await page.waitForSelector('#page-ayarlar:not([hidden])');
    t.eq(await t.focus(), 'set-cookies', 'odak çerez ayarına gitmeli');
    await page.selectOption('#set-cookies', 'chrome');
    await page.click('.side a[href="#ana"]');
    await page.click('#check-again');
    await ready(page);
    t.eq(await t.text('#pv-title'), 'Kaş’ta tüplü dalış', 'çerezle açılmalı');
  } },
  { name: 'eksik kalite, yalnızca ses, liste, kesit', fn: async (t) => {
    const { page } = t;
    await page.fill('#link', 'https://example.org/dogu-ekspresi'); await ready(page);
    t.has(await t.text('#q-note'), '1080p bu videoda yok, en yakın kalite seçildi.', 'kalite notu');
    t.has(await t.text('#sum'), '720p', 'yakın kalite');
    await page.click('#submit');
    t.has(await t.text('#sum'), 'MP4 · 1080p', 'yedek kalite profili bozmamalı');
    await page.fill('#link', 'https://ses.example/bolum-42'); await ready(page);
    t.eq(await page.locator('#fmt label').allInnerTexts(), ['MP3 ses', 'WAV kayıpsız'], 'ses biçimleri');
    t.has(await t.text('#pv-info'), 'Yalnızca ses', 'ses notu');
    await page.fill('#link', 'https://example.org/liste/evde-kahve'); await ready(page);
    t.has(await t.text('#pv-info'), '24 videoluk liste', 'liste');
    await page.click('.more summary');
    t.ok(!(await page.isVisible('#clip-a')), 'listede kesit alanı olmamalı');
    await page.click('#list-row');
    t.ok(await page.isVisible('#clip-a'), 'tek videoda kesit alanı olmalı');
    t.has(await t.text('#sum'), '215 MB', 'tek video boyutu');
    await page.fill('#clip-a', '01:90'); await page.press('#clip-a', 'Tab');
    t.has(await t.text('#clip-msg'), 'Süreyi dk:sn olarak yaz', 'hatalı süre');
    await page.click('#submit');
    t.eq(await t.focus(), 'clip-a', 'hatalı alana odak');
    await page.fill('#clip-a', '03:00'); await page.fill('#clip-b', '02:00'); await page.press('#clip-b', 'Tab');
    t.has(await t.text('#clip-msg'), 'Bitiş, başlangıçtan sonra olmalı.', 'ters kesit');
    await page.fill('#clip-b', '09:00'); await page.press('#clip-b', 'Tab');
    t.has(await t.text('#clip-msg'), 'Bitiş, toplam süreyi (08:36) aşıyor.', 'uzun kesit');
    await page.fill('#clip-a', '01:00'); await page.fill('#clip-b', '02:00'); await page.press('#clip-b', 'Tab');
    t.has(await t.text('#sum'), 'yaklaşık 25 MB', 'kesit boyutu');
    await page.click('#submit');
    await page.click('.side a[href="#indirmeler"]');
    await t.speed(40);
    await t.until(() => window.vywo.engine.jobs.at(-1).state === 'downloading');
    await t.speed(0.01);
    const card = `${group('running')} li:has-text("Kesit 01:00-02:00")`;
    await page.waitForSelector(card);
    t.ok(!(await page.isVisible(`${card} [data-act=pause]`)), 'kesitte Duraklat olmamalı');
    t.ok(await page.isVisible(`${card} [data-act=cancel]`), 'kesitte İptal olmalı');
  } },
  { name: 'profil düzenleme', fn: async (t) => {
    const { page } = t;
    await page.click('#profile-edit');
    await page.locator('#fmt label', { hasText: 'MP3' }).click();
    await page.locator('#quality .tile', { hasText: '192' }).click();
    t.eq(await page.getAttribute('#profile-edit', 'aria-expanded'), 'true', 'açık durumu');
    await page.click('#profile-edit');
    t.has(await t.text('#sum'), 'MP3 · 192 kbps', 'profil');
    await page.fill('#link', ALP); await ready(page);
    t.has(await t.text('#sum'), 'MP3 · 192 kbps', 'önizleme profili kullanmalı');
  } },
  { name: 'kuyruk: duraklat, sürdür, sırala, geri al', route: 'indirmeler', fn: async (t) => {
    const { page } = t;
    const first = () => page.evaluate(() => window.vywo.engine.jobs.filter((j) => j.state === 'waiting').map((j) => window.VYWO_I18N.say(j.title)));
    await page.click('#hold');
    t.eq((await jobs(t)).filter((j) => j[1] === 'paused').length, 2, 'tümü durmalı');
    t.eq(await t.text('#hold'), 'Tümünü sürdür', 'düğme metni');
    await page.waitForTimeout(700);
    t.eq((await jobs(t)).filter((j) => j[1] === 'waiting').length, 2, 'sıradakiler başlamamalı');
    t.has(await t.text('#st-flow'), 'Kuyruk duraklatıldı', 'durum çubuğu');
    await page.click('#hold');
    t.eq((await jobs(t)).filter((j) => j[1] === 'downloading').length, 2, 'sürmeli');
    const before = await first();
    t.eq(await page.getAttribute(`${group('waiting')} li:first-child [data-act=up]`, 'aria-disabled'), 'true', 'ilk satır yukarı taşınamaz');
    await page.click(`${group('waiting')} li:first-child [data-act=down]`);
    t.eq(await first(), [...before].reverse(), 'sıra değişmeli');
    t.eq(await t.focus(), 'down', 'taşıyınca odak');
    await page.click(cardOf('running', 'Boğaz’da gece çekimi') + ' [data-act=cancel]');
    t.ok(!(await jobs(t)).some((j) => j[0].startsWith('Boğaz')), 'iptal');
    t.ok((await t.focus()) !== 'BODY', 'iptalden sonra odak kayboldu');
    await page.keyboard.press('Control+Z');
    t.ok((await jobs(t)).some((j) => j[0].startsWith('Boğaz')), 'Ctrl+Z geri almalı');
    t.eq(await page.locator('.toast').count(), 0, 'geri alınca bildirim kapanmalı');
    await page.click('#clear-waiting');
    t.eq(await first(), [], 'sıra temizlenmeli');
    await page.click('.toast .btn');
    t.ok((await first()).length >= 2, 'temizleme geri alınmalı');
    await page.click('#clear-done');
    t.ok(!(await page.isVisible(group('done'))), 'tamamlananlar kalkmalı');
  } },
  { name: 'kuyruk: tek işi duraklatınca sıradaki başlar', route: 'indirmeler', fn: async (t) => {
    const { page } = t;
    await t.speed(0.01); // "preparing" lasts 0.9 s, a busy computer must not miss it
    await page.click(cardOf('running', 'Boğaz’da gece çekimi') + ' [data-act=pause]');
    t.eq((await jobs(t)).find((j) => j[0].startsWith('V60'))[1], 'preparing', 'sıradaki başlamalı');
    await t.speed(1);
    await page.click(cardOf('running', 'Boğaz’da gece çekimi') + ' [data-act=resume]');
    t.eq((await jobs(t)).find((j) => j[0].startsWith('Boğaz'))[1], 'waiting', 'yer yoksa sıraya girmeli');
    t.has(await t.text(`${group('waiting')} li:first-child`), 'Boğaz', 'sıranın başına');
  } },
  { name: 'boş durumlar', fn: async (t) => {
    const { page } = t;
    await page.click('.proto'); await page.click('#sc-empty');
    t.ok(await page.isVisible('#active-none'), 'ana ekran boş metni');
    t.eq(await t.text('#submit'), 'İndir', 'boş yuvada düğme İndir olmalı');
    for (const [route, sel, text] of [['indirmeler', '#queue-empty', 'Kuyruk boş'], ['kutuphane', '#lib-empty', 'Kütüphane boş'], ['gecmis', '#hist-empty', 'Geçmiş boş'], ['studio', '#studio-pick', 'bir dosya seç']]) {
      await page.click(`.side a[href="#${route}"]`);
      t.has(await t.text(sel), text, route);
    }
    t.eq(await page.title(), 'VYWO', 'başlık');
    t.has(await t.text('#st-flow'), 'Süren indirme yok', 'durum çubuğu');
  } },
  { name: 'kütüphane: arama, tür, sıralama, silme', route: 'kutuphane', fn: async (t) => {
    const { page } = t;
    const titles = () => page.locator('#shelf h3').allInnerTexts();
    await page.fill('#lib-q', 'KIŞIN'); t.eq(await titles(), ['Kışın Doğu Ekspresi'], 'Türkçe arama');
    await page.fill('#lib-q', 'olmayan'); t.has(await t.text('#lib-none'), '“olmayan” ile eşleşen dosya yok.', 'sonuç yok');
    await page.fill('#lib-q', '');
    await page.locator('#lib-kind label', { hasText: 'Ses' }).click(); t.eq((await titles()).length, 2, 'ses filtresi');
    await page.locator('#lib-kind label', { hasText: 'Tümü' }).click();
    await page.selectOption('#lib-sort', 'name'); t.eq((await titles())[0], 'Bölüm 42: Sesin tasarımı', 'ada göre');
    await page.selectOption('#lib-sort', 'new');
    const count = (await titles()).length;
    await page.focus('#shelf li:first-child [data-act=erase]'); await page.keyboard.press('Enter');
    t.eq((await titles()).length, count - 1, 'silme');
    t.ok((await t.focus()) !== 'BODY', 'silince odak kayboldu');
    await page.click('.toast .btn'); t.eq((await titles()).length, count, 'geri alma');
    t.ok(await page.isVisible('.missing [data-act=find]'), 'eksik dosya eylemi');
    await page.click('.missing [data-act=again]');
    await ready(page); t.eq(await t.text('#pv-title'), 'Odaklanmak için iki saat piyano', 'yeniden indir doğru videoyu açmalı');
  } },
  { name: 'studio: kes, dönüştür, ses, dışa aktar', route: 'studio', fn: async (t) => {
    const { page } = t;
    await page.focus('#cut-a'); await page.keyboard.press('ArrowRight');
    t.eq(await page.inputValue('#st-a'), '01:48', 'tutamaç klavye');
    await page.fill('#st-b', '01:00'); await page.press('#st-b', 'Tab');
    t.has(await t.text('#st-msg'), 'Bitiş, başlangıçtan sonra olmalı.', 'hata');
    await page.click('#editor [type=submit]'); t.eq(await t.focus(), 'st-b', 'hatalı alana odak');
    await page.fill('#st-b', '02:48'); await page.press('#st-b', 'Tab');
    t.has(await t.text('#st-sum'), 'Süre 01:00', 'süre');
    await page.locator('#st-tool label', { hasText: 'Dönüştür' }).click();
    await page.selectOption('#st-type', 'webm'); await page.selectOption('#st-res', '720');
    t.eq(await t.text('#st-ext'), '.webm', 'uzantı');
    await page.locator('#st-tool label', { hasText: 'Ses çıkar' }).click();
    t.eq(await t.text('#st-ext'), '.mp3', 'ses uzantısı');
    await page.fill('#st-name', 'dalış: sesi?'); t.eq(await page.inputValue('#st-name'), 'dalış sesi', 'geçersiz karakterler');
    await page.click('#editor [type=submit]');
    t.has(await t.text('.toast'), 'Dışa aktarma kuyruğa eklendi: dalış sesi', 'bildirim');
    await page.click('.side a[href="#indirmeler"]');
    await t.speed(60);
    await t.until(() => window.vywo.engine.jobs.some((j) => j.tool && j.state === 'done'));
    await page.click('.side a[href="#kutuphane"]');
    t.has((await page.locator('#shelf h3').allInnerTexts()).join('|'), 'dalış sesi', 'kütüphaneye eklenmeli');
    await page.click('#shelf li:has(h3:text-is("Bölüm 42: Sesin tasarımı")) [data-act=edit]');
    t.has(await t.text('#studio-file'), 'Bölüm 42', 'dosya');
    t.eq(await page.locator('#st-tool label:visible').allInnerTexts(), ['Kes', 'Dönüştür'], 'ses dosyasında araçlar');
    await page.click('#studio-other');
    t.ok((await page.locator('#studio-recent li').count()) > 0, 'dosya seçimi');
    await page.click('#studio-recent li:first-child button'); t.ok(await page.isVisible('#editor'), 'seçilen dosya açılmalı');
  } },
  { name: 'geçmiş: süz, sil, temizle', route: 'gecmis', fn: async (t) => {
    const { page } = t;
    const rows = () => page.locator('#hist tr[data-id]').count();
    const all = await rows();
    await page.locator('#hist-kind label', { hasText: 'Yarım kalan' }).click(); t.eq(await rows(), 3, 'yarım kalanlar');
    await page.locator('#hist-kind label', { hasText: 'Tümü' }).click();
    await page.focus('#hist tr[data-id] [data-act=drop]'); await page.keyboard.press('Enter');
    t.eq(await rows(), all - 1, 'kayıt silme'); t.ok((await t.focus()) !== 'BODY', 'odak');
    await page.keyboard.press('Control+Z'); t.eq(await rows(), all, 'geri alma');
    await alone(async () => {
      await page.click('#hist tr[data-id] [data-act=copy]');
      await page.waitForSelector('.toast:has-text("Kopyalandı")');
      t.has(await page.evaluate(() => navigator.clipboard.readText()), 'https://example.org/video/', 'pano');
    });
    await page.click('#hist-clear'); await page.click('#ask button:has-text("Vazgeç")'); t.eq(await rows(), all, 'vazgeçince kalmalı');
    await page.click('#hist-clear'); await page.keyboard.press('Escape'); t.eq(await rows(), all, 'Escape sonrası kalmalı');
    await page.click('#hist-clear'); await page.click('#ask button:has-text("Geçmişi temizle")');
    await page.waitForSelector('#hist-empty:not([hidden])'); t.eq(await t.focus(), 't-gecmis', 'odak');
  } },
  { name: 'ayarlar', route: 'ayarlar', fn: async (t) => {
    const { page } = t;
    await page.locator('label:has([name=set-theme][value=light])').click(); t.eq(await page.getAttribute('html', 'data-theme'), 'light', 'açık tema');
    await page.reload(); await page.waitForFunction(() => window.vywo); t.eq(await page.getAttribute('html', 'data-theme'), 'light', 'tema hatırlanmalı');
    t.ok(await page.isChecked('[name=set-theme][value=light]'), 'seçili tema');
    await page.click('#theme-toggle'); t.eq(await page.getAttribute('html', 'data-theme'), 'dark', 'hızlı tema');
    await page.locator('label:has([name=set-parallel][value="3"])').click();
    t.eq((await jobs(t)).filter((j) => ['downloading', 'preparing'].includes(j[1])).length, 3, 'üçüncü indirme başlamalı');
    await page.selectOption('#set-rate', '5'); t.ok(await page.isDisabled('#set-parts'), 'hız sınırında parça ayarı kapanmalı');
    t.has(await t.text('#parts-note'), 'parçalar sırayla iner', 'açıklama');
    await page.click('#ytdlp-update'); await page.waitForSelector('#ytdlp-note:has-text("kuruldu")');
    await page.click('#log-open'); t.has(await t.text('#log-text'), 'Başlatıldı', 'günlük'); await page.click('#logbox [value=ok]');
    await page.click('[data-win=close]'); t.has(await t.text('#ask'), '3 indirme sürüyor', 'kapatma sorusu');
    await page.click('#ask button:has-text("Tepsiye küçült")'); await page.waitForSelector('.toast:has-text("tepside")');
    await page.click('label:has(#set-tray)'); await page.click('[data-win=close]');
    t.ok(!(await page.isVisible('#ask')), 'tepsi ayarı açıkken soru çıkmamalı');
    await page.click('label:has(#set-motion)'); t.eq(await page.getAttribute('html', 'data-motion'), 'off', 'animasyon');
  } },
  { name: 'menü: geniş, ray, çekmece', width: 1200, fn: async (t) => {
    const { page } = t;
    const nav = () => page.getAttribute('#app', 'data-nav');
    await page.keyboard.press('Control+B'); t.eq(await nav(), 'closed', 'Ctrl+B');
    t.eq(await page.getAttribute('#nav-toggle', 'aria-expanded'), 'false', 'aria-expanded');
    await page.setViewportSize({ width: 800, height: 800 }); t.eq(await nav(), 'closed', 'dar pencere');
    await page.click('#nav-toggle'); t.eq(await nav(), 'open', 'çekmece');
    t.ok(await page.evaluate(() => document.querySelector('#main').inert), 'arka plan etkisiz olmalı');
    await page.keyboard.press('Escape'); t.eq(await nav(), 'closed', 'Escape'); t.eq(await t.focus(), 'nav-toggle', 'odak');
    await page.click('#nav-toggle'); await page.click('#nav-toggle'); t.eq(await nav(), 'closed', 'aynı düğme çekmeceyi kapatmalı');
    await page.click('#nav-toggle'); await page.click('#scrim', { position: { x: 600, y: 400 } }); t.eq(await nav(), 'closed', 'dışına tıklama');
    await page.click('#nav-toggle'); await page.click('.side a[href="#gecmis"]'); t.eq(await nav(), 'closed', 'seçince kapanmalı'); t.eq(await t.focus(), 't-gecmis', 'odak');
    await page.setViewportSize({ width: 1200, height: 800 }); await page.waitForTimeout(100); t.eq(await nav(), 'closed', 'kullanıcı tercihi korunmalı');
  } },
  { name: 'toplu ekleme ve güvenli metin', fn: async (t) => {
    const { page } = t;
    await page.click('#batch-open');
    await page.click('#batch-ok'); t.has(await t.text('#batch-note'), 'Önce en az bir bağlantı ekle.', 'boş toplu ekleme'); t.ok(await page.isVisible('#batch'), 'pencere açık kalmalı');
    await page.fill('#batch-text', 'https://example.org/a?x=<img src=x onerror=alert(1)>\nhttps://example.org/b\n# not\nhttps://example.org/b\nbozuk satır');
    t.has(await t.text('#batch-note'), '2 bağlantı MP4 · 1080p olarak inecek. 1 satır bağlantı olmadığı için atlanacak.', 'özet');
    await page.setInputFiles('#batch-file', { name: 'liste.txt', mimeType: 'text/plain', buffer: Buffer.from('https://example.org/c\r\n') });
    await page.waitForFunction(() => document.querySelector('#batch-note').textContent.startsWith('3 '));
    await page.click('#batch-ok');
    t.eq((await jobs(t)).length, 9, 'üç iş eklenmeli');
    await page.click('.side a[href="#indirmeler"]');
    t.eq(await page.locator('h3 img').count(), 0, 'HTML kaçışı');
    t.has(await t.text(`${group('waiting')} li:last-child`), 'Bilgileri sırası gelince alınır', 'bekleyen bilgi');
    await t.speed(100);
    await t.until(() => window.vywo.engine.jobs.at(-1).size > 0);
    t.ok(!(await t.text(`[data-id="${await page.evaluate(() => window.vywo.engine.jobs.at(-1).id)}"] h3`)).includes('example.org/'), 'başlık gelmeli');
  } },
  { name: 'tarayıcı eklentisinden bağlantı', route: 'eklentiler', fn: async (t) => {
    const { page } = t;
    await page.click('.proto'); await page.click('#sc-extension');
    t.has(await t.text('.toast'), 'Chrome eklentisinden geldi: Yağmurda tek başına kamp', 'otomatik');
    t.eq((await jobs(t)).length, 7, 'kuyruğa girmeli');
    await page.click('label:has(#set-auto)');
    await page.click('.proto'); await page.click('#sc-extension');
    await ready(page); t.eq(await t.text('#pv-title'), 'Yağmurda tek başına kamp', 'önizlemeye düşmeli');
  } },
];
run('akış', cases, { limit: 5 });
