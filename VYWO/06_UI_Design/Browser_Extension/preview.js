/* The preview around the extension: views, themes, scenarios and the simulated
   desktop. None of this belongs to the extension itself. */
(() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  let storage = { getItem: () => null, setItem: () => {} };
  try {
    storage = window.localStorage; // can be blocked for local files
  } catch {}
  const ext = window.createExtension({ samples: window.VYWO_SAMPLES, data: window.VYWO_EXT_DATA, createEngine: window.createEngine, storage });
  const ui = window.createExtensionUi(ext);
  const { i18n, T, H, icon, button } = ui;
  const { scenarios } = ext.data;
  const stage = $('#stage');

  const shell = { view: 'popup', scenario: 0, compare: false, scale: '1', width: '380' };
  const VIEWS = ['popup', 'overlay', 'desktop', 'components'];

  /* Theme --------------------------------------------------------------------- */

  const systemDark = matchMedia('(prefers-color-scheme: dark)');
  const theme = () => (ext.prefs.theme === 'system' ? (systemDark.matches ? 'dark' : 'light') : ext.prefs.theme);
  const themes = () => (shell.compare ? ['light', 'dark'] : [theme()]);
  const themeName = (t) => T(`theme.${t}Name`);
  // One copy keeps its name when the theme changes. Two copies need their own.
  const uidOf = (name, t) => (shell.compare ? `${name}-${t}` : name);

  /* Desktop panel --------------------------------------------------------------- */

  const mountDesktop = (root) => {
    const LINKS = { connected: 'desk.linkConnected', connecting: 'desk.linkConnecting', lost: 'desk.linkLost', closed: 'desk.linkClosed', mismatch: 'desk.linkMismatch' };
    const render = () => {
      const { world, desktop, engine } = ext;
      const jobs = engine.jobs;
      const at = desktop.media;
      ui.patch(root, `
        <div class="link-map"><span>${icon('puzzle')}${H('desk.extension')}</span><i class="${ext.conn}"></i><span>${H(LINKS[ext.conn])}</span><i class="${ext.conn}"></i><span>${icon('desktop')}${H('desk.app')}</span></div>
        <div class="desk ${world.app ? '' : 'closed'}">
          <div class="desk-bar"><img src="../02_Logos/Primary_Logo.svg" alt=""><h2>${H('desk.title')}</h2><span class="muted">${H(world.app ? `navigation.${desktop.screen}` : 'desk.closed')}</span></div>
          ${world.app ? '' : `<p class="tip">${H('desk.closedText')}</p>`}
          ${at ? `<div class="desk-media">${ui.thumb(ext.data.media[at.key])}<div><b>${ui.say(ext.data.media[at.key].title)}</b><p>${H('desk.ready', { format: ext.formatName(at.r) })}</p></div></div>` : ''}
          <h3>${H('desk.queue')} <span class="muted">${jobs.length}</span></h3>
          ${jobs.length ? `<ul>${jobs.map((j) => ui.row(j, world.app, false)).join('')}</ul>` : `<p class="tip">${H('desk.queueEmpty')}</p>`}
          <h3>${H('desk.log')}</h3>
          <ol class="desk-log mono" tabindex="0" data-k="log" aria-label="${H('desk.log')}">${desktop.log.map((l) => `<li>${ui.esc(i18n.timeWithSeconds(l.at))}  ${ui.say(l)}</li>`).join('') || `<li>${H('desk.logEmpty')}</li>`}</ol>
        </div>`);
      tick();
    };
    const tick = () => ui.paintLive(root, ext.engine.jobs, ext.world.app);
    render();
    return { render, tick };
  };

  /* Component library ------------------------------------------------------------- */

  // Names of blocks and cells: a text key, or a name that is the same in every language.
  const library = (t) => {
    const label = (name) => (name.startsWith('parts.') ? H(name) : name);
    const block = (title, body) => `<section class="lib-block"><h3>${label(title)}</h3><div class="lib-row">${body}</div></section>`;
    const cell = (name, html, look = '') => `<figure class="${look}"><div inert>${html}</div><figcaption>${label(name)}</figcaption></figure>`;
    const LOOKS = [['parts.normal', ''], ['parts.hover', 'is-hover'], ['parts.pressed', 'is-active'], ['parts.focus', 'is-focus']];
    const states = (look, inner) => LOOKS.map(([name, c]) => cell(name, `<button class="${look} ${c}">${inner}</button>`)).join('') + cell('parts.disabled', `<button class="${look}" aria-disabled="true">${inner}</button>`);
    const media = ext.data.media.alps;
    const job = (state, extra = {}) => ({ ...media, state, fmt: 'mp4', q: 1080, size: 335e6, got: 140e6, speed: 9.2e6, ...extra });
    const jobs = [job('downloading'), job('downloading', { unknown: true }), job('waiting', { got: 0 }), job('paused'), job('processing'), job('done', { got: 335e6 }), job('failed')].map((j, id) => ({ ...j, id }));
    const ov = (name, c, i, text) => cell(name, `<div class="ov-sample"><button class="ov-btn ${c}"><svg class="ov-mark" viewBox="0 0 100 100"><use href="#w"/></svg>${i ? icon(i) : ''}<span class="ov-text">${H(text)}</span></button></div>`);
    const swatch = (name) => cell(name, `<i class="swatch" style="background:var(${name})"></i>`);
    const html = `<h2>${ui.esc(themeName(t))}</h2>
      ${block('parts.colours', ['--vywo-bg', '--vywo-surface', '--vywo-text', '--muted', '--vywo-accent', '--vywo-action', '--ok', '--bad'].map(swatch).join(''))}
      ${block('parts.type', cell('Inter', `<b class="type">${H('extension.downloadWith')}</b>`) + cell('JetBrains Mono', `<b class="type mono">12:48 · ${i18n.speed(9 * 1024 ** 2)}</b>`))}
      ${block('parts.primary', states('btn primary', `${icon('download')}<span>${H('download.quick')}</span>`))}
      ${block('parts.secondary', states('btn', `${icon('desktop')}<span>${H('extension.openDesktop')}</span>`))}
      ${block('parts.quiet', states('btn quiet', `<span>${H('media.scan')}</span>`))}
      ${block('parts.icon', states('icon-btn', icon('sliders')))}
      ${block('parts.connection', Object.keys(ui.CONN).map((c) => cell(c, ui.conn(c))).join(''))}
      ${block('parts.overlay', ov('parts.compact', '', '', 'extension.downloadWith') + ov('parts.hover', 'is-hover', '', 'extension.downloadWith') + ov('parts.focus', 'is-hover is-focus', '', 'extension.downloadWith') + ov('parts.success', 'ok', 'check', 'jobs.added') + ov('parts.error', 'bad', 'alert', 'connection.failedLost') + ov('parts.protected', 'is-hover', 'lock', 'overlay.protected'))}
      ${block('parts.choices', cell('parts.choicesNote', `<div class="choice">${ui.choice(`lib-${t}`, 'prefs', media)}</div>`, 'span'))}
      ${block('parts.rows', cell('parts.rowsNote', `<ul class="lib-jobs">${jobs.map((j) => ui.row(j, true)).join('')}</ul>`, 'span'))}
      ${block('parts.messages', cell('parts.success', `<div class="note ok">${icon('check')}<p>${H('jobs.added')}</p>${button('', T('extension.openDownloads'), { look: 'quiet' })}</div>`, 'span') + cell('parts.error', `<div class="note bad">${icon('alert')}<p>${H('connection.failedLost')}</p></div>`, 'span') + cell('parts.confirm', `<div class="ask"><p>${icon('copy')}<span>${H('ask.againDone', { format: ext.formatName(job('done')) })}</span></p><div class="acts">${ui.askButtons({ kind: 'again', wants: [1], fresh: [] })}</div></div>`, 'span'))}
      ${block('parts.blank', cell('parts.blankNote', ui.blank('search', H('media.none'), H('media.noneText')), 'span'))}`;
    return { html, jobs };
  };

  /* Views ----------------------------------------------------------------------------- */

  let mounted = []; // only what is on screen, so a hidden view costs nothing
  let names = []; // functions that write the names of the copies on the stage
  const slot = (look, label) => {
    const el = document.createElement('div');
    el.className = `slot ${look}`;
    el.innerHTML = `${label ? '<p class="slot-name"></p>' : ''}<div class="slot-in"></div>`;
    if (label) names.push(() => (el.firstElementChild.textContent = label()));
    stage.append(el);
    return el.lastElementChild;
  };
  const section = (parent, look, t, name) => {
    const el = document.createElement('section');
    el.className = look;
    el.dataset.theme = t;
    names.push(() => el.setAttribute('aria-label', name(el.dataset.theme)));
    parent.append(el);
    return el;
  };
  const popups = () => themes().map((t) => {
    const { compare, width } = shell;
    const label = () => (compare ? themeName(t) : T('shell.popupSize', { width }));
    return window.mountPopup(section(slot('', label), 'ext popup', t, (now) => `${T('extension.windowName')}, ${themeName(now).toLowerCase()}`), ext, ui, uidOf('p', t));
  });
  const MOUNT = {
    popup: popups,
    overlay: () => themes().map((t) => {
      const { compare } = shell;
      const el = slot('site-slot', () => (compare ? themeName(t) : T('shell.sitePage')));
      el.classList.add('web');
      return window.mountSite(el, ext, ui, uidOf('o', t), t);
    }),
    desktop: () => [...popups(), mountDesktop(section(slot('desk-slot', () => T('desk.slot')), 'ext desk-wrap', theme(), () => T('desk.name')))],
    components: () => themes().map((t) => {
      const el = section(slot('lib-slot', null), 'ext lib', t, (now) => T(`parts.${now}`));
      const render = () => {
        const { html, jobs } = library(el.dataset.theme);
        if (ui.patch(el, html)) ui.paintLive(el, jobs, true);
      };
      render();
      return { render, tick: () => {} };
    }),
  };

  let drawn = '';
  const mount = () => {
    mounted.forEach((m) => m.destroy?.());
    mounted = [];
    names = [];
    if (shell.view !== 'overlay') ext.pausePlayer();
    stage.replaceChildren();
    stage.className = `view-${shell.view}${shell.compare ? ' compare' : ''}${shell.view === 'popup' && shell.scale !== '1' ? ' scaled' : ''}`;
    stage.style.setProperty('--popup', `${shell.width}px`);
    stage.style.setProperty('--scale', shell.view === 'popup' ? shell.scale : 1);
    mounted = MOUNT[shell.view]();
    names.forEach((write) => write());
  };
  // Another theme or language must not mount the view again: that would close an
  // open window and lose the keyboard focus (B-25).
  let dressed = '';
  const dress = () => {
    const look = [theme(), i18n.lang].join();
    if (look === dressed) return;
    dressed = look;
    if (!shell.compare) $$('[data-theme]', stage).forEach((el) => (el.dataset.theme = theme()));
    names.forEach((write) => write());
  };

  // What the shell shows. Anything that changes the frame mounts the view again.
  const HINTS = {
    scan: 'shell.holdScan',
    connect: 'shell.holdConnect',
  };
  const overlayHint = () => {
    if (shell.view !== 'overlay' || ext.player.full) return '';
    if (!ext.overlayOn()) return [T('shell.overlayOff'), 'overlay-on', 'shell.overlayOn'];
    if (ext.prefs.sites.includes(ext.page.site)) return [T('shell.siteOff', { site: ext.page.site }), 'site-on', 'shell.siteOn'];
    return ext.page.state === 'found' ? '' : [T('shell.noButton')];
  };
  const paintShell = () => {
    const t = theme();
    document.documentElement.dataset.shell = t;
    $$('.sh-views a').forEach((a) => {
      if (a.dataset.view === shell.view) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    $('#sc').value = shell.scenario;
    $('#sh-language').value = i18n.mode;
    for (const name of ['theme', 'scale', 'width']) {
      const value = name === 'theme' ? ext.prefs.theme : shell[name];
      $$(`[name=sh-${name}]`).forEach((el) => (el.checked = el.value === value));
    }
    $('#sh-compare').checked = shell.compare;
    $('#sh-scale').hidden = shell.view !== 'popup';
    $('#sh-width').hidden = !['popup', 'desktop'].includes(shell.view);
    $('#sh-world').hidden = shell.view !== 'desktop';
    for (const name in ext.world) $(`[data-world=${name}]`).checked = ext.world[name];
    const [text, act, label] = ext.paused ? [T(HINTS[ext.paused]), 'go-on', 'shell.goOn'] : overlayHint() || [];
    ui.patch($('#hint'), text ? `<p>${ui.esc(text)}</p>${act ? `<button class="sh-btn" type="button" data-s="${act}">${H(label)}</button>` : ''}` : '');
  };
  const render = () => {
    if (document.hidden) return;
    const frame = [shell.view, shell.compare, shell.scale, shell.width, ext.page.name, shell.scenario].join();
    if (frame !== drawn) {
      drawn = frame;
      mount();
    } else {
      dress();
      mounted.forEach((m) => m.render());
    }
    paintShell();
  };
  // The language is a preference of the extension, so every surface shares it.
  ext.on('change', () => {
    if (i18n.mode !== i18n.validMode(ext.prefs.language) && i18n.setMode(ext.prefs.language)) return; // has drawn already
    render();
  });
  i18n.on(() => {
    nameScenarios();
    hush();
    render();
  });
  ext.on('tick', () => document.hidden || mounted.forEach((m) => m.tick()));
  document.addEventListener('visibilitychange', render);
  systemDark.addEventListener('change', render);

  // Announcements. A language change removes the last one: it is in the old language,
  // and saying it again would announce the same event twice (B-30).
  const live = $('#live');
  const hush = () => (live.textContent = '');
  let spoken = 0;
  ext.on('say', (message) => {
    clearTimeout(spoken);
    hush();
    spoken = setTimeout(() => (live.textContent = i18n.say(message)), 60);
  });

  /* Shell controls ------------------------------------------------------------------------ */

  const setHash = () => history.replaceState(null, '', `#${shell.view}/${String(Number(shell.scenario) + 1).padStart(2, '0')}`);
  const setView = (view) => {
    shell.view = view;
    setHash();
    render();
  };
  const setScenario = (index, keepView = false) => {
    shell.scenario = index;
    const s = scenarios[index];
    shell.width = s.narrow ? '320' : '380';
    if (s.view && !keepView) shell.view = s.view;
    drawn = '';
    setHash();
    ext.apply(index); // draws through its change event
  };
  const readHash = () => {
    const [view, no] = location.hash.slice(1).split('/');
    if (VIEWS.includes(view)) shell.view = view;
    const index = Number(no) - 1;
    if (scenarios[index]) setScenario(index, true);
    else if (ext.engine.jobs.length || drawn) setView(shell.view);
    else setScenario(0, true);
  };

  const nameScenarios = () => scenarios.forEach((s, i) => ($('#sc').options[i].textContent = `${String(i + 1).padStart(2, '0')} · ${T(`scenario.${s.name}`)}`));
  $('#sc').innerHTML = scenarios.map((s, i) => `<option value="${i}"></option>`).join('');
  nameScenarios();
  $('#sh-language').innerHTML = i18n.choices()
    .map(([value, name]) => (value === 'system' ? `<option value="system"${i18n.mark('settings.languageSystem')}</option>` : `<option value="${value}" lang="${value}">${ui.esc(name)}</option>`)).join('');
  $('#sc').onchange = (e) => setScenario(Number(e.target.value));
  $('.sh').addEventListener('click', (e) => {
    const link = e.target.closest('[data-view]');
    if (link) {
      e.preventDefault();
      return setView(link.dataset.view);
    }
    ({
      prev: () => setScenario((shell.scenario + scenarios.length - 1) % scenarios.length),
      next: () => setScenario((shell.scenario + 1) % scenarios.length),
      reset: () => {
        setScenario(shell.scenario, true);
        live.textContent = T('shell.resetDone');
      },
      'go-on': () => (ext.paused === 'scan' ? ext.scan() : ext.connect()),
      'overlay-on': () => ext.setPref({ overlay: true }),
      'site-on': () => ext.toggleSite(ext.page.site),
    })[e.target.closest('[data-s]')?.dataset.s]?.();
  });
  $('.sh').addEventListener('change', (e) => {
    const { name, value, checked, id } = e.target;
    if (id === 'sh-language') return ext.setPref({ language: value });
    if (name === 'sh-theme') return ext.setPref({ theme: value });
    if (e.target.dataset.world) return ext.setWorld({ [e.target.dataset.world]: checked });
    if (name === 'sh-scale') shell.scale = value;
    else if (name === 'sh-width') shell.width = value;
    else if (id === 'sh-compare') shell.compare = checked;
    else return;
    render();
  });
  // In an enlarged window that is wider than its area, the browser may leave a focused
  // control half outside. The area then scrolls just far enough to show the control
  // with its text. What is wider than the area shows its beginning (B-33).
  let revealing = 0;
  const reveal = () => {
    const el = document.activeElement;
    const area = el.closest('.scaled .slot-in');
    // Not after a mouse press: the control must not move away under the pointer.
    if (!area || !el.matches(':focus-visible')) return;
    const ring = 6;
    const view = area.getBoundingClientRect().left + area.clientLeft;
    const width = area.clientWidth;
    const box = el.closest('label') || el;
    let { left, right } = box.getBoundingClientRect();
    if (right - left + 2 * ring > width) {
      const range = document.createRange();
      const texts = document.createTreeWalker(box, NodeFilter.SHOW_TEXT, (n) => (n.data.trim() && !n.parentElement.closest('option, .vh') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP));
      const parts = el.matches('input, select') ? [el.getBoundingClientRect()] : [];
      while (texts.nextNode()) {
        range.selectNodeContents(texts.currentNode);
        parts.push(range.getBoundingClientRect());
      }
      if (parts.length) [left, right] = [Math.max(left, Math.min(...parts.map((r) => r.left))), Math.min(right, Math.max(...parts.map((r) => r.right)))];
    }
    const before = left - ring - view;
    const after = right + ring - view - width;
    if (before < 0 || after > before) area.scrollLeft += before;
    else if (after > 0) area.scrollLeft += after;
  };
  const revealSoon = () => {
    cancelAnimationFrame(revealing);
    revealing = requestAnimationFrame(reveal); // after the browser's own scrolling
  };
  $('#stage').addEventListener('focusin', revealSoon);
  addEventListener('resize', revealSoon);

  addEventListener('hashchange', readHash);
  readHash();

  window.vywoExt = { ext, shell, engine: ext.engine };
})();
