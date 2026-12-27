// Cases for the audited findings, in both themes.
const { run, ready, settle, painted, ALP } = require('./lib');

const jobs = (t) => t.page.evaluate(() => window.vywo.engine.jobs.map(({ id, title, state, fmt, q, sec, size, count, error }) => ({ id, title: window.VYWO_I18N.say(title), state, fmt, q, sec, size, count: count || 0, error: error || null })));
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

const BAD_TIMES = ['1:', ':30', '1::5', ':', '1:30:', ':1:30', '1:2:3:4', '-5', '-0:30', '1:-5', '01:60', '1:60:00', '1e2', '0x10', '+5', 'abc'];
// Text and the seconds it has always meant.
const GOOD_TIMES = [['90', 90], ['1:5', 65], ['01:45', 105], ['0:01:45', 105], ['1.5', 1.5], [' 02:00 ', 120], ['1 : 30', 90]];
const FORMAT = 'Süreyi dk:sn olarak yaz. Örnek: 01:45';
const typeTime = async (page, id, text) => {
  await page.fill(id, text);
  await page.press(id, 'Tab');
};

// Studio player: position and handles in seconds, plus the running 250 ms timers.
const player = async (t) => {
  await go(t, 'studio');
  await t.page.evaluate(() => {
    const { setInterval: start, clearInterval: stop } = window;
    const running = (window.playTimers = new Set());
    window.setInterval = (fn, ms) => { const id = start(fn, ms); if (ms === 250) running.add(id); return id; };
    window.clearInterval = (id) => { running.delete(id); stop(id); };
    window.player = () => {
      const $ = (s) => document.querySelector(s);
      const at = Number($('#timeline').style.getPropertyValue('--at')) * Number($('#cut-b').max);
      return { at: Math.round(at * 100) / 100, a: Number($('#cut-a').value), b: Number($('#cut-b').value), playing: $('#st-play').getAttribute('aria-label') === 'Duraklat', timers: running.size };
    };
    window.moveHandle = (side, value) => {
      const el = document.querySelector(`#cut-${side}`);
      el.value = value;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return window.player();
    };
  });
  return {
    read: () => t.page.evaluate(() => window.player()),
    move: (side, value) => t.page.evaluate(([s, v]) => window.moveHandle(s, v), [side, value]),
    past: (at) => t.until((v) => window.player().at >= v, at),
    stopped: () => t.until(() => !window.player().playing),
  };
};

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
    // Slowed down in the page itself: a clip can be finished before the test hears that it has started.
    await t.speed(0);
    await page.click('#submit');
    await go(t, 'indirmeler');
    await t.speed(1);
    await t.until(() => window.vywo.engine.jobs[0].state === 'downloading' && (window.vywo.engine.speedup = 0.01));
    await page.click('#hold');
    t.has(await t.text('#st-flow'), 'sıra duraklatıldı', 'kesit inerken');
    await t.speed(20);
    await t.until(() => window.vywo.engine.jobs[0].state === 'done');
    await t.speed(1);
    t.has(await t.text('#st-flow'), 'Süren indirme yok', 'durum çubuğu');
    t.ok(!(await page.isVisible('#hold')), 'düğme kalmamalı');
    await go(t, 'ana');
    t.eq(await t.text('#submit'), 'İndir', 'gönder düğmesi');
    await page.fill('#link', ALP);
    await ready(page);
    await t.speed(0.01); // keeps the first state long enough to read it
    await page.click('#submit');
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
  'B-11 önizleme eksik ve hatalı süreyi reddeder': async (t) => {
    const { page } = t;
    await empty(t);
    await page.fill('#link', ALP);
    await ready(page);
    await page.click('.more summary');
    for (const id of ['#clip-a', '#clip-b']) {
      for (const text of BAD_TIMES) {
        await typeTime(page, id, text);
        t.eq([await t.text('#clip-msg'), await page.getAttribute(id, 'aria-invalid')], [FORMAT, 'true'], `${id} "${text}"`);
      }
      await page.click('#submit');
      t.eq([(await jobs(t)).length, `#${await t.focus()}`], [0, id], 'hatalı süreyle iş eklenmemeli, odak alana gitmeli');
      await typeTime(page, id, '');
      t.eq([await page.textContent('#clip-msg'), await page.getAttribute(id, 'aria-invalid')], ['', null], 'boş alan geçerli');
    }
    await typeTime(page, '#clip-a', '12:48');
    t.has(await t.text('#clip-msg'), 'Başlangıç, toplam süreyi (12:48) aşıyor.', 'sınır dışı başlangıç');
    await typeTime(page, '#clip-a', '');
    await typeTime(page, '#clip-b', '12:49');
    t.has(await t.text('#clip-msg'), 'Bitiş, toplam süreyi (12:48) aşıyor.', 'sınır dışı bitiş');
  },
  'B-11 önizleme geçerli süreleri aynı okur': async (t) => {
    const { page } = t;
    await empty(t);
    // Each needs a new preview, so the Studio case covers the full list.
    for (const [text, sec] of GOOD_TIMES.slice(0, 4)) {
      await page.fill('#link', ALP);
      await ready(page);
      if (!(await page.isVisible('#clip-a'))) await page.click('.more summary');
      await typeTime(page, '#clip-a', text);
      t.eq(await page.textContent('#clip-msg'), '', `"${text}" uyarısız`);
      await page.click('#submit');
      t.eq((await last(t)).sec, 768 - sec, `"${text}" kesit süresi`);
    }
  },
  'B-11 Studio eksik ve hatalı süreyi reddeder': async (t) => {
    const { page } = t;
    await go(t, 'studio');
    const cut = () => page.evaluate(() => [document.querySelector('#cut-a').value, document.querySelector('#cut-b').value]);
    const before = await cut();
    const count = (await jobs(t)).length;
    for (const id of ['#st-a', '#st-b']) {
      for (const text of [...BAD_TIMES, '']) {
        await typeTime(page, id, text);
        t.eq([await page.textContent('#st-msg'), await page.getAttribute(id, 'aria-invalid')], [FORMAT, 'true'], `${id} "${text}"`);
        t.eq(await cut(), before, `${id} "${text}" kesiti değiştirmemeli`);
      }
      await page.click('#editor [type=submit]');
      t.eq([(await jobs(t)).length, `#${await t.focus()}`], [count, id], 'hatalı süreyle dışa aktarılmamalı');
      await typeTime(page, id, id === '#st-a' ? '01:47' : '05:08');
      t.eq([await page.textContent('#st-msg'), await page.getAttribute(id, 'aria-invalid')], ['', null], 'düzeltince');
    }
    await typeTime(page, '#st-a', '09:52');
    t.eq(await page.textContent('#st-msg'), 'Başlangıç, toplam süreyi (09:52) aşıyor.', 'sınır dışı başlangıç');
    await typeTime(page, '#st-a', '01:47');
    await typeTime(page, '#st-b', '09:53');
    t.eq(await page.textContent('#st-msg'), 'Bitiş, toplam süreyi (09:52) aşıyor.', 'sınır dışı bitiş');
  },
  'B-11 Studio geçerli süreleri aynı okur': async (t) => {
    const { page } = t;
    await go(t, 'studio');
    for (const [text, sec] of GOOD_TIMES) {
      await typeTime(page, '#st-a', text);
      t.eq(await page.textContent('#st-msg'), '', `"${text}" uyarısız`);
      const at = await page.evaluate(() => Number(document.querySelector('#timeline').style.getPropertyValue('--a')) * Number(document.querySelector('#cut-a').max));
      t.eq(Math.round(at * 100) / 100, sec, `"${text}" başlangıç`);
    }
  },
  'B-12 bitiş konumdan öneye alınınca oynatma yeni sınırda durur': async (t) => {
    const { page } = t;
    const p = await player(t);
    const { a } = await p.read();
    await page.click('#st-play');
    await p.past(a + 1.5);
    const cut = await p.move('b', a + 1);
    t.eq(cut, { at: a + 1, a, b: a + 1, playing: false, timers: 0 }, 'tutamaç, hemen');
    await page.waitForTimeout(700);
    t.eq(await p.read(), cut, 'sonrasında ilerlememeli');
    // The same through the text field, which must also restart from the start.
    await p.move('b', a + 60);
    await p.move('a', a);
    await page.click('#st-play');
    await p.past(a + 2);
    await typeTime(page, '#st-b', '01:48');
    t.eq(await p.read(), { at: 108, a, b: 108, playing: false, timers: 0 }, 'metin alanı');
    await page.click('#st-play');
    await t.until(() => window.player().playing && window.player().at < 108); // baştan başlamalı
    await p.stopped();
    t.eq((await p.read()).at, 108, 'yeni sınırda bitmeli');
  },
  'B-12 oynatma ilerideki yeni bitişe kadar sürer': async (t) => {
    const { page } = t;
    const p = await player(t);
    const { a } = await p.read();
    await page.click('#st-play');
    await p.past(a + 0.5);
    const nearer = await p.move('b', a + 2);
    t.ok(nearer.playing && nearer.at < a + 2, `konum atlamamalı: ${JSON.stringify(nearer)}`);
    await p.stopped();
    t.eq(await p.read(), { at: a + 2, a, b: a + 2, playing: false, timers: 0 }, 'öne alınan bitiş');
    await page.click('#st-play');
    await p.past(a + 0.5);
    const further = await p.move('b', a + 3);
    t.ok(further.playing && further.at < a + 2, `uzatınca konum atlamamalı: ${JSON.stringify(further)}`);
    t.eq(further.timers, 1, 'tek zamanlayıcı');
    await p.stopped();
    t.eq((await p.read()).at, a + 3, 'uzatılan bitiş');
  },
  'B-12 duraklatma, sürdürme ve dışa aktarma korunur': async (t) => {
    const { page } = t;
    const p = await player(t);
    const { a } = await p.read();
    await page.click('#st-play');
    await p.past(a + 0.5);
    await page.click('#st-play');
    const paused = await p.read();
    t.eq([paused.playing, paused.timers], [false, 0], 'duraklatma');
    await page.waitForTimeout(400);
    t.eq((await p.read()).at, paused.at, 'duraklatılınca konum');
    await page.click('#st-play');
    const resumed = await p.read();
    t.ok(resumed.playing && resumed.timers === 1 && resumed.at >= paused.at && resumed.at <= paused.at + 0.5, `kaldığı yerden sürmeli: ${JSON.stringify([paused, resumed])}`);
    const moved = await p.move('a', a + 5);
    t.eq([moved.at, moved.playing], [a + 5, true], 'başlangıç tutamacı konumu taşır');
    await p.move('b', a + 15);
    t.has(await t.text('#st-sum'), 'Süre 00:10', 'özet');
    await page.click('#editor [type=submit]');
    t.eq((await last(t)).sec, 10, 'dışa aktarma süresi');
    await page.click('#st-play');
    t.eq((await p.move('b', a + 12)).at, a + 12, 'duraklatılmışken tutamaç konumu taşır');
  },
  'B-12 araç değişince oynatma sınırı da değişir': async (t) => {
    const { page } = t;
    const p = await player(t);
    const { a } = await p.read();
    const tool = (name) => page.locator('#st-tool label', { hasText: name }).click();
    await p.move('b', a + 1);
    // The clip lasts one second. On a busy computer two separate clicks can take
    // longer, and then playback has ended before the tool changes.
    await page.evaluate(() => {
      document.querySelector('#st-play').click();
      window.playedAtSwitch = document.querySelector('#st-play').getAttribute('aria-label');
      document.querySelector('[name=st-tool][value=convert]').click();
    });
    t.eq(await page.evaluate(() => window.playedAtSwitch), 'Duraklat', 'araç değişirken önizleme oynuyor');
    await p.past(a + 1.5);
    t.ok((await p.read()).playing, 'dosyanın tamamı oynar');
    await tool('Kes');
    await p.stopped();
    t.eq((await p.read()).at, a + 1, 'kesite dönünce sınır');
  },
  'B-11 iki alan art arda düzeltilince iki ekran aynı kesiti verir': async (t) => {
    const { page } = t;
    const state = (a, b, msg) => page.evaluate((ids) => ids.map((id) => { const e = document.querySelector(id); return e.value !== undefined ? [e.value, e.getAttribute('aria-invalid')] : e.textContent; }), [a, b, msg]);
    const run = async (a, b, msg, send) => {
      await typeTime(page, a, '0');
      await typeTime(page, b, '15');
      await typeTime(page, a, '20');
      const [first, second, text] = await state(a, b, msg);
      t.eq([first, second[1], text], [['20', null], 'true', 'Bitiş, başlangıçtan sonra olmalı.'], `${a} geçici hata`);
      const count = (await jobs(t)).length;
      await page.click(send);
      t.eq([(await jobs(t)).length, `#${await t.focus()}`], [count, b], `${a} hatalıyken gönderilmemeli`);
      await typeTime(page, b, '30');
      const fixed = await state(a, b, msg);
      t.eq([fixed[0][1], fixed[1][1], fixed[2]], [null, null, ''], `${a} hata temizlenmeli`);
      await page.click(send);
      const job = await last(t);
      t.eq([(await jobs(t)).length, job.sec], [count + 1, 10], `${a} iş süresi`);
    };
    await go(t, 'studio');
    await run('#st-a', '#st-b', '#st-msg', '#editor [type=submit]');
    await go(t, 'ana');
    await page.fill('#link', ALP);
    await ready(page);
    await page.click('.more summary');
    await run('#clip-a', '#clip-b', '#clip-msg', '#submit');
  },
  'B-11 Studio hatalı taslağı oynatma ve tutamaç silmez': async (t) => {
    const { page } = t;
    const p = await player(t);
    const field = (id) => page.evaluate((x) => { const e = document.querySelector(x); return [e.value, e.getAttribute('aria-invalid')]; }, id);
    const { a } = await p.read();
    await page.click('#st-play');
    await typeTime(page, '#st-b', '1:');
    await p.past(a + 1);
    t.eq([await field('#st-b'), await page.textContent('#st-msg')], [['1:', 'true'], FORMAT], 'oynatma sürerken');
    await typeTime(page, '#st-b', '05:08');
    t.eq([await field('#st-b'), await page.textContent('#st-msg')], [['05:08', null], ''], 'eski değer yeniden yazılınca');
    await page.click('#st-play');
    await typeTime(page, '#st-a', '1:');
    await p.move('b', 400);
    t.eq([await field('#st-a'), await page.inputValue('#st-b')], [['1:', 'true'], '06:40'], 'öteki tutamaç taslağı silmemeli');
    await typeTime(page, '#st-a', '0');
    await typeTime(page, '#st-b', '15');
    await typeTime(page, '#st-a', '20');
    await p.move('b', 30);
    t.eq([await page.textContent('#st-msg'), (await p.read()).a, await t.text('#st-sum')].map(String).map((x) => x.slice(0, 10)), ['', '20', 'Süre 00:10'], 'tutamaçla düzeltince');
  },
  'B-13 kesirli kesit iki ekranda aynı kalır': async (t) => {
    const { page } = t;
    const pairs = [['1.5', '2', 0.5, 'Kesit 00:01.5-00:02', '00:00.5'], ['1.1', '1.3', 0.2, 'Kesit 00:01.1-00:01.3', '00:00.2'], ['1:00.25', '1:02', 1.75, 'Kesit 01:00.25-01:02', '00:01.75']];
    await page.evaluate(() => { window.vywo.settings.parallel = 20; });
    for (const [a, b, sec, clip, time] of pairs) {
      await go(t, 'ana');
      await page.fill('#link', ALP);
      await ready(page);
      if (!(await page.isVisible('#clip-a'))) await page.click('.more summary');
      await typeTime(page, '#clip-a', a);
      await typeTime(page, '#clip-b', b);
      await page.click('#submit');
      const job = await last(t);
      t.eq(job.sec, sec, `önizleme ${a}-${b}`);
      await go(t, 'indirmeler');
      const text = await page.textContent(card(job.id));
      t.ok(text.includes(clip) && text.includes(time), `kart ${clip}, ${time}: ${text.replace(/\s+/g, ' ')}`);
    }
    await go(t, 'studio');
    for (const [a, b, sec, , time] of pairs) {
      await typeTime(page, '#st-a', '0');
      await typeTime(page, '#st-b', b);
      await typeTime(page, '#st-a', a);
      t.has(await t.text('#st-sum'), `Süre ${time},`, `Studio özet ${a}-${b}`);
      const [shownA, shownB] = [await page.inputValue('#cut-a'), await page.inputValue('#cut-b')];
      t.eq(Math.round((shownB - shownA) * 1000) / 1000, sec, 'tutamaçlar');
      await page.click('#editor [type=submit]');
      t.eq((await last(t)).sec, sec, `Studio ${a}-${b}`);
    }
    for (const [a, b] of [['1.5', '1.5'], ['1.5', '1.4']]) {
      await typeTime(page, '#st-a', a);
      await typeTime(page, '#st-b', b);
      const count = (await jobs(t)).length;
      await page.press('#editor [type=submit]', 'Enter'); // notifications may cover it
      t.eq([await page.textContent('#st-msg'), (await jobs(t)).length], ['Bitiş, başlangıçtan sonra olmalı.', count], `sıfır veya negatif ${a}-${b}`);
    }
  },
  'B-13 kısa kesit tutamaçla ve yeniden açılınca bozulmaz': async (t) => {
    const { page } = t;
    const p = await player(t);
    await typeTime(page, '#st-a', '1.5');
    await typeTime(page, '#st-b', '2');
    t.eq((await p.read()).b, 2, 'bitiş');
    await page.focus('#cut-a');
    await page.keyboard.press('ArrowRight');
    const kept = await p.read();
    t.eq([kept.a, kept.b], [1.5, 2], 'tutamaç aralığı genişletmemeli veya geri gitmemeli');
    await page.keyboard.press('ArrowLeft');
    t.eq([(await p.read()).a, await page.inputValue('#st-a')], [0.5, '00:00.5'], 'tutamaç bir saniye geri');
    await page.keyboard.press('ArrowRight');
    await page.evaluate(() => { window.vywo.settings.parallel = 9; });
    await page.click('#st-play');
    await p.stopped();
    t.eq((await p.read()).at, 2, 'kısa kesit sınırda durur');
    // A half-second export is itself a source: it must open with a usable range.
    await typeTime(page, '#st-a', '1.5');
    await page.click('#editor [type=submit]');
    const { id, sec } = await last(t);
    t.eq(sec, 0.5, 'dışa aktarma');
    await t.speed(40);
    await t.until((i) => window.vywo.engine.find(i).state === 'done', id);
    await go(t, 'indirmeler');
    await page.click(`${card(id)} [data-act=edit]`);
    await page.waitForSelector('#page-studio:not([hidden])');
    const again = await p.read();
    t.eq([again.a, again.b, (await t.text('#st-sum')).slice(0, 13)], [0, 0.5, 'Süre 00:00.5,'], 'yarım saniyelik kaynak');
  },
  'B-14 Kes’e dönünce konum başlangıç sınırına alınır': async (t) => {
    const { page } = t;
    const p = await player(t);
    const { a } = await p.read();
    const tool = (name) => page.locator('#st-tool label', { hasText: name }).click();
    await p.move('b', 592);
    await tool('Dönüştür');
    await page.click('#st-play');
    await t.until(() => window.player().at < 5 && window.player().at > 0);
    await tool('Kes');
    const back = await p.read();
    t.ok(back.playing && back.timers === 1 && back.at >= a && back.at < a + 1, `oynatma başlangıçtan sürmeli: ${JSON.stringify(back)}`);
    await tool('Dönüştür');
    await page.click('#st-play');
    // Paused: the position is moved into the range and nothing starts.
    await p.move('b', 592);
    await page.click('#st-play');
    await t.until(() => window.player().at < 5);
    await page.click('#st-play');
    await tool('Kes');
    t.eq(await p.read(), { at: a, a, b: 592, playing: false, timers: 0 }, 'duraklatılmışken');
  },
  'B-15 Studio’dan çıkınca oynatma durur, konum ve kuyruk korunur': async (t) => {
    const { page } = t;
    const p = await player(t);
    const { a } = await p.read();
    const got = () => page.evaluate(() => window.vywo.engine.jobs.reduce((n, j) => n + j.got, 0));
    await page.click('#st-play');
    await p.past(a + 0.5);
    await go(t, 'ana');
    const left = await p.read();
    const before = await got();
    t.eq([left.playing, left.timers], [false, 0], 'çıkınca');
    await page.waitForTimeout(1300);
    t.eq((await p.read()).at, left.at, 'gizliyken konum');
    t.ok((await got()) > before, 'kuyruk sürmeli');
    await go(t, 'studio');
    await page.waitForTimeout(400);
    t.eq(await p.read(), left, 'dönünce konum aynı, oynatma kapalı');
    await page.click('#st-play');
    await p.past(left.at + 0.25);
  },
  'B-15 baştan oynatınca gösterge hemen yenilenir': async (t) => {
    const { page } = t;
    const p = await player(t);
    const { a } = await p.read();
    await p.move('b', a + 4);
    const shown = await page.evaluate(() => {
      document.querySelector('#st-play').click();
      return { ...window.player(), text: document.querySelector('#st-time').textContent };
    });
    t.eq(shown, { at: a, a, b: a + 4, playing: true, timers: 1, text: '01:47 / 09:52' }, 'ilk an');
  },
  'B-18 bildirim hiçbir düğmeyi örtmez ve kaydırmaz': async (t) => {
    const { page } = t;
    await go(t, 'studio');
    const button = page.locator('#editor [type=submit]');
    const count = async () => (await jobs(t)).length;
    for (const [width, height] of [[360, 640], [360, 800], [768, 672], [1024, 672], [1280, 672], [1920, 1080]]) {
      await page.setViewportSize({ width, height });
      await painted(page);
      while (await page.locator('.toast .icon-btn').count()) await page.locator('.toast .icon-btn').first().click();
      await page.fill('#st-name', width === 1024 ? 'Kesit' : 'Çok uzun bir dosya adı '.repeat(6));
      await button.scrollIntoViewIfNeeded();
      const [box, before] = [await button.boundingBox(), await count()];
      // The pointer stays where it is: every click has to reach the same button.
      for (let i = 1; i <= 4; i += 1) {
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        await painted(page);
        t.eq([await count(), Math.round((await button.boundingBox()).y - box.y)], [before + i, 0], `${width}×${height}, ${i}. tıklama, kayma`);
      }
      await page.press('#st-name', 'Tab');
      await page.keyboard.press('Enter');
      t.eq(await count(), before + 5, `${width}×${height}, klavye`);
      const covered = await page.evaluate(() => {
        const out = [];
        const area = document.querySelector('#main');
        for (const el of [...area.querySelectorAll('button, select, #st-name'), ...document.querySelectorAll('.bar button, .status > *, .toast button')]) {
          if (!el.checkVisibility() || el.closest('.page[hidden]')) continue;
          el.scrollIntoView({ block: 'nearest' });
          const r = el.getBoundingClientRect();
          const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          if (!el.contains(hit)) out.push(el.id || el.getAttribute('aria-label') || el.textContent.trim());
        }
        return out;
      });
      t.eq(covered, [], `${width}×${height}, örtülen düğmeler`);
      t.eq(await page.locator('.toast').count(), 3, 'en çok üç bildirim');
    }
  },
  'B-18 bildirimler kapanınca sayfa eski yerine döner': async (t) => {
    const { page } = t;
    await go(t, 'studio');
    await page.setViewportSize({ width: 1280, height: 672 });
    await painted(page);
    const place = () => page.evaluate(() => {
      const main = document.querySelector('#main');
      const r = main.getBoundingClientRect();
      return [main.scrollTop, r.top, r.height];
    });
    const before = await place();
    await page.click('#editor [type=submit]');
    t.ok((await place())[2] < before[2], 'bildirime ayrı yer açılmalı');
    await page.click('.toast .icon-btn');
    t.eq(await place(), before, 'kapanınca');
  },
  'B-19 oynatma göstergesi kesirli toplamı aşmaz': async (t) => {
    const { page } = t;
    await page.evaluate(() => { window.vywo.settings.parallel = 9; });
    for (const [length, total] of [[0.1, '00:00.1'], [0.5, '00:00.5'], [0.75, '00:00.75'], [1.25, '00:01.25'], [1.5, '00:01.5']]) {
      await go(t, 'studio');
      if (await page.isVisible('#studio-other')) await page.click('#studio-other');
      // A sample audio file can finish in the meantime and come first. It has no separate convert tool.
      await page.locator('#studio-recent .item', { hasText: 'MP4', hasNotText: '(kesit)' }).locator('[data-act=edit]').first().click();
      await typeTime(page, '#st-a', '0');
      await typeTime(page, '#st-b', String(length));
      await page.click('#editor [type=submit]');
      const { id, sec } = await last(t);
      t.eq(sec, length, 'dışa aktarma süresi');
      await t.speed(40);
      await t.until((i) => window.vywo.engine.find(i).state === 'done', id);
      await t.speed(1);
      await go(t, 'indirmeler');
      await page.click(`${card(id)} [data-act=edit]`);
      await page.waitForSelector('#page-studio:not([hidden])');
      // The whole file plays while converting, so the end is the total length.
      await page.locator('#st-tool label', { hasText: 'Dönüştür' }).click();
      const shown = await page.evaluate(() => new Promise((done) => {
        const time = document.querySelector('#st-time');
        const list = [time.textContent];
        const play = document.querySelector('#st-play');
        const seen = new MutationObserver(() => {
          list.push(time.textContent);
          if (play.getAttribute('aria-label') !== 'Oynat') return;
          seen.disconnect();
          done(list);
        });
        play.click();
        seen.observe(time, { childList: true });
      }));
      const seconds = (text) => text.split(':').reduce((n, part) => n * 60 + Number(part), 0);
      for (const text of shown) {
        const [at, all] = text.split(' / ');
        t.ok(all === total && seconds(at) <= length, `${length} sn: ${text}`);
      }
      t.eq(shown.at(-1), `${total} / ${total}`, 'sonda');
      await page.locator('#st-tool label', { hasText: 'Kes' }).click();
    }
  },
  'B-23 daralan pencerede menü ve tema düğmesi hiçbir karede çakışmaz': async (t) => {
    const { page } = t;
    // Looks at every frame the browser draws, not at a moment between two frames.
    await page.evaluate(() => {
      window.frames360 = { count: 0, bad: [] };
      const look = () => {
        const [a, b] = ['#nav-toggle', '#theme-toggle'].map((s) => document.querySelector(s).getBoundingClientRect());
        const over = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const drawer = innerWidth < 1008 && document.querySelector('#app').dataset.nav === 'open';
        window.frames360.count += 1;
        if (over > 1 || drawer) window.frames360.bad.push([innerWidth, Math.round(over), drawer]);
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    for (const width of [1920, 1008, 1007, 641, 640, 360, 1280, 360]) {
      await page.setViewportSize({ width, height: 900 });
      await painted(page);
    }
    const { count, bad } = await page.evaluate(() => window.frames360);
    t.ok(count >= 8, `kare sayısı ${count}`);
    t.eq(bad, [], 'çakışma veya açık kalan menü');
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
