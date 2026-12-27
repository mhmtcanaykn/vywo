const { run, painted, leftovers } = require('./lib');
const states = require('./states');
const WIDTHS = [1920, 1440, 1280, 1008, 1007, 800, 641, 640, 480, 360];
const measure = () => {
  const out = [];
  const seen = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && e.checkVisibility({ visibilityProperty: true }) && s.opacity !== '0' && !e.closest('.vh, [inert]'); };
  const name = (e) => `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${e.classList[0] ? '.' + e.classList[0] : ''} "${(e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 30)}"`;
  const main = document.querySelector('#main');
  if (document.scrollingElement.scrollWidth > innerWidth) out.push(`sayfa taşıyor ${document.scrollingElement.scrollWidth}`);
  if (document.scrollingElement.scrollHeight > innerHeight) out.push(`sayfa dikey taşıyor ${document.scrollingElement.scrollHeight}`);
  if (document.scrollingElement.scrollTop || document.querySelector('#app').getBoundingClientRect().top) out.push('pencere kaymış');
  if (main.scrollWidth > main.clientWidth) out.push(`main taşıyor ${main.scrollWidth}/${main.clientWidth}`);
  const roots = [...document.querySelectorAll('.page:not([hidden]), .bar, .status, .side, dialog[open], .toasts, .scenarios:popover-open')].filter(seen);
  for (const root of roots) {
    const box = root.getBoundingClientRect();
    const all = [...root.querySelectorAll('*')].filter((e) => seen(e) && !(e instanceof SVGElement && e.tagName !== 'svg'));
    for (const e of all) {
      const r = e.getBoundingClientRect();
      const clipped = e.parentElement.closest('.film, .track, .thumb, .player, pre, .timeline');
      if (!clipped && (r.right > box.right + 1 || r.left < box.left - 1)) out.push(`kenardan taşıyor: ${name(e)} ${Math.round(r.left)}-${Math.round(r.right)} / ${Math.round(box.left)}-${Math.round(box.right)}`);
      const holder = e.parentElement.closest('.composer, .card, .panel, .tool, .row, dialog, .toast, .notice');
      if (holder && !clipped && !e.closest('.tile, .switch')) {
        const h = holder.getBoundingClientRect();
        const pad = parseFloat(getComputedStyle(holder).paddingRight);
        if (r.right > h.right - pad + 11) out.push(`iç boşluğu aşıyor: ${name(e)} ${Math.round(r.right)} / ${Math.round(h.right - pad)}`);
      }
      const s = getComputedStyle(e);
      const ownText = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (ownText && e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 && s.display !== 'inline' && s.textOverflow !== 'ellipsis') out.push(`metin sığmıyor: ${name(e)} ${e.scrollWidth}/${e.clientWidth}`);
    }
    const controls = all.filter((e) => e.matches('button, a, summary, select, input:not([type=file]), textarea, label:has(> input[type=radio])') && !e.matches('.timeline input, label > input[type=radio], label .switch'));
    for (const e of controls) {
      const r = e.getBoundingClientRect();
      if ((r.width < 24 || r.height < 24) && !e.closest('.caption') && !e.matches('.why summary, .slide input')) out.push(`küçük hedef: ${name(e)} ${Math.round(r.width)}×${Math.round(r.height)}`);
    }
    controls.forEach((a, i) => controls.slice(i + 1).forEach((b) => {
      if (a.contains(b) || b.contains(a)) return;
      if (a.id === 'nav-toggle' && b.closest('.caption')) return; // the open drawer covers it
      const [p, q] = [a.getBoundingClientRect(), b.getBoundingClientRect()];
      const w = Math.min(p.right, q.right) - Math.max(p.left, q.left);
      const h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
      if (w > 1 && h > 1) out.push(`üst üste: ${name(a)} ~ ${name(b)} ${Math.round(w)}×${Math.round(h)}`);
    }));
  }
  return out;
};
for (const [theme, lang] of [['dark', 'tr'], ['light', 'tr'], ['dark', 'en'], ['light', 'en']]) run(`yerleşim, ${theme}, ${lang}`, states.map(([name, route, setup]) => ({
  name: `yerleşim ${theme}: ${name}${lang === 'en' ? ' (en)' : ''}`, theme, lang, route, width: 1280, height: 900,
  options: { reducedMotion: 'reduce' },
  fn: async (t) => {
    if (setup) await setup(t.page);
    if (lang === 'en') t.eq(await t.page.evaluate(leftovers), [], 'çevrilmemiş metin');
    for (const width of WIDTHS) {
      await t.page.setViewportSize({ width, height: 900 });
      await painted(t.page);
      if (name === 'menü açık' && width < 1008 && (await t.page.getAttribute('#app', 'data-nav')) === 'closed') { await t.page.click('#nav-toggle'); await painted(t.page); }
      for (const issue of await t.page.evaluate(measure)) t.problems.push(`${width}: ${issue}`);
      if (name === 'menü açık' && width < 1008) await t.page.keyboard.press('Escape');
    }
  },
})), { limit: 5 });
