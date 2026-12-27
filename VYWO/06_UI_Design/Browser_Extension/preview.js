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
  const { icon, button } = ui;
  const { scenarios } = ext.data;
  const stage = $('#stage');

  const shell = { view: 'popup', scenario: 0, compare: false, scale: '1', width: '380' };
  const VIEWS = ['popup', 'overlay', 'desktop', 'components'];

  /* Theme --------------------------------------------------------------------- */

  const systemDark = matchMedia('(prefers-color-scheme: dark)');
  const theme = () => (ext.prefs.theme === 'system' ? (systemDark.matches ? 'dark' : 'light') : ext.prefs.theme);
  const themes = () => (shell.compare ? ['light', 'dark'] : [theme()]);
  const THEME = { light: 'Açık tema', dark: 'Koyu tema' };

  /* Desktop panel --------------------------------------------------------------- */

  const mountDesktop = (root) => {
    const LINKS = { connected: 'Açık', connecting: 'Kuruluyor', lost: 'Kesik', closed: 'Kapalı', mismatch: 'Sürüm farklı' };
    const render = () => {
      const { world, desktop, engine } = ext;
      const jobs = engine.jobs;
      const at = desktop.media;
      ui.patch(root, `
        <div class="link-map"><span>${icon('puzzle')}Eklenti</span><i class="${ext.conn}"></i><span>${LINKS[ext.conn]}</span><i class="${ext.conn}"></i><span>${icon('desktop')}Masaüstü</span></div>
        <div class="desk ${world.app ? '' : 'closed'}">
          <div class="desk-bar"><img src="../02_Logos/Primary_Logo.svg" alt=""><h2>VYWO masaüstü</h2><span class="muted">${world.app ? desktop.screen : 'Kapalı'}</span></div>
          ${world.app ? '' : '<p class="tip">Uygulama kapalıyken indirmeler ilerlemez.</p>'}
          ${at ? `<div class="desk-media">${ui.thumb(ext.data.media[at.key])}<div><b>${ui.esc(ext.data.media[at.key].title)}</b><p>${ext.formatName(at.r)}, indirmeye hazır</p></div></div>` : ''}
          <h3>Kuyruk <span class="muted">${jobs.length}</span></h3>
          ${jobs.length ? `<ul>${jobs.map((j) => ui.row(j, world.app, false)).join('')}</ul>` : '<p class="tip">Kuyruk boş.</p>'}
          <h3>Köprü kayıtları</h3>
          <ol class="desk-log mono" tabindex="0" aria-label="Köprü kayıtları">${desktop.log.map((l) => `<li>${ui.esc(l)}</li>`).join('') || '<li>Henüz kayıt yok.</li>'}</ol>
        </div>`);
      tick();
    };
    const tick = () => ui.paintLive(root, ext.engine.jobs, ext.world.app);
    render();
    return { render, tick };
  };

  /* Component library ------------------------------------------------------------- */

  const library = (t) => {
    const block = (title, body) => `<section class="lib-block"><h3>${title}</h3><div class="lib-row">${body}</div></section>`;
    const cell = (name, html, look = '') => `<figure class="${look}"><div inert>${html}</div><figcaption>${name}</figcaption></figure>`;
    const LOOKS = [['Normal', ''], ['Üzerinde', 'is-hover'], ['Basılı', 'is-active'], ['Odak', 'is-focus']];
    const states = (look, inner) => LOOKS.map(([name, c]) => cell(name, `<button class="${look} ${c}">${inner}</button>`)).join('') + cell('Devre dışı', `<button class="${look}" aria-disabled="true">${inner}</button>`);
    const media = ext.data.media.alps;
    const job = (state, extra = {}) => ({ ...media, state, fmt: 'mp4', q: 1080, size: 335e6, got: 140e6, speed: 9.2e6, ...extra });
    const jobs = [job('downloading'), job('downloading', { unknown: true }), job('waiting', { got: 0 }), job('paused'), job('processing'), job('done', { got: 335e6 }), job('failed')].map((j, id) => ({ ...j, id }));
    const ov = (name, c, i, text) => cell(name, `<div class="ov-sample"><button class="ov-btn ${c}"><svg class="ov-mark" viewBox="0 0 100 100"><use href="#w"/></svg>${i ? icon(i) : ''}<span class="ov-text">${text}</span></button></div>`);
    const swatch = (name) => cell(name, `<i class="swatch" style="background:var(${name})"></i>`);
    const html = `<h2>${THEME[t]}</h2>
      ${block('Renkler', ['--vywo-bg', '--vywo-surface', '--vywo-text', '--muted', '--vywo-accent', '--vywo-action', '--ok', '--bad'].map(swatch).join(''))}
      ${block('Yazı', cell('Inter', '<b class="type">VYWO ile indir</b>') + cell('JetBrains Mono', '<b class="type mono">12:48 · 9,0 MB/s</b>'))}
      ${block('Birincil düğme', states('btn primary', `${icon('download')}<span>Hızlı indir</span>`))}
      ${block('İkincil düğme', states('btn', `${icon('desktop')}<span>Masaüstünde aç</span>`))}
      ${block('Sade düğme', states('btn quiet', '<span>Yeniden tara</span>'))}
      ${block('Simge düğmesi', states('icon-btn', icon('sliders')))}
      ${block('Bağlantı göstergesi', Object.keys(ui.CONN).map((c) => cell(c, ui.conn(c))).join(''))}
      ${block('Video butonu', ov('Kompakt', '', '', 'VYWO ile indir') + ov('Üzerinde', 'is-hover', '', 'VYWO ile indir') + ov('Odak', 'is-hover is-focus', '', 'VYWO ile indir') + ov('Başarılı', 'ok', 'check', 'Kuyruğa eklendi.') + ov('Hata', 'bad', 'alert', 'Bağlantı kurulamadı.') + ov('Korumalı', 'is-hover', 'lock', 'Korumalı içerik'))}
      ${block('Seçimler', cell('Profil, biçim ve kalite', `<div class="choice">${ui.choice(`lib-${t}`, 'prefs', media)}</div>`, 'span'))}
      ${block('İndirme satırları', cell('Bilinen ve bilinmeyen boyut, sırada, duraklatıldı, işleniyor, tamamlandı, başarısız', `<ul class="lib-jobs">${jobs.map((j) => ui.row(j, true)).join('')}</ul>`, 'span'))}
      ${block('Mesajlar', cell('Başarılı', `<div class="note ok">${icon('check')}<p>Kuyruğa eklendi.</p>${button('', 'İndirmeleri aç', { look: 'quiet' })}</div>`, 'span') + cell('Hata', `<div class="note bad">${icon('alert')}<p>Bağlantı kurulamadı.</p></div>`, 'span') + cell('Onay', `<div class="ask"><p>${icon('copy')}<span>Bu medya daha önce indirildi: MP4 · 1080p.</span></p><div class="acts">${ui.askButtons({ kind: 'again', wants: [1], fresh: [] })}</div></div>`, 'span'))}
      ${block('Boş durum', cell('Medya yok', ui.blank('search', 'Medya bulunamadı', 'Videoyu sayfada bir kez oynat, sonra yeniden tara.'), 'span'))}`;
    return { html, jobs };
  };

  /* Views ----------------------------------------------------------------------------- */

  let mounted = []; // only what is on screen, so a hidden view costs nothing
  const slot = (look, t, label) => {
    const el = document.createElement('div');
    el.className = `slot ${look}`;
    el.innerHTML = `${label ? `<p class="slot-name">${label}</p>` : ''}<div class="slot-in"></div>`;
    stage.append(el);
    return el.lastElementChild;
  };
  const section = (parent, look, t, name) => {
    const el = document.createElement('section');
    el.className = look;
    el.dataset.theme = t;
    el.setAttribute('aria-label', name);
    parent.append(el);
    return el;
  };
  const popups = () => themes().map((t) => {
    const name = shell.compare ? THEME[t] : `${shell.width} px genişlik, en çok 600 px yükseklik`;
    return window.mountPopup(section(slot('', t, name), 'ext popup', t, `VYWO eklenti penceresi, ${THEME[t].toLowerCase()}`), ext, ui, `p-${t}`);
  });
  const MOUNT = {
    popup: popups,
    overlay: () => themes().map((t) => {
      const el = slot('site-slot', t, shell.compare ? THEME[t] : 'Örnek video sayfası. Eklenti penceresi araç çubuğundaki VYWO simgesinden açılır.');
      el.classList.add('web');
      return window.mountSite(el, ext, ui, `o-${t}`, t);
    }),
    desktop: () => [...popups(), mountDesktop(section(slot('desk-slot', theme(), 'Masaüstü tarafı, simülasyon'), 'ext desk-wrap', theme(), 'Masaüstü simülasyonu'))],
    components: () => themes().map((t) => {
      const el = section(slot('lib-slot', t, ''), 'ext lib', t, `Bileşenler, ${THEME[t].toLowerCase()}`);
      const { html, jobs } = library(t);
      el.innerHTML = html;
      ui.paintLive(el, jobs, true);
      return { render: () => {}, tick: () => {} };
    }),
  };

  let drawn = '';
  const mount = () => {
    mounted.forEach((m) => m.destroy?.());
    mounted = [];
    if (shell.view !== 'overlay') ext.pausePlayer();
    stage.replaceChildren();
    stage.className = `view-${shell.view}${shell.compare ? ' compare' : ''}`;
    stage.style.setProperty('--popup', `${shell.width}px`);
    stage.style.setProperty('--scale', shell.view === 'popup' ? shell.scale : 1);
    mounted = MOUNT[shell.view]();
  };

  // What the shell shows. Anything that changes the frame mounts the view again.
  const HINTS = {
    scan: 'Tarama, incelemek için bekletiliyor.',
    connect: 'Bağlantı, incelemek için bekletiliyor.',
  };
  const overlayHint = () => {
    if (shell.view !== 'overlay' || ext.player.full) return '';
    if (!ext.overlayOn()) return ['Video butonu ayarlardan kapatıldı.', 'overlay-on', 'Butonu aç'];
    if (ext.prefs.sites.includes(ext.page.site)) return [`Video butonu ${ext.page.site} için kapatıldı.`, 'site-on', 'Bu sitede aç'];
    return ext.page.state === 'found' ? '' : ['Bu sayfada indirilebilir medya yok, video butonu görünmez.'];
  };
  const paintShell = () => {
    const t = theme();
    document.documentElement.dataset.shell = t;
    $$('.sh-views a').forEach((a) => {
      if (a.dataset.view === shell.view) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    $('#sc').value = shell.scenario;
    for (const name of ['theme', 'scale', 'width']) {
      const value = name === 'theme' ? ext.prefs.theme : shell[name];
      $$(`[name=sh-${name}]`).forEach((el) => (el.checked = el.value === value));
    }
    $('#sh-compare').checked = shell.compare;
    $('#sh-scale').hidden = shell.view !== 'popup';
    $('#sh-width').hidden = !['popup', 'desktop'].includes(shell.view);
    $('#sh-world').hidden = shell.view !== 'desktop';
    for (const name in ext.world) $(`[data-world=${name}]`).checked = ext.world[name];
    const [text, act, label] = ext.paused ? [HINTS[ext.paused], 'go-on', 'Devam ettir'] : overlayHint() || [];
    ui.patch($('#hint'), text ? `<p>${text}</p>${act ? `<button class="sh-btn" type="button" data-s="${act}">${label}</button>` : ''}` : '');
  };
  const render = () => {
    if (document.hidden) return;
    const frame = [shell.view, shell.compare, shell.scale, shell.width, theme(), ext.page.name, shell.scenario].join();
    if (frame !== drawn) {
      drawn = frame;
      mount();
    } else mounted.forEach((m) => m.render());
    paintShell();
  };
  ext.on('change', render);
  ext.on('tick', () => document.hidden || mounted.forEach((m) => m.tick()));
  document.addEventListener('visibilitychange', render);
  systemDark.addEventListener('change', render);

  let spoken = 0;
  ext.on('say', (text) => {
    clearTimeout(spoken);
    $('#live').textContent = '';
    spoken = setTimeout(() => ($('#live').textContent = text), 60);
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

  $('#sc').innerHTML = scenarios.map((s, i) => `<option value="${i}">${String(i + 1).padStart(2, '0')} · ${s.name}</option>`).join('');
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
        $('#live').textContent = 'Simülasyon sıfırlandı.';
      },
      'go-on': () => (ext.paused === 'scan' ? ext.scan() : ext.connect()),
      'overlay-on': () => ext.setPref({ overlay: true }),
      'site-on': () => ext.toggleSite(ext.page.site),
    })[e.target.closest('[data-s]')?.dataset.s]?.();
  });
  $('.sh').addEventListener('change', (e) => {
    const { name, value, checked, id } = e.target;
    if (name === 'sh-theme') return ext.setPref({ theme: value });
    if (e.target.dataset.world) return ext.setWorld({ [e.target.dataset.world]: checked });
    if (name === 'sh-scale') shell.scale = value;
    else if (name === 'sh-width') shell.width = value;
    else if (id === 'sh-compare') shell.compare = checked;
    else return;
    render();
  });
  addEventListener('hashchange', readHash);
  readHash();

  window.vywoExt = { ext, shell, engine: ext.engine };
})();
