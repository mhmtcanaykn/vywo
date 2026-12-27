/* Shared state of the browser extension prototype.
   The popup, the button on the video and the simulated desktop all read this one
   object, so a step taken in one of them shows in the others. The queue itself is
   the desktop prototype's engine (Desktop_App/engine.js), used without changes.
   What the real extension has to replace: docs/BROWSER_EXTENSION_DESIGN.md. */
window.createExtension = ({ samples, data, createEngine, storage }) => {
  // State holds messages, not text: { key, params }. The interface puts them into
  // the current language while drawing. Texts: Locales.
  const msg = (key, params) => ({ key, params });

  /* Formats, qualities and profiles --------------------------------------- */

  const FORMATS = ['mp4', 'webm', 'mp3', 'm4a'];
  const QUALITIES = { video: [2160, 1440, 1080, 720, 480, 360], audio: [320, 256, 192, 128] };
  const PROFILES = {
    balanced: { fmt: 'mp4', q: 1080 },
    best: { fmt: 'mp4', q: 'best' },
    audio: { fmt: 'mp3', q: 'best' },
    saver: { fmt: 'mp4', q: 480 },
    custom: {},
  };
  const WEBM_RATIO = 0.76; // sample WebM files are this much smaller than MP4
  const kindOf = (fmt) => (fmt === 'mp4' || fmt === 'webm' ? 'video' : 'audio');
  const formatsOf = (media) => FORMATS.filter((f) => media.formats[f]?.length);

  // The one rule that turns a wish into something this media really has.
  const resolve = (media, { fmt, q }) => {
    const has = formatsOf(media);
    if (!has.length) return null;
    const use = has.includes(fmt) ? fmt : has.find((f) => kindOf(f) === kindOf(fmt)) || has[0];
    const list = media.formats[use];
    const best = q === 'best' || kindOf(use) !== kindOf(fmt);
    return { fmt: use, q: best ? list[0] : list.find((x) => x <= q) ?? list.at(-1), best };
  };

  /* Preferences ------------------------------------------------------------ */

  const KEY = 'vywo-extension';
  const DEFAULTS = {
    language: 'en', theme: 'system', overlay: true, corner: 'tr', profile: 'best', fmt: 'mp4', q: 'best',
    quick: true, warn: true, auto: true, sites: [],
  };
  const VALID = {
    language: (v) => typeof v === 'string', // unknown ones are handled by Locales/i18n.js
    theme: (v) => ['system', 'light', 'dark'].includes(v),
    corner: (v) => ['tl', 'tr', 'bl', 'br'].includes(v),
    profile: (v) => Object.hasOwn(PROFILES, v),
    fmt: (v) => FORMATS.includes(v),
    q: (v) => v === 'best' || [...QUALITIES.video, ...QUALITIES.audio].includes(v),
    sites: (v) => Array.isArray(v) && v.every((s) => typeof s === 'string'),
  };
  const readPrefs = () => {
    const prefs = { ...DEFAULTS, sites: [] };
    try {
      const saved = JSON.parse(storage.getItem(KEY)) || {};
      for (const name in DEFAULTS) {
        const ok = VALID[name] || ((v) => typeof v === 'boolean');
        if (Object.hasOwn(saved, name) && ok(saved[name])) prefs[name] = saved[name];
      }
    } catch {}
    // A format and a quality saved on their own must still fit together.
    if (prefs.q !== 'best' && !QUALITIES[kindOf(prefs.fmt)].includes(prefs.q)) prefs.q = 'best';
    const preset = PROFILES[prefs.profile];
    if (preset.fmt) Object.assign(prefs, { fmt: preset.fmt, q: preset.q });
    return prefs;
  };

  /* State ------------------------------------------------------------------ */

  const engine = createEngine(samples, { parallel: 2, rate: 0, cookies: '' });
  const ext = {
    engine, data, FORMATS, QUALITIES, PROFILES, kindOf, formatsOf, resolve,
    prefs: readPrefs(),
    page: null, // { name, site, state, items, hidden }
    picks: {}, // choices made for one media, or for the list as "bulk"
    selected: new Set(),
    conn: 'connected', // connected, connecting, lost, closed, mismatch
    // The truth on the desktop side. intake: whether it takes new requests.
    world: { app: true, bridge: true, protocol: true, intake: true },
    desktop: { screen: 'home', media: null, log: [] },
    popup: { tab: 'media', settings: false, detail: null, fullTitle: false, note: null, ask: null },
    overlay: { mode: 'idle', ask: null, text: null }, // idle, menu, ask, ok, error
    player: { playing: false, at: 0, full: false },
  };

  const listeners = { change: [], tick: [], say: [] };
  const emit = (name, payload) => listeners[name].forEach((fn) => fn(payload));
  ext.on = (name, fn) => {
    listeners[name].push(fn);
    return () => listeners[name].splice(listeners[name].indexOf(fn), 1);
  };
  const changed = () => emit('change');
  const say = (message) => emit('say', message);
  ext.changed = changed;

  // One named timer per purpose: starting it again replaces the earlier one.
  const timers = {};
  const stop = (name) => {
    clearTimeout(timers[name]);
    delete timers[name];
  };
  const after = (name, ms, fn) => {
    stop(name);
    timers[name] = setTimeout(() => {
      delete timers[name];
      fn();
    }, ms / engine.speedup);
  };
  ext.timers = timers;

  const note = (tone, text, actions = []) => {
    ext.popup.note = text ? { tone, text, actions } : null;
    if (text) say(text);
  };
  const logged = (key, params) => {
    ext.desktop.log.unshift({ at: new Date(), key, params });
    ext.desktop.log.length = Math.min(ext.desktop.log.length, 30);
  };

  /* Preferences and choices ------------------------------------------------ */

  const save = () => {
    try {
      storage.setItem(KEY, JSON.stringify(ext.prefs));
    } catch {}
  };
  ext.setPref = (patch) => {
    Object.assign(ext.prefs, patch);
    if ('overlay' in patch) ext.overlayOff = false;
    save();
    changed();
  };
  ext.resetPrefs = () => {
    ext.overlayOff = false;
    ext.prefs = { ...DEFAULTS, language: ext.prefs.language, sites: [] }; // the user must still be able to read this
    ext.picks = {};
    save();
    note('ok', msg('prefs.resetDone'));
    changed();
  };
  ext.toggleSite = (site) => {
    const { sites } = ext.prefs;
    ext.overlay.mode = 'idle';
    ext.setPref({ sites: sites.includes(site) ? sites.filter((s) => s !== site) : [...sites, site] });
    say(msg(ext.prefs.sites.includes(site) ? 'prefs.siteOff' : 'prefs.siteOn', { site }));
  };
  ext.overlayOn = () => ext.prefs.overlay && !ext.overlayOff;
  ext.overlayShown = () =>
    ext.overlayOn() && !ext.prefs.sites.includes(ext.page.site) && ext.page.state === 'found' && !ext.player.full;

  const many = () => ext.page.items.length > 1;
  ext.many = many;
  ext.choiceOf = (id) => {
    const { profile, fmt, q } = ext.prefs;
    return ext.picks[id] || (id !== 'prefs' && many() && ext.picks.bulk) || { profile, fmt, q };
  };
  // A profile sets the format and quality. Changing either one makes it a custom profile.
  ext.choose = (id, patch) => {
    const old = ext.choiceOf(id);
    let next;
    if (patch.profile) {
      const { fmt = old.fmt, q = old.q } = PROFILES[patch.profile];
      next = { profile: patch.profile, fmt, q };
    } else {
      next = { ...old, ...patch, profile: 'custom' };
      if (patch.fmt && kindOf(patch.fmt) !== kindOf(old.fmt)) next.q = 'best';
    }
    if (id === 'prefs') return ext.setPref(next);
    // A new choice for the whole list replaces the ones made for single items.
    if (id === 'bulk') ext.picks = {};
    ext.picks[id] = next;
    changed();
  };
  ext.plan = (key) => resolve(data.media[key], ext.choiceOf(key));
  const rawSize = (media, r) =>
    Math.round(engine.sizeOf(media.sec, kindOf(r.fmt) === 'video' ? 'mp4' : 'mp3', r.q) * (r.fmt === 'webm' ? WEBM_RATIO : 1));
  ext.sizeOf = (media, r) => (media.unknown ? null : rawSize(media, r)); // null: not known, never guessed

  /* Page and selection ----------------------------------------------------- */

  const openPage = (name) => {
    const page = data.pages[name];
    const items = [...new Set(page.items)];
    ext.page = { ...page, name, items, hidden: page.items.length - items.length };
    ext.picks = {};
    ext.selected.clear();
    ext.player.at = 0;
    ext.pausePlayer();
  };
  ext.allowed = () => ext.page.items.filter((key) => !data.media[key].block);
  ext.mediaCount = () => (ext.page.state === 'found' ? ext.page.items.length : 0);

  ext.scan = () => {
    const { page } = ext;
    if (timers.scan) return;
    // Scanning again after signing in finds the media.
    if (page.state !== 'scanning') page.next = page.state === 'login' ? 'found' : page.state;
    page.state = 'scanning';
    ext.paused = null;
    ext.popup.detail = ext.popup.ask = null;
    ext.overlay.mode = 'idle';
    note();
    say(msg('media.scanSpoken'));
    after('scan', 1400, () => {
      page.state = page.next;
      const count = ext.mediaCount();
      say(count ? msg('media.found', { count }) : msg('media.foundNone'));
      changed();
    });
    changed();
  };
  ext.select = (key, on) => {
    ext.selected[on ? 'add' : 'delete'](key);
    changed();
  };
  ext.selectAll = (on) => {
    ext.selected = new Set(on ? ext.allowed() : []);
    changed();
  };

  /* Queue ------------------------------------------------------------------ */

  const OPEN = ['waiting', 'preparing', 'downloading', 'paused', 'processing'];
  ext.OPEN = OPEN;
  let snapshot = null; // what the extension last heard, while there is no connection
  ext.jobs = () => snapshot || engine.jobs;
  ext.jobOf = (key) => {
    const list = ext.jobs().filter((j) => j.key === key);
    return list.find((j) => OPEN.includes(j.state)) || list.at(-1);
  };
  const jobFrom = (media, r) => ({
    key: media.key, title: media.title, by: media.by, art: media.art, sec: media.sec,
    fmt: r.fmt, q: r.q, size: rawSize(media, r), unknown: Boolean(media.unknown),
  });

  const RESULT = {
    popup: (tone, text, actions) => note(tone, text, actions),
    overlay: (tone, text) => {
      ext.overlay = { mode: tone === 'bad' ? 'error' : 'ok', ask: null, text };
      say(text);
      if (tone !== 'bad') after('overlay', 2600, () => {
        ext.overlay.mode = 'idle';
        changed();
      });
    },
  };

  const OFFLINE = {
    lost: msg('connection.failedLost'),
    closed: msg('connection.failedClosed'),
    mismatch: msg('connection.failedMismatch'),
  };
  /* Outbox: every request passes through this list, in the order it was made.
     An entry keeps the choice as it was then. It leaves the list only when the
     desktop has confirmed it or the user cancels it. Closing a message, a menu or
     a screen never touches it. It lives as long as the page does. */
  ext.outbox = []; // { id, from, profile, state: waiting or failed, job }
  let requestId = 0;
  ext.pending = () => ext.outbox[0] || null;
  ext.waitingFor = (key) => ext.outbox.filter((e) => e.job.key === key);
  ext.openCount = () => ext.jobs().filter((j) => OPEN.includes(j.state)).length + ext.outbox.length;
  const matches = (job, { media, r }) => job.key === media.key && job.fmt === r.fmt && job.q === r.q;
  const waitText = () => {
    const count = ext.outbox.length;
    if (ext.conn === 'connecting') return msg('outbox.sendWhenConnected', { count });
    return [OFFLINE[ext.conn], msg('outbox.sendLater', { count })];
  };
  const showHeld = (from, ids) => {
    const waits = ext.conn === 'connecting';
    if (from === 'overlay') {
      stop('overlay');
      RESULT.overlay('bad', waits ? msg('connection.connectingShort') : OFFLINE[ext.conn]);
    } else {
      note(waits ? 'info' : 'bad', waitText(), ['drop']);
      ext.popup.note.ids = ids;
    }
  };

  // The simulated desktop. Answers with what happened to each request it took.
  const transfer = (entries) => {
    const taken = new Map();
    if (!ext.world.intake) return taken;
    const added = [];
    for (const { id, job } of entries) {
      const exact = engine.jobs.filter((j) => j.key === job.key && j.fmt === job.fmt && j.q === job.q);
      const broken = exact.find((j) => j.state === 'failed');
      if (exact.some((j) => OPEN.includes(j.state))) taken.set(id, 'known');
      else if (broken) {
        engine.retry(broken.id);
        taken.set(id, 'retried');
      } else added.push({ ...job, request: id });
    }
    if (added.length) engine.addAll(added);
    for (const j of added) {
      if (!engine.jobs.some((x) => x.request === j.request)) continue;
      taken.set(j.request, 'added');
      logged('desk.logAdded', { title: j.title, format: ext.formatName(j) });
    }
    return taken;
  };
  // Sends what waits, first in, first out. Only a confirmed entry leaves the list.
  const deliver = () => {
    const batch = ext.outbox.filter((e) => e.state === 'waiting');
    const taken = transfer(batch);
    const sum = { added: 0, retried: 0, known: 0, failed: 0 };
    for (const entry of batch) {
      const how = taken.get(entry.id) || 'failed';
      sum[how] += 1;
      if (how === 'failed') entry.state = 'failed';
    }
    ext.outbox = ext.outbox.filter((e) => !taken.has(e.id));
    return { ...sum, sent: sum.added + sum.retried };
  };
  const REFUSED = msg('outbox.refused'); // the button on the video has room for one word
  const failText = (count) => msg('outbox.failed', { count });

  // The only way to give up a waiting request. which: one id, a list, or nothing for all.
  ext.drop = (which, from = 'popup') => {
    const ids = which === undefined ? null : [which].flat();
    const gone = ext.outbox.filter((e) => !ids || ids.includes(e.id));
    ext.outbox = ext.outbox.filter((e) => !gone.includes(e));
    if (ext.overlay.mode === 'error') ext.overlay = { mode: 'idle', ask: null, text: null };
    const text = !gone.length ? null : gone.length > 1 ? msg('outbox.cancelledMany', { count: gone.length }) : msg('outbox.cancelledOne', { title: gone[0].job.title });
    if (from === 'popup') note('info', text);
    else {
      ext.popup.note = null; // it may still offer to cancel what is gone
      if (text) say(text);
    }
    changed();
  };
  ext.resend = (which, from = 'popup') => {
    const ids = [which].flat();
    const entries = ext.outbox.filter((e) => ids.includes(e.id));
    if (!entries.length) return;
    entries.forEach((e) => (e.state = 'waiting'));
    if (ext.conn !== 'connected') showHeld(from, ids);
    else {
      const { failed } = deliver();
      if (failed) RESULT[from]('bad', from === 'overlay' ? REFUSED : failText(failed), ['queue']);
      else RESULT[from]('ok', msg('jobs.added'), ['queue']);
    }
    changed();
  };

  /* Adds media to the queue. Both surfaces use only this function.
     An unfinished item with the same media, format and quality is never added
     twice, whatever the settings say. */
  ext.request = (from, keys, { fmt, force = false } = {}) => {
    const wants = keys
      .map((key) => ({
        media: data.media[key],
        r: fmt ? resolve(data.media[key], { fmt, q: 'best' }) : ext.plan(key),
        profile: fmt ? 'custom' : ext.choiceOf(key).profile,
      }))
      .filter((w) => w.r && !w.media.block);
    if (wants.length) begin(from, wants, force);
  };
  const begin = (from, wants, force) => {
    ext[from].ask = null;
    if (from === 'overlay') ext.overlay.mode = 'idle';

    const known = ext.jobs(); // without a connection: the last known queue
    const fresh = [];
    const again = []; // finished before, or queued or waiting in another quality
    const failed = [];
    const resend = []; // already in the outbox, but the desktop did not take it
    let skipped = 0;
    let held = 0;
    for (const w of wants) {
      const same = known.filter((j) => j.key === w.media.key);
      const exact = same.filter((j) => matches(j, w));
      const waiting = ext.waitingFor(w.media.key);
      const twin = waiting.find((e) => matches(e.job, w));
      if (twin?.state === 'failed') resend.push(twin);
      else if (twin) held += 1;
      else if (exact.some((j) => OPEN.includes(j.state))) skipped += 1;
      else if (exact.some((j) => j.state === 'failed')) failed.push(w);
      else (same.length || waiting.length ? again : fresh).push(w);
    }
    const left = fresh.length + again.length + failed.length + resend.length;
    const ask = (question) => {
      const target = ext[from];
      target.ask = { from, wants, fresh, left, ...question };
      if (from === 'overlay') target.mode = 'ask';
      else note();
      say(question.text);
      changed();
    };
    if (!force && left) {
      if (ext.prefs.warn && again.length) {
        const [{ media }] = again;
        const waiting = ext.waitingFor(media.key).at(-1);
        const old = waiting?.job || known.findLast((j) => j.key === media.key);
        const one = waiting ? 'ask.againWaiting' : old.state === 'done' ? 'ask.againDone' : 'ask.againQueued';
        return ask({
          kind: 'again',
          text: wants.length > 1 ? msg('ask.againMany', { count: again.length }) : msg(one, { format: ext.formatName(old) }),
        });
      }
      if (!ext.prefs.quick) {
        const [{ media, r }] = wants;
        const text = wants.length > 1 ? msg('ask.confirmMany', { count: left }) : msg(media.unknown ? 'ask.confirmUnknown' : 'ask.confirm', { format: ext.formatName(r) });
        return ask({ kind: 'confirm', text });
      }
    }

    if (from === 'popup') ext.selected.clear();
    if (!left) {
      if (held && from === 'overlay') showHeld(from); // the menu says why it waits
      else RESULT[from]('info', msg(held ? 'outbox.already' : 'jobs.already'), ['queue']);
      return changed();
    }
    resend.forEach((e) => (e.state = 'waiting'));
    const send = new Set([...fresh, ...again, ...failed]);
    const entries = wants.filter((w) => send.has(w)).map(({ media, r, profile }) => ({ id: ++requestId, from, profile, state: 'waiting', job: jobFrom(media, r) }));
    ext.outbox.push(...entries);
    if (ext.conn !== 'connected') {
      showHeld(from, [...resend, ...entries].map((e) => e.id));
      return changed();
    }
    const sum = deliver();
    const already = skipped + sum.known;
    const tail = already ? [msg('jobs.alreadySome', { count: already })] : [];
    if (sum.failed) RESULT[from]('bad', from === 'overlay' ? REFUSED : failText(sum.failed), ['queue']);
    else if (wants.length > 1) RESULT[from]('ok', [msg('jobs.addedMany', { count: sum.sent }), ...tail], ['queue']);
    else RESULT[from]('ok', sum.retried ? msg('jobs.retrying') : msg('jobs.added'), ['queue']);
    changed();
  };
  ext.answer = (from, value) => {
    const { ask } = ext[from];
    if (!ask) return;
    ext[from].ask = null;
    if (from === 'overlay') ext.overlay.mode = 'idle';
    if (value === 'all') begin(from, ask.wants, true);
    else if (value === 'fresh') begin(from, ask.fresh, true);
    else changed();
  };

  const control = (fn) => (id) => {
    if (ext.conn !== 'connected' || !engine.find(id)) return;
    note();
    fn(id);
    changed();
  };
  ext.pause = control((id) => engine.pause(id));
  ext.resume = control((id) => engine.resume(id));
  ext.retry = control((id) => engine.retry(id));
  let undo = null;
  ext.cancel = control((id) => {
    const { title, state } = engine.find(id);
    undo = engine.remove([id]);
    note('info', msg(state === 'failed' ? 'queue.dropped' : 'queue.cancelled', { title }), ['undo']);
  });
  ext.undo = () => {
    if (undo && ext.conn === 'connected') undo();
    undo = null;
    note();
    changed();
  };
  ext.canPause = engine.canPause;

  /* Desktop connection ------------------------------------------------------ */

  const freezeView = () => (snapshot ||= engine.jobs.map((j) => ({ ...j, speed: 0 })));
  // A closed app downloads nothing. Items the user paused stay paused afterwards.
  let halted = null;
  const halt = () => {
    if (halted) return;
    engine.inState('processing').forEach((j) => (j.state = 'waiting'));
    halted = { held: engine.held, ids: engine.inState('downloading').map((j) => j.id) };
    engine.pauseAll();
  };
  const wake = () => {
    if (!halted) return;
    const { held, ids } = halted;
    halted = null;
    engine.held = held;
    ids.forEach((id) => engine.resume(id));
    engine.settingsChanged();
  };

  const setConn = (state) => {
    if (state === 'connected') snapshot = null;
    else freezeView();
    ext.conn = state;
  };
  ext.connect = () => {
    if (ext.conn === 'connected' || timers.connect) return;
    ext.paused = null;
    const before = ext.conn;
    setConn('connecting');
    if (ext.overlay.mode === 'error') ext.overlay.text = msg('connection.connectingShort');
    say(msg('connection.connectingSpoken'));
    after('connect', 1200, () => {
      const { app, bridge, protocol } = ext.world;
      setConn(!app ? 'closed' : !bridge ? 'lost' : !protocol ? 'mismatch' : 'connected');
      if (ext.conn === 'connected') {
        logged('desk.logConnected');
        ext.outbox.forEach((e) => (e.state = 'waiting')); // a new connection is a new try
        const { sent, known, failed } = deliver();
        const done = sent + known;
        if (ext.overlay.mode === 'error') {
          if (failed) ext.overlay.text = REFUSED;
          else if (done) RESULT.overlay('ok', done > 1 ? msg('outbox.sent', { count: done }) : msg('jobs.added'));
          else ext.overlay.mode = 'idle';
        }
        const hello = msg(before === 'lost' ? 'connection.again' : 'connection.established');
        if (failed) note('bad', [hello, failText(failed)], ['queue']);
        else if (done) note('ok', [hello, msg('outbox.delivered', { count: done })], ['queue']);
        else note(before === 'lost' ? 'ok' : 'info', before === 'lost' ? [hello, msg('connection.queueUpdated')] : hello);
        const screen = opening;
        opening = null;
        // The result of a waiting download is more important than the message about a screen.
        if (screen) show(screen, done + failed > 0);
      } else {
        opening = null;
        if (ext.overlay.mode === 'error') ext.overlay.text = OFFLINE[ext.conn];
        if (ext.outbox.length) note('bad', waitText());
        else say(OFFLINE[ext.conn]);
      }
      changed();
    });
    changed();
  };

  // The simulated desktop changes. An extension that connects by itself notices it.
  ext.setWorld = (patch) => {
    Object.assign(ext.world, patch);
    if ('intake' in patch) return changed(); // says nothing about the connection
    const { app, bridge, protocol } = ext.world;
    if (app) wake();
    ext.paused = null;
    if (!app || !bridge || !protocol) {
      stop('connect');
      if (patch.app === false) {
        freezeView();
        halt();
      }
      setConn(!app ? 'closed' : !bridge ? 'lost' : 'mismatch');
      note();
      say(OFFLINE[ext.conn]);
    } else if (ext.prefs.auto) return ext.connect();
    changed();
  };

  let opening = null; // the screen to show once the app answers, never a download
  const show = ({ from, screen, key, r }, quiet = false) => {
    ext.desktop.screen = screen;
    ext.desktop.media = key ? { key, r } : null;
    const name = msg(`navigation.${screen}`);
    if (key) logged('desk.logOpened', { title: data.media[key].title });
    else logged('desk.logScreen', { screen: name });
    if (!quiet) RESULT[from]('ok', key ? msg('desk.opened') : msg('desk.screenOpened', { screen: name }), []);
  };
  // Starts the app if needed, then opens a screen or hands over a media.
  // screen: a name under "navigation" in Locales.
  ext.openDesktop = (from, screen = 'home', key = null) => {
    if (key && data.media[key].block) return;
    const target = { from, screen, key, r: key && ext.plan(key) };
    if (ext.conn === 'connected') {
      show(target);
      return changed();
    }
    opening = target;
    ext.world.app = true;
    wake();
    if (ext.conn === 'connecting') changed();
    else ext.connect();
  };
  ext.updateDesktop = () => {
    ext.world.protocol = true;
    logged('desk.logUpdated');
    ext.connect();
  };

  /* Player ------------------------------------------------------------------ */

  let playing = 0;
  ext.pausePlayer = () => {
    clearInterval(playing);
    playing = 0;
    ext.player.playing = false;
  };
  ext.togglePlayer = () => {
    if (ext.player.playing) ext.pausePlayer();
    else {
      const { sec } = data.media[ext.page.items[0]];
      if (ext.player.at >= sec) ext.player.at = 0;
      ext.player.playing = true;
      playing = setInterval(() => {
        ext.player.at = Math.min(sec, ext.player.at + 0.25);
        if (ext.player.at < sec) return emit('tick');
        ext.pausePlayer();
        changed();
      }, 250);
    }
    changed();
  };

  /* Overlay ----------------------------------------------------------------- */

  ext.toggleMenu = (open = ext.overlay.mode === 'idle' || ext.overlay.mode === 'ok') => {
    stop('overlay');
    ext.overlay = { mode: open ? 'menu' : 'idle', ask: null, text: null };
    changed();
  };

  /* Scenarios ---------------------------------------------------------------- */

  ext.apply = (index) => {
    const s = data.scenarios[index];
    Object.keys(timers).forEach(stop);
    opening = undo = halted = snapshot = null;
    ext.outbox = []; // a scenario is a new simulation
    engine.held = false;
    engine.remove(engine.jobs.map((j) => j.id));
    ext.world = { app: true, bridge: true, protocol: true, intake: true };
    ext.conn = 'connected';
    ext.popup = { tab: s.tab || 'media', settings: false, detail: null, fullTitle: false, note: null, ask: null };
    ext.overlay = { mode: 'idle', ask: null, text: null };
    ext.overlayOff = Boolean(s.overlayOff);
    ext.desktop = { screen: 'home', media: null, log: [] };
    openPage(s.page || 'single');
    if (s.jobs) engine.addAll(s.jobs.map(([key, fmt, q, state, share = 0]) => {
      const media = data.media[key];
      const job = jobFrom(media, { fmt, q });
      return { ...job, state, got: state === 'done' ? job.size : job.size * share, error: state === 'failed' ? 'network' : null };
    }));
    if (s.world) Object.assign(ext.world, s.world);
    if (!ext.world.app) halt();
    if (s.conn) setConn(s.conn);
    // Two short states wait here so they can be looked at. The preview has a button to go on.
    ext.paused = s.conn === 'connecting' ? 'connect' : null;
    // Shows the error on the video too. There is no request behind it yet.
    if (OFFLINE[s.conn]) ext.overlay = { mode: 'error', ask: null, text: OFFLINE[s.conn] };
    const [key] = ext.page.items;
    ({
      scan: () => {
        ext.scan();
        stop('scan');
        ext.paused = 'scan';
      },
      download: () => {
        ext.request('popup', [key]);
        ext.popup.tab = 'downloads';
        RESULT.overlay('ok', msg('jobs.added'));
      },
      ask: () => {
        ext.request('overlay', [key]);
        ext.request('popup', [key]);
      },
      selectAll: () => ext.selectAll(true),
      connect: () => ext.connect(),
    })[s.act]?.();
    changed();
  };

  engine.on('change', changed);
  engine.on('tick', () => emit('tick'));
  engine.on('finish', (job) => {
    logged('log.done', { title: job.title });
    if (ext.conn === 'connected') say(msg('queue.finished', { title: job.title }));
  });
  engine.on('fail', (job) => ext.conn === 'connected' && say(msg('jobs.failedSpoken', { title: job.title })));

  ext.formatName = ({ fmt, q }) => `${fmt === 'webm' ? 'WebM' : fmt.toUpperCase()} · ${q}${kindOf(fmt) === 'video' ? 'p' : ' kbps'}`;
  openPage('single');
  return ext;
};
