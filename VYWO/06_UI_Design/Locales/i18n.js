/* Languages of both prototypes. Loaded as a plain script after the dictionaries,
   so it also works when a page is opened by double-clicking it.

   A message is { key, params }. Program state holds messages, never finished
   text, so whatever is on screen can change its language. How to add a language:
   docs/INTERNATIONALIZATION.md. */
window.createI18n = ({ locales, fallback = 'en', system = () => '' }) => {
  const has = (code) => Object.hasOwn(locales, code);
  const listeners = [];
  const missing = new Set(); // "language:key" of every text that was not found
  let mode = fallback; // what the user chose: a language or "system"
  let lang = fallback;

  // "tr-TR" is Turkish. A language without a dictionary uses the fallback.
  const detect = (tag) => {
    const base = String(tag || '').toLowerCase().split(/[-_]/)[0];
    return has(base) ? base : fallback;
  };
  const validMode = (value) => (value === 'system' || (typeof value === 'string' && has(value)) ? value : fallback);

  /* Numbers and dates ----------------------------------------------------- */

  // Formatters are slow to create and progress is drawn twice a second.
  const cache = new Map();
  const intl = (kind, options = {}, code = lang) => {
    const id = `${code} ${kind} ${JSON.stringify(options)}`;
    if (!cache.has(id)) cache.set(id, new Intl[kind](locales[code].locale, options));
    return cache.get(id);
  };
  const number = (n, most = 0, least = most) =>
    intl('NumberFormat', { minimumFractionDigits: least, maximumFractionDigits: most }).format(n);
  const percent = (share) => intl('NumberFormat', { style: 'percent' }).format(share);
  const bytes = (n) => {
    const mb = n / 1024 ** 2;
    if (mb < 1000) return `${number(mb, mb < 10 ? 1 : 0)} MB`;
    return mb < 102400 ? `${number(mb / 1024, 2, 1)} GB` : `${number(mb / 1024)} GB`;
  };
  const speed = (perSecond) => `${number(perSecond / 1024 ** 2, 1)} MB/s`;
  const date = (when, options) => intl('DateTimeFormat', options).format(when);
  const time = (when) => date(when, { timeStyle: 'short' });
  const timeWithSeconds = (when) => date(when, { timeStyle: 'medium' });
  const compare = (a, b) => intl('Collator').compare(a, b);

  /* Texts ------------------------------------------------------------------ */

  const find = (key) => {
    for (const code of new Set([lang, fallback])) {
      const { text } = locales[code];
      if (Object.hasOwn(text, key) && text[key]) return { code, entry: text[key] };
      missing.add(`${code}:${key}`);
    }
    return null;
  };
  const template = (key, params) => {
    const found = find(key);
    if (!found) return String(key);
    const { code, entry } = found;
    if (typeof entry === 'string') return entry;
    return entry[intl('PluralRules', {}, code).select(params.count)] ?? entry.other;
  };
  // A parameter can be a message itself, or a function that is read while drawing.
  const value = (key, name, v) => {
    const now = typeof v === 'function' ? v() : v;
    if (now === undefined || now === null) {
      missing.add(`${lang}:${key}{${name}}`);
      return '';
    }
    return typeof now === 'number' ? number(now, 2, 0) : say(now);
  };
  const t = (key, params = {}) =>
    template(key, params).replace(/\{(\w+)\}/g, (_, name) => value(key, name, params[name]));
  // Text of a message. Several messages become sentences in a row.
  const say = (message) => {
    if (message === undefined || message === null) return '';
    if (Array.isArray(message)) return message.map(say).filter(Boolean).join(' ');
    return typeof message === 'object' ? t(message.key, message.params) : String(message);
  };
  const escape = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const html = (key, params) => escape(t(key, params)); // for templates that become HTML

  /* Elements ----------------------------------------------------------------
     data-i18n="key"                 text of the element
     data-i18n-attr="title=key ..."  attributes
     data-i18n-slot="name"           a child element that stands for {name}
     Texts only ever become text nodes or attribute values, never HTML. */

  const bound = new WeakMap(); // element: the message it shows, if it has parameters
  const write = (el) => {
    if (bound.has(el)) {
      const text = say(bound.get(el));
      if (el.textContent !== text) el.textContent = text;
      return;
    }
    const key = el.dataset.i18n;
    if (!key) return;
    const slots = [...el.children].filter((child) => child.dataset.i18nSlot);
    if (!slots.length) {
      const text = t(key);
      if (el.textContent !== text) el.textContent = text;
      return;
    }
    const parts = template(key, {}).split(/\{(\w+)\}/);
    el.replaceChildren(...parts.map((part, i) => (i % 2 ? slots.find((s) => s.dataset.i18nSlot === part) || '' : part)));
  };
  const writeAttributes = (el) => {
    for (const pair of el.dataset.i18nAttr.split(' ')) {
      const [name, key] = pair.split('=');
      const text = t(key);
      if (el.getAttribute(name) !== text) el.setAttribute(name, text);
    }
  };
  // Shows a message in an element and keeps it in the current language.
  const set = (el, message) => {
    if (message) {
      bound.set(el, message);
      el.dataset.i18n = '';
      write(el);
    } else {
      bound.delete(el);
      delete el.dataset.i18n;
      el.textContent = '';
    }
  };
  // names: { 'aria-label': key, title: key }
  const setAttributes = (el, names) => {
    el.dataset.i18nAttr = Object.entries(names).map((pair) => pair.join('=')).join(' ');
    writeAttributes(el);
  };
  const apply = (root = document) => {
    root.querySelectorAll('[data-i18n]').forEach(write);
    root.querySelectorAll('[data-i18n-attr]').forEach(writeAttributes);
    delete document.documentElement.dataset.i18nWait;
  };
  // The same marks for HTML templates: <h2${mark('key')}</h2>
  const mark = (key) => ` data-i18n="${key}">${html(key)}`;
  const markAttribute = (name, key) => `${name}="${html(key)}" data-i18n-attr="${name}=${key}"`;

  /* Choice --------------------------------------------------------------------- */

  // Returns whether the visible language changed. Listeners have run by then.
  const setMode = (next) => {
    mode = validMode(next);
    const before = lang;
    lang = mode === 'system' ? detect(system()) : mode;
    if (typeof document !== 'undefined') document.documentElement.lang = lang;
    if (lang === before) return false;
    if (typeof document !== 'undefined' && document.body) apply();
    listeners.forEach((fn) => fn());
    return true;
  };
  // For the head of a page. The body stays hidden until apply() if it has to be translated.
  const start = (saved) => {
    setMode(saved);
    if (lang !== fallback) document.documentElement.dataset.i18nWait = '';
  };
  // [value, name] of every choice for a language setting. Languages keep their own name.
  const choices = () => [...Object.keys(locales).map((code) => [code, locales[code].name]), ['system', t('settings.languageSystem')]];

  return {
    t, say, html, escape, number, percent, bytes, speed, date, time, timeWithSeconds, compare,
    set, setAttributes, apply, mark, markAttribute, setMode, start, choices, detect, validMode, missing,
    on: (fn) => listeners.push(fn),
    get mode() { return mode; },
    get lang() { return lang; },
  };
};

if (typeof document !== 'undefined') {
  window.VYWO_I18N = window.createI18n({ locales: window.VYWO_LOCALES, system: () => navigator.language });
  addEventListener('languagechange', () => window.VYWO_I18N.mode === 'system' && window.VYWO_I18N.setMode('system'));
}
