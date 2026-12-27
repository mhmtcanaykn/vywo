/* The extension window. mountPopup can run more than once on a page: every
   copy shows the same state, which is how the two themes are compared. */
window.mountPopup = (root, ext, ui, uid) => {
  const { T, H, esc, icon, button, iconButton, blank } = ui;
  const $ = (sel) => root.querySelector(sel);
  root.innerHTML = `
    <header class="x-head"></header>
    <div class="x-banner"></div>
    <div class="x-tabs" role="tablist" ${ui.i18n.markAttribute('aria-label', 'extension.sections')}></div>
    <div class="x-body" id="${uid}-panel" tabindex="-1"></div>
    <footer class="x-foot"></footer>
    <div class="x-note"></div>`;
  const region = Object.fromEntries(['head', 'banner', 'tabs', 'body', 'note', 'foot'].map((n) => [n, $(`.x-${n}`)]));

  /* Media ------------------------------------------------------------------- */

  const siteRow = () => {
    const scanning = ext.page.state === 'scanning';
    return `<div class="site">${icon('globe')}<span title="${ext.page.site}">${ext.page.site}</span>${button('scan', T(scanning ? 'media.scanning' : 'media.scan'), { look: 'quiet', i: 'retry', off: scanning })}</div>`;
  };

  const tagOf = (key) => {
    const waiting = ext.waitingFor(key).at(-1);
    return waiting ? ui.waitTag(waiting) : ui.jobTag(ext.jobOf(key));
  };
  const mediaCard = (key) => {
    const media = ext.data.media[key];
    const title = ui.i18n.say(media.title);
    const long = title.length > 80;
    const facts = [ui.kind(media), media.block ? '' : T('media.upTo', { quality: ui.topQuality(media) })].filter(Boolean).join(' · ');
    const card = `<article class="media-card">${ui.thumb(media)}<div>
        <h3 class="${long && !ext.popup.fullTitle ? 'cut' : ''}" title="${esc(title)}">${esc(title)}</h3>
        ${long ? `<button class="more-text" type="button" data-a="title" aria-expanded="${ext.popup.fullTitle}">${H(ext.popup.fullTitle ? 'media.shortTitle' : 'media.showTitle')}</button>` : ''}
        <p class="by"><span title="${ui.say(media.by)}">${ui.say(media.by)}</span>${tagOf(key)}</p><p>${esc(facts)}</p></div></article>`;
    if (media.block) {
      return `${card}<div class="block">${icon('lock')}<div><h3>${H('media.protectedTitle')}</h3><p>${H('media.protectedText')}</p></div></div>`;
    }
    const r = ext.plan(key);
    return `${card}<div class="choice">${ui.choice(uid, key, media)}</div>
      <p class="sum"><span>${ext.formatName(r)}</span><b class="${media.unknown ? '' : 'mono'}">${esc(ui.sizeText(media, r))}</b></p>`;
  };

  const listRow = (key) => {
    const media = ext.data.media[key];
    const name = `<b title="${ui.say(media.title)}">${ui.say(media.title)}</b>`;
    if (media.block) {
      return `<li class="entry off">${icon('lock')}${ui.thumb(media)}<div>${name}<p>${H('media.protectedRow')}</p></div></li>`;
    }
    const r = ext.plan(key);
    const job = ext.jobOf(key);
    const waiting = ext.waitingFor(key).at(-1);
    const state = waiting ? ui.waitName(waiting) : job ? ui.stateName(job) : '';
    return `<li class="entry"><label><input type="checkbox" data-c="pick" data-id="${key}"${ext.selected.has(key) ? ' checked' : ''}>
        ${ui.thumb(media)}<div>${name}<p>${ext.formatName(r)}${ext.picks[key] ? ` · ${H('media.ownChoice')}` : ''}</p><p>${esc([ui.sizeText(media, r), state].filter(Boolean).join(' · '))}</p></div></label>
        ${iconButton('detail', T('media.options', { title: media.title }), 'sliders', { id: key })}</li>`;
  };
  const mediaList = () => {
    const { items, hidden } = ext.page;
    const allowed = ext.allowed();
    const all = ext.selected.size === allowed.length;
    return `<div class="list-head"><h3>${H('media.count', { count: items.length })}</h3>${button('all', T('media.selectAll'), { look: 'quiet', off: all })}${button('none', T('media.clearSelection'), { look: 'quiet', off: !ext.selected.size })}</div>
      ${hidden ? `<p class="tip">${H('media.merged', { count: hidden })}</p>` : ''}
      <details class="bulk" ${ext.popup.bulk ? 'open' : ''}><summary data-a="bulk">${icon('sliders')}<span>${H('media.profileForAll')} <b>${H(`profile.${ext.choiceOf('bulk').profile}`)}</b></span>${icon('chevron')}</summary>
        <div class="choice">${ui.choice(uid, 'bulk', null)}<p class="tip">${H('media.lowerNote')}</p></div></details>
      <ul class="entries">${items.map(listRow).join('')}</ul>`;
  };

  const RESULTS = {
    scanning: () => `<div class="scan">${icon('search')}<h3>${H('media.searching')}</h3><p>${H('media.searchingText')}</p><div class="track busy"><i></i></div></div>`,
    none: () => blank('search', H('media.none'), H('media.noneText'), button('scan', T('media.scan'), { i: 'retry' })),
    unsupported: () => blank('alert', H('media.unsupported'), H('media.unsupportedText'), button('scan', T('media.scan'), { i: 'retry' })),
    login: () => blank('user', H('media.login'), H('media.loginText', { site: ext.page.site }), button('scan', T('media.loginDone'), { look: 'primary', i: 'retry' })),
    found: () => {
      const { detail } = ext.popup;
      if (detail) return `<div class="back">${button('list', T('media.all'), { look: 'quiet', i: 'back' })}</div>${mediaCard(detail)}`;
      return ext.many() ? mediaList() : mediaCard(ext.page.items[0]);
    },
  };

  const mediaFoot = () => {
    if (ext.page.state !== 'found') return '';
    const desktop = (key, off) => button('desktop', T('extension.openDesktopShort'), { title: T('extension.openDesktop'), id: key, i: 'desktop', off });
    if (ext.many() && !ext.popup.detail) {
      const picked = [...ext.selected];
      const sizes = picked.map((key) => ext.sizeOf(ext.data.media[key], ext.plan(key)));
      const unknown = sizes.filter((s) => s === null).length;
      const total = sizes.reduce((sum, s) => sum + s, 0);
      const size = !picked.length ? T('media.pickSome') : [total ? `~${ui.bytes(total)}` : '', unknown ? T('media.unknownSizes', { count: unknown }) : ''].filter(Boolean).join(' + ');
      return `<p class="sum"><span>${H('media.selected', { count: picked.length })}</span><b>${esc(size)}</b></p>
        ${button('bulk-go', picked.length ? T('media.downloadSome', { count: picked.length }) : T('media.downloadBulk'), { look: 'primary', i: 'download', off: !picked.length, k: 'main' })}`;
    }
    const key = ext.popup.detail || ext.page.items[0];
    const off = Boolean(ext.data.media[key].block);
    return `<div class="two">${button('get', T('download.quick'), { id: key, look: 'primary', i: 'download', off, k: 'main' })}${desktop(key, off)}</div>`;
  };

  /* Downloads ----------------------------------------------------------------- */

  const GROUPS = [
    ['active', ['preparing', 'downloading', 'paused', 'processing']],
    ['waiting', ['waiting']],
    ['failed', ['failed']],
    ['done', ['done']],
  ];
  const LIMIT = 3; // longer lists belong to the desktop app
  const downloads = () => {
    const online = ext.conn === 'connected';
    const jobs = ext.jobs();
    const { outbox } = ext;
    // Every waiting request is listed, however many there are, so each can be cancelled.
    const waiting = !outbox.length ? '' : `<section class="jobs"><div class="list-head"><h3>${H('jobs.unsent')} <span class="muted">${outbox.length}</span></h3>${button('unsend-all', T('jobs.cancelAll'), { look: 'quiet' })}</div><ul>${outbox.map(ui.waitRow).join('')}</ul></section>`;
    if (!jobs.length && !waiting) return blank('download', H('jobs.empty'), H('jobs.emptyText'), button('tab', T('jobs.backToMedia'), { id: 'media' }));
    return waiting + GROUPS.map(([name, states]) => {
      const list = jobs.filter((j) => states.includes(j.state));
      if (!list.length) return '';
      const shown = name === 'active' ? list : name === 'done' ? list.slice(-LIMIT).reverse() : list.slice(0, LIMIT);
      const more = list.length - shown.length;
      return `<section class="jobs"><h3>${H(`jobs.${name}`)} <span class="muted">${list.length}</span></h3><ul>${shown.map((j) => ui.row(j, online)).join('')}</ul>${more ? `<p class="tip">${H('jobs.more', { count: more })}</p>` : ''}</section>`;
    }).join('');
  };

  /* Settings ------------------------------------------------------------------- */

  const CORNERS = { tl: 'corner.tl', tr: 'corner.tr', bl: 'corner.bl', br: 'corner.br' };
  // title, legend and option names are text keys. text: HTML
  const toggle = (name, title, text, on) =>
    `<label class="opt"><span><b>${H(title)}</b>${text ? `<small>${text}</small>` : ''}</span><input class="switch" type="checkbox" role="switch" data-c="${name}"${on ? ' checked' : ''}></label>`;
  const radios = (name, legend, options, value) =>
    `<fieldset><legend>${H(legend)}</legend><div class="seg wide">${Object.entries(options)
      .map(([v, label]) => `<label><input type="radio" name="${uid}-${name}" data-c="${name}" value="${v}"${v === value ? ' checked' : ''}><span>${H(label)}</span></label>`).join('')}</div></fieldset>`;
  const languages = () => ui.i18n.choices()
    .map(([v, name]) => `<option value="${v}"${v === ui.i18n.mode ? ' selected' : ''}${v === 'system' ? '' : ` lang="${v}"`}>${esc(name)}</option>`).join('');
  const settings = () => {
    const { prefs, page } = ext;
    const off = prefs.sites.includes(page.site);
    const others = prefs.sites.filter((s) => s !== page.site);
    return `
      <section class="set"><h3>${H('settings.appearance')}</h3>${radios('theme', 'theme.label', { system: 'theme.system', light: 'theme.light', dark: 'theme.dark' }, prefs.theme)}
        ${ui.select('language', 'prefs', H('settings.language'), languages())}</section>
      <section class="set"><h3>${H('prefs.button')}</h3>
        ${toggle('overlay', 'prefs.showButton', H('prefs.showButtonNote'), ext.overlayOn())}
        ${radios('corner', 'prefs.position', CORNERS, prefs.corner)}
        ${toggle('site', 'prefs.onThisSite', page.site, !off)}
        ${others.length ? `<p class="tip">${H('prefs.offElsewhere')}</p><ul class="sites">${others.map((s) => `<li><span>${esc(s)}</span>${button('site-on', T('prefs.turnOn'), { id: s, look: 'quiet' })}</li>`).join('')}</ul>` : ''}
      </section>
      <section class="set"><h3>${H('prefs.defaults')}</h3><div class="choice">${ui.choice(uid, 'prefs', null)}</div></section>
      <section class="set"><h3>${H('prefs.behaviour')}</h3>
        ${toggle('quick', 'prefs.quick', H('prefs.quickNote'), prefs.quick)}
        ${toggle('warn', 'prefs.warn', H('prefs.warnNote'), prefs.warn)}
        ${toggle('auto', 'prefs.auto', H('prefs.autoNote'), prefs.auto)}
      </section>
      <section class="set">
        ${button('app-settings', T('prefs.openDesktop'), { i: 'desktop' })}
        ${ext.popup.reset
          ? `<div class="ask" role="group" aria-label="${H('prefs.resetConfirm')}"><p>${H('prefs.resetText')}</p><div class="acts">${button('reset-yes', T('prefs.resetYes'), { look: 'primary' })}${button('reset-no', T('common.cancel'))}</div></div>`
          : button('reset', T('prefs.reset'), { look: 'quiet', i: 'retry' })}
      </section>`;
  };

  /* Frame ------------------------------------------------------------------------ */

  const BANNERS = {
    connecting: () => ['', 'sync', 'connection.bannerConnecting', ''],
    lost: () => ['bad', 'unlink', 'connection.bannerLost', button('connect', T('connection.reconnect'))],
    closed: () => ['', 'power', 'connection.bannerClosed', button('open-app', T('connection.openApp'))],
    mismatch: () => ['bad', 'alert', 'connection.bannerMismatch', button('update', T('connection.updateApp'))],
  };
  const NOTE_ACTIONS = {
    queue: () => (ext.popup.tab === 'downloads' ? '' : button('tab', T('extension.openDownloads'), { id: 'downloads', look: 'quiet' })),
    undo: () => button('undo', T('common.undo'), { look: 'quiet' }),
    drop: () => button('drop', T(ext.popup.note.ids?.length > 1 ? 'outbox.cancelSome' : 'outbox.cancelOne'), { look: 'quiet' }),
  };

  const tab = (name, i, label, count, countKey) => {
    const on = ext.popup.tab === name;
    return `<button type="button" role="tab" id="${uid}-tab-${name}" data-a="tab" data-id="${name}" aria-selected="${on}" aria-controls="${uid}-panel" tabindex="${on ? 0 : -1}">${icon(i)}<span>${H(label)}</span><b class="count" aria-label="${H(countKey, { count })}">${count}</b></button>`;
  };

  /* A message must not move the main buttons. Below them it makes the window
     longer. A window that has no room left keeps its height, and the message
     goes above the buttons, where the scrolling content makes way for it. */
  const keepFoot = (message) => {
    root.classList.remove('full');
    root.style.height = '';
    if (!message || !region.foot.firstChild) return;
    region.note.hidden = true;
    const top = region.foot.offsetTop;
    const { height } = getComputedStyle(root);
    region.note.hidden = false;
    if (region.foot.offsetTop === top) return;
    root.classList.add('full');
    root.style.height = height;
  };

  /* A long message scrolls in its own area, so it can never push the buttons out
     of the window (B-26). The keyboard reaches it only when there is more to read. */
  const fitText = (focused) => {
    const text = region.note.querySelector('.text');
    if (!text) return;
    if (text.scrollHeight > text.clientHeight + 1) {
      text.tabIndex = 0;
      text.setAttribute('role', 'group');
      text.setAttribute('aria-label', T('extension.messageText'));
    }
    if (focused) (text.tabIndex === 0 ? text : region.note.querySelector('button')).focus();
  };

  let was = {};
  const render = () => {
    const { popup } = ext;
    const hadFocus = root.contains(document.activeElement);
    const online = ext.conn === 'connected';
    ui.patch(region.head, popup.settings
      ? `${iconButton('settings-close', T('extension.closeSettings'), 'back')}<h2 tabindex="-1">${H('common.settings')}</h2><span class="gap"></span>${ui.conn(ext.conn)}`
      : `<h2 class="x-brand" tabindex="-1"><img src="../02_Logos/Primary_Logo.svg" alt="">VYWO</h2><span class="gap"></span>${ui.conn(ext.conn)}${iconButton('settings', T('common.settings'), 'sliders')}`);
    if (online) ui.patch(region.banner, '');
    else {
      const [tone, i, text, action] = BANNERS[ext.conn]();
      ui.patch(region.banner, `<div class="banner ${tone}">${icon(i)}<p>${H(text)}</p>${action}</div>`);
    }

    region.tabs.hidden = popup.settings;
    const open = ext.openCount();
    ui.patch(region.tabs, popup.settings ? '' : tab('media', 'library', 'extension.media', ext.mediaCount(), 'extension.mediaCount') + tab('downloads', 'download', 'navigation.downloads', open, 'extension.openCount'));
    for (const [name, value] of [['role', 'tabpanel'], ['aria-labelledby', `${uid}-tab-${popup.tab}`]]) {
      if (popup.settings) region.body.removeAttribute(name);
      else region.body.setAttribute(name, value);
    }

    const place = popup.settings ? 'settings' : `${popup.tab}/${popup.detail || ''}`;
    ui.patch(region.body, popup.settings ? settings() : popup.tab === 'media' ? siteRow() + RESULTS[ext.page.state]() : downloads());
    if (place !== was.place) region.body.scrollTop = 0;
    tick();

    const { ask, note } = popup;
    const reading = Boolean(document.activeElement?.matches('.text')) && region.note.contains(document.activeElement);
    const written = ui.patch(region.note, ask
      ? `<div class="ask" role="group" aria-label="${H('common.confirm')}"><p>${icon('copy')}<span class="text">${ui.say(ask.text)}</span></p><div class="acts">${ui.askButtons(ask)}</div></div>`
      : note
        ? `<div class="note ${note.tone}">${icon({ ok: 'check', bad: 'alert', info: 'info' }[note.tone])}<p class="text">${ui.say(note.text)}</p><span class="note-end">${note.actions.map((a) => NOTE_ACTIONS[a]()).join('')}${iconButton('note-close', T('extension.closeMessage'), 'x')}</span></div>`
        : '');
    ui.patch(region.foot, popup.settings || ask ? '' : popup.tab === 'media' ? mediaFoot() : button('queue-app', T('extension.openQueue'), { i: 'desktop' }));

    if (written) fitText(reading);
    keepFoot(Boolean(note) && !ask);

    // The control that was used may be gone: continue at the closest useful place.
    if (hadFocus) {
      if (ask && ask !== was.ask) region.note.querySelector('.btn').focus();
      else if (place !== was.place && was.place === 'settings') region.head.querySelector('[data-a=settings]').focus();
      else if (place !== was.place && popup.settings) region.head.querySelector('h2').focus();
      else if (place !== was.place && popup.detail) region.body.querySelector('button').focus();
      else if (popup.reset && !was.reset) region.body.querySelector('[data-a=reset-yes]').focus();
      else if (was.reset && !popup.reset) region.body.querySelector('[data-a=reset]')?.focus();
      else if (!root.contains(document.activeElement)) (region.foot.querySelector('[data-k=main]') || region.body).focus();
    }
    was = { place, ask, reset: popup.reset };
  };
  const tick = () => ui.paintLive(region.body, ext.jobs(), ext.conn === 'connected');

  /* Events ------------------------------------------------------------------------ */

  const setPopup = (patch) => {
    // Only the message goes. Waiting requests stay in the outbox, listed under downloads.
    Object.assign(ext.popup, { note: null, ask: null, reset: false }, patch);
    ext.changed();
  };
  const actions = {
    settings: () => setPopup({ settings: true }),
    'settings-close': () => setPopup({ settings: false }),
    tab: (id) => setPopup({ tab: id, detail: null }),
    scan: () => ext.scan(),
    title: () => setPopup({ fullTitle: !ext.popup.fullTitle }),
    all: () => ext.selectAll(true),
    none: () => ext.selectAll(false),
    detail: (id) => setPopup({ detail: id }),
    list: () => setPopup({ detail: null }),
    bulk: () => setPopup({ bulk: !ext.popup.bulk }),
    get: (id) => ext.request('popup', [id]),
    'bulk-go': () => ext.request('popup', [...ext.selected]),
    desktop: (id) => ext.openDesktop('popup', 'home', id),
    'queue-app': () => ext.openDesktop('popup', 'downloads'),
    folder: () => ext.openDesktop('popup', 'library'),
    'app-settings': () => ext.openDesktop('popup', 'settings'),
    'open-app': () => ext.openDesktop('popup'),
    connect: () => ext.connect(),
    update: () => ext.updateDesktop(),
    pause: (id) => ext.pause(id),
    resume: (id) => ext.resume(id),
    retry: (id) => ext.retry(id),
    cancel: (id) => ext.cancel(id),
    undo: () => ext.undo(),
    drop: () => ext.drop(ext.popup.note.ids),
    unsend: (id) => ext.drop(Number(id)),
    'unsend-all': () => ext.drop(),
    resend: (id) => ext.resend(Number(id)),
    answer: (id) => ext.answer('popup', id),
    'note-close': () => setPopup({}),
    'site-on': (id) => ext.toggleSite(id),
    reset: () => setPopup({ reset: true }),
    'reset-no': () => setPopup({}),
    'reset-yes': () => {
      ext.popup.reset = false;
      ext.resetPrefs();
    },
  };
  const onClick = (e) => {
    const el = e.target.closest('[data-a]');
    if (!el || !root.contains(el)) return;
    if (el.tagName === 'SUMMARY') e.preventDefault(); // the state opens it
    if (ui.strayClick(e, el)) return;
    if (el.getAttribute('aria-disabled') !== 'true') actions[el.dataset.a]?.(el.dataset.id);
  };
  const onChange = (e) => {
    const { c, id } = e.target.dataset;
    const { value, checked } = e.target;
    if (c === 'pick') ext.select(id, checked);
    else if (c === 'profile' || c === 'fmt') ext.choose(id, { [c]: value });
    else if (c === 'q') ext.choose(id, { q: value === 'best' ? value : Number(value) });
    else if (c === 'site') ext.toggleSite(ext.page.site);
    else if (['theme', 'corner', 'language'].includes(c)) ext.setPref({ [c]: value });
    else if (c) ext.setPref({ [c]: checked });
  };
  const onKey = (e) => {
    if (e.key === 'Escape') {
      const { popup } = ext;
      if (popup.ask) ext.answer('popup', 'no');
      else if (popup.reset) setPopup({});
      else if (popup.settings) setPopup({ settings: false });
      else if (popup.detail) setPopup({ detail: null });
      else return;
      e.stopPropagation();
    } else if (e.target.role === 'tab' && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
      e.preventDefault();
      setPopup({ tab: e.key === 'Home' ? 'media' : e.key === 'End' ? 'downloads' : ext.popup.tab === 'media' ? 'downloads' : 'media', detail: null });
      region.tabs.querySelector('[aria-selected=true]').focus();
    }
  };
  root.addEventListener('click', onClick);
  root.addEventListener('change', onChange);
  root.addEventListener('keydown', onKey);

  render();
  return { render, tick };
};
