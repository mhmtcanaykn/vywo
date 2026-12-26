// Cases for the audited findings in BUGS.md, in both themes.
const { run, ready, settle, ALP } = require('./lib');

const jobs = (t) => t.page.evaluate(() => window.vywo.engine.jobs.map(({ id, title, state, fmt, q, sec, size, count, error }) => ({ id, title, state, fmt, q, sec, size, count: count || 0, error: error || null })));
const last = async (t) => (await jobs(t)).at(-1);
const go = async (t, route) => {
  await t.page.evaluate((r) => (location.hash = r), route);
  await settle(t.page, route);
};
const empty = async (t) => {
  await t.page.click('.proto');
  await t.page.click('#sc-empty');
};
const single = async (t, url) => {
  await t.page.fill('#link', url);
  await ready(t.page);
  await t.page.click('#submit');
};
const batch = async (t, ...urls) => {
  await t.page.click('#batch-open');
  await t.page.fill('#batch-text', urls.join('\n'));
  await t.page.click('#batch-ok');
};
const setProfile = async (t, fmt, quality) => {
  await t.page.locator('#fmt label', { hasText: fmt }).click();
  if (quality) await t.page.locator('#quality .tile', { hasText: quality }).click();
};
const card = (id) => `#page-indirmeler li[data-id="${id}"]`;

const cases = {
  'B-01 medyasız sayfa toplu girişte de reddedilir': async (t) => {
    await empty(t);
    await t.page.fill('#link', 'https://example.org/iletisim');
    await t.page.waitForSelector('#composer[data-now=failed]');
    const reason = await t.text('#link-fail h2');
    await batch(t, 'https://example.org/iletisim');
    await go(t, 'indirmeler');
    await t.until(() => !['waiting', 'preparing'].includes(window.vywo.engine.jobs.at(-1).state));
    const job = await last(t);
    t.eq([job.state, job.error], ['failed', 'none'], 'toplu iş');
    t.has(await t.text(`${card(job.id)} .why`), reason, 'kartta aynı neden');
    t.ok(!(await t.page.isVisible(`${card(job.id)} .track`)), 'boyutu bilinmeyen işte ilerleme çubuğu olmamalı');
    await t.page.click(`${card(job.id)} [data-act=retry]`);
    await t.until(() => window.vywo.engine.jobs.at(-1).state === 'failed' && window.vywo.engine.jobs.at(-1).attempt === 2);
    await go(t, 'gecmis');
    t.eq(await t.page.locator('#hist .res.failed').count(), 2, 'geçmiş kaydı');
  },
  'B-01 giriş isteyen bağlantı çerez seçilince yeniden denenir': async (t) => {
    await empty(t);
    await batch(t, 'https://example.org/uyelere-ozel/dalis');
    await go(t, 'indirmeler');
    await t.until(() => !['waiting', 'preparing'].includes(window.vywo.engine.jobs.at(-1).state));
    const job = await last(t);
    t.eq([job.state, job.error], ['failed', 'login'], 'çerezsiz');
    t.has(await t.text(`${card(job.id)} .why`), 'Ayarlarda tarayıcını seç', 'yol gösterme');
    await go(t, 'ayarlar');
    await t.page.selectOption('#set-cookies', 'chrome');
    await go(t, 'indirmeler');
    await t.page.click(`${card(job.id)} [data-act=retry]`);
    await t.until(() => window.vywo.engine.jobs.at(-1).state === 'downloading');
    t.eq((await last(t)).title, 'Kaş’ta tüplü dalış', 'çerezle');
  },
  'B-01 yarıda kesilen indirme toplu girişte de kesilir': async (t) => {
    await empty(t);
    await batch(t, 'https://example.org/kapadokya');
    await t.speed(40);
    await t.until(() => ['failed', 'done'].includes(window.vywo.engine.jobs.at(-1).state));
    t.eq([(await last(t)).state, (await last(t)).error], ['failed', 'network'], 'ağ hatası');
    await t.page.evaluate(() => window.vywo.engine.retry(window.vywo.engine.jobs.at(-1).id));
    await t.until(() => window.vywo.engine.jobs.at(-1).state === 'done');
  },
  'B-01 tekli ve toplu giriş aynı işi oluşturur': async (t) => {
    const urls = [ALP, 'https://example.org/dogu-ekspresi', 'https://ses.example/bolum-42', 'https://example.org/liste/evde-kahve', 'https://example.org/tanimsiz', 'https://example.org/video/orman'];
    await t.page.evaluate(() => (window.vywo.settings.parallel = 20));
    const read = async (n) => {
      await t.until((count) => window.vywo.engine.jobs.length === count && window.vywo.engine.jobs.every((j) => j.state === 'downloading'), n);
      return (await jobs(t)).map(({ title, fmt, q, sec, size, count }) => ({ title, fmt, q, sec, size, count }));
    };
    await empty(t);
    for (const url of urls) await single(t, url);
    const one = await read(urls.length);
    await empty(t);
    await batch(t, ...urls);
    const many = await read(urls.length);
    urls.forEach((url, i) => t.eq(many[i], one[i], url));
  },
  'B-02 profil MP4, MP3, MP4 geçişinde 720p kalır': async (t) => {
    await t.page.click('#profile-edit');
    await setProfile(t, 'MP4', '720p');
    await setProfile(t, 'MP3', '192');
    await setProfile(t, 'MP4');
    t.has(await t.text('#sum'), 'MP4 · 720p', 'düzenleyici');
    await t.page.click('#profile-edit');
    t.has(await t.text('#sum'), 'MP4 · 720p', 'kayıtlı profil');
    await t.page.click('#profile-edit');
    await setProfile(t, 'MP3');
    t.has(await t.text('#sum'), 'MP3 · 192 kbps', 'MP3 kalitesi');
    await setProfile(t, 'WAV');
    await setProfile(t, 'MP4');
    await t.page.click('#profile-edit');
    await t.page.fill('#link', ALP);
    await ready(t.page);
    t.has(await t.text('#sum'), 'MP4 · 720p', 'önizleme');
  },
  'B-03 işler tek tek sürdürülünce kuyruk kilitlenmez': async (t) => {
    await empty(t);
    await single(t, ALP);
    await single(t, ALP);
    await t.until(() => window.vywo.engine.jobs.every((j) => j.state === 'downloading'));
    await go(t, 'indirmeler');
    await t.page.click('#hold');
    for (const { id } of await jobs(t)) await t.page.click(`${card(id)} [data-act=resume]`);
    await t.speed(60);
    await t.until(() => window.vywo.engine.jobs.every((j) => j.state === 'done'));
    await t.speed(1);
    await go(t, 'ana');
    await single(t, ALP);
    t.eq((await last(t)).state, 'preparing', 'yeni iş hemen başlamalı');
  },
  'B-03 bekleme sürerken durum ve Tümünü sürdür görünür': async (t) => {
    await go(t, 'indirmeler');
    await t.page.click('#hold');
    const { id } = (await jobs(t)).find((j) => j.state === 'paused');
    await t.page.click(`${card(id)} [data-act=resume]`);
    t.eq(await t.text('#hold'), 'Tümünü sürdür', 'düğme');
    t.has(await t.text('#st-flow'), 'sıra duraklatıldı', 'durum çubuğu');
    await t.page.click('#hold');
    t.eq(await t.text('#hold'), 'Tümünü duraklat', 'sürdürünce düğme');
    t.ok(!(await t.text('#st-flow')).includes('duraklatıldı'), 'sürdürünce durum');
    t.eq((await jobs(t)).filter((j) => j.state === 'downloading').length, 2, 'iki indirme sürmeli');
  },
  'B-03 duraklatılmış kuyruk boşalınca yeni iş başlar': async (t) => {
    await go(t, 'indirmeler');
    await t.page.click('#hold');
    await empty(t);
    t.has(await t.text('#st-flow'), 'Süren indirme yok', 'durum çubuğu');
    t.ok(!(await t.page.isVisible('#hold')), 'boş kuyrukta düğme olmamalı');
    await go(t, 'ana');
    t.eq(await t.text('#submit'), 'İndir', 'gönder düğmesi');
    await single(t, ALP);
    t.eq((await last(t)).state, 'preparing', 'yeni iş hemen başlamalı');
  },
  'B-03 boşalan kuyruk geri alınınca bekleme de geri gelir': async (t) => {
    const result = await t.page.evaluate(() => {
      const { engine } = window.vywo;
      engine.pauseAll();
      const before = engine.jobs.map((j) => j.state);
      const undo = engine.remove(engine.jobs.map((j) => j.id));
      const released = !engine.held;
      undo();
      return { released, held: engine.held, same: JSON.stringify(before) === JSON.stringify(engine.jobs.map((j) => j.state)) };
    });
    t.eq(result, { released: true, held: true, same: true }, 'geri alma');
  },
  'B-04 hız sınırı yalnızca süren indirmelere bölünür': async (t) => {
    const total = async (count) => {
      await t.until((n) => window.vywo.engine.inState('downloading').filter((j) => j.speed).length === n, count);
      return t.page.evaluate(() => new Promise((done) => {
        const seen = [];
        window.vywo.engine.on('tick', () => seen.push(window.vywo.engine.speed() / 1024 ** 2) === 8 && done(seen));
      }));
    };
    await empty(t);
    await t.page.evaluate(() => Object.assign(window.vywo.settings, { parallel: 4, rate: 2 }));
    await single(t, ALP);
    const one = await total(1);
    t.ok(Math.max(...one) <= 2.0001 && Math.min(...one) >= 1.7, `tek indirme 1,72-2 MB/s olmalı: ${one}`);
    await batch(t, 'https://example.org/a', 'https://example.org/b');
    const three = await total(3);
    t.ok(Math.max(...three) <= 2.0001 && Math.min(...three) >= 1.7, `üç indirmenin toplamı 1,72-2 MB/s olmalı: ${three}`);
  },
  'B-05 yeni önizlemede kesit alanı temiz açılır': async (t) => {
    const { page } = t;
    const marks = () => page.evaluate(() => [...document.querySelectorAll('#clip-a, #clip-b')].map((e) => [e.value, e.getAttribute('aria-invalid')]));
    await page.fill('#link', ALP);
    await ready(page);
    await page.click('.more summary');
    await page.fill('#clip-a', '99:99');
    await page.press('#clip-a', 'Tab');
    t.eq((await marks())[0], ['99:99', 'true'], 'geçersiz değer işaretlenmeli');
    await page.fill('#link', 'https://example.org/liste/evde-kahve');
    await ready(page);
    t.eq(await marks(), [['', null], ['', null]], 'yeni önizleme');
    await page.click('#list-row');
    await page.fill('#clip-a', '99:99');
    await page.press('#clip-a', 'Tab');
    await page.click('#list-row');
    t.eq(await t.page.textContent('#clip-msg'), '', 'liste seçilince kesit uyarısı kalmamalı');
  },
  'B-05 Studio başka dosyada eski hatayı taşımaz': async (t) => {
    const { page } = t;
    await go(t, 'studio');
    await page.fill('#st-b', '00:01');
    await page.press('#st-b', 'Tab');
    t.eq(await page.getAttribute('#st-b', 'aria-invalid'), 'true', 'hata işareti');
    await page.click('#studio-other');
    await page.click('#studio-recent li:nth-child(2) button');
    t.eq(await page.getAttribute('#st-b', 'aria-invalid'), null, 'yeni dosya');
    await page.fill('#st-b', '00:01');
    await page.press('#st-b', 'Tab');
    await page.focus('#cut-b');
    await page.keyboard.press('ArrowRight');
    t.eq([await page.getAttribute('#st-b', 'aria-invalid'), await page.textContent('#st-msg')], [null, ''], 'tutamaçla düzeltince');
  },
  'B-06 seçenekler işe ve karta taşınır': async (t) => {
    const { page } = t;
    const names = ['Altyazılı', 'Düzenlemeye uygun', 'Sponsorsuz'];
    const add = async (fmt) => {
      await page.fill('#link', ALP);
      await ready(page);
      await page.click('.more summary');
      for (const id of ['subs', 'edit', 'sponsor']) await page.click(`label:has(#opt-${id})`);
      if (fmt) await setProfile(t, fmt);
      await page.click('#submit');
      return last(t);
    };
    await empty(t);
    const video = await add();
    const audio = await add('MP3');
    await single(t, ALP);
    const plain = await last(t);
    await go(t, 'indirmeler');
    const shown = async (job) => { const text = await page.textContent(card(job.id)); return names.filter((n) => text.includes(n)); };
    t.eq(await shown(video), names, 'video');
    t.eq(await shown(audio), ['Sponsorsuz'], 'seste yalnızca geçerli seçenek');
    t.eq(await shown(plain), [], 'seçenekler sonraki işe sızmamalı');
  },
  'B-07 son kesit bitince bekleme sona erer': async (t) => {
    const { page } = t;
    await empty(t);
    await page.fill('#link', ALP);
    await ready(page);
    await page.click('.more summary');
    await page.fill('#clip-a', '00:10');
    await page.fill('#clip-b', '00:20');
    await page.press('#clip-b', 'Tab');
    await page.click('#submit');
    await go(t, 'indirmeler');
    await t.until(() => window.vywo.engine.jobs[0].state === 'downloading');
    await t.speed(0.01);
    await page.click('#hold');
    t.has(await t.text('#st-flow'), 'sıra duraklatıldı', 'kesit inerken');
    await t.speed(20);
    await t.until(() => window.vywo.engine.jobs[0].state === 'done');
    await t.speed(1);
    t.has(await t.text('#st-flow'), 'Süren indirme yok', 'durum çubuğu');
    t.ok(!(await page.isVisible('#hold')), 'düğme kalmamalı');
    await go(t, 'ana');
    t.eq(await t.text('#submit'), 'İndir', 'gönder düğmesi');
    await single(t, ALP);
    t.eq((await last(t)).state, 'preparing', 'yeni iş hemen başlamalı');
  },
  'B-08 duraklatılmış kuyrukta yeniden deneme sırada bekler': async (t) => {
    const { page } = t;
    await go(t, 'indirmeler');
    await page.click('#hold');
    const { id } = (await jobs(t)).find((j) => j.state === 'failed');
    const state = async () => (await jobs(t)).find((j) => j.id === id).state;
    await page.click(`${card(id)} [data-act=retry]`);
    await page.waitForTimeout(1200);
    t.eq(await state(), 'waiting', 'bekleme sürerken');
    t.eq((await jobs(t)).filter((j) => ['preparing', 'downloading'].includes(j.state)).length, 0, 'hiçbir iş başlamamalı');
    t.has(await t.text('#st-flow'), 'Kuyruk duraklatıldı', 'durum çubuğu');
    t.has(await t.text('#toasts'), 'Kuyruk duraklatıldı', 'açıklama');
    t.ok((await t.focus()) !== 'BODY', 'odak kayboldu');
    await page.click('#toasts .btn');
    t.eq((await jobs(t)).filter((j) => j.state === 'downloading').length, 2, 'bildirimden sürdürünce');
    await t.speed(40);
    await t.until((i) => window.vywo.engine.find(i).state === 'done', id);
  },
  'B-09 tek videoya geçince başlık ve süre değişir': async (t) => {
    const { page } = t;
    const shown = async () => [await t.text('#pv-title'), await t.text('#pv-time'), await t.text('#pv-info')];
    const whole = ['Evde kahve: tüm seri', '3:26:00', '24 videoluk liste'];
    await empty(t);
    await page.fill('#link', 'https://example.org/liste/evde-kahve');
    await ready(page);
    t.eq(await shown(), whole, 'liste');
    await page.click('#list-row');
    t.eq(await shown(), ['V60 ile filtre kahve, baştan sona', '08:36', 'En yüksek 1080p'], 'tek video');
    await page.click('#list-row');
    t.eq(await shown(), whole, 'yeniden liste');
    await page.click('#list-row');
    const [title] = await shown();
    await page.click('#submit');
    const job = await last(t);
    t.eq([job.title, job.sec, job.count], [title, 516, 0], 'eklenen iş önizlemeyle aynı olmalı');
    await page.fill('#link', ALP);
    await ready(page);
    t.eq((await shown()).slice(0, 2), ['Alpler’de bir sabah', '12:48'], 'sonraki bağlantı');
  },
  'B-10 her Studio aktarımı sıfırdan başlar': async (t) => {
    const { page } = t;
    const send = async (id) => {
      if (id) {
        await go(t, 'indirmeler');
        await page.click(`${card(id)} [data-act=edit]`);
      }
      await page.waitForSelector('#page-studio:not([hidden])');
      // Read in the same step, before the clock can move the new item.
      return page.evaluate(() => { document.querySelector('#editor [type=submit]').click(); const { id, done, attempt, count, extras, state } = window.vywo.engine.jobs.at(-1); return { id, done, attempt, count: count || 0, extras: extras || [], state }; });
    };
    const finish = async (id) => {
      await t.speed(40);
      await t.until((i) => window.vywo.engine.find(i).state === 'done', id);
      await t.speed(0.01);
    };
    await t.page.evaluate(() => { window.vywo.settings.parallel = 9; window.vywo.engine.settingsChanged(); });
    await go(t, 'studio');
    const first = await send();
    await finish(first.id);
    const second = await send(first.id);
    t.eq([second.done, second.state], [0, 'processing'], 'ikinci aktarım');
    await go(t, 'indirmeler');
    t.eq(await page.getAttribute(`${card(second.id)} .track`, 'aria-valuenow'), '0', 'ilerleme çubuğu');
    await page.waitForTimeout(1200);
    t.eq((await jobs(t)).find((j) => j.id === second.id).state, 'processing', 'ilk vuruşta bitmemeli');
    await finish(second.id);
    // Neither may an earlier attempt, list size or option of the source leak in.
    const source = await page.evaluate(() => {
      const { engine } = window.vywo;
      const old = engine.inState('failed')[0];
      Object.assign(old, { count: 24, extras: ['sponsor'] });
      engine.retry(old.id);
      return old.id;
    });
    await finish(source);
    const third = await send(source);
    t.eq([third.done, third.attempt, third.count, third.extras], [0, 1, 0, []], 'yeniden denenmiş kaynaktan aktarım');
  },
  'Boştaki motor işlem yapmaz, iş gelince uyanır': async (t) => {
    await empty(t);
    await t.page.waitForTimeout(600);
    const ticks = await t.page.evaluate(() => new Promise((done) => {
      let n = 0;
      window.vywo.engine.on('tick', () => (n += 1));
      setTimeout(() => done(n), 2200);
    }));
    t.eq(ticks, 0, 'boşta saat vuruşu');
    await single(t, ALP);
    await t.until(() => window.vywo.engine.speed() > 0);
  },
};
run('regresyon', ['dark', 'light'].flatMap((theme) => Object.entries(cases).map(([name, fn]) => ({ name: `${name} (${theme})`, theme, fn }))), { limit: 5 });
