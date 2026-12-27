/* Templates shared by the popup, the button on the video and the component
   library. They return HTML and never change state. */
window.createExtensionUi = (ext) => {
  const { data, PROFILES, FORMATS, QUALITIES, kindOf } = ext;
  const esc = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const icon = (name) => `<svg class="i" aria-hidden="true"><use href="#i-${name}"/></svg>`;

  /* Formatting: same rules as the desktop prototype ------------------------ */

  const num = (n, digits = 0) =>
    n.toLocaleString('tr-TR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const bytes = (n) => {
    const mb = n / 1024 ** 2;
    if (mb < 1000) return `${num(mb, mb < 10 ? 1 : 0)} MB`;
    return `${num(mb / 1024, mb < 102400 ? 2 : 0)} GB`;
  };
  const clock = (seconds) => {
    const s = Math.max(0, Math.round(seconds));
    const two = (n) => String(n).padStart(2, '0');
    const rest = `${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}`;
    return s >= 3600 ? `${Math.floor(s / 3600)}:${rest}` : rest;
  };
  const qualityName = (fmt, q) => (kindOf(fmt) === 'video' ? `${q}p` : `${q} kbps`);
  const formatLabel = (fmt) => (fmt === 'webm' ? 'WebM' : fmt.toUpperCase());

  /* Small parts ------------------------------------------------------------ */

  // a: action, id: what it applies to, k: keeps the focus when the action changes
  const button = (a, label, { look = '', id = '', i = '', off = false, k = '' } = {}) =>
    `<button class="btn ${look}" type="button" data-a="${a}"${id !== '' ? ` data-id="${esc(id)}"` : ''}${k ? ` data-k="${k}"` : ''}${off ? ' aria-disabled="true"' : ''}>${i ? icon(i) : ''}<span>${esc(label)}</span></button>`;
  const iconButton = (a, label, i, { id = '', off = false, k = '' } = {}) =>
    `<button class="icon-btn" type="button" data-a="${a}"${id !== '' ? ` data-id="${esc(id)}"` : ''}${k ? ` data-k="${k}"` : ''} aria-label="${esc(label)}" title="${esc(label)}"${off ? ' aria-disabled="true"' : ''}>${icon(i)}</button>`;

  const CONN = {
    connected: ['ok', 'check', 'Bağlı'],
    connecting: ['', 'sync', 'Bağlanıyor'],
    lost: ['bad', 'unlink', 'Bağlantı yok'],
    closed: ['', 'power', 'Uygulama kapalı'],
    mismatch: ['bad', 'alert', 'Sürüm uyumsuz'],
  };
  const conn = (state) => {
    const [tone, i, label] = CONN[state];
    return `<span class="conn ${tone}" data-conn="${state}"><span class="vh">Masaüstü: </span>${icon(i)}${label}</span>`;
  };

  const STATES = {
    preparing: 'Hazırlanıyor', downloading: 'İndiriliyor', processing: 'İşleniyor', waiting: 'Sırada',
    paused: 'Duraklatıldı', done: 'İndirildi', failed: 'Başarısız',
  };
  const jobTag = (job) =>
    job ? `<span class="tag ${job.state === 'done' ? 'ok' : job.state === 'failed' ? 'bad' : ''}">${icon({ done: 'check', failed: 'alert', paused: 'pause' }[job.state] || 'download')}${STATES[job.state]}</span>` : '';

  const thumb = (media, look = '') =>
    `<div class="thumb ${look}"><img src="${media.art}" alt="" draggable="false"><span class="time">${clock(media.sec)}</span></div>`;

  const kind = (media) => (media.max ? 'Video' : 'Ses');
  const topQuality = (media) => {
    const list = ext.formatsOf(media).flatMap((f) => media.formats[f].map((q) => [kindOf(f), q, f]));
    const video = list.filter(([k]) => k === 'video');
    const [, q, f] = (video.length ? video : list).reduce((a, b) => (b[1] > a[1] ? b : a), ['', 0, 'mp4']);
    return q ? qualityName(f, q) : '';
  };

  const blank = (i, title, text, actions = '') =>
    `<div class="blank-state">${icon(i)}<h3 tabindex="-1">${title}</h3><p>${text}</p>${actions ? `<div class="acts">${actions}</div>` : ''}</div>`;

  /* Profile, format and quality -------------------------------------------- */

  // media null: no single media, so every format and quality is offered as a wish.
  const choiceParts = (id, media, bestName = 'En iyi mevcut') => {
    const choice = ext.choiceOf(id);
    const r = media ? ext.resolve(media, choice) : { ...choice, best: choice.q === 'best' };
    const list = media ? media.formats[r.fmt] : QUALITIES[kindOf(r.fmt)];
    const best = media ? `${bestName} (${qualityName(r.fmt, list[0])})` : bestName;
    const options = [`<option value="best"${r.best ? ' selected' : ''}>${best}</option>`,
      ...list.map((q) => `<option value="${q}"${!r.best && q === r.q ? ' selected' : ''}>${qualityName(r.fmt, q)}</option>`)].join('');
    return { choice, r, options };
  };
  const select = (name, id, label, options, hidden) =>
    `<label class="pick">${hidden ? '' : `<span>${label}</span>`}<span class="select"><select data-c="${name}" data-id="${id}"${hidden ? ` aria-label="${label}"` : ''}>${options}</select>${icon('chevron')}</span></label>`;

  const hint = (media, choice, r) => {
    if (kindOf(r.fmt) !== kindOf(choice.fmt)) return `Bu kayıtta görüntü yok. ${formatLabel(r.fmt)} seçildi.`;
    if (r.fmt !== choice.fmt) return `${formatLabel(choice.fmt)} bu medyada yok. ${formatLabel(r.fmt)} seçildi.`;
    if (choice.q !== 'best' && r.q < choice.q) return `Bu medyada en yüksek kalite ${qualityName(r.fmt, r.q)}.`;
    if (choice.q !== 'best' && r.q > choice.q) return `Bu medyada en düşük kalite ${qualityName(r.fmt, r.q)}.`;
    if (kindOf(r.fmt) === 'video' && r.q === media.formats[r.fmt][0]) {
      const higher = ext.formatsOf(media).find((f) => kindOf(f) === 'video' && media.formats[f][0] > r.q);
      if (higher) return `${qualityName(higher, media.formats[higher][0])} yalnızca ${formatLabel(higher)} biçiminde var.`;
    }
    return '';
  };

  const profiles = (uid, id) => {
    const { profile } = ext.choiceOf(id);
    return `<fieldset class="chips"><legend>Profil</legend><div>${Object.entries(PROFILES)
      .map(([key, p]) => `<label><input type="radio" name="${uid}-${id}-profile" data-c="profile" data-id="${id}" value="${key}"${key === profile ? ' checked' : ''}><span>${p.name}</span></label>`)
      .join('')}</div></fieldset>`;
  };
  const choice = (uid, id, media) => {
    const { choice: wish, r, options } = choiceParts(id, media);
    const has = media ? ext.formatsOf(media) : FORMATS;
    const formats = FORMATS.map((f) =>
      `<label><input type="radio" name="${uid}-${id}-fmt" data-c="fmt" data-id="${id}" value="${f}"${f === r.fmt ? ' checked' : ''}${has.includes(f) ? '' : ' disabled'}><span>${formatLabel(f)}</span></label>`).join('');
    const text = media ? hint(media, wish, r) : '';
    return `${profiles(uid, id)}
      <fieldset><legend>Biçim</legend><div class="seg wide">${formats}</div></fieldset>
      ${select('q', id, 'Kalite', options)}
      ${text ? `<p class="tip">${text}</p>` : ''}`;
  };
  // Two lists only, for the small menu on the video.
  const choiceSmall = (id, media) => {
    const { r, options } = choiceParts(id, media, 'En iyi');
    const formats = ext.formatsOf(media).map((f) => `<option value="${f}"${f === r.fmt ? ' selected' : ''}>${formatLabel(f)}</option>`).join('');
    return `<div class="pair">${select('fmt', id, 'Biçim', formats, true)}${select('q', id, 'Kalite', options, true)}</div>`;
  };

  const sizeText = (media, r) => {
    const size = ext.sizeOf(media, r);
    return size === null ? 'Boyut bilinmiyor' : `~${bytes(size)}`;
  };

  /* Queue rows --------------------------------------------------------------- */

  // Numbers that change every half second are filled in by paintLive.
  const left = (job) => (job.speed > 0 ? `${clock((job.size - job.got) / job.speed)} kaldı` : '');
  const facts = (job, online) => {
    if (job.state === 'done') return bytes(job.size);
    if (job.state === 'waiting') return job.unknown ? 'Boyut bilinmiyor' : `~${bytes(job.size)}`;
    if (job.state !== 'downloading') return job.unknown && job.got ? `${bytes(job.got)} indi` : '';
    if (!online) return job.unknown ? `${bytes(job.got)} indi` : '';
    const speed = job.speed ? `${num(job.speed / 1024 ** 2, 1)} MB/s` : '';
    return [job.unknown ? `${bytes(job.got)} indi` : '', speed, job.unknown ? '' : left(job)].filter(Boolean).join(' · ');
  };
  const percent = (job) => Math.floor((job.got / job.size) * 100);
  const known = (job) => !job.unknown && ['downloading', 'paused', 'failed'].includes(job.state);

  const row = (job, online, controls = true) => {
    const { id, state } = job;
    const off = !online;
    const k = `job${id}`;
    const busy = state === 'preparing' || state === 'processing' || (job.unknown && state === 'downloading');
    const acts = [];
    if (state === 'downloading') acts.push(iconButton('pause', `Duraklat: ${job.title}`, 'pause', { id, off, k }));
    if (state === 'paused') acts.push(iconButton('resume', `Sürdür: ${job.title}`, 'play', { id, off, k }));
    if (state === 'failed') acts.push(iconButton('retry', `Yeniden dene: ${job.title}`, 'retry', { id, off, k }));
    if (state === 'done') acts.push(iconButton('folder', `Masaüstünde göster: ${job.title}`, 'folder', { id, off }));
    else acts.push(iconButton('cancel', `${state === 'failed' ? 'Listeden kaldır' : 'İptal et'}: ${job.title}`, 'x', { id, off }));
    return `<li class="job ${state}" data-job="${id}">
      ${thumb(job)}
      <div class="job-main">
        <div class="job-top"><b title="${esc(job.title)}">${esc(job.title)}</b><span class="pct mono"></span></div>
        <p class="job-meta">${ext.formatName(job)} · ${STATES[state]}</p>
        ${state === 'waiting' || state === 'done' ? '' : `<div class="track${busy && online ? ' busy' : ''}" role="progressbar" aria-label="${esc(job.title)}" aria-valuemin="0" aria-valuemax="100"${job.unknown ? ' aria-valuetext="Boyut bilinmiyor"' : ''}><i></i></div>`}
        ${state === 'failed' ? `<p class="job-why">${icon('alert')}<span>Ağ bağlantısı kesildi. Yeniden deneyince kaldığı yerden sürer.</span></p>` : ''}
        <div class="job-end"><span class="facts mono"></span>${controls ? `<span class="acts">${acts.join('')}</span>` : ''}</div>
      </div></li>`;
  };
  // A request that the desktop has not confirmed yet.
  const waitState = (entry) =>
    entry.state === 'failed' ? 'Aktarılamadı' : ext.conn === 'connecting' ? 'Bağlanınca gönderilecek' : 'Bağlantı bekliyor';
  const waitTag = (entry) => `<span class="tag ${entry.state === 'failed' ? 'bad' : ''}">${icon(entry.state === 'failed' ? 'alert' : 'sync')}${entry.state === 'failed' ? 'Aktarılamadı' : 'Bekliyor'}</span>`;
  const waitRow = (entry) => {
    const { id, job, state } = entry;
    return `<li class="job" data-request="${id}">${thumb(job)}
      <div class="job-main">
        <div class="job-top"><b title="${esc(job.title)}">${esc(job.title)}</b></div>
        <p class="job-meta">${ext.formatName(job)} · ${waitState(entry)}</p>
        <div class="job-end"><span class="facts mono">${job.unknown ? 'Boyut bilinmiyor' : `~${bytes(job.size)}`}</span><span class="acts">${state === 'failed' ? iconButton('resend', `Yeniden gönder: ${job.title}`, 'retry', { id }) : ''}${iconButton('unsend', `İsteği iptal et: ${job.title}`, 'x', { id })}</span></div>
      </div></li>`;
  };
  const put = (el, text) => el && el.textContent !== text && (el.textContent = text);
  const paintLive = (root, jobs, online) => {
    for (const el of root.querySelectorAll('[data-job]')) {
      const job = jobs.find((j) => j.id === Number(el.dataset.job));
      if (!job) continue;
      put(el.querySelector('.facts'), facts(job, online));
      put(el.querySelector('.pct'), known(job) ? `%${percent(job)}` : '');
      const track = el.querySelector('.track');
      if (!track || track.classList.contains('busy')) continue;
      track.firstElementChild.style.width = job.unknown ? '0' : `${(job.got / job.size) * 100}%`;
      if (!job.unknown) track.setAttribute('aria-valuenow', percent(job));
    }
  };

  /* Questions and messages ----------------------------------------------------- */

  const askButtons = (ask, look = '') => {
    const some = ask.kind === 'again' && ask.wants.length > 1;
    return [
      button('answer', ask.kind === 'confirm' ? 'İndir' : some ? 'Tümünü indir' : 'Yine de indir', { id: 'all', look: some && ask.fresh.length ? look : `${look} primary` }),
      some && ask.fresh.length ? button('answer', 'Yalnızca yenileri indir', { id: 'fresh', look: `${look} primary` }) : '',
      button('answer', 'Vazgeç', { id: 'no', look }),
    ].join('');
  };

  /* Updates one region only if its HTML changed, and keeps the focus in it. */
  const keyOf = (el) => el.dataset.k || [el.dataset.a, el.dataset.o, el.dataset.c, el.dataset.id, el.type === 'radio' ? el.value : ''].join('|');
  // The second click of a double click belongs to the control of the first one.
  // If another control has taken its place in between, the click is ignored.
  let clicked = '';
  const strayClick = (e, el) => {
    const key = keyOf(el);
    if (e.detail > 1 && key !== clicked) return true;
    clicked = key;
    return false;
  };
  const patch = (region, html) => {
    if (region.lastHtml === html) return false;
    const active = region.contains(document.activeElement) ? keyOf(document.activeElement) : null;
    region.innerHTML = region.lastHtml = html;
    if (active) [...region.querySelectorAll('button, input, select')].find((el) => keyOf(el) === active)?.focus();
    return true;
  };

  return {
    data, esc, icon, num, bytes, clock, formatLabel, qualityName, button, iconButton, conn, CONN, STATES, jobTag, thumb,
    kind, topQuality, blank, profiles, choice, choiceSmall, sizeText, row, waitRow, waitTag, waitState, paintLive, percent, askButtons, patch, strayClick,
  };
};
