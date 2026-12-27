/* VYWO desktop interface prototype.
   Talks only to the engine object, so stage 08 can plug in the real one. */
(() => {
  const S = window.VYWO_SAMPLES;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const icon = (name) => `<svg class="i" aria-hidden="true"><use href="#i-${name}"/></svg>`;

  /* Formatting ----------------------------------------------------------- */

  const num = (n, digits = 0) =>
    n.toLocaleString('tr-TR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const bytes = (n) => {
    const mb = n / 1024 ** 2;
    if (mb < 1000) return `${num(mb, mb < 10 ? 1 : 0)} MB`;
    return `${num(mb / 1024, mb < 102400 ? 2 : 0)} GB`;
  };
  // Drops the noise of binary fractions: 1.3 - 1.1 is 0.2.
  const tidy = (n) => Number(n.toFixed(9));
  // Keeps fractions, so a shown time is the time that is used.
  const clock = (seconds) => {
    const s = Math.max(0, tidy(seconds));
    const two = (n) => String(n).padStart(2, '0');
    const part = (s % 1).toFixed(9).replace(/^0|\.?0+$/g, '');
    const rest = `${two(Math.floor((s % 3600) / 60))}:${two(Math.floor(s % 60))}${part}`;
    return s >= 3600 ? `${Math.floor(s / 3600)}:${rest}` : rest;
  };
  // Accepts "SS", "MM:SS" and "HH:MM:SS", like the Python engine.
  const parseTime = (text) => {
    if (!text.trim()) return null;
    const parts = text.split(':').map((part) => part.trim());
    // Every part needs digits: Number() would read the empty one in "1:" as 0.
    if (parts.length > 3 || parts.some((part) => !/^\d+(\.\d+)?$/.test(part))) return NaN;
    if (parts.slice(1).some((part) => Number(part) >= 60)) return NaN;
    return tidy(parts.reduce((sum, part) => sum * 60 + Number(part), 0));
  };
  // The one rule for clip ranges, in the download preview and in Studio.
  const clipError = (a, b, total) => {
    if (Number.isNaN(a) || Number.isNaN(b)) return { error: 'Süreyi dk:sn olarak yaz. Örnek: 01:45', at: Number.isNaN(a) ? 'a' : 'b' };
    if (a >= total) return { error: `Başlangıç, toplam süreyi (${clock(total)}) aşıyor.`, at: 'a' };
    if (b > total) return { error: `Bitiş, toplam süreyi (${clock(total)}) aşıyor.`, at: 'b' };
    if (b <= a) return { error: 'Bitiş, başlangıçtan sonra olmalı.', at: 'b' };
    return null;
  };

  const FORMATS = { mp4: 'MP4 video', mp3: 'MP3 ses', wav: 'WAV kayıpsız' };
  const QUALITIES = { mp4: [2160, 1440, 1080, 720, 480, 360], mp3: [320, 192, 128], wav: [1536] };
  const isVideo = (item) => !['mp3', 'wav'].includes(item.fmt);
  const qualityName = (fmt, q) => (fmt === 'mp3' ? `${q} kbps` : fmt === 'wav' ? 'kayıpsız' : `${q}p`);
  const qualitiesOf = (media, fmt) => (fmt === 'mp4' && media ? QUALITIES.mp4.filter((q) => q <= media.max) : QUALITIES[fmt]);
  const formatsOf = (media) => (media && !media.max ? ['mp3', 'wav'] : ['mp4', 'mp3', 'wav']);
  const orFirst = (list, wanted) => (list.includes(wanted) ? wanted : list[0]);
  const orLower = (list, wanted) => list.find((q) => q <= wanted) ?? list.at(-1);
  const formatName = (item) => `${item.fmt.toUpperCase()} · ${qualityName(item.fmt, item.q)}`;

  /* State ---------------------------------------------------------------- */

  const settings = { parallel: 2, rate: 0, parts: 8, cookies: '', tray: false, auto: true };
  const profile = { fmt: 'mp4', q: { mp4: 1080, mp3: 320, wav: 1536 }, folder: S.folders[0] };
  const engine = window.createEngine(S, settings);
  const library = [];
  const history = [];
  let nextId = 1;

  // Turns inspected media into a queue item. Both ways of adding links use it.
  const itemFor = (media, { fmt, q, clip = null, all = Boolean(media.list) }) => {
    const source = all ? media.list : media;
    const sec = clip ? tidy(clip.b - clip.a) : source.sec;
    return { ...media, title: source.title, sec, count: all ? source.count : 0, fmt, q, size: engine.sizeOf(sec, fmt, q), clip };
  };

  const record = (item, extra) => ({
    id: `r${nextId++}`,
    key: item.key,
    title: item.title,
    by: item.by,
    art: item.art,
    sec: item.sec,
    fmt: item.fmt,
    q: item.q,
    size: item.size,
    folder: item.folder || S.folders[0],
    url: item.url || `https://example.org/video/${item.key}`,
    at: new Date(),
    ...extra,
  });

  const loadSamples = () => {
    const build = ([key, fmt, q, hoursAgo]) => ({
      ...S.media[key],
      fmt,
      q,
      size: engine.sizeOf(S.media[key].sec, fmt, q),
      at: new Date(Date.now() - hoursAgo * 3600e3),
    });
    for (const row of S.library) {
      const item = build(row);
      library.push(record(item, { at: item.at, missing: Boolean(row[4]) }));
      history.push(record(item, { at: item.at, result: 'done' }));
    }
    for (const row of S.attempts) {
      const item = build(row);
      history.push(record(item, { at: item.at, result: row[4] }));
    }
    for (const [minutesAgo, text] of S.log) {
      engine.log.push(`${new Date(Date.now() - minutesAgo * 60e3).toLocaleTimeString('tr-TR')}  ${text}`);
    }
    for (const { media, at = 0, ...rest } of S.queue) {
      const m = S.media[media];
      const size = engine.sizeOf(m.sec, rest.fmt, rest.q);
      engine.add({ ...m, ...rest, size, got: rest.state === 'done' ? size : size * at, folder: S.folders[0] });
    }
  };

  /* Messages ------------------------------------------------------------- */

  const live = $('#live');
  const say = (text) => {
    live.textContent = '';
    setTimeout(() => (live.textContent = text), 60);
  };

  /* Messages get a strip of their own above or below the page, so they never lie
     over a control. The strip goes where it hides the fewest controls and never
     where the control in use is. A strip at the top also scrolls the page by its
     own height, so nothing moves under the pointer. */
  const toasts = $('#toasts');
  const strip = { side: 'bottom', size: 0 };
  const placeToasts = (added) => {
    const size = toasts.children.length ? toasts.offsetHeight + 16 : 0;
    let { side } = strip;
    if (added) {
      const area = main.getBoundingClientRect();
      const top = area.top - (side === 'top' ? strip.size : 0);
      const bottom = area.bottom + (side === 'bottom' ? strip.size : 0);
      const hidden = (at) => {
        const [from, to] = at === 'top' ? [top, top + size] : [bottom - size, bottom];
        const list = $$('button, a, input, select, textarea, summary', main).filter((el) => {
          const r = el.getBoundingClientRect();
          return r.height && r.bottom > from && r.top < to;
        });
        return { count: list.length, used: list.some((el) => el === document.activeElement || el.matches(':hover')) };
      };
      const other = side === 'top' ? 'bottom' : 'top';
      const [here, there] = [hidden(side), hidden(other)];
      if (here.used !== there.used ? here.used : !strip.size && here.count > there.count) side = other;
    }
    const topOf = (s) => (s.side === 'top' ? s.size : 0);
    const above = topOf({ side, size });
    const scroll = main.scrollTop + above - topOf(strip);
    Object.assign(strip, { side: size ? side : 'bottom', size });
    toasts.dataset.side = side;
    main.style.setProperty('--strip', `${above}px`);
    main.style.marginBlock = `${above}px ${size - above}px`;
    if (main.scrollTop !== scroll) main.scrollTop = scroll;
  };
  new ResizeObserver(() => placeToasts()).observe(toasts); // text wraps in a narrower window

  let lastUndo = null;
  const toast = (text, action) => {
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `<p>${esc(text)}</p>${action ? `<button class="btn" type="button">${esc(action.label)}</button>` : ''}
      <button class="icon-btn" type="button" aria-label="Bildirimi kapat">${icon('x')}</button>`;
    let timer;
    const close = () => {
      clearTimeout(timer);
      if (lastUndo === run) lastUndo = null;
      const hadFocus = el.contains(document.activeElement);
      el.remove();
      placeToasts();
      if (hadFocus) $('.page:not([hidden]) h1').focus();
    };
    const run = () => {
      close();
      action.run();
    };
    const wait = () => {
      clearTimeout(timer);
      timer = setTimeout(close, 7000);
    };
    el.addEventListener('pointerenter', () => clearTimeout(timer));
    el.addEventListener('pointerleave', wait);
    el.addEventListener('focusin', () => clearTimeout(timer));
    el.addEventListener('focusout', wait);
    el.querySelector('.icon-btn').onclick = close;
    if (action) {
      if (action.undo) {
        lastUndo = run;
        el.querySelector('.btn').title = 'Ctrl+Z';
      }
      el.querySelector('.btn').onclick = run;
    }
    toasts.append(el);
    if (toasts.children.length > 3) toasts.firstElementChild.remove();
    placeToasts(true);
    toasts.scrollTop = toasts.scrollHeight; // three long messages can be higher than their area
    wait();
  };
  const undoable = (text, run) => toast(text, { label: 'Geri al', run, undo: true });
  const stub = (text) => toast(`Prototip: ${text}`);

  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      toast('Kopyalandı.');
    } catch {
      toast('Panoya yazılamadı.');
    }
  };

  const ask = (title, text, buttons) =>
    new Promise((resolve) => {
      const box = $('#ask');
      $('#ask-t').textContent = title;
      $('#ask-p').textContent = text;
      $('#ask-f').innerHTML = buttons
        .map(([value, label, look = '']) => `<button class="btn ${look}" value="${value}">${esc(label)}</button>`)
        .join('');
      box.returnValue = '';
      box.onclose = () => resolve(box.returnValue);
      box.showModal();
    });

  /* Navigation ----------------------------------------------------------- */

  const app = $('#app');
  const main = $('#main');
  const link = $('#link');
  const navToggle = $('#nav-toggle');
  const wide = matchMedia('(min-width: 1008px)');
  let navOpenWhenWide = true;

  const setNav = (open) => {
    const drawer = open && !wide.matches;
    app.dataset.nav = open ? 'open' : 'closed';
    navToggle.setAttribute('aria-expanded', open);
    navToggle.setAttribute('aria-label', open ? 'Menüyü daralt' : 'Menüyü genişlet');
    navToggle.title = `${open ? 'Menüyü daralt' : 'Menüyü genişlet'} (Ctrl+B)`;
    $('#scrim').hidden = !drawer;
    $$('.skip, #theme-toggle, #main, #status').forEach((el) => (el.inert = drawer));
    if (drawer) $('.side [aria-current]').focus();
  };
  const toggleNav = () => {
    const open = app.dataset.nav !== 'open';
    if (wide.matches) navOpenWhenWide = open;
    setNav(open);
  };
  const closeDrawer = () => {
    if (wide.matches || app.dataset.nav !== 'open') return false;
    setNav(false);
    navToggle.focus();
    return true;
  };
  navToggle.onclick = toggleNav;
  $('#scrim').onclick = closeDrawer;
  wide.addEventListener('change', () => setNav(wide.matches && navOpenWhenWide));

  const routes = $$('.side a').map((a) => a.hash.slice(1));
  const route = () => (routes.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'ana');
  let focusNext = null; // set by links that lead to one control on the next page
  const showRoute = () => {
    const name = route();
    const cameFromPage = document.activeElement?.closest('.page');
    const drawerWasOpen = closeDrawer();
    if (name !== 'studio' && studio.timer) pausePlayer();
    $$('.page').forEach((p) => (p.hidden = p.id !== `page-${name}`));
    $$('.side a').forEach((a) => {
      if (a.hash === `#${name}`) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    main.scrollTop = 0;
    // The control that was used is gone now: continue from the new page.
    const start = focusNext ? $(focusNext) : name === 'ana' ? link : $(`#t-${name}`);
    if (focusNext || cameFromPage?.hidden || drawerWasOpen) start.focus();
    focusNext = null;
  };
  addEventListener('hashchange', showRoute);
  const goTo = (name) => (location.hash = name);
  $('.skip').onclick = (e) => {
    e.preventDefault(); // the hash belongs to the pages
    main.focus();
  };

  /* Theme and window ------------------------------------------------------ */

  const root = document.documentElement;
  const systemDark = matchMedia('(prefers-color-scheme: dark)');
  let themeMode = 'system';
  try {
    themeMode = localStorage.getItem('vywo-theme') || 'system';
  } catch {}
  const setTheme = (mode) => {
    themeMode = mode;
    const dark = mode === 'dark' || (mode === 'system' && systemDark.matches);
    root.dataset.theme = dark ? 'dark' : 'light';
    const label = dark ? 'Açık temaya geç' : 'Koyu temaya geç';
    const button = $('#theme-toggle');
    button.setAttribute('aria-label', label);
    button.title = label;
    $('use', button).setAttribute('href', dark ? '#i-sun' : '#i-moon');
    $(`[name=set-theme][value=${mode}]`).checked = true;
    try {
      localStorage.setItem('vywo-theme', mode);
    } catch {}
  };
  $('#theme-toggle').onclick = () => setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark');
  systemDark.addEventListener('change', () => themeMode === 'system' && setTheme('system'));

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const setMotion = () => (root.dataset.motion = $('#set-motion').checked && !calm.matches ? 'on' : 'off');
  calm.addEventListener('change', setMotion);

  $('[data-win=min]').onclick = () => stub('Pencere görev çubuğuna küçülür.');
  $('[data-win=max]').onclick = () =>
    document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen();
  document.addEventListener('fullscreenchange', () => {
    const full = Boolean(document.fullscreenElement);
    $('[data-win=max]').setAttribute('aria-label', full ? 'Önceki boyut' : 'Ekranı kapla');
    $('[data-win=max] path').setAttribute('d', full ? 'M2.5 2.5V.5h7v7h-2M.5 2.5h7v7h-7z' : 'M.5.5h9v9h-9z');
  });
  $('[data-win=close]').onclick = async () => {
    if (settings.tray) return stub('Pencere kapanır, VYWO tepside çalışmayı sürdürür.');
    const active = engine.inState('preparing', 'downloading', 'processing').length;
    if (!active) return stub('VYWO kapanır.');
    const answer = await ask(
      `${active} indirme sürüyor`,
      'VYWO kapanırsa indirmeler durur ve sonraki açılışta kaldığı yerden sürer. Tepsiye küçültürsen arka planda devam eder.',
      [['', 'Vazgeç'], ['quit', 'Durdur ve kapat'], ['tray', 'Tepsiye küçült', 'primary']]
    );
    if (answer) stub(answer === 'tray' ? 'VYWO tepside çalışmayı sürdürür.' : 'İndirmeler durur, VYWO kapanır.');
  };

  /* New download --------------------------------------------------------- */

  const composer = $('#composer');
  const comp = { step: 'idle', media: null, fmt: 'mp4', q: 1080, picks: {}, abort: null, timer: 0, auto: false };

  const readLink = (raw = link.value) => {
    let text = raw.trim();
    if (/^[\w-]+(\.[\w-]+)+([/?#]|$)/.test(text)) text = `https://${text}`;
    if (!/^https?:\/\//i.test(text)) return null;
    try {
      new URL(text);
      return text;
    } catch {
      return null;
    }
  };
  const linkError = (text) => {
    $('#link-msg').textContent = text;
    if (text) link.setAttribute('aria-invalid', 'true');
    else link.removeAttribute('aria-invalid');
    $('#link-tip').hidden = Boolean(text) || comp.step !== 'idle';
    if (text) link.focus();
  };

  const wholeList = () => Boolean(comp.media?.list) && $('#list-all').checked;
  const readClip = () => {
    if (!comp.media || wholeList()) return null;
    const a = parseTime($('#clip-a').value);
    const b = parseTime($('#clip-b').value);
    if (a === null && b === null) return null;
    const clip = { a: a ?? 0, b: b ?? comp.media.sec };
    return clipError(clip.a, clip.b, comp.media.sec) || clip;
  };
  const checkClip = () => {
    const clip = readClip();
    $('#clip-msg').textContent = clip?.error || '';
    $$('#clip-a, #clip-b').forEach((el) => {
      if (el.id === `clip-${clip?.at}`) el.setAttribute('aria-invalid', 'true');
      else el.removeAttribute('aria-invalid');
    });
    return clip;
  };
  const secondsToGet = () => {
    if (wholeList()) return comp.media.list.sec;
    const clip = readClip();
    return clip && !clip.error ? tidy(clip.b - clip.a) : comp.media.sec;
  };
  const sizeFor = (q) => engine.sizeOf(secondsToGet(), comp.fmt, q);

  const paintSummary = () => {
    const ready = comp.step === 'ready';
    const name = formatName({ fmt: comp.fmt, q: comp.q });
    $('#sum-label').textContent = ready ? 'Seçimin' : 'Son kullanılan profil';
    $('#sum').textContent = ready ? `${name} · yaklaşık ${bytes(sizeFor(comp.q))}` : `${name} · ${profile.folder}`;
    $('#submit span').textContent = engine.slotsFull() ? 'Kuyruğa ekle' : 'İndir';
  };

  const paintQuality = () => {
    const list = qualitiesOf(comp.media, comp.fmt);
    const wanted = comp.picks[comp.fmt] ?? profile.q[comp.fmt];
    comp.q = orLower(list, wanted);
    $('#quality').innerHTML = list
      .map(
        (q) => `<label class="tile"><input type="radio" name="quality" value="${q}"${q === comp.q ? ' checked' : ''}>
        <span><b>${comp.fmt === 'wav' ? 'Kayıpsız' : qualityName(comp.fmt, q)}</b>${comp.media ? `<small>${bytes(sizeFor(q))}</small>` : ''}</span></label>`
      )
      .join('');
    const note = $('#q-note');
    note.hidden = !comp.media || list.includes(wanted);
    note.textContent = `${qualityName(comp.fmt, wanted)} bu videoda yok, en yakın kalite seçildi.`;
    $$('[data-only=mp4]', composer).forEach((el) => (el.hidden = comp.fmt !== 'mp4'));
    paintSummary();
  };

  const paintFormats = () => {
    const list = formatsOf(comp.media);
    comp.fmt = orFirst(list, profile.fmt);
    comp.picks = {};
    $('#fmt').innerHTML = list
      .map((f) => `<label><input type="radio" name="fmt" value="${f}"${f === comp.fmt ? ' checked' : ''}><span>${FORMATS[f]}</span></label>`)
      .join('');
    paintQuality();
  };

  // Only what the user picked is remembered, not a fallback quality.
  const saveProfile = () => {
    if (comp.picks.fmt) profile.fmt = comp.fmt;
    if (comp.picks[comp.fmt]) profile.q[comp.fmt] = comp.picks[comp.fmt];
  };

  const setStep = (step) => {
    comp.step = step;
    composer.dataset.now = step;
    $$('[data-step]', composer).forEach((el) => (el.hidden = !el.dataset.step.split(' ').includes(step)));
    const editing = step === 'profile';
    const edit = $('#profile-edit');
    edit.hidden = step !== 'idle' && !editing;
    edit.textContent = editing ? 'Tamam' : 'Değiştir';
    edit.setAttribute('aria-expanded', editing);
    if (step !== 'ready') comp.media = null;
    if (step !== 'checking') comp.auto = false;
    $('#link-tip').hidden = step !== 'idle' || link.hasAttribute('aria-invalid');
    paintFormats();
  };

  const FAILURES = {
    none: {
      icon: 'alert',
      title: 'Bu sayfada indirilebilir medya bulunamadı',
      text: 'Videoyu tarayıcıda oynatıp VYWO eklentisindeki İndir düğmesini dene ya da başka bir bağlantı yapıştır.',
      go: '<a class="btn" href="#eklentiler">Eklenti kurulumu</a>',
    },
    login: {
      icon: 'lock',
      title: 'Bu video giriş istiyor',
      text: 'Tarayıcında oturumun açıksa VYWO o oturumu kullanabilir. Ayarlarda tarayıcını seç, sonra yeniden dene.',
      go: '<a class="btn" href="#ayarlar" data-focus="#set-cookies">Çerez ayarına git</a>',
    },
  };
  const showFailure = (kind) => {
    const f = FAILURES[kind];
    setStep('failed');
    $('#link-fail').innerHTML = `${icon(f.icon)}<h2>${f.title}</h2><p>${f.text}</p>
      <div class="acts"><button class="btn" type="button" id="check-again">${icon('retry')}Yeniden dene</button>
      ${f.go}</div>`;
    $('#check-again').onclick = inspect;
  };

  // The part of the preview that depends on taking the whole list or one video.
  const paintScope = () => {
    const { media } = comp;
    const all = wholeList();
    const source = all ? media.list : media;
    $('#pv-time').textContent = clock(source.sec);
    $('#pv-title').textContent = source.title;
    $('#pv-info').textContent = all ? `${source.count} videoluk liste` : media.max ? `En yüksek ${media.max}p` : 'Yalnızca ses';
    $('.pair', composer).hidden = all;
    checkClip();
  };

  const showMedia = (media) => {
    comp.media = media;
    setStep('ready');
    const list = media.list;
    $('#pv-img').src = media.art;
    $('#pv-by').textContent = `${media.by} · ${new URL(media.url).hostname}`;
    $('#list-row').hidden = !list;
    $('#list-all').checked = true;
    if (list) $('#list-note').textContent = `Kapalıysa yalnızca “${media.title}” iner.`;
    $('#clip-a').value = $('#clip-b').value = '';
    paintScope();
    $('#clip-b').placeholder = clock(media.sec);
    paintFormats();
    say(`Önizleme hazır: ${$('#pv-title').textContent}, süre ${clock(list ? list.sec : media.sec)}. ${$('#sum').textContent}.`);
  };

  const inspect = async () => {
    const url = readLink();
    clearTimeout(comp.timer);
    comp.abort?.abort();
    if (!url) {
      comp.auto = false;
      setStep('idle');
      return linkError(
        link.value.trim()
          ? 'Bu bir web bağlantısı değil. Adres http:// veya https:// ile başlamalı.'
          : 'Önce bir bağlantı ekle.'
      );
    }
    linkError('');
    link.value = url;
    const abort = (comp.abort = new AbortController());
    setStep('checking');
    $('#check-note').textContent = `${new URL(url).hostname} yanıtı bekleniyor.`;
    say('Bağlantı inceleniyor.');
    try {
      const media = await engine.inspect(url, abort.signal);
      const auto = comp.auto;
      showMedia(media);
      if (auto) enqueue();
    } catch (error) {
      if (error.name === 'AbortError') return;
      if (!error.kind) throw error;
      showFailure(error.kind);
    }
  };

  const resetComposer = () => {
    clearTimeout(comp.timer);
    comp.abort?.abort();
    link.value = '';
    linkError('');
    syncLinkButtons();
    $$('#opt-subs, #opt-edit, #opt-sponsor').forEach((el) => (el.checked = false));
    $('.more', composer).open = false;
    setStep('idle');
  };

  const EXTRAS = { subs: 'Altyazılı', edit: 'Düzenlemeye uygun', sponsor: 'Sponsorsuz' };
  const enqueue = () => {
    const m = comp.media;
    const clip = checkClip();
    if (clip?.error) {
      $('.more', composer).open = true;
      return $(`#clip-${clip.at}`).focus();
    }
    saveProfile();
    const willWait = engine.slotsFull();
    const job = engine.add({
      ...itemFor(m, { fmt: comp.fmt, q: comp.q, clip, all: wholeList() }),
      extras: Object.keys(EXTRAS).filter((key) => $(`#opt-${key}`).checked && (comp.fmt === 'mp4' || key === 'sponsor')),
      folder: profile.folder,
    });
    toast(`${willWait ? 'Kuyruğa eklendi' : 'İndirme başladı'}: ${job.title}`, {
      label: 'Kuyruğu aç',
      run: () => goTo('indirmeler'),
    });
    resetComposer();
    if (route() === 'ana') link.focus();
  };

  const syncLinkButtons = () => {
    $('#paste').hidden = Boolean(link.value);
    $('#link-clear').hidden = !link.value;
  };
  link.addEventListener('input', (e) => {
    syncLinkButtons();
    linkError('');
    clearTimeout(comp.timer);
    if (comp.step !== 'idle' && comp.step !== 'profile') {
      comp.abort?.abort();
      setStep('idle');
    }
    if (e.inputType === 'insertFromPaste') inspect();
    else if (readLink()) comp.timer = setTimeout(inspect, 700);
  });

  const useLink = (text) => {
    goTo('ana');
    link.value = text.trim();
    syncLinkButtons();
    inspect();
  };
  const pasteText = (text) => (findLinks(text).links.length > 1 ? openBatch(text) : useLink(text));
  link.addEventListener('paste', (e) => {
    const text = e.clipboardData.getData('text');
    if (findLinks(text).links.length > 1) {
      e.preventDefault();
      openBatch(text);
    }
  });
  // A link pasted anywhere in the window starts a new download.
  document.addEventListener('paste', (e) => {
    if (e.target.closest?.('input, textarea, dialog')) return;
    const text = e.clipboardData.getData('text');
    if (text.trim()) pasteText(text);
  });
  $('#paste').onclick = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) return pasteText(text);
      link.focus();
      toast('Panoda metin yok.');
    } catch {
      link.focus();
      toast('Panoya erişilemedi. Ctrl+V ile yapıştır.');
    }
  };
  $('#link-clear').onclick = () => {
    resetComposer();
    link.focus();
  };
  $('#check-stop').onclick = () => {
    comp.abort.abort();
    setStep('idle');
    link.focus();
  };
  $('#profile-edit').onclick = () => setStep(comp.step === 'profile' ? 'idle' : 'profile');
  composer.onsubmit = (e) => {
    e.preventDefault();
    if (comp.step === 'ready') return enqueue();
    comp.auto = true;
    if (comp.step !== 'checking') {
      inspect();
      comp.auto = comp.step === 'checking';
    }
    if (comp.auto) {
      const text = `İnceleme bitince ${formatName({ fmt: comp.fmt, q: comp.q })} olarak inecek.`;
      $('#check-note').textContent = text;
      say(text);
    }
  };

  composer.addEventListener('change', (e) => {
    const { name, value, id } = e.target;
    if (name === 'fmt') {
      comp.fmt = comp.picks.fmt = value;
      if (comp.step === 'profile') saveProfile();
      paintQuality();
    } else if (name === 'quality') {
      comp.q = comp.picks[comp.fmt] = Number(value);
      if (comp.step === 'profile') saveProfile();
      $('#q-note').hidden = true;
      paintSummary();
    } else if (id === 'list-all') {
      paintScope();
      paintQuality();
    } else if (id === 'clip-a' || id === 'clip-b') {
      checkClip();
      paintQuality();
    }
  });

  /* Several links at once ------------------------------------------------- */

  const findLinks = (text) => {
    const links = new Set();
    let skipped = 0;
    for (const line of text.split(/\r?\n/)) {
      const entry = line.trim();
      if (!entry || entry.startsWith('#')) continue;
      const url = readLink(entry);
      if (url) links.add(url);
      else skipped += 1;
    }
    return { links: [...links], skipped };
  };
  const batch = $('#batch');
  const paintBatch = () => {
    const { links, skipped } = findLinks($('#batch-text').value);
    $('#batch-note').textContent = links.length
      ? `${links.length} bağlantı ${formatName({ fmt: profile.fmt, q: profile.q[profile.fmt] })} olarak inecek.${skipped ? ` ${skipped} satır bağlantı olmadığı için atlanacak.` : ''}`
      : skipped
        ? 'Geçerli bir http:// veya https:// bağlantısı yok.'
        : '';
  };
  const openBatch = (text = '') => {
    $('#batch-text').value = text;
    paintBatch();
    batch.showModal();
    $('#batch-text').focus();
  };
  $('#batch-open').onclick = () => openBatch();
  $('#batch-text').oninput = paintBatch;
  $('#batch-file').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const box = $('#batch-text');
    box.value = [box.value.trim(), (await file.text()).trim()].filter(Boolean).join('\n');
    e.target.value = '';
    paintBatch();
  };
  $('#batch-ok').onclick = (e) => {
    const { links } = findLinks($('#batch-text').value);
    if (!links.length) {
      e.preventDefault();
      $('#batch-note').textContent = 'Önce en az bir bağlantı ekle.';
      return $('#batch-text').focus();
    }
    // Later profile changes must not reach links that are already queued.
    const { fmt, q, folder } = { ...profile, q: { ...profile.q } };
    // Details arrive when the item reaches the front of the queue.
    const plan = (media) => {
      const real = orFirst(formatsOf(media), fmt);
      return itemFor(media, { fmt: real, q: orLower(qualitiesOf(media, real), q[real]) });
    };
    engine.addAll(links.map((url) => ({ url, title: url.replace(/^https?:\/\//, ''), fmt, q: q[fmt], size: 0, folder, plan })));
    toast(`${links.length} bağlantı kuyruğa eklendi.`, { label: 'Kuyruğu aç', run: () => goTo('indirmeler') });
  };

  /* Queue ---------------------------------------------------------------- */

  const ACTIONS = {
    pause: ['pause', 'Duraklat'],
    resume: ['play', 'Sürdür'],
    cancel: ['x', 'İptal et'],
    retry: ['retry', 'Yeniden dene'],
    up: ['up', 'Yukarı taşı'],
    down: ['down', 'Aşağı taşı'],
    drop: ['x', 'Listeden kaldır'],
    play: ['play', 'Oynat'],
    reveal: ['folder', 'Klasörde göster'],
    edit: ['studio', 'Studio’da aç'],
    again: ['download', 'Yeniden indir'],
    find: ['search', 'Dosyayı bul'],
    copy: ['link', 'Bağlantıyı kopyala'],
    erase: ['trash', 'Sil'],
  };
  // "look" is '' for an icon button, otherwise the classes of a labelled one.
  const action = (key, title, look = '', off = false) => {
    const [glyph, label] = ACTIONS[key];
    const slot = key === 'resume' ? 'pause' : key; // the same button changes role, so focus stays
    const common = `type="button" data-act="${key}" data-slot="${slot}" aria-label="${esc(`${label}: ${title}`)}"${off ? ' aria-disabled="true"' : ''}`;
    return look
      ? `<button class="btn ${look}" ${common}>${icon(glyph)}<span class="label">${label}</span></button>`
      : `<button class="icon-btn" ${common} title="${label}">${icon(glyph)}</button>`;
  };

  const ERRORS = {
    none: {
      title: `${FAILURES.none.title}.`,
      hint: () => FAILURES.none.text,
      detail: 'ERROR: Unsupported URL',
    },
    login: {
      title: `${FAILURES.login.title}.`,
      hint: () => FAILURES.login.text,
      detail: 'ERROR: Sign in to confirm access',
    },
    network: {
      title: 'Bağlantı kesildi.',
      hint: (job) => `İnternetini kontrol edip yeniden dene. İndirme %${Math.floor((job.got / job.size) * 100)} noktasından sürer.`,
      detail: 'ERROR: Unable to download video data: [WinError 10054] Varolan bir bağlantı uzaktaki bir ana bilgisayar tarafından zorla kapatıldı',
    },
  };
  const PROCESSING = { cut: 'Kesiliyor', convert: 'Dönüştürülüyor', audio: 'Ses çıkarılıyor' };
  const TOOL_NAMES = { cut: 'Kesit', convert: 'Dönüştürme', audio: 'Ses çıkarma' };

  const progressOf = (job) => (job.tool ? job.done : job.size ? job.got / job.size : 0);
  const meta = (job) =>
    [
      job.tool ? `Studio · ${TOOL_NAMES[job.tool]}` : null,
      formatName(job),
      job.count ? `${job.count} video` : null,
      job.clip ? `Kesit ${clock(job.clip.a)}-${clock(job.clip.b)}` : null,
      ...(job.extras || []).map((key) => EXTRAS[key]),
      job.by,
    ]
      .filter(Boolean)
      .join(' · ');
  const facts = (job) => {
    const mono = (text) => `<span class="mono">${text}</span>`;
    const amount = `${bytes(job.got)} / ${bytes(job.size)}`;
    const again = job.attempt > 1 ? `<span>${job.attempt}. deneme</span>` : '';
    if (job.state === 'preparing') return `<span>Hazırlanıyor</span>${again}`;
    if (job.state === 'paused') return `<span>Duraklatıldı</span>${mono(amount)}`;
    if (job.state === 'failed') return (job.size ? mono(amount) : '') + again;
    if (job.state === 'processing') {
      if (job.tool) return `<span>${PROCESSING[job.tool]}</span>${mono(`${clock(Math.round((1 - job.done) * 9))} kaldı`)}`;
      return `<span>${isVideo(job) ? 'Görüntü ve ses birleştiriliyor' : `${job.fmt.toUpperCase()} biçimine dönüştürülüyor`}</span>`;
    }
    if (job.state === 'downloading') {
      const part = job.count ? `<span>${Math.min(job.count, Math.floor(progressOf(job) * job.count) + 1)}. video</span>` : '';
      const left = job.speed ? `${clock(Math.round((job.size - job.got) / job.speed))} kaldı` : 'süre hesaplanıyor';
      return part + mono(amount) + mono(`${num(job.speed / 1024 ** 2, 1)} MB/s`) + mono(left) + again;
    }
    if (job.state === 'waiting') {
      return `<span>${esc(job.size ? meta(job) : `${formatName(job)} · Bilgileri sırası gelince alınır`)}</span>${job.size ? `<span>yaklaşık ${bytes(job.size)}</span>` : ''}${job.got ? `<span>%${Math.floor(progressOf(job) * 100)} indi</span>` : ''}`;
    }
    return `<span>${esc(formatName(job))}</span><span>${bytes(job.size)}</span><span>${esc(job.folder)}</span>`;
  };
  const jobActions = (job, compact, waiting) => {
    const t = job.title;
    const main = compact ? '' : 'keep';
    if (job.state === 'failed') return action('retry', t, 'primary keep') + action('drop', t);
    if (job.state === 'done') return action('play', t) + action('reveal', t) + action('edit', t) + action('drop', t);
    if (job.state === 'waiting') {
      const sort = waiting.length > 1 ? action('up', t, '', job === waiting[0]) + action('down', t, '', job === waiting.at(-1)) : '';
      return sort + action('drop', t);
    }
    if (job.state === 'paused') return action('resume', t, main) + action('cancel', t);
    return (engine.canPause(job) ? action('pause', t, main) : '') + action('cancel', t);
  };

  const jobShell = (compact) => () => {
    const li = document.createElement('li');
    const bar = '<div class="track" role="progressbar" aria-valuemin="0" aria-valuemax="100"><i></i></div>';
    const top = '<div class="c-top"><h3></h3><span class="pct mono"></span></div>';
    li.innerHTML = `<div class="thumb"><img alt="" hidden><span class="time"></span></div>${
      compact
        ? `<div class="c-main">${top}${bar}<p class="facts"></p></div><div class="c-acts"></div>`
        : `<div class="c-main">${top}<p class="c-meta"></p>${bar}<div class="why" hidden></div><div class="c-bottom"><p class="facts"></p><div class="c-acts"></div></div></div>`
    }`;
    li.compact = compact;
    return li;
  };
  const setHtml = (el, html) => {
    if (el && el.shown !== html) el.innerHTML = el.shown = html;
  };
  const paintJob = (li, job, waiting) => {
    const running = ['preparing', 'downloading', 'processing', 'paused'].includes(job.state) || (job.state === 'failed' && job.size > 0);
    const percent = Math.floor(progressOf(job) * 100);
    const unknown = job.state === 'preparing' || (job.state === 'processing' && !job.tool);
    li.className = `${li.compact ? 'row' : 'card'} ${job.state}`;
    setHtml($('h3', li), esc(job.title));
    $('h3', li).title = job.title;
    const img = $('img', li);
    if (job.art && img.src !== job.art) img.src = job.art;
    img.hidden = !job.art;
    setHtml($('.time', li), job.sec ? clock(job.sec) : '');
    $('.time', li).hidden = !job.sec;
    setHtml($('.pct', li), running && !unknown ? `%${percent}` : '');
    setHtml($('.c-meta', li), esc(meta(job)));
    if (!li.compact) $('.c-meta', li).title = meta(job); // narrow windows cut the line
    setHtml($('.facts', li), facts(job));
    setHtml($('.c-acts', li), jobActions(job, li.compact, waiting));

    const track = $('.track', li);
    track.hidden = !running;
    track.classList.toggle('busy', unknown);
    track.setAttribute('aria-label', `${job.title}, ilerleme`);
    if (unknown) {
      track.removeAttribute('aria-valuenow');
      $('i', track).style.width = '';
    } else {
      track.setAttribute('aria-valuenow', percent);
      $('i', track).style.width = `${progressOf(job) * 100}%`;
    }
    const why = $('.why', li);
    if (why) {
      why.hidden = job.state !== 'failed';
      const e = ERRORS[job.error];
      setHtml(why, e ? `${icon('alert')}<p><b>${e.title}</b> ${e.hint(job)}</p><details><summary>Teknik ayrıntı</summary><pre class="mono">${esc(e.detail)}</pre></details>` : '');
    }
  };

  // Keeps one element per item so progress updates never rebuild the list.
  const sync = (list, items, make, paint) => {
    const old = new Map([...list.children].map((el) => [el.dataset.id, el]));
    items.forEach((item, i) => {
      const id = String(item.id);
      const el = old.get(id) || make(item);
      el.dataset.id = id;
      old.delete(id);
      if (list.children[i] !== el) list.insertBefore(el, list.children[i] || null);
      paint(el, item);
    });
    old.forEach((el) => el.remove());
  };

  // Runs a re-render and puts keyboard focus back on the same control, or on
  // the nearest thing left when the control is gone.
  const keepFocus = (render) => {
    const before = document.activeElement;
    const holder = before?.closest?.('[data-id]');
    if (!holder) return render();
    const { id } = holder.dataset;
    const { slot } = before.dataset;
    const siblings = [...holder.parentElement.children];
    const next = siblings[siblings.indexOf(holder) + 1] || siblings[siblings.indexOf(holder) - 1];
    const page = holder.closest('.page');
    render();
    if (document.activeElement === before) return;
    const same = $(`[data-id="${id}"]`, page);
    const target =
      (before.isConnected && before) ||
      (same && ($(`[data-slot="${slot}"]`, same) || $('.c-acts button:not([aria-disabled=true])', same))) ||
      (next?.isConnected && $('.c-acts button', next)) ||
      $('h1', page);
    target.focus({ preventScroll: Boolean(before.isConnected) });
  };

  const joinCounts = (parts) => parts.filter(([n]) => n).map(([n, word]) => `${n} ${word}`).join(', ');
  const paintTotals = () => {
    const busy = engine.inState('preparing', 'downloading', 'processing');
    const paused = engine.inState('paused').length;
    const waiting = engine.inState('waiting').length;
    const speed = `${num(engine.speed() / 1024 ** 2, 1)} MB/s`;
    const counts = joinCounts([[busy.length, 'sürüyor'], [paused, 'duraklatıldı'], [waiting, 'sırada']]);
    $('#active-sum').textContent = counts;
    $('#queue-sum').textContent = [counts || (engine.jobs.length ? 'Süren indirme yok' : ''), busy.length ? speed : ''].filter(Boolean).join(' · ');
    $('#nav-count').innerHTML = busy.length + paused + waiting ? `${busy.length + paused + waiting}<span class="vh"> aktif</span>` : '';
    setHtml(
      $('#st-flow'),
      busy.length
        ? `${icon(engine.held ? 'pause' : 'download')}<span>${busy.length} indirme sürüyor${engine.held ? ', sıra duraklatıldı' : ''}</span><span class="mono">${speed}</span>`
        : `${icon(engine.held ? 'pause' : 'check')}<span>${engine.held ? 'Kuyruk duraklatıldı' : 'Süren indirme yok'}</span>`
    );
    const sized = busy.filter((j) => j.size && !j.tool);
    const total = sized.reduce((sum, j) => sum + j.size, 0);
    document.title = total ? `%${Math.floor((sized.reduce((sum, j) => sum + j.got, 0) / total) * 100)} · VYWO` : 'VYWO';
  };

  const groups = Object.fromEntries($$('.group').map((el) => [el.dataset.group, el]));
  const renderQueue = () =>
    keepFocus(() => {
      const paint = (li, job) => paintJob(li, job, lists.waiting);
      const lists = {
        running: engine.inState('preparing', 'downloading', 'processing', 'paused'),
        failed: engine.inState('failed'),
        waiting: engine.inState('waiting'),
        done: engine.inState('done').reverse(),
      };
      for (const [name, items] of Object.entries(lists)) {
        const compact = name === 'waiting' || name === 'done';
        groups[name].hidden = !items.length;
        $('.n', groups[name]).textContent = items.length;
        sync($('ul', groups[name]), items, jobShell(compact), paint);
      }
      $('#queue-empty').hidden = engine.jobs.length > 0;
      $('#queue-add').hidden = !engine.jobs.length;

      // While the queue is held, resuming it stays in reach even if one item runs.
      const canHold = !engine.held && engine.inState('preparing', 'downloading').length > 0;
      const canRelease = engine.held || engine.inState('paused').length > 0;
      const hold = $('#hold');
      hold.hidden = !canHold && !canRelease;
      setHtml(hold, canHold ? `${icon('pause')}Tümünü duraklat` : `${icon('play')}Tümünü sürdür`);
      hold.dataset.mode = canHold ? 'pause' : 'resume';

      const shown = lists.running.slice(0, 4);
      sync($('#active'), shown, jobShell(true), paint);
      $('#active').hidden = !shown.length;
      $('#active-none').hidden = shown.length > 0;
      const failed = lists.failed.length;
      $('#active-failed').hidden = !failed;
      $('#active-failed span').textContent = failed === 1 ? `“${lists.failed[0].title}” indirilemedi` : `${failed} indirme başarısız oldu`;
      paintTotals();
      paintSummary();
    });
  const paintProgress = () => {
    for (const job of engine.inState('downloading', 'processing')) {
      $$(`[data-id="${job.id}"]`).forEach((li) => paintJob(li, job, []));
    }
    paintTotals();
  };

  $('#hold').onclick = (e) => (e.currentTarget.dataset.mode === 'pause' ? engine.pauseAll() : engine.resumeAll());
  const clearGroup = (state, text) => {
    const undo = engine.remove(engine.inState(state).map((j) => j.id));
    $('#t-indirmeler').focus();
    undoable(text, undo);
  };
  $('#clear-waiting').onclick = () => clearGroup('waiting', 'Sıra temizlendi.');
  $('#clear-done').onclick = () => clearGroup('done', 'Tamamlananlar listeden kaldırıldı. Dosyalar kütüphanede duruyor.');

  engine.on('change', renderQueue);
  engine.on('tick', paintProgress);
  engine.on('finish', (job) => {
    library.unshift(record(job, {}));
    history.unshift(record(job, { result: 'done' }));
    renderLibrary();
    renderHistory();
    if (['ana', 'indirmeler'].includes(route())) say(`Tamamlandı: ${job.title}`);
    else toast(`Tamamlandı: ${job.title}`, { label: 'Kütüphaneyi aç', run: () => goTo('kutuphane') });
  });
  engine.on('fail', (job) => {
    history.unshift(record(job, { result: 'failed' }));
    renderHistory();
    if (route() === 'indirmeler') say(`İndirilemedi: ${job.title}. ${ERRORS[job.error].title}`);
    else toast(`İndirilemedi: ${job.title}`, { label: 'Yeniden dene', run: () => engine.find(job.id)?.state === 'failed' && handlers.retry(job) });
  });

  /* Item actions ---------------------------------------------------------- */

  const takeOut = (list, item, render, text) => {
    const at = list.indexOf(item);
    keepFocus(() => {
      list.splice(at, 1);
      render();
    });
    undoable(text, () => {
      list.splice(at, 0, item);
      render();
    });
  };

  const lookup = (id) => (id.startsWith('r') ? [...library, ...history].find((x) => x.id === id) : engine.find(id));
  const handlers = {
    pause: (item) => engine.pause(item.id),
    resume: (item) => {
      engine.resume(item.id);
      if (item.state === 'waiting') toast('Sıranın başına alındı. Süren bir indirme bitince devam eder.');
    },
    retry: (item) => {
      engine.retry(item.id);
      if (engine.held) toast('Kuyruk duraklatıldı. Sürdürünce yeniden denenir.', { label: 'Tümünü sürdür', run: engine.resumeAll });
    },
    cancel: (item) => {
      const undo = engine.remove([item.id]);
      const entry = record(item, { result: 'cancelled' });
      history.unshift(entry);
      renderHistory();
      undoable(`İptal edildi: ${item.title}`, () => {
        if (history.includes(entry)) history.splice(history.indexOf(entry), 1);
        renderHistory();
        undo();
      });
    },
    up: (item) => move(item, -1),
    down: (item) => move(item, 1),
    play: () => stub('Dosya varsayılan oynatıcıda açılır.'),
    reveal: (item) => stub(`${item.folder} klasörü Dosya Gezgini’nde açılır.`),
    edit: (item) => {
      openStudio(item);
      goTo('studio');
    },
    again: (item) => useLink(item.url),
    find: () => stub('Dosya seçme penceresi açılır.'),
    copy: (item) => copy(item.url),
    erase: (item) => takeOut(library, item, renderLibrary, `Geri Dönüşüm Kutusu’na taşındı: ${item.title}`),
    drop: (item) => {
      const text = `Listeden kaldırıldı: ${item.title}`;
      if (history.includes(item)) takeOut(history, item, renderHistory, text);
      else if (library.includes(item)) takeOut(library, item, renderLibrary, text);
      else undoable(text, engine.remove([item.id]));
    },
  };
  const move = (item, delta) => {
    engine.move(item.id, delta);
    say(`${item.title}, sırada ${engine.inState('waiting').indexOf(item) + 1}.`);
  };
  document.addEventListener('click', (e) => {
    const button = e.target.closest('[data-act]');
    if (button) {
      if (button.getAttribute('aria-disabled') === 'true') return;
      handlers[button.dataset.act](lookup(button.closest('[data-id]').dataset.id));
      return;
    }
    const other = e.target.closest('[data-copy], [data-stub], [data-link], [data-focus]');
    if (!other) return;
    if (other.dataset.focus) focusNext = other.dataset.focus;
    if (other.dataset.copy) copy(other.dataset.copy);
    if (other.dataset.stub) stub(other.dataset.stub);
    if (other.dataset.link) {
      $('#scenarios').hidePopover();
      useLink(other.dataset.link);
    }
  });

  /* Library --------------------------------------------------------------- */

  const matches = (item, text) => `${item.title} ${item.by || ''}`.toLocaleLowerCase('tr').includes(text.trim().toLocaleLowerCase('tr'));
  const picked = (name) => $(`[name=${name}]:checked`).value;
  const fileFoot = (item, detail, actions) =>
    `<div class="item-foot"><div><h3>${esc(item.title)}</h3><p class="c-meta">${esc(`${formatName(item)} · ${detail}`)}</p></div><div class="c-acts">${actions}</div></div>`;
  // The thumbnail is the main button of a file: play in the library, open in Studio.
  const fileCard = (item, act, actions = '') => `
    <button class="thumb" type="button" data-act="${act}" data-slot="${act}" aria-label="${esc(`${ACTIONS[act][1]}: ${item.title}, ${clock(item.sec)}`)}">
      <img src="${item.art}" alt=""><span class="time">${clock(item.sec)}</span>${act === 'play' ? `<span class="go">${icon('play')}</span>` : ''}
    </button>${fileFoot(item, bytes(item.size), actions)}`;

  const renderLibrary = () => {
    const text = $('#lib-q').value;
    const kind = picked('lib-kind');
    const sorts = {
      new: (a, b) => b.at - a.at,
      name: (a, b) => a.title.localeCompare(b.title, 'tr'),
      size: (a, b) => b.size - a.size,
    };
    const items = library
      .filter((x) => matches(x, text) && (!kind || (kind === 'video') === isVideo(x)))
      .sort(sorts[$('#lib-sort').value]);
    const onDisk = library.filter((x) => !x.missing);
    $('#lib-sum').textContent = library.length ? `${onDisk.length} dosya, ${bytes(onDisk.reduce((sum, x) => sum + x.size, 0))}` : '';
    $('#lib-tools').hidden = $('#lib-files').hidden = !library.length;
    $('#lib-empty').hidden = library.length > 0;
    const none = $('#lib-none');
    none.hidden = !library.length || items.length > 0;
    none.textContent = none.hidden ? '' : text.trim() ? `“${text.trim()}” ile eşleşen dosya yok.` : 'Bu türde dosya yok.';
    sync(
      $('#shelf'),
      items,
      () => document.createElement('li'),
      (li, item) => {
        const t = item.title;
        li.className = `item${item.missing ? ' missing' : ''}`;
        setHtml(
          li,
          item.missing
            ? `<div class="thumb"><img src="${item.art}" alt=""><div class="lost"><span>${icon('alert')}Dosya yerinde değil</span></div></div>
              ${fileFoot(item, item.folder, action('drop', t))}
              <div class="acts">${action('find', t, 'keep')}${action('again', t, 'quiet keep')}</div>`
            : fileCard(item, 'play', action('reveal', t) + action('edit', t) + action('erase', t))
        );
      }
    );
  };
  $('#lib-tools').addEventListener('input', renderLibrary);

  /* Studio ---------------------------------------------------------------- */

  const studio = { item: null, a: 0, b: 0, at: 0, timer: 0, named: false, draft: false };
  const ILLEGAL = /[\\/:*?"<>|]/g;

  const waveform = (seed) => {
    let n = seed;
    const bars = Array.from({ length: 160 }, (_, i) => {
      n = (n * 16807) % 2147483647;
      const h = 5 + ((n % 100) / 100) * 22 * (0.45 + 0.55 * Math.abs(Math.sin(i / 11)));
      return `M${i * 5 + 2.5} ${32 - h}v${h * 2}`;
    }).join('');
    return `<svg viewBox="0 0 800 64" preserveAspectRatio="none"><path d="${bars}" stroke="currentColor" stroke-width="2.4"/></svg>`;
  };

  const output = () => {
    const { item } = studio;
    const tool = picked('st-tool');
    const whole = item.sec;
    if (tool === 'cut') {
      const sec = tidy(studio.b - studio.a);
      return { tool, sec, fmt: item.fmt, q: item.q, size: (item.size * sec) / whole, label: 'kesit' };
    }
    if (tool === 'convert') {
      const q = Number($('#st-res').value);
      const fmt = $('#st-type').value;
      return { tool, sec: whole, fmt, q, size: engine.sizeOf(whole, 'mp4', q) * Number(picked('st-crf')) * (fmt === 'webm' ? 0.8 : 1), label: `${q}p` };
    }
    const [fmt, kbps] = $('#st-audio').value.split('-');
    return { tool, sec: whole, fmt, q: Number(kbps), size: engine.sizeOf(whole, fmt, Number(kbps)), label: 'ses' };
  };

  const paintStudio = () => {
    const { item, a, b, at } = studio;
    if (!item) return;
    const out = output();
    const box = $('#timeline');
    box.style.setProperty('--a', a / item.sec);
    box.style.setProperty('--b', b / item.sec);
    box.style.setProperty('--at', at / item.sec);
    $('#editor').classList.toggle('whole', out.tool !== 'cut');
    for (const [id, value] of [['a', a], ['b', b]]) {
      const slider = $(`#cut-${id}`);
      slider.value = value;
      slider.setAttribute('aria-valuetext', clock(value));
      // While one of the two is wrong, both keep what was typed.
      if (!studio.draft && document.activeElement !== $(`#st-${id}`)) $(`#st-${id}`).value = clock(value);
    }
    // Whole seconds are calmer while playing, but only a whole length allows them.
    const steady = studio.timer && Number.isInteger(item.sec);
    $('#st-time').textContent = `${clock(steady ? Math.round(at) : at)} / ${clock(item.sec)}`;
    $$('[data-tool]').forEach((el) => (el.hidden = el.dataset.tool !== out.tool));
    if (!studio.named) $('#st-name').value = `${item.title.replace(ILLEGAL, '')} (${out.label})`;
    $('#st-ext').textContent = `.${out.fmt}`;
    $('#st-sum').textContent = `Süre ${clock(out.sec)}, yaklaşık ${bytes(out.size)}`;
  };

  const stopPlayer = () => {
    clearInterval(studio.timer);
    studio.timer = 0;
    $('#st-play use').setAttribute('href', '#i-play');
    $('#st-play').setAttribute('aria-label', 'Oynat');
  };
  const pausePlayer = () => {
    stopPlayer();
    paintStudio();
  };
  const openStudio = (source) => {
    stopPlayer();
    studio.item = source;
    $('#editor').hidden = $('#studio-other').hidden = !source;
    $('#studio-pick').hidden = Boolean(source);
    if (!source) {
      $('#studio-file').textContent = '';
      const recent = library.filter((x) => !x.missing).slice(0, 6);
      $('#studio-files').hidden = !recent.length;
      $('#studio-recent').innerHTML = recent.map((x) => `<li class="item" data-id="${x.id}">${fileCard(x, 'edit')}</li>`).join('');
      return;
    }
    const video = isVideo(source);
    let [a, b] = [Math.round(source.sec * 0.18), Math.round(source.sec * 0.52)];
    if (b <= a || b > source.sec) [a, b] = [0, source.sec]; // too short for whole seconds
    Object.assign(studio, { a, b, at: a, named: false });
    $('#studio-file').textContent = `${source.title}, ${formatName(source)}`;
    $('#st-img').src = source.art;
    $$('#cut-a, #cut-b').forEach((el) => (el.max = source.sec));
    $('#film').innerHTML = video
      ? Array.from({ length: 9 }, (_, i) => `<i style="background-image:url('${source.art.replace(/'/g, '%27')}');background-position:${i * 12.5}% 40%;background-size:auto ${128 + ((i * 7) % 5) * 9}%"></i>`).join('')
      : waveform(source.sec);
    $('#st-res').innerHTML = QUALITIES.mp4
      .filter((q) => q <= source.q)
      .map((q, i) => `<option value="${q}">${q}p${i ? '' : ' (aynı)'}</option>`)
      .join('');
    $$('[data-only=video]').forEach((el) => (el.hidden = !video));
    $('[name=st-tool][value=audio] + span').textContent = video ? 'Ses çıkar' : 'Dönüştür';
    $('[name=st-tool][value=cut]').checked = true;
    showCutError(null);
    paintStudio();
  };

  $('#studio-other').onclick = () => {
    openStudio(null);
    $('#t-studio').focus();
  };
  $('#studio-disk').onclick = () => stub('Dosya seçme penceresi açılır.');
  const playEnd = () => (picked('st-tool') === 'cut' ? studio.b : studio.item.sec);
  $('#st-play').onclick = () => {
    if (studio.timer) return pausePlayer();
    const cut = picked('st-tool') === 'cut';
    if (studio.at >= playEnd() || (cut && studio.at < studio.a)) studio.at = cut ? studio.a : 0;
    $('#st-play use').setAttribute('href', '#i-pause');
    $('#st-play').setAttribute('aria-label', 'Duraklat');
    studio.timer = setInterval(() => {
      // Read on every step: the end can move during playback.
      const end = playEnd();
      studio.at = Math.min(end, studio.at + 0.25);
      if (studio.at >= end) stopPlayer();
      paintStudio();
    }, 250);
    paintStudio();
  };
  const keepInCut = () => {
    if (picked('st-tool') !== 'cut') return;
    studio.at = Math.max(studio.a, studio.at);
    if (studio.at < studio.b) return;
    studio.at = studio.b;
    stopPlayer();
  };
  const showCutError = (wrong) => {
    studio.draft = Boolean(wrong);
    $('#st-msg').textContent = wrong?.error || '';
    for (const side of ['a', 'b']) {
      if (side === wrong?.at) $(`#st-${side}`).setAttribute('aria-invalid', 'true');
      else $(`#st-${side}`).removeAttribute('aria-invalid');
    }
  };
  // Takes over the two times as typed, but only together and only if they are valid.
  const readCut = () => {
    const [a, b] = ['a', 'b'].map((side) => parseTime($(`#st-${side}`).value) ?? NaN);
    const wrong = clipError(a, b, studio.item.sec);
    showCutError(wrong);
    if (!wrong) Object.assign(studio, { a, b });
    return !wrong;
  };
  // A new end during playback only limits it. Otherwise the position follows the change.
  const followCut = (side) => {
    if (side === 'a' || !studio.timer) studio.at = studio[side];
    keepInCut();
    paintStudio();
  };
  // Handles stay a second apart, unless the range is already shorter.
  const moveCut = (side, value) => {
    const { a, b, item } = studio;
    if (side === 'a') studio.a = Math.min(Math.max(0, value), Math.max(a, b - 1));
    else studio.b = Math.max(Math.min(item.sec, value), Math.min(b, a + 1));
    $(`#st-${side}`).value = clock(studio[side]);
    readCut();
    followCut(side);
  };
  const ARROWS = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };
  for (const side of ['a', 'b']) {
    $(`#st-${side}`).onchange = () => readCut() && followCut(side);
    // Handles move by whole seconds, but can rest on a typed fraction.
    $(`#cut-${side}`).oninput = (e) => moveCut(side, Math.round(e.target.value));
    $(`#cut-${side}`).onkeydown = (e) => {
      if (!ARROWS[e.key] || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      moveCut(side, studio[side] + ARROWS[e.key]);
    };
  }
  $('#st-name').oninput = (e) => {
    studio.named = Boolean(e.target.value.trim());
    const clean = e.target.value.replace(ILLEGAL, '');
    if (clean !== e.target.value) e.target.value = clean;
  };
  $('#editor').addEventListener('change', (e) => {
    if (e.target.name === 'st-tool') keepInCut();
    if (['st-tool', 'st-crf'].includes(e.target.name) || e.target.closest('select')) paintStudio();
  });
  $('#editor').onsubmit = (e) => {
    e.preventDefault();
    const bad = picked('st-tool') === 'cut' && $('#editor [aria-invalid]');
    if (bad) return bad.focus();
    const out = output();
    const name = $('#st-name').value.trim() || `${studio.item.title} (${out.label})`;
    // The source may be a finished queue item: its progress and options stay behind.
    const { key, by, art, url, folder } = studio.item;
    engine.add({ key, by, art, url, folder, ...out, title: name });
    toast(`Dışa aktarma kuyruğa eklendi: ${name}`, { label: 'Kuyruğu aç', run: () => goTo('indirmeler') });
  };

  /* History --------------------------------------------------------------- */

  const RESULTS = { done: ['check', 'Tamamlandı'], failed: ['alert', 'Başarısız'], cancelled: ['x', 'İptal edildi'] };
  const dayName = (date) => {
    const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const days = Math.round((midnight(new Date()) - midnight(date)) / 864e5);
    if (days === 0) return 'Bugün';
    if (days === 1) return 'Dün';
    return date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' });
  };
  const renderHistory = () => {
    const text = $('#hist-q').value;
    const kind = picked('hist-kind');
    const items = history
      .filter((x) => matches(x, text) && (!kind || (kind === 'done') === (x.result === 'done')))
      .sort((a, b) => b.at - a.at);
    const days = new Map();
    for (const item of items) {
      const day = dayName(item.at);
      days.set(day, [...(days.get(day) || []), item]);
    }
    $('#hist-sum').textContent = history.length ? `Son ${history.length} işlem` : '';
    $('#hist-tools').hidden = $('#hist-clear').hidden = !history.length;
    $('#hist').hidden = !items.length;
    $('#hist-empty').hidden = history.length > 0;
    const none = $('#hist-none');
    none.hidden = !history.length || items.length > 0;
    none.textContent = none.hidden ? '' : text.trim() ? `“${text.trim()}” ile eşleşen kayıt yok.` : 'Bu türde kayıt yok.';
    $$('#hist tbody').forEach((el) => el.remove());
    for (const [day, rows] of days) {
      const body = document.createElement('tbody');
      body.innerHTML = `<tr class="day"><th colspan="6" scope="rowgroup">${day}</th></tr>${rows
        .map((x) => {
          const [glyph, label] = RESULTS[x.result];
          const time = x.at.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
          return `<tr data-id="${x.id}"><td><b>${esc(x.title)}</b><small>${esc([x.by, new URL(x.url).hostname].filter(Boolean).join(' · '))}</small></td>
          <td>${esc(formatName(x))}</td><td>${x.size ? bytes(x.size) : '–'}</td>
          <td><span class="res ${x.result}">${icon(glyph)}${label}</span></td><td class="mono">${time}</td>
          <td><div class="c-acts">${action('again', x.title)}${action('copy', x.title)}${action('drop', x.title)}</div></td></tr>`;
        })
        .join('')}`;
      $('#hist').append(body);
    }
  };
  $('#hist-tools').addEventListener('input', renderHistory);
  $('#hist-clear').onclick = async () => {
    const answer = await ask('Geçmiş temizlensin mi?', 'Kayıtlar silinir. İndirdiğin dosyalar diskte ve kütüphanede kalır.', [
      ['', 'Vazgeç'],
      ['ok', 'Geçmişi temizle', 'primary'],
    ]);
    if (answer !== 'ok') return;
    history.length = 0;
    renderHistory();
    $('#t-gecmis').focus();
  };

  /* Settings -------------------------------------------------------------- */

  const fillFolders = () => {
    const html = `${S.folders.map((f) => `<option${f === profile.folder ? ' selected' : ''}>${esc(f)}</option>`).join('')}<option value="">Klasör seç…</option>`;
    $$('#folder, #set-folder').forEach((el) => (el.innerHTML = html));
    $('#set-space').textContent = `${profile.folder[0]}: sürücüsünde ${bytes(S.freeSpace)} boş`;
    $('#st-disk').textContent = `${profile.folder[0]}: ${bytes(S.freeSpace)} boş`;
    paintSummary();
  };
  $$('#folder, #set-folder').forEach((el) => {
    el.onchange = () => {
      if (el.value) profile.folder = el.value;
      else stub('Klasör seçme penceresi açılır.');
      fillFolders();
    };
  });
  $$('[name=set-parallel]').forEach((el) => {
    el.onchange = () => {
      settings.parallel = Number(el.value);
      engine.settingsChanged();
    };
  });
  $('#set-rate').onchange = (e) => {
    settings.rate = Number(e.target.value);
    $('#set-parts').disabled = settings.rate > 0;
    $('#parts-out').textContent = settings.rate ? 1 : settings.parts;
    $('#parts-note').textContent = settings.rate ? 'Hız sınırı açıkken parçalar sırayla iner.' : 'Bir dosyanın aynı anda inen parça sayısı.';
  };
  $('#set-parts').oninput = (e) => ($('#parts-out').textContent = settings.parts = Number(e.target.value));
  $('#set-cookies').onchange = (e) => (settings.cookies = e.target.value);
  $('#set-auto').onchange = (e) => (settings.auto = e.target.checked);
  $('#set-tray').onchange = (e) => (settings.tray = e.target.checked);
  $('#set-motion').onchange = setMotion;
  $$('[name=set-theme]').forEach((el) => (el.onchange = () => setTheme(el.value)));
  $('#ytdlp-update').onclick = (e) => {
    const button = e.currentTarget;
    if (button.getAttribute('aria-disabled')) return;
    button.setAttribute('aria-disabled', 'true');
    $('#ytdlp-note').textContent = 'Güncelleniyor…';
    setTimeout(() => {
      button.removeAttribute('aria-disabled');
      $('#ytdlp-note').textContent = 'Sürüm 2026.12.24 kuruldu. VYWO yeniden başlayınca kullanılır.';
    }, 1800);
  };
  $('#log-open').onclick = () => {
    $('#log-text').textContent = engine.log.join('\n');
    $('#logbox').showModal();
    $('#log-text').scrollTop = $('#log-text').scrollHeight;
  };
  $('#log-copy').onclick = () => copy($('#log-text').textContent);

  /* Prototype scenarios ---------------------------------------------------- */

  $('#sc-extension').onclick = () => {
    $('#scenarios').hidePopover();
    const m = S.media.orman;
    const url = `https://example.org/video/${m.key}`;
    if (!settings.auto) {
      useLink(url);
      return toast('Chrome eklentisinden bağlantı geldi.');
    }
    engine.add({ ...m, url, fmt: 'mp4', q: 1080, size: engine.sizeOf(m.sec, 'mp4', 1080), folder: profile.folder });
    toast(`Chrome eklentisinden geldi: ${m.title}`, { label: 'Kuyruğu aç', run: () => goTo('indirmeler') });
  };
  $('#sc-empty').onclick = () => {
    $('#scenarios').hidePopover();
    engine.remove(engine.jobs.map((j) => j.id));
    library.length = 0;
    history.length = 0;
    resetComposer();
    renderLibrary();
    renderHistory();
    openStudio(null);
  };
  $('#sc-reset').onclick = () => location.reload();

  /* Shortcuts ------------------------------------------------------------- */

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('dialog[open]')) closeDrawer();
    if (!e.ctrlKey || e.altKey || e.shiftKey || $('dialog[open]')) return;
    if (e.key.toLowerCase() === 'b') {
      e.preventDefault();
      toggleNav();
    }
    if (e.key.toLowerCase() === 'z' && lastUndo && !e.target.closest?.('input, textarea')) {
      e.preventDefault();
      lastUndo();
    }
  });

  /* Start ------------------------------------------------------------------ */

  setTheme(themeMode);
  setMotion();
  setNav(wide.matches);
  fillFolders();
  loadSamples();
  renderLibrary();
  renderHistory();
  openStudio(library[0]);
  setStep('idle');
  showRoute();
  if (route() === 'ana') link.focus();

  window.vywo = { engine, settings };
})();
