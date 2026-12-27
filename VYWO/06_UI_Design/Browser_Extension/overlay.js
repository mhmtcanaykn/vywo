/* A made-up video page with the VYWO button on its player.
   mountSite draws the page, the player, the button with its menu, and the
   extension window that opens from the toolbar. */
window.mountSite = (root, ext, ui, uid, theme) => {
  const { T, H, esc, icon, i18n } = ui;
  const { mark, markAttribute } = i18n; // the page is drawn once, so its texts are marked
  const life = new AbortController();
  const { signal } = life;
  const { page } = ext;
  const key = page.items[0];
  const media = key ? ext.data.media[key] : null;

  /* Page -------------------------------------------------------------------- */

  const control = (w, label, i) => `<button type="button" data-w="${w}" ${markAttribute('aria-label', label)}>${icon(i)}</button>`;
  const player = () => {
    if (page.name === 'none') return `<div class="web-text"><p><b${mark('web.newsTitle')}</b></p><p${mark('web.newsText')}</p></div>`;
    if (page.name === 'unsupported') return `<div class="screen plain"><p${mark('web.game')}</p></div>`;
    if (page.name === 'login') return `<div class="screen plain">${icon('lock')}<p${mark('web.members')}</p></div>`;
    return `<div class="screen"><img src="${media.art}" alt="" draggable="false">
      <button class="big-play" type="button" data-w="play" tabindex="-1" aria-hidden="true">${icon('play')}</button>
      <div class="controls">${control('play', 'player.play', 'play')}
        <span class="mono"><span data-live="at">00:00</span> / ${ui.clock(media.sec)}</span>
        <input type="range" min="0" max="${media.sec}" step="1" value="0" data-w="seek" ${markAttribute('aria-label', 'player.position')}>
        ${control('full', 'player.full', 'full')}</div></div>`;
  };
  root.innerHTML = `
    <div class="web-bar"><span class="web-dots" aria-hidden="true"><i></i><i></i><i></i></span>
      <span class="web-url">${icon('lock')}${page.site}</span>
      <button class="web-ext" type="button" data-w="popup"><img src="../04_Browser_Extension/Icon_32.png" alt="" width="20" height="20"><b></b></button></div>
    <div class="web-page">
      <div class="web-player">${player()}<div class="ext ov" data-theme="${theme}"></div></div>
      ${media && page.name !== 'login' ? `<p class="web-title"></p><p class="web-by"></p>` : ''}
    </div>
    <div class="web-popup" hidden><section class="ext popup" data-theme="${theme}" ${markAttribute('aria-label', 'extension.windowName')}></section></div>`;
  const $ = (sel) => root.querySelector(sel);
  if ($('.web-title')) {
    i18n.set($('.web-title'), media.title);
    i18n.set($('.web-by'), media.by);
  }
  const box = $('.web-player');
  const ov = $('.ov');
  const popupBox = $('.web-popup');
  let popup = null; // mounted only while it is open

  /* Button and menu ----------------------------------------------------------- */

  const CORNERS = ['tl', 'tr', 'bl', 'br'];
  const label = () => {
    const { mode, text } = ext.overlay;
    if (mode === 'ok') return ['ok', 'check', i18n.say(text)];
    if (mode === 'error') return ['bad', 'alert', i18n.say(text)];
    if (media.block) return ['', 'lock', T('overlay.protected')];
    const [waiting] = ext.waitingFor(key);
    if (waiting) return ['busy', '', ui.waitName(waiting)];
    const job = ext.jobOf(key);
    return job && ext.OPEN.includes(job.state) ? ['busy', '', ui.stateName(job)] : ['', '', T('extension.downloadWith')];
  };
  const act = (o, text, { look = '', i = '', title = '' } = {}) =>
    `<button class="btn ${look}" type="button" data-o="${o}"${title ? ` title="${title}"` : ''}>${i ? icon(i) : ''}<span>${text}</span></button>`;
  const place = () => `<fieldset class="place"><legend class="vh">${H('overlay.position')}</legend>${CORNERS
    .map((c) => [c, H(`corner.${c}`)]).map(([c, name]) => `<label title="${name}"><input type="radio" name="${uid}-place" data-c="corner" value="${c}" aria-label="${name}"${c === ext.prefs.corner ? ' checked' : ''}><span class="${c}"></span></label>`).join('')}</fieldset>`;
  const panel = () => {
    const { mode, ask, text } = ext.overlay;
    const close = `<button class="icon-btn" type="button" data-o="close" aria-label="${H('overlay.closeMenu')}">${icon('x')}</button>`;
    const head = (title) => `<div class="ov-head"><b title="${esc(title)}">${esc(title)}</b>${close}</div>`;
    if (mode === 'ask') return `${head(i18n.say(media.title))}<p class="text">${ui.say(ask.text)}</p><div class="acts">${ui.askButtons(ask)}</div>`;
    // Closing the menu leaves waiting requests alone. This is where they are cancelled.
    const waiting = ext.waitingFor(key);
    const cancel = waiting.length ? act('unsend', waiting.length > 1 ? H('outbox.cancelCount', { count: waiting.length }) : H('outbox.cancelOne'), { look: 'quiet' }) : '';
    if (mode === 'error') {
      const connecting = ext.conn === 'connecting';
      const refused = ext.conn === 'connected'; // the desktop answered, but took nothing
      const why = refused ? 'overlay.heldText'
        : waiting.length ? connecting ? 'overlay.whenConnected' : 'overlay.whenBack'
          : connecting ? 'overlay.waitingApp' : 'overlay.needsApp';
      const main = refused ? act('resend', H('outbox.resend'), { look: 'primary', i: 'retry' })
        : `${act('retry', H('common.retry'), { look: 'primary', i: 'retry' })}${ext.conn === 'mismatch' ? act('update', H('connection.updateApp')) : act('app', H('overlay.openApp'))}`;
      return `${head(i18n.say(text))}<p>${H(why)}</p>
        ${connecting ? `<div class="track busy"><i></i></div>${cancel}` : `<div class="acts">${main}${cancel}</div>`}`;
    }
    if (media.block) return `${head(T('overlay.protected'))}<p>${H('overlay.protectedText')}</p>`;
    const r = ext.plan(key);
    return `${head(i18n.say(media.title))}${cancel ? `<div class="ov-wait"><span>${waiting.map(({ job }) => ext.formatName(job)).join(', ')} · ${esc(ui.waitName(waiting[0]))}</span>${cancel}</div>` : ''}${ui.choiceSmall(key, media)}
      ${act('get', `${H('download.quick')} <small>${esc(ui.sizeText(media, r))}</small>`, { look: 'primary', i: 'download' })}
      <div class="pair">${act('audio', H('profile.audio'))}${act('desktop', H('extension.openDesktopShort'), { title: H('extension.openDesktop') })}</div>
      <div class="ov-end">${place()}${act('site', H('overlay.hideHere'), { look: 'quiet' })}</div>`;
  };

  let drag = null;
  let lastMode = 'idle';
  const renderOverlay = () => {
    if (drag?.moved) return; // drawn again when the button is dropped
    const { mode } = ext.overlay;
    const open = ['menu', 'ask', 'error'].includes(mode);
    const hadFocus = ov.contains(document.activeElement);
    const shown = media && ext.overlayShown();
    ov.className = `ext ov ${ext.prefs.corner}`;
    if (shown) {
      const [tone, i, text] = label();
      ui.patch(ov, `<button class="ov-btn ${tone}" type="button" data-o="toggle" aria-expanded="${open}" title="${H('overlay.drag')}">
          <svg class="ov-mark" viewBox="0 0 100 100" aria-hidden="true"><use href="#w"/></svg>${i ? icon(i) : ''}<span class="ov-text">${esc(text)}</span></button>
        ${open ? `<div class="ov-panel" role="dialog" aria-label="${H('overlay.menu')}">${panel()}</div>` : ''}`);
      if (open && mode !== lastMode && (hadFocus || mode === 'menu') && !document.activeElement?.closest?.('.popup')) (ov.querySelector(mode === 'menu' ? '.ov-panel select' : '.ov-panel .btn') || ov.querySelector('.ov-panel button')).focus();
      else if (hadFocus && !ov.contains(document.activeElement)) ov.querySelector('.ov-btn').focus();
    } else ui.patch(ov, '');
    lastMode = mode;
  };

  const actions = {
    toggle: () => ext.toggleMenu(),
    close: () => ext.toggleMenu(false),
    get: () => ext.request('overlay', [key]),
    audio: () => ext.request('overlay', [key], { fmt: 'mp3' }),
    desktop: () => ext.openDesktop('overlay', 'home', key),
    app: () => ext.openDesktop('overlay'),
    retry: () => ext.connect(),
    resend: () => ext.resend(ext.waitingFor(key).map((e) => e.id), 'overlay'),
    unsend: () => ext.drop(ext.waitingFor(key).map((e) => e.id), 'overlay'),
    update: () => ext.updateDesktop(),
    site: () => ext.toggleSite(page.site),
  };
  ov.addEventListener('click', (e) => {
    if (drag?.moved) return;
    const control = e.target.closest('[data-a], [data-o]');
    if (control && ui.strayClick(e, control)) return;
    const answer = e.target.closest('[data-a=answer]');
    if (answer) return ext.answer('overlay', answer.dataset.id);
    actions[e.target.closest('[data-o]')?.dataset.o]?.();
  });
  ov.addEventListener('change', (e) => {
    const { c } = e.target.dataset;
    const { value } = e.target;
    if (c === 'corner') ext.setPref({ corner: value });
    else if (c === 'fmt') ext.choose(key, { fmt: value });
    else if (c === 'q') ext.choose(key, { q: value === 'best' ? value : Number(value) });
  });

  // Dragging moves the button freely. It then settles in the nearest corner.
  ov.addEventListener('pointerdown', (e) => {
    const btn = e.target.closest('.ov-btn');
    if (!btn || e.button) return;
    drag = { btn, x: e.clientX, y: e.clientY, moved: false };
    btn.setPointerCapture(e.pointerId);
  });
  ov.addEventListener('pointermove', (e) => {
    if (!drag || drag.done) return;
    const [dx, dy] = [e.clientX - drag.x, e.clientY - drag.y];
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;
    drag.moved = true;
    drag.btn.classList.add('drag');
    drag.btn.style.transform = `translate(${dx}px, ${dy}px)`;
  });
  const drop = (e) => {
    if (!drag) return;
    if (!drag.moved) {
      drag = null;
      return;
    }
    const b = drag.btn.getBoundingClientRect();
    const p = box.getBoundingClientRect();
    const corner = `${b.top + b.height / 2 < p.top + p.height / 2 ? 't' : 'b'}${b.left + b.width / 2 < p.left + p.width / 2 ? 'l' : 'r'}`;
    drag.btn.classList.remove('drag');
    drag.btn.style.transform = '';
    drag.done = true;
    // The click that ends a drag still arrives. It must not open the menu.
    setTimeout(() => {
      drag = null;
      ext.setPref(e.type === 'pointerup' ? { corner } : {});
    });
  };
  ov.addEventListener('pointerup', drop);
  ov.addEventListener('pointercancel', drop);
  document.addEventListener('pointerdown', (e) => {
    if (['menu', 'ask'].includes(ext.overlay.mode) && !e.target.closest('.ov')) ext.toggleMenu(false);
  }, { signal });

  /* Player and toolbar ----------------------------------------------------------- */

  const setPopup = (open) => {
    popupBox.hidden = !open;
    popup = open ? window.mountPopup(freshPopup(), ext, ui, uid) : null;
    $('.web-ext').setAttribute('aria-expanded', open);
    if (open) popupBox.querySelector('h2').focus();
    else $('.web-ext').focus();
  };
  // Mounting adds listeners to the element, so each opening gets a new one.
  const freshPopup = () => {
    const old = popupBox.firstElementChild;
    const next = old.cloneNode(false);
    old.replaceWith(next);
    return next;
  };
  root.addEventListener('click', (e) => {
    const what = e.target.closest('[data-w]')?.dataset.w;
    if (what === 'play') ext.togglePlayer();
    else if (what === 'popup') setPopup(!popup);
    else if (what === 'full') {
      if (document.fullscreenElement) document.exitFullscreen();
      else box.requestFullscreen().catch(() => {});
    }
  });
  root.addEventListener('input', (e) => {
    if (e.target.dataset.w !== 'seek') return;
    ext.player.at = Number(e.target.value);
    ext.changed();
  });
  root.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (popup && popupBox.contains(e.target)) setPopup(false);
    else if (ext.overlay.mode !== 'idle') ext.toggleMenu(false);
  });
  document.addEventListener('fullscreenchange', () => {
    ext.player.full = Boolean(document.fullscreenElement);
    ext.changed();
  }, { signal });

  const tick = () => {
    const at = $('[data-live=at]');
    if (at) {
      const text = ui.clock(Math.floor(ext.player.at));
      if (at.textContent !== text) {
        at.textContent = text;
        $('[data-w=seek]').value = ext.player.at;
        $('[data-w=seek]').setAttribute('aria-valuetext', `${text} / ${ui.clock(media.sec)}`);
      }
    }
    popup?.tick();
  };
  const render = () => {
    const play = $('.controls [data-w=play]');
    if (play && play.dataset.on !== String(ext.player.playing)) {
      play.dataset.on = ext.player.playing;
      i18n.setAttributes(play, { 'aria-label': ext.player.playing ? 'player.pause' : 'player.play' });
      play.innerHTML = icon(ext.player.playing ? 'pause' : 'play');
      $('.big-play').hidden = ext.player.playing;
    }
    const full = $('[data-w=full]');
    if (full) i18n.setAttributes(full, { 'aria-label': ext.player.full ? 'player.exitFull' : 'player.full' });
    const open = ext.openCount();
    $('.web-ext b').textContent = open || '';
    $('.web-ext').setAttribute('aria-label', open ? T('overlay.toolbarCount', { count: open }) : T('overlay.toolbar'));
    renderOverlay();
    popup?.render();
    tick();
  };
  $('.web-ext').setAttribute('aria-expanded', 'false');
  render();
  return { render, tick, destroy: () => life.abort() };
};
