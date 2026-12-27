/* Simulated download engine.
   Mirrors what the Python engine reports today (preparing, downloading,
   processing, finished, failed) so the interface can be reviewed with
   believable numbers. Stage 08 swaps it for the real bridge. */
window.createEngine = (samples, settings) => {
  const TICK = 500;
  const BANDWIDTH = 18 * 1024 ** 2; // bytes per second shared by all downloads
  const VIDEO_KBPS = { 2160: 13900, 1440: 7400, 1080: 3500, 720: 1585, 480: 900, 360: 520 };

  const listeners = { change: [], tick: [], finish: [], fail: [] };
  const emit = (name, payload) => listeners[name].forEach((fn) => fn(payload));

  let nextId = 1;
  const engine = {
    jobs: [],
    log: [],
    held: false, // "pause all" also keeps waiting items from starting
    speedup: 1, // tests raise this to finish downloads faster
  };

  // The log keeps messages, not text, so it can be read in any language.
  const note = (key, params) => {
    engine.log.push({ at: new Date(), key, params });
    if (engine.log.length > 200) engine.log.shift();
  };

  engine.on = (name, fn) => listeners[name].push(fn);

  engine.sizeOf = (seconds, fmt, quality) =>
    Math.round((seconds * (fmt === 'mp4' ? VIDEO_KBPS[quality] : quality) * 1000) / 8);

  /* Link inspection ------------------------------------------------------ */

  // The one rule for what a link leads to, for the preview and for queued links.
  const lookup = (url) => {
    const name = url.split('/').pop();
    const link = samples.links[url] || { media: samples.media[name] ? name : 'alps' };
    if (link.error || (link.login && !settings.cookies)) {
      const kind = link.error || 'login';
      note('log.error', { detail: kind === 'login' ? 'Sign in to confirm access' : `Unsupported URL: ${url}` });
      throw Object.assign(new Error(kind), { kind });
    }
    return { ...samples.media[link.media], url, list: link.list, fail: link.fail };
  };

  engine.inspect = (url, signal) =>
    new Promise((resolve, reject) => {
      note('log.inspecting', { url });
      const timer = setTimeout(() => {
        try {
          resolve(lookup(url));
        } catch (error) {
          reject(error);
        }
      }, 1500 / engine.speedup);
      signal.addEventListener('abort', () => {
        clearTimeout(timer);
        reject(new DOMException('aborted', 'AbortError'));
      });
    });

  /* Queue ---------------------------------------------------------------- */

  const inState = (...states) => engine.jobs.filter((j) => states.includes(j.state));
  const busy = () => inState('preparing', 'downloading', 'processing');
  engine.inState = inState;
  engine.slotsFull = () => busy().length >= settings.parallel || engine.held;
  engine.speed = () => inState('downloading').reduce((sum, j) => sum + j.speed, 0);

  const start = (job) => {
    job.state = job.tool ? 'processing' : 'preparing';
    job.wait = job.tool ? 0 : 900;
    job.speed = 0;
    note('log.started', { format: job.fmt.toUpperCase(), title: job.title });
  };

  const fillSlots = () => {
    if (engine.held) return;
    for (const job of inState('waiting')) {
      if (busy().length >= settings.parallel) break;
      start(job);
    }
  };

  // The clock only runs while there is something to move forward.
  let timer = 0;
  let holdRanOut = false; // the hold ended by itself, not by the user
  const changed = () => {
    // However the last unfinished item left, an empty queue has nothing to hold.
    if (engine.held && !inState('paused', 'waiting').length && !busy().length) {
      engine.held = false;
      holdRanOut = true;
    }
    fillSlots();
    if (!busy().length) {
      clearInterval(timer);
      timer = 0;
    } else if (!timer) timer = setInterval(tick, TICK);
    emit('change');
  };

  // Many items cause one change, so the interface is drawn once.
  // An item with "plan" is only a link so far: once its turn comes, the media
  // is looked up and plan(media) returns the rest of the item.
  engine.addAll = (list) => {
    const jobs = list.map((options) => ({ state: 'waiting', got: 0, speed: 0, done: 0, attempt: 1, ...options, id: nextId++ }));
    engine.jobs.push(...jobs);
    changed();
    return jobs;
  };
  engine.add = (options) => engine.addAll([options])[0];

  const find = (id) => engine.jobs.find((j) => j.id === Number(id));
  engine.find = find;

  // A clip is cut by FFmpeg while it downloads, so it cannot be paused.
  engine.canPause = (job) => job.state === 'downloading' && !job.clip;

  engine.pause = (id) => {
    const job = find(id);
    if (!engine.canPause(job)) return;
    job.state = 'paused';
    job.speed = 0;
    changed();
  };

  engine.resume = (id) => {
    const job = find(id);
    if (busy().length < settings.parallel) job.state = 'downloading';
    else {
      // No free slot: the paused item becomes first in line.
      engine.held = false;
      job.state = 'waiting';
      engine.jobs.splice(engine.jobs.indexOf(job), 1);
      const first = engine.jobs.findIndex((j) => j.state === 'waiting');
      engine.jobs.splice(first < 0 ? engine.jobs.length : first, 0, job);
    }
    // Everything "pause all" stopped was resumed one by one: the hold is over.
    if (!inState('paused', 'waiting').length) engine.held = false;
    changed();
  };

  engine.pauseAll = () => {
    engine.held = true;
    holdRanOut = false;
    inState('preparing').forEach((j) => (j.state = 'waiting'));
    inState('downloading').filter(engine.canPause).forEach((j) => {
      j.state = 'paused';
      j.speed = 0;
    });
    changed();
  };

  engine.resumeAll = () => {
    engine.held = false;
    inState('paused').forEach((j) => {
      j.state = busy().length < settings.parallel ? 'downloading' : 'waiting';
    });
    changed();
  };

  engine.retry = (id) => {
    const job = find(id);
    job.attempt += 1;
    job.error = null;
    job.fail = null;
    job.state = 'waiting';
    note('log.retrying', { number: job.attempt, title: job.title });
    // A held queue stays held: the item waits like any other.
    if (!engine.held && busy().length < settings.parallel) start(job);
    changed();
  };

  // Returns a function that puts the removed items back where they were.
  engine.remove = (ids) => {
    const before = [...engine.jobs];
    const removed = new Set(ids.map(Number));
    engine.jobs = engine.jobs.filter((j) => !removed.has(j.id));
    const wasHeld = engine.held;
    changed();
    return () => {
      if (wasHeld && holdRanOut) engine.held = true;
      const added = engine.jobs.filter((j) => !before.includes(j));
      engine.jobs = [...before.filter((j) => removed.has(j.id) || engine.jobs.includes(j)), ...added];
      for (const job of engine.jobs) {
        if (removed.has(job.id) && ['preparing', 'downloading', 'processing'].includes(job.state)) {
          job.state = 'waiting';
        }
      }
      changed();
    };
  };

  engine.move = (id, delta) => {
    const waiting = inState('waiting');
    const job = find(id);
    const other = waiting[waiting.indexOf(job) + delta];
    if (!other) return;
    const a = engine.jobs.indexOf(job);
    const b = engine.jobs.indexOf(other);
    [engine.jobs[a], engine.jobs[b]] = [engine.jobs[b], engine.jobs[a]];
    changed();
  };

  engine.settingsChanged = changed;

  /* Clock ---------------------------------------------------------------- */

  const finish = (job) => {
    job.state = 'done';
    job.got = job.size;
    job.speed = 0;
    note('log.done', { title: job.title });
    emit('finish', job);
  };

  const fail = (job, kind) => {
    job.state = 'failed';
    job.error = kind;
    job.speed = 0;
    emit('fail', job);
  };

  const tick = () => {
    const step = TICK * engine.speedup;
    const active = inState('downloading');
    const limit = settings.rate ? (settings.rate * 1024 ** 2) / active.length : Infinity;
    let structural = false;

    for (const job of busy()) {
      if (job.state === 'preparing') {
        job.wait -= step;
        if (job.wait <= 0) {
          structural = true;
          try {
            if (job.plan) Object.assign(job, job.plan(lookup(job.url)), { plan: null });
            job.state = 'downloading';
          } catch (error) {
            if (!error.kind) throw error;
            fail(job, error.kind);
          }
        }
      } else if (job.state === 'downloading') {
        const target = Math.min(BANDWIDTH / active.length, limit) * (0.86 + Math.random() * 0.14);
        job.speed = Math.min(limit, job.speed ? job.speed * 0.6 + target * 0.4 : target);
        job.got = Math.min(job.size, job.got + (job.speed * step) / 1000);
        if (job.fail && job.got / job.size >= job.fail.at) {
          job.got = job.size * job.fail.at;
          structural = true;
          note('log.error', { detail: 'Unable to download video data: [WinError 10054]' });
          fail(job, job.fail.kind);
        } else if (job.got >= job.size) {
          job.state = 'processing';
          job.speed = 0;
          job.wait = 2600;
          structural = true;
        }
      } else if (job.tool) {
        // Studio exports report their own progress.
        job.done = Math.min(1, job.done + step / 9000);
        if (job.done >= 1) {
          finish(job);
          structural = true;
        }
      } else {
        job.wait -= step;
        if (job.wait <= 0) {
          finish(job);
          structural = true;
        }
      }
    }

    if (structural) changed();
    else emit('tick');
  };

  return engine;
};
