/* Templates shared by the popup, the button on the video and the component
   library. They return HTML and never change state. */
window.createExtensionUi = (ext) => {
  const { data, PROFILES, FORMATS, QUALITIES, kindOf } = ext;
  const i18n = window.VYWO_I18N;
  const { t: T, html: H, escape: esc, bytes } = i18n; // H is T for HTML templates
  const say = (message) => esc(i18n.say(message)); // HTML
  const icon = (name) => `<svg class="i" aria-hidden="true"><use href="#i-${name}"/></svg>`;

  /* Formatting: same rules as the desktop prototype ------------------------ */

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
  const button = (a, label, { look = '', id = '', i = '', off = false, k = '', title = '' } = {}) =>
    `<button class="btn ${look}" type="button" data-a="${a}"${title ? ` title="${esc(title)}"` : ''}${id !== '' ? ` data-id="${esc(id)}"` : ''}${k ? ` data-k="${k}"` : ''}${off ? ' aria-disabled="true"' : ''}>${i ? icon(i) : ''}<span>${esc(label)}</span></button>`;
  const iconButton = (a, label, i, { id = '', off = false, k = '' } = {}) =>
    `<button class="icon-btn" type="button" data-a="${a}"${id !== '' ? ` data-id="${esc(id)}"` : ''}${k ? ` data-k="${k}"` : ''} aria-label="${esc(label)}" title="${esc(label)}"${off ? ' aria-disabled="true"' : ''}>${icon(i)}</button>`;

  const CONN = {
    connected: ['ok', 'check', 'connected'],
    connecting: ['', 'sync', 'connecting'],
    lost: ['bad', 'unlink', 'disconnected'],
    closed: ['', 'power', 'closed'],
    mismatch: ['bad', 'alert', 'mismatch'],
  };
  const conn = (state) => {
    const [tone, i, name] = CONN[state];
    return `<span class="conn ${tone}" data-conn="${state}"><span class="vh">${H('connection.prefix')} </span>${icon(i)}${H(`connection.${name}`)}</span>`;
  };

  const stateName = (job) => T(`state.${job.state}`);
  const jobTag = (job) =>
    job ? `<span class="tag ${job.state === 'done' ? 'ok' : job.state === 'failed' ? 'bad' : ''}">${icon({ done: 'check', failed: 'alert', paused: 'pause' }[job.state] || 'download')}${esc(stateName(job))}</span>` : '';

  const thumb = (media, look = '') =>
    `<div class="thumb ${look}"><img src="${media.art}" alt="" draggable="false"><span class="time">${clock(media.sec)}</span></div>`;

  const kind = (media) => (T(media.max ? 'media.kindVideo' : 'media.kindAudio'));
  const topQuality = (media) => {
    const list = ext.formatsOf(media).flatMap((f) => media.formats[f].map((q) => [kindOf(f), q, f]));
    const video = list.filter(([k]) => k === 'video');
    const [, q, f] = (video.length ? video : list).reduce((a, b) => (b[1] > a[1] ? b : a), ['', 0, 'mp4']);
    return q ? qualityName(f, q) : '';
  };

  // title and text: HTML
  const blank = (i, title, text, actions = '') =>
    `<div class="blank-state">${icon(i)}<h3 tabindex="-1">${title}</h3><p>${text}</p>${actions ? `<div class="acts">${actions}</div>` : ''}</div>`;

  /* Profile, format and quality -------------------------------------------- */

  // media null: no single media, so every format and quality is offered as a wish.
  const choiceParts = (id, media, bestName = 'quality.best') => {
    const choice = ext.choiceOf(id);
    const r = media ? ext.resolve(media, choice) : { ...choice, best: choice.q === 'best' };
    const list = media ? media.formats[r.fmt] : QUALITIES[kindOf(r.fmt)];
    const best = media ? H('quality.withValue', { name: T(bestName), value: qualityName(r.fmt, list[0]) }) : H(bestName);
    const options = [`<option value="best"${r.best ? ' selected' : ''}>${best}</option>`,
      ...list.map((q) => `<option value="${q}"${!r.best && q === r.q ? ' selected' : ''}>${qualityName(r.fmt, q)}</option>`)].join('');
    return { choice, r, options };
  };
  const select = (name, id, label, options, hidden) =>
    `<label class="pick">${hidden ? '' : `<span>${label}</span>`}<span class="select"><select data-c="${name}" data-id="${id}"${hidden ? ` aria-label="${label}"` : ''}>${options}</select>${icon('chevron')}</span></label>`;

  const hint = (media, choice, r) => {
    if (kindOf(r.fmt) !== kindOf(choice.fmt)) return T('hint.noVideo', { format: formatLabel(r.fmt) });
    if (r.fmt !== choice.fmt) return T('hint.noFormat', { wanted: formatLabel(choice.fmt), format: formatLabel(r.fmt) });
    if (choice.q !== 'best' && r.q < choice.q) return T('hint.highest', { quality: qualityName(r.fmt, r.q) });
    if (choice.q !== 'best' && r.q > choice.q) return T('hint.lowest', { quality: qualityName(r.fmt, r.q) });
    if (kindOf(r.fmt) === 'video' && r.q === media.formats[r.fmt][0]) {
      const higher = ext.formatsOf(media).find((f) => kindOf(f) === 'video' && media.formats[f][0] > r.q);
      if (higher) return T('hint.onlyIn', { quality: qualityName(higher, media.formats[higher][0]), format: formatLabel(higher) });
    }
    return '';
  };

  const profiles = (uid, id) => {
    const { profile } = ext.choiceOf(id);
    return `<fieldset class="chips"><legend>${H('profile.label')}</legend><div>${Object.keys(PROFILES)
      .map((key) => `<label><input type="radio" name="${uid}-${id}-profile" data-c="profile" data-id="${id}" value="${key}"${key === profile ? ' checked' : ''}><span>${H(`profile.${key}`)}</span></label>`)
      .join('')}</div></fieldset>`;
  };
  const choice = (uid, id, media) => {
    const { choice: wish, r, options } = choiceParts(id, media);
    const has = media ? ext.formatsOf(media) : FORMATS;
    const formats = FORMATS.map((f) =>
      `<label><input type="radio" name="${uid}-${id}-fmt" data-c="fmt" data-id="${id}" value="${f}"${f === r.fmt ? ' checked' : ''}${has.includes(f) ? '' : ' disabled'}><span>${formatLabel(f)}</span></label>`).join('');
    const text = media ? hint(media, wish, r) : '';
    return `${profiles(uid, id)}
      <fieldset><legend>${H('format.label')}</legend><div class="seg wide">${formats}</div></fieldset>
      ${select('q', id, H('quality.label'), options)}
      ${text ? `<p class="tip">${esc(text)}</p>` : ''}`;
  };
  // Two lists only, for the small menu on the video.
  const choiceSmall = (id, media) => {
    const { r, options } = choiceParts(id, media, 'quality.bestShort');
    const formats = ext.formatsOf(media).map((f) => `<option value="${f}"${f === r.fmt ? ' selected' : ''}>${formatLabel(f)}</option>`).join('');
    return `<div class="pair">${select('fmt', id, H('format.label'), formats, true)}${select('q', id, H('quality.label'), options, true)}</div>`;
  };

  const sizeText = (media, r) => {
    const size = ext.sizeOf(media, r);
    return size === null ? T('media.sizeUnknown') : `~${bytes(size)}`;
  };

  /* Queue rows --------------------------------------------------------------- */

  // Numbers that change every half second are filled in by paintLive.
  const left = (job) => (job.speed > 0 ? T('job.timeLeft', { time: clock((job.size - job.got) / job.speed) }) : '');
  const facts = (job, online) => {
    if (job.state === 'done') return bytes(job.size);
    if (job.state === 'waiting') return job.unknown ? T('media.sizeUnknown') : `~${bytes(job.size)}`;
    if (job.state !== 'downloading') return job.unknown && job.got ? T('media.received', { size: bytes(job.got) }) : '';
    if (!online) return job.unknown ? T('media.received', { size: bytes(job.got) }) : '';
    const speed = job.speed ? i18n.speed(job.speed) : '';
    return [job.unknown ? T('media.received', { size: bytes(job.got) }) : '', speed, job.unknown ? '' : left(job)].filter(Boolean).join(' · ');
  };
  const percent = (job) => Math.floor((job.got / job.size) * 100);
  const known = (job) => !job.unknown && ['downloading', 'paused', 'failed'].includes(job.state);

  const row = (job, online, controls = true) => {
    const { id, state } = job;
    const off = !online;
    const k = `job${id}`;
    const busy = state === 'preparing' || state === 'processing' || (job.unknown && state === 'downloading');
    const acts = [];
    const to = (key) => `${T(key)}: ${i18n.say(job.title)}`;
    if (state === 'downloading') acts.push(iconButton('pause', to('download.pause'), 'pause', { id, off, k }));
    if (state === 'paused') acts.push(iconButton('resume', to('download.resume'), 'play', { id, off, k }));
    if (state === 'failed') acts.push(iconButton('retry', to('common.retry'), 'retry', { id, off, k }));
    if (state === 'done') acts.push(iconButton('folder', to('jobs.showInDesktop'), 'folder', { id, off }));
    else acts.push(iconButton('cancel', to(state === 'failed' ? 'job.drop' : 'download.cancel'), 'x', { id, off }));
    return `<li class="job ${state}" data-job="${id}">
      ${thumb(job)}
      <div class="job-main">
        <div class="job-top"><b title="${say(job.title)}">${say(job.title)}</b><span class="pct mono"></span></div>
        <p class="job-meta">${ext.formatName(job)} · ${esc(stateName(job))}</p>
        ${state === 'waiting' || state === 'done' ? '' : `<div class="track${busy && online ? ' busy' : ''}" role="progressbar" aria-label="${say(job.title)}" aria-valuemin="0" aria-valuemax="100"${job.unknown ? ` aria-valuetext="${H('media.sizeUnknown')}"` : ''}><i></i></div>`}
        ${state === 'failed' ? `<p class="job-why">${icon('alert')}<span>${H('jobs.networkText')}</span></p>` : ''}
        <div class="job-end"><span class="facts mono"></span>${controls ? `<span class="acts">${acts.join('')}</span>` : ''}</div>
      </div></li>`;
  };
  // A request that the desktop has not confirmed yet.
  const waitState = (entry) =>
    T(entry.state === 'failed' ? 'outbox.stateFailed' : ext.conn === 'connecting' ? 'outbox.stateConnecting' : 'outbox.stateOffline');
  const waitName = (entry) => T(entry.state === 'failed' ? 'outbox.stateFailed' : 'outbox.stateWaiting'); // short
  const waitTag = (entry) => `<span class="tag ${entry.state === 'failed' ? 'bad' : ''}">${icon(entry.state === 'failed' ? 'alert' : 'sync')}${esc(waitName(entry))}</span>`;
  const waitRow = (entry) => {
    const { id, job, state } = entry;
    return `<li class="job" data-request="${id}">${thumb(job)}
      <div class="job-main">
        <div class="job-top"><b title="${say(job.title)}">${say(job.title)}</b></div>
        <p class="job-meta">${ext.formatName(job)} · ${esc(waitState(entry))}</p>
        <div class="job-end"><span class="facts mono">${job.unknown ? H('media.sizeUnknown') : `~${bytes(job.size)}`}</span><span class="acts">${state === 'failed' ? iconButton('resend', `${T('outbox.resend')}: ${i18n.say(job.title)}`, 'retry', { id }) : ''}${iconButton('unsend', `${T('outbox.cancelOne')}: ${i18n.say(job.title)}`, 'x', { id })}</span></div>
      </div></li>`;
  };
  const put = (el, text) => el && el.textContent !== text && (el.textContent = text);
  const paintLive = (root, jobs, online) => {
    for (const el of root.querySelectorAll('[data-job]')) {
      const job = jobs.find((j) => j.id === Number(el.dataset.job));
      if (!job) continue;
      put(el.querySelector('.facts'), facts(job, online));
      put(el.querySelector('.pct'), known(job) ? i18n.percent(percent(job) / 100) : '');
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
      button('answer', T(ask.kind === 'confirm' ? 'ask.download' : some ? 'ask.downloadAll' : 'ask.downloadAnyway'), { id: 'all', look: some && ask.fresh.length ? look : `${look} primary` }),
      some && ask.fresh.length ? button('answer', T('ask.onlyNew'), { id: 'fresh', look: `${look} primary` }) : '',
      button('answer', T('common.cancel'), { id: 'no', look }),
    ].join('');
  };

  /* Updates one region only if its HTML changed, and keeps the focus in it. */
  const keyOf = (el) => el.dataset.k || [el.tagName, el.dataset.a, el.dataset.o, el.dataset.c, el.dataset.id, el.type === 'radio' ? el.value : ''].join('|');
  // The second click of a double click belongs to the control of the first one.
  // If another control has taken its place in between, the click is ignored.
  let clicked = '';
  const strayClick = (e, el) => {
    const key = keyOf(el);
    if (e.detail > 1 && key !== clicked) return true;
    clicked = key;
    return false;
  };
  const STOPS = 'button, input, select, summary, [tabindex]'; // everything that can have the focus
  const patch = (region, html) => {
    if (region.lastHtml === html) return false;
    // Two buttons can do the same thing, so the place among equals counts too.
    const equals = (key) => [...region.querySelectorAll(STOPS)].filter((el) => keyOf(el) === key);
    const active = region.contains(document.activeElement) ? keyOf(document.activeElement) : null;
    const nth = active ? equals(active).indexOf(document.activeElement) : 0;
    region.innerHTML = region.lastHtml = html;
    if (active) (equals(active)[nth] || equals(active)[0])?.focus();
    return true;
  };

  return {
    data, i18n, T, H, esc, say, icon, bytes, clock, formatLabel, qualityName, button, iconButton, conn, CONN, stateName, jobTag, thumb,
    kind, topQuality, blank, profiles, choice, choiceSmall, select, sizeText, row, waitRow, waitTag, waitName, waitState, paintLive, percent, askButtons, patch, strayClick,
  };
};
