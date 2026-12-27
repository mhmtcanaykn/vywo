/* VYWO desktop interface prototype.
   Talks only to the engine object, so stage 08 can plug in the real one. */
(() => {
  const S = window.VYWO_SAMPLES;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const i18n = window.VYWO_I18N;
  const { t: T, html: H, escape: esc, bytes, mark } = i18n; // H is T for HTML templates
  const msg = (key, params) => ({ key, params });
  const icon = (name) => `<svg class="i" aria-hidden="true"><use href="#i-${name}"/></svg>`;

  /* Formatting ----------------------------------------------------------- */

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
    if (Number.isNaN(a) || Number.isNaN(b)) return { error: msg('errors.timeFormat'), at: Number.isNaN(a) ? 'a' : 'b' };
    if (a >= total) return { error: msg('errors.startBeyond', { total: clock(total) }), at: 'a' };
    if (b > total) return { error: msg('errors.endBeyond', { total: clock(total) }), at: 'b' };
    if (b <= a) return { error: msg('errors.endBeforeStart'), at: 'b' };
    return null;
  };

  const QUALITIES = { mp4: [2160, 1440, 1080, 720, 480, 360], mp3: [320, 192, 128], wav: [1536] };
  const isVideo = (item) => !['mp3', 'wav'].includes(item.fmt);
  const qualityName = (fmt, q) => (fmt === 'mp3' ? `${q} kbps` : fmt === 'wav' ? T('quality.lossless') : `${q}p`);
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
    for (const [minutesAgo, key, params] of S.log) {
      engine.log.push({ at: new Date(Date.now() - minutesAgo * 60e3), key, params });
    }
    for (const { media, at = 0, ...rest } of S.queue) {
      const m = S.media[media];
      const size = engine.sizeOf(m.sec, rest.fmt, rest.q);
      engine.add({ ...m, ...rest, size, got: rest.state === 'done' ? size : size * at, folder: S.folders[0] });
    }
  };

  /* Messages ------------------------------------------------------------- */

  const live = $('#live');
  let spoken = 0;
  // A language change removes the last announcement: it is in the old language, and
  // saying it again would announce the same event twice (B-30).
  const hush = () => (live.textContent = '');
  const say = (message) => {
    clearTimeout(spoken);
    hush();
    spoken = setTimeout(() => (live.textContent = i18n.say(message)), 60);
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
  const TONES = { ok: 'check', bad: 'alert' };
  const toast = (message, action, tone = '') => {
    const el = document.createElement('div');
    el.className = `toast ${tone}`.trim();
    el.innerHTML = `${tone ? icon(TONES[tone]) : ''}<p></p>${action ? '<button class="btn" type="button"></button>' : ''}
      <button class="icon-btn" type="button" ${i18n.markAttribute('aria-label', 'notification.close')}>${icon('x')}</button>`;
    i18n.set(el.querySelector('p'), message);
    if (action) i18n.set(el.querySelector('.btn'), action.label);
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
  const undoable = (message, run) => toast(message, { label: msg('common.undo'), run, undo: true });
  const stub = (key, params) => toast(msg('common.prototype', { text: msg(key, params) }));
  const openQueue = { label: msg('queue.open'), run: () => goTo('indirmeler') };

  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      toast(msg('clipboard.copied'), null, 'ok');
    } catch {
      toast(msg('clipboard.copyFailed'), null, 'bad');
    }
  };

  const ask = (title, text, buttons) =>
    new Promise((resolve) => {
      const box = $('#ask');
      i18n.set($('#ask-t'), title);
      i18n.set($('#ask-p'), text);
      $('#ask-f').innerHTML = buttons
        .map(([value, label, look = '']) => `<button class="btn ${look}" value="${value}"${mark(label)}</button>`)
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
    const label = open ? 'navigation.collapse' : 'navigation.expand';
    i18n.setAttributes(navToggle, { 'aria-label': label, title: `${label}Hint` });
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
    const label = dark ? 'theme.toLight' : 'theme.toDark';
    const button = $('#theme-toggle');
    i18n.setAttributes(button, { 'aria-label': label, title: label });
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

  $('[data-win=min]').onclick = () => stub('window.minimizeNote');
  $('[data-win=max]').onclick = () =>
    document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen();
  document.addEventListener('fullscreenchange', () => {
    const full = Boolean(document.fullscreenElement);
    i18n.setAttributes($('[data-win=max]'), { 'aria-label': full ? 'window.restore' : 'window.maximize' });
    $('[data-win=max] path').setAttribute('d', full ? 'M2.5 2.5V.5h7v7h-2M.5 2.5h7v7h-7z' : 'M.5.5h9v9h-9z');
  });
  $('[data-win=close]').onclick = async () => {
    if (settings.tray) return stub('window.trayNote');
    const active = engine.inState('preparing', 'downloading', 'processing').length;
    if (!active) return stub('window.quitNote');
    const answer = await ask(
      msg('window.quitTitle', { count: active }),
      msg('window.quitText'),
      [['', 'common.cancel'], ['quit', 'window.stopAndQuit'], ['tray', 'window.toTray', 'primary']]
    );
    if (answer) stub(answer === 'tray' ? 'window.toTrayNote' : 'window.stopNote');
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
  const linkError = (message) => {
    i18n.set($('#link-msg'), message);
    if (message) link.setAttribute('aria-invalid', 'true');
    else link.removeAttribute('aria-invalid');
    $('#link-tip').hidden = Boolean(message) || comp.step !== 'idle';
    if (message) link.focus();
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
    i18n.set($('#clip-msg'), clip?.error);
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
    i18n.set($('#sum-label'), msg(ready ? 'download.yourChoice' : 'download.lastProfile'));
    $('#sum').textContent = ready ? T('download.summary', { format: name, size: bytes(sizeFor(comp.q)) }) : `${name} · ${i18n.say(profile.folder)}`;
    i18n.set($('#submit span'), msg(engine.slotsFull() ? 'download.enqueue' : 'download.start'));
  };

  const paintQuality = () => {
    const list = qualitiesOf(comp.media, comp.fmt);
    const wanted = comp.picks[comp.fmt] ?? profile.q[comp.fmt];
    comp.q = orLower(list, wanted);
    const focused = document.activeElement?.name === 'quality';
    $('#quality').innerHTML = list
      .map(
        (q) => `<label class="tile"><input type="radio" name="quality" value="${q}"${q === comp.q ? ' checked' : ''}>
        <span><b>${comp.fmt === 'wav' ? H('quality.losslessTile') : qualityName(comp.fmt, q)}</b>${comp.media ? `<small>${bytes(sizeFor(q))}</small>` : ''}</span></label>`
      )
      .join('');
    if (focused) $('#quality :checked').focus({ preventScroll: true });
    const note = $('#q-note');
    note.hidden = !comp.media || list.includes(wanted);
    i18n.set(note, msg('preview.nearest', { quality: qualityName(comp.fmt, wanted) }));
    $$('[data-only=mp4]', composer).forEach((el) => (el.hidden = comp.fmt !== 'mp4'));
    paintSummary();
  };

  const paintFormats = () => {
    const list = formatsOf(comp.media);
    comp.fmt = orFirst(list, profile.fmt);
    comp.picks = {};
    $('#fmt').innerHTML = list
      .map((f) => `<label><input type="radio" name="fmt" value="${f}"${f === comp.fmt ? ' checked' : ''}><span${mark(`format.${f}`)}</span></label>`)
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
    i18n.set(edit, msg(editing ? 'common.done' : 'common.change'));
    edit.setAttribute('aria-expanded', editing);
    if (step !== 'ready') comp.media = null;
    if (step !== 'checking') comp.auto = false;
    $('#link-tip').hidden = step !== 'idle' || link.hasAttribute('aria-invalid');
    paintFormats();
  };

  const FAILURES = {
    none: {
      icon: 'alert',
      title: 'errors.noMedia',
      text: 'errors.noMediaText',
      go: () => `<a class="btn" href="#eklentiler"${mark('errors.noMediaAction')}</a>`,
    },
    login: {
      icon: 'lock',
      title: 'errors.login',
      text: 'errors.loginText',
      go: () => `<a class="btn" href="#ayarlar" data-focus="#set-cookies"${mark('errors.loginAction')}</a>`,
    },
  };
  const showFailure = (kind) => {
    const f = FAILURES[kind];
    setStep('failed');
    $('#link-fail').innerHTML = `${icon(f.icon)}<h2${mark(f.title)}</h2><p${mark(f.text)}</p>
      <div class="acts"><button class="btn" type="button" id="check-again">${icon('retry')}<span${mark('common.retry')}</span></button>
      ${f.go()}</div>`;
    $('#check-again').onclick = inspect;
  };

  // The part of the preview that depends on taking the whole list or one video.
  const paintScope = () => {
    const { media } = comp;
    const all = wholeList();
    const source = all ? media.list : media;
    $('#pv-time').textContent = clock(source.sec);
    i18n.set($('#pv-title'), source.title);
    i18n.set($('#pv-info'), all ? msg('preview.listInfo', { count: source.count }) : media.max ? msg('preview.maxQuality', { quality: `${media.max}p` }) : msg('preview.audioOnly'));
    $('.pair', composer).hidden = all;
    checkClip();
  };

  const showMedia = (media) => {
    comp.media = media;
    setStep('ready');
    const list = media.list;
    $('#pv-img').src = media.art;
    i18n.set($('#pv-by'), msg('preview.source', { channel: media.by, site: new URL(media.url).hostname }));
    $('#list-row').hidden = !list;
    $('#list-all').checked = true;
    if (list) i18n.set($('#list-note'), msg('preview.listNote', { title: media.title }));
    $('#clip-a').value = $('#clip-b').value = '';
    paintScope();
    $('#clip-b').placeholder = clock(media.sec);
    paintFormats();
    say(msg('preview.ready', { title: (list || media).title, time: clock((list || media).sec), summary: () => $('#sum').textContent }));
  };

  const inspect = async () => {
    const url = readLink();
    clearTimeout(comp.timer);
    comp.abort?.abort();
    if (!url) {
      comp.auto = false;
      setStep('idle');
      return linkError(
        msg(link.value.trim() ? 'errors.invalidUrl' : 'errors.emptyUrl')
      );
    }
    linkError(null);
    link.value = url;
    const abort = (comp.abort = new AbortController());
    setStep('checking');
    i18n.set($('#check-note'), msg('download.waitingFor', { site: new URL(url).hostname }));
    say(msg('download.checkingSpoken'));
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
    linkError(null);
    syncLinkButtons();
    $$('#opt-subs, #opt-edit, #opt-sponsor').forEach((el) => (el.checked = false));
    $('.more', composer).open = false;
    setStep('idle');
  };

  const EXTRAS = ['subs', 'edit', 'sponsor'];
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
      extras: EXTRAS.filter((key) => $(`#opt-${key}`).checked && (comp.fmt === 'mp4' || key === 'sponsor')),
      folder: profile.folder,
    });
    toast(msg(willWait ? 'download.queued' : 'download.started', { title: job.title }), openQueue, 'ok');
    resetComposer();
    if (route() === 'ana') link.focus();
  };

  const syncLinkButtons = () => {
    $('#paste').hidden = Boolean(link.value);
    $('#link-clear').hidden = !link.value;
  };
  link.addEventListener('input', (e) => {
    syncLinkButtons();
    linkError(null);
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
      toast(msg('clipboard.empty'));
    } catch {
      link.focus();
      toast(msg('clipboard.blocked'));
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
      const { fmt, q } = comp;
      const note = msg('download.autoNote', { format: () => formatName({ fmt, q }) });
      i18n.set($('#check-note'), note);
      say(note);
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
    const { fmt, q } = profile;
    const summary = [msg('batch.summary', { count: links.length, format: () => formatName({ fmt, q: q[fmt] }) })];
    if (skipped) summary.push(msg('batch.skipped', { count: skipped }));
    i18n.set($('#batch-note'), links.length ? summary : skipped ? msg('batch.noneValid') : null);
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
      i18n.set($('#batch-note'), msg('batch.empty'));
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
    toast(msg('batch.added', { count: links.length }), openQueue, 'ok');
  };

  /* Queue ---------------------------------------------------------------- */

  const ACTIONS = {
    pause: ['pause', 'download.pause'],
    resume: ['play', 'download.resume'],
    cancel: ['x', 'download.cancel'],
    retry: ['retry', 'common.retry'],
    up: ['up', 'job.up'],
    down: ['down', 'job.down'],
    drop: ['x', 'job.drop'],
    play: ['play', 'job.play'],
    reveal: ['folder', 'job.reveal'],
    edit: ['studio', 'job.edit'],
    again: ['download', 'job.again'],
    find: ['search', 'job.find'],
    copy: ['link', 'job.copyLink'],
    erase: ['trash', 'job.erase'],
  };
  // "look" is '' for an icon button, otherwise the classes of a labelled one.
  // title: a text or a message, like every title of an item.
  const action = (key, title, look = '', off = false) => {
    const [glyph, name] = ACTIONS[key];
    const label = H(name);
    const slot = key === 'resume' ? 'pause' : key; // the same button changes role, so focus stays
    const common = `type="button" data-act="${key}" data-slot="${slot}" aria-label="${label}: ${esc(i18n.say(title))}"${off ? ' aria-disabled="true"' : ''}`;
    return look
      ? `<button class="btn ${look}" ${common}>${icon(glyph)}<span class="label">${label}</span></button>`
      : `<button class="icon-btn" ${common} title="${label}">${icon(glyph)}</button>`;
  };

  const ERRORS = {
    none: {
      title: 'errors.noMedia',
      hint: () => T('errors.noMediaText'),
      detail: () => 'ERROR: Unsupported URL',
    },
    login: {
      title: 'errors.login',
      hint: () => T('errors.loginText'),
      detail: () => 'ERROR: Sign in to confirm access',
    },
    network: {
      title: 'errors.network',
      hint: (job) => T('errors.networkText', { percent: percentText(job.got / job.size) }),
      detail: () => T('errors.networkDetail'),
    },
  };
  const PROCESSING = { cut: 'job.cutting', convert: 'job.converting', audio: 'job.extracting' };
  const TOOL_NAMES = { cut: 'job.toolCut', convert: 'job.toolConvert', audio: 'job.toolAudio' };

  const percentText = (share) => i18n.percent(Math.floor(share * 100) / 100);

  const progressOf = (job) => (job.tool ? job.done : job.size ? job.got / job.size : 0);
  const meta = (job) =>
    [
      job.tool ? `Studio · ${T(TOOL_NAMES[job.tool])}` : null,
      formatName(job),
      job.count ? T('job.videos', { count: job.count }) : null,
      job.clip ? T('job.clip', { from: clock(job.clip.a), to: clock(job.clip.b) }) : null,
      ...(job.extras || []).map((key) => T(`options.tag.${key}`)),
      i18n.say(job.by),
    ]
      .filter(Boolean)
      .join(' · ');
  const facts = (job) => {
    const mono = (text) => `<span class="mono">${text}</span>`;
    const plain = (key, params) => `<span>${H(key, params)}</span>`;
    const left = (seconds) => H('job.timeLeft', { time: clock(Math.round(seconds)) });
    const amount = `${bytes(job.got)} / ${bytes(job.size)}`;
    const again = job.attempt > 1 ? plain('job.attempt', { number: job.attempt }) : '';
    if (job.state === 'preparing') return plain('state.preparing') + again;
    if (job.state === 'paused') return plain('state.paused') + mono(amount);
    if (job.state === 'failed') return (job.size ? mono(amount) : '') + again;
    if (job.state === 'processing') {
      if (job.tool) return plain(PROCESSING[job.tool]) + mono(left((1 - job.done) * 9));
      return isVideo(job) ? plain('job.merging') : plain('job.convertingTo', { format: job.fmt.toUpperCase() });
    }
    if (job.state === 'downloading') {
      const part = job.count ? plain('job.video', { number: Math.min(job.count, Math.floor(progressOf(job) * job.count) + 1) }) : '';
      const rest = job.speed ? left((job.size - job.got) / job.speed) : H('job.timeUnknown');
      return part + mono(amount) + mono(i18n.speed(job.speed)) + mono(rest) + again;
    }
    if (job.state === 'waiting') {
      const info = `<span>${esc(job.size ? meta(job) : `${formatName(job)} · ${T('job.detailsLater')}`)}</span>`;
      return info + (job.size ? plain('job.about', { size: bytes(job.size) }) : '') + (job.got ? plain('job.downloaded', { percent: percentText(progressOf(job)) }) : '');
    }
    return `<span>${esc(formatName(job))}</span><span>${bytes(job.size)}</span><span>${esc(i18n.say(job.folder))}</span>`;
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
    const title = i18n.say(job.title);
    setHtml($('h3', li), esc(title));
    $('h3', li).title = title;
    const img = $('img', li);
    if (job.art && img.src !== job.art) img.src = job.art;
    img.hidden = !job.art;
    setHtml($('.time', li), job.sec ? clock(job.sec) : '');
    $('.time', li).hidden = !job.sec;
    setHtml($('.pct', li), running && !unknown ? i18n.percent(percent / 100) : '');
    setHtml($('.c-meta', li), esc(meta(job)));
    if (!li.compact) $('.c-meta', li).title = meta(job); // narrow windows cut the line
    setHtml($('.facts', li), facts(job));
    setHtml($('.c-acts', li), jobActions(job, li.compact, waiting));

    const track = $('.track', li);
    track.hidden = !running;
    track.classList.toggle('busy', unknown);
    track.setAttribute('aria-label', T('job.progress', { title: job.title }));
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
      const open = $('details', why)?.open; // stays open when the language changes
      setHtml(why, e ? `${icon('alert')}<p><b>${H(e.title)}.</b> ${esc(e.hint(job))}</p><details><summary data-slot="why">${H('errors.details')}</summary><pre class="mono">${esc(e.detail())}</pre></details>` : '');
      if (open && e) $('details', why).open = true;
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

  const joinCounts = (parts) => parts.filter(([count]) => count).map(([count, key]) => T(key, { count })).join(', ');
  const paintTotals = () => {
    const busy = engine.inState('preparing', 'downloading', 'processing');
    const paused = engine.inState('paused').length;
    const waiting = engine.inState('waiting').length;
    const speed = i18n.speed(engine.speed());
    const counts = joinCounts([[busy.length, 'queue.countActive'], [paused, 'queue.countPaused'], [waiting, 'queue.countPending']]);
    $('#active-sum').textContent = counts;
    $('#queue-sum').textContent = [counts || (engine.jobs.length ? T('status.idle') : ''), busy.length ? speed : ''].filter(Boolean).join(' · ');
    const open = busy.length + paused + waiting;
    setHtml($('#nav-count'), open ? `${open}<span class="vh"> ${H('navigation.activeCount')}</span>` : '');
    setHtml(
      $('#st-flow'),
      busy.length
        ? `${icon(engine.held ? 'pause' : 'download')}<span>${H(engine.held ? 'status.runningHeld' : 'status.running', { count: busy.length })}</span><span class="mono">${speed}</span>`
        : `${icon(engine.held ? 'pause' : 'check')}<span>${H(engine.held ? 'status.held' : 'status.idle')}</span>`
    );
    const sized = busy.filter((j) => j.size && !j.tool);
    const total = sized.reduce((sum, j) => sum + j.size, 0);
    document.title = total ? `${percentText(sized.reduce((sum, j) => sum + j.got, 0) / total)} · VYWO` : 'VYWO';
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
      setHtml(hold, canHold ? `${icon('pause')}<span>${H('queue.pauseAll')}</span>` : `${icon('play')}<span>${H('queue.resumeAll')}</span>`);
      hold.dataset.mode = canHold ? 'pause' : 'resume';

      const shown = lists.running.slice(0, 4);
      sync($('#active'), shown, jobShell(true), paint);
      $('#active').hidden = !shown.length;
      $('#active-none').hidden = shown.length > 0;
      const failed = lists.failed.length;
      $('#active-failed').hidden = !failed;
      $('#active-failed span').textContent = failed === 1 ? T('queue.oneFailed', { title: lists.failed[0].title }) : T('queue.manyFailed', { count: failed });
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
  const clearGroup = (state, key) => {
    const undo = engine.remove(engine.inState(state).map((j) => j.id));
    $('#t-indirmeler').focus();
    undoable(msg(key), undo);
  };
  $('#clear-waiting').onclick = () => clearGroup('waiting', 'queue.pendingCleared');
  $('#clear-done').onclick = () => clearGroup('done', 'queue.completedCleared');

  engine.on('change', renderQueue);
  engine.on('tick', paintProgress);
  engine.on('finish', (job) => {
    library.unshift(record(job, {}));
    history.unshift(record(job, { result: 'done' }));
    renderLibrary();
    renderHistory();
    const done = msg('queue.finished', { title: job.title });
    if (['ana', 'indirmeler'].includes(route())) say(done);
    else toast(done, { label: msg('queue.openLibrary'), run: () => goTo('kutuphane') }, 'ok');
  });
  engine.on('fail', (job) => {
    history.unshift(record(job, { result: 'failed' }));
    renderHistory();
    if (route() === 'indirmeler') say(msg('queue.failedReason', { title: job.title, reason: msg(ERRORS[job.error].title) }));
    else toast(msg('queue.failedItem', { title: job.title }), { label: msg('common.retry'), run: () => engine.find(job.id)?.state === 'failed' && handlers.retry(job) }, 'bad');
  });

  /* Item actions ---------------------------------------------------------- */

  const takeOut = (list, item, render, message) => {
    const at = list.indexOf(item);
    keepFocus(() => {
      list.splice(at, 1);
      render();
    });
    undoable(message, () => {
      list.splice(at, 0, item);
      render();
    });
  };

  const lookup = (id) => (id.startsWith('r') ? [...library, ...history].find((x) => x.id === id) : engine.find(id));
  const handlers = {
    pause: (item) => engine.pause(item.id),
    resume: (item) => {
      engine.resume(item.id);
      if (item.state === 'waiting') toast(msg('queue.toFront'));
    },
    retry: (item) => {
      engine.retry(item.id);
      if (engine.held) toast(msg('queue.heldRetry'), { label: msg('queue.resumeAll'), run: engine.resumeAll });
    },
    cancel: (item) => {
      const undo = engine.remove([item.id]);
      const entry = record(item, { result: 'cancelled' });
      history.unshift(entry);
      renderHistory();
      undoable(msg('queue.cancelled', { title: item.title }), () => {
        if (history.includes(entry)) history.splice(history.indexOf(entry), 1);
        renderHistory();
        undo();
      });
    },
    up: (item) => move(item, -1),
    down: (item) => move(item, 1),
    play: () => stub('job.playNote'),
    reveal: (item) => stub('job.revealNote', { folder: item.folder }),
    edit: (item) => {
      openStudio(item);
      goTo('studio');
    },
    again: (item) => useLink(item.url),
    find: () => stub('job.pickFileNote'),
    copy: (item) => copy(item.url),
    erase: (item) => takeOut(library, item, renderLibrary, msg('library.erased', { title: item.title })),
    drop: (item) => {
      const dropped = msg('queue.dropped', { title: item.title });
      if (history.includes(item)) takeOut(history, item, renderHistory, dropped);
      else if (library.includes(item)) takeOut(library, item, renderLibrary, dropped);
      else undoable(dropped, engine.remove([item.id]));
    },
  };
  const move = (item, delta) => {
    engine.move(item.id, delta);
    say(msg('queue.position', { title: item.title, position: engine.inState('waiting').indexOf(item) + 1 }));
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

  // The same in every interface language: KIŞIN, kışın and kisin find "Kışın".
  const fold = (text) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ı/g, 'i');
  const matches = (item, text) => fold(`${i18n.say(item.title)} ${i18n.say(item.by)}`).includes(fold(text.trim()));
  const picked = (name) => $(`[name=${name}]:checked`).value;
  const fileFoot = (item, detail, actions) =>
    `<div class="item-foot"><div><h3>${esc(i18n.say(item.title))}</h3><p class="c-meta">${esc(`${formatName(item)} · ${detail}`)}</p></div><div class="c-acts">${actions}</div></div>`;
  // The thumbnail is the main button of a file: play in the library, open in Studio.
  const fileCard = (item, act, actions = '') => `
    <button class="thumb" type="button" data-act="${act}" data-slot="${act}" aria-label="${esc(`${T(ACTIONS[act][1])}: ${i18n.say(item.title)}, ${clock(item.sec)}`)}">
      <img src="${item.art}" alt=""><span class="time">${clock(item.sec)}</span>${act === 'play' ? `<span class="go">${icon('play')}</span>` : ''}
    </button>${fileFoot(item, bytes(item.size), actions)}`;

  const renderLibrary = () => {
    const text = $('#lib-q').value;
    const kind = picked('lib-kind');
    const sorts = {
      new: (a, b) => b.at - a.at,
      name: (a, b) => i18n.compare(i18n.say(a.title), i18n.say(b.title)),
      size: (a, b) => b.size - a.size,
    };
    const items = library
      .filter((x) => matches(x, text) && (!kind || (kind === 'video') === isVideo(x)))
      .sort(sorts[$('#lib-sort').value]);
    const onDisk = library.filter((x) => !x.missing);
    $('#lib-sum').textContent = library.length ? T('library.summary', { count: onDisk.length, size: bytes(onDisk.reduce((sum, x) => sum + x.size, 0)) }) : '';
    $('#lib-tools').hidden = $('#lib-files').hidden = !library.length;
    $('#lib-empty').hidden = library.length > 0;
    const none = $('#lib-none');
    none.hidden = !library.length || items.length > 0;
    none.textContent = none.hidden ? '' : text.trim() ? T('library.noMatch', { text: text.trim() }) : T('library.noneOfKind');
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
            ? `<div class="thumb"><img src="${item.art}" alt=""><div class="lost"><span>${icon('alert')}${H('library.missing')}</span></div></div>
              ${fileFoot(item, i18n.say(item.folder), action('drop', t))}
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
      return { tool, sec, fmt: item.fmt, q: item.q, size: (item.size * sec) / whole, label: T('studio.suffixCut') };
    }
    if (tool === 'convert') {
      const q = Number($('#st-res').value);
      const fmt = $('#st-type').value;
      return { tool, sec: whole, fmt, q, size: engine.sizeOf(whole, 'mp4', q) * Number(picked('st-crf')) * (fmt === 'webm' ? 0.8 : 1), label: `${q}p` };
    }
    const [fmt, kbps] = $('#st-audio').value.split('-');
    return { tool, sec: whole, fmt, q: Number(kbps), size: engine.sizeOf(whole, fmt, Number(kbps)), label: T('studio.suffixAudio') };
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
    if (!studio.named) $('#st-name').value = `${i18n.say(item.title).replace(ILLEGAL, '')} (${out.label})`;
    $('#st-ext').textContent = `.${out.fmt}`;
    $('#st-sum').textContent = T('studio.summary', { time: clock(out.sec), size: bytes(out.size) });
  };

  const stopPlayer = () => {
    clearInterval(studio.timer);
    studio.timer = 0;
    $('#st-play use').setAttribute('href', '#i-play');
    i18n.setAttributes($('#st-play'), { 'aria-label': 'player.play' });
  };
  const pausePlayer = () => {
    stopPlayer();
    paintStudio();
  };
  // Files to choose from while nothing is open.
  const renderRecent = () => {
    const recent = library.filter((x) => !x.missing).slice(0, 6);
    $('#studio-files').hidden = !recent.length;
    $('#studio-recent').innerHTML = recent.map((x) => `<li class="item" data-id="${x.id}">${fileCard(x, 'edit')}</li>`).join('');
  };
  const openStudio = (source) => {
    stopPlayer();
    studio.item = source;
    $('#editor').hidden = $('#studio-other').hidden = !source;
    $('#studio-pick').hidden = Boolean(source);
    if (!source) {
      i18n.set($('#studio-file'), null);
      return renderRecent();
    }
    const video = isVideo(source);
    let [a, b] = [Math.round(source.sec * 0.18), Math.round(source.sec * 0.52)];
    if (b <= a || b > source.sec) [a, b] = [0, source.sec]; // too short for whole seconds
    Object.assign(studio, { a, b, at: a, named: false });
    i18n.set($('#studio-file'), msg('studio.file', { title: source.title, format: () => formatName(source) }));
    $('#st-img').src = source.art;
    $$('#cut-a, #cut-b').forEach((el) => (el.max = source.sec));
    $('#film').innerHTML = video
      ? Array.from({ length: 9 }, (_, i) => `<i style="background-image:url('${source.art.replace(/'/g, '%27')}');background-position:${i * 12.5}% 40%;background-size:auto ${128 + ((i * 7) % 5) * 9}%"></i>`).join('')
      : waveform(source.sec);
    $('#st-res').innerHTML = QUALITIES.mp4
      .filter((q) => q <= source.q)
      .map((q) => `<option value="${q}">${q}p</option>`)
      .join('');
    const [same] = $('#st-res').options;
    if (same) i18n.set(same, msg('studio.sameResolution', { quality: same.textContent }));
    $$('[data-only=video]').forEach((el) => (el.hidden = !video));
    i18n.set($('[name=st-tool][value=audio] + span'), msg(video ? 'studio.extract' : 'studio.convert'));
    $('[name=st-tool][value=cut]').checked = true;
    showCutError(null);
    paintStudio();
  };

  $('#studio-other').onclick = () => {
    openStudio(null);
    $('#t-studio').focus();
  };
  $('#studio-disk').onclick = () => stub('job.pickFileNote');
  const playEnd = () => (picked('st-tool') === 'cut' ? studio.b : studio.item.sec);
  $('#st-play').onclick = () => {
    if (studio.timer) return pausePlayer();
    const cut = picked('st-tool') === 'cut';
    if (studio.at >= playEnd() || (cut && studio.at < studio.a)) studio.at = cut ? studio.a : 0;
    $('#st-play use').setAttribute('href', '#i-pause');
    i18n.setAttributes($('#st-play'), { 'aria-label': 'player.pause' });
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
    i18n.set($('#st-msg'), wrong?.error);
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
    // A file name is fixed once the file is made, so this is text and not a message.
    const name = $('#st-name').value.trim() || `${i18n.say(studio.item.title)} (${out.label})`;
    // The source may be a finished queue item: its progress and options stay behind.
    const { key, by, art, url, folder } = studio.item;
    engine.add({ key, by, art, url, folder, ...out, title: name });
    toast(msg('studio.exported', { title: name }), openQueue, 'ok');
  };

  /* History --------------------------------------------------------------- */

  const RESULTS = { done: ['check', 'history.done'], failed: ['alert', 'history.failed'], cancelled: ['x', 'history.cancelled'] };
  const dayName = (date) => {
    const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const days = Math.round((midnight(new Date()) - midnight(date)) / 864e5);
    if (days === 0) return T('history.today');
    if (days === 1) return T('history.yesterday');
    return i18n.date(date, { day: 'numeric', month: 'long', weekday: 'long' });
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
    $('#hist-sum').textContent = history.length ? T('history.summary', { count: history.length }) : '';
    $('#hist-tools').hidden = $('#hist-clear').hidden = !history.length;
    $('#hist').hidden = !items.length;
    $('#hist-empty').hidden = history.length > 0;
    const none = $('#hist-none');
    none.hidden = !history.length || items.length > 0;
    none.textContent = none.hidden ? '' : text.trim() ? T('history.noMatch', { text: text.trim() }) : T('history.noneOfKind');
    $$('#hist tbody').forEach((el) => el.remove());
    for (const [day, rows] of days) {
      const body = document.createElement('tbody');
      body.innerHTML = `<tr class="day"><th colspan="6" scope="rowgroup">${esc(day)}</th></tr>${rows
        .map((x) => {
          const [glyph, label] = RESULTS[x.result];
          return `<tr data-id="${x.id}"><td><b>${esc(i18n.say(x.title))}</b><small>${esc([i18n.say(x.by), new URL(x.url).hostname].filter(Boolean).join(' · '))}</small></td>
          <td>${esc(formatName(x))}</td><td>${x.size ? bytes(x.size) : '–'}</td>
          <td><span class="res ${x.result}">${icon(glyph)}${H(label)}</span></td><td class="mono">${esc(i18n.time(x.at))}</td>
          <td><div class="c-acts">${action('again', x.title)}${action('copy', x.title)}${action('drop', x.title)}</div></td></tr>`;
        })
        .join('')}`;
      $('#hist').append(body);
    }
  };
  $('#hist-tools').addEventListener('input', renderHistory);
  $('#hist-clear').onclick = async () => {
    const answer = await ask(msg('history.clearTitle'), msg('history.clearText'), [
      ['', 'common.cancel'],
      ['ok', 'history.clear', 'primary'],
    ]);
    if (answer !== 'ok') return;
    history.length = 0;
    renderHistory();
    $('#t-gecmis').focus();
  };

  /* Settings -------------------------------------------------------------- */

  const fillFolders = () => {
    const now = i18n.say(profile.folder);
    const names = S.folders.map(i18n.say);
    if (!names.includes(now)) names.push(now); // chosen by the user, in another language
    const html = `${names.map((f) => `<option${f === now ? ' selected' : ''}>${esc(f)}</option>`).join('')}<option value=""${mark('options.pickFolder')}</option>`;
    $$('#folder, #set-folder').forEach((el) => (el.innerHTML = html));
    const space = { drive: now[0], size: () => bytes(S.freeSpace) };
    i18n.set($('#set-space'), msg('settings.space', space));
    i18n.set($('#st-disk'), msg('status.space', space));
    paintSummary();
  };
  $$('#folder, #set-folder').forEach((el) => {
    el.onchange = () => {
      // The sample folder follows the language. One the user chose stays as it is.
      if (el.value) profile.folder = el.value;
      else stub('options.pickFolderNote');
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
    i18n.set($('#parts-note'), msg(settings.rate ? 'settings.partsLimited' : 'settings.partsNote'));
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
    i18n.set($('#ytdlp-note'), msg('settings.updating'));
    setTimeout(() => {
      button.removeAttribute('aria-disabled');
      i18n.set($('#ytdlp-note'), msg('settings.updated'));
    }, 1800);
  };
  const paintLog = () => ($('#log-text').textContent = engine.log.map((entry) => `${i18n.timeWithSeconds(entry.at)}  ${i18n.say(entry)}`).join('\n'));
  $('#log-open').onclick = () => {
    paintLog();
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
      return toast(msg('extensions.linkArrived'));
    }
    engine.add({ ...m, url, fmt: 'mp4', q: 1080, size: engine.sizeOf(m.sec, 'mp4', 1080), folder: profile.folder });
    toast(msg('extensions.itemArrived', { title: m.title }), openQueue, 'ok');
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

  /* Language -------------------------------------------------------------- */

  // Marked elements are translated already. This draws what is built from state.
  // Nothing here touches a form, the queue, the player or the open screen.
  i18n.on(() => {
    hush();
    fillFolders();
    paintQuality();
    renderQueue();
    keepFocus(renderLibrary);
    keepFocus(renderHistory);
    if (studio.item) paintStudio();
    else keepFocus(renderRecent);
    if ($('#logbox').open) paintLog();
  });
  const languageBox = $('#set-language');
  languageBox.innerHTML = i18n
    .choices()
    .map(([value, name]) => (value === 'system' ? `<option value="system"${mark('settings.languageSystem')}</option>` : `<option value="${value}" lang="${value}">${esc(name)}</option>`))
    .join('');
  languageBox.value = i18n.mode;
  languageBox.onchange = () => {
    i18n.setMode(languageBox.value);
    try {
      localStorage.setItem('vywo-language', i18n.mode);
    } catch {}
  };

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
