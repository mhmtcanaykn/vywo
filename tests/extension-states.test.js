// Every scenario and the extra screens: accessibility rules, contrast and layout.
const fs = require('fs');
const { run } = require('./extension-lib');
const { painted, leftovers } = require('./lib');
const axeSource = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

const click = (...list) => async (page) => { for (const sel of list) await page.click(sel); };
// Requests the desktop has not confirmed: still waiting, or refused after connecting.
const held = (world, from, keys, then = '') => (page) => page.evaluate(([w, f, list, next]) => {
  const { ext } = window.vywoExt;
  ext.setWorld(w);
  ext.request(f, list);
  if (next === 'menu') ext.toggleMenu(true);
}, [world, from, keys, then]);
const some = ['alps', 'kahve', 'podcast'];
const states = [
  ...Array.from({ length: 24 }, (_, i) => [`senaryo ${i + 1}`, `popup/${String(i + 1).padStart(2, '0')}`]),
  ...[1, 3, 5, 6, 7, 9, 12, 13, 17, 21].map((n) => [`video, senaryo ${n}`, `overlay/${String(n).padStart(2, '0')}`]),
  ['ayarlar', 'popup/01', click('[data-a=settings]')],
  ['ayarlar, sıfırlama', 'popup/01', click('[data-a=settings]', '[data-a=reset]')],
  ['medya seçenekleri', 'popup/02', click('[data-a=detail]')],
  ['toplu profil', 'popup/22', click('[data-a=bulk]')],
  ['başlığın tamamı', 'popup/19', click('[data-a=title]')],
  ['bekleyen istek', 'popup/11', click('[data-a=get]')],
  ['bekleyen istekler', 'popup/02', async (page) => { await held({ bridge: false }, 'popup', some)(page); await click('#stage [data-id=downloads]')(page); }],
  ['aktarılamayan istekler', 'popup/02', async (page) => { await held({ intake: false }, 'popup', some)(page); await click('#stage [data-id=downloads]')(page); }],
  ['video, bekleyen istek', 'overlay/01', held({ bridge: false }, 'overlay', ['alps'])],
  ['video, bekleyen istek menüsü', 'overlay/01', held({ bridge: false }, 'overlay', ['alps'], 'menu')],
  ['video, aktarılamayan istek', 'overlay/01', held({ intake: false }, 'overlay', ['alps'])],
  ['indirmeler', 'popup/08', click('#stage [data-id=downloads]')],
  ['bağlantısız indirmeler', 'popup/11', click('#stage [data-id=downloads]')],
  ['video menüsü', 'overlay/01', click('.ov-btn')],
  ['sayfada popup', 'overlay/08', click('[data-w=popup]')],
  ['masaüstü', 'desktop/08'],
  ['masaüstü kapalı', 'desktop/09'],
  ['bileşenler', 'components/01'],
];

const measure = () => {
  const out = [];
  const name = (e) => `${e.tagName.toLowerCase()}.${e.className.baseVal ?? e.className} "${(e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 28)}"`;
  const root = document.scrollingElement;
  if (root.scrollWidth > innerWidth) out.push(`sayfa taşıyor ${root.scrollWidth}`);
  for (const box of document.querySelectorAll('.popup, .ov-panel, .desk')) {
    const b = box.getBoundingClientRect();
    if (box.matches('.popup') && b.height > 601) out.push(`pencere çok yüksek ${b.height}`);
    for (const e of box.querySelectorAll('*')) {
      const r = e.getBoundingClientRect();
      if (!r.width || !r.height || e.closest('.vh, .track, .thumb, svg') || (e instanceof SVGElement && e.tagName !== 'svg')) continue;
      if (r.left < b.left - 1 || r.right > b.right + 1) out.push(`kenardan taşıyor: ${name(e)}`);
      const s = getComputedStyle(e);
      const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (own && s.display !== 'inline' && s.textOverflow !== 'ellipsis' && e.scrollWidth > e.clientWidth + 1) out.push(`metin sığmıyor: ${name(e)}`);
      if (e.matches('button, select, summary, label:has(input)') && (r.width < 24 || r.height < 24)) out.push(`küçük hedef: ${name(e)} ${Math.round(r.width)}×${Math.round(r.height)}`);
    }
    // Nothing may lie over an action button.
    for (const e of box.querySelectorAll('.x-foot .btn, .note button, .ask .btn, .banner .btn')) {
      e.scrollIntoView({ block: 'center' });
      const r = e.getBoundingClientRect();
      for (const [x, y] of [[0.5, 0.5], [0.08, 0.5], [0.92, 0.5]]) {
        const hit = document.elementFromPoint(r.left + r.width * x, r.top + r.height * y);
        if (!e.contains(hit)) out.push(`düğme örtülü: ${name(e)}`);
      }
    }
  }
  return out;
};

for (const lang of ['tr', 'en']) for (const theme of ['dark', 'light']) run(`eklenti ekranları, ${theme}, ${lang}`, states.map(([name, at, setup]) => ({
  name: `${name} (${theme}${lang === 'en' ? ', en' : ''})`, lang, at, theme, options: { bypassCSP: true, reducedMotion: 'reduce' },
  fn: async (t) => {
    const { page } = t;
    await t.speed(0.001);
    if (setup) await setup(page);
    if (lang === 'en') t.eq(await page.evaluate(leftovers), [], 'çevrilmemiş metin');
    await page.evaluate(axeSource);
    const { violations, incomplete } = await page.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'], preload: false, resultTypes: ['violations', 'incomplete'] }));
    for (const v of violations) t.problems.push(`${v.id} ×${v.nodes.length}: ${v.nodes.slice(0, 2).map((n) => `${n.target.join(' ')} ${n.any[0]?.message || n.all[0]?.message || n.none[0]?.message || ''}`).join(' || ').slice(0, 260)}`);
    const open = incomplete.filter((v) => v.id !== 'color-contrast').map((v) => `${v.id}×${v.nodes.length}`);
    if (open.length) console.log(`  elle bakılacak (${name}): ${open.join(', ')}`);
    for (const width of [1280, 800, 480, 360, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await painted(page);
      for (const issue of await page.evaluate(measure)) t.problems.push(`${width}: ${issue}`);
    }
  },
})));

// Text and marks drawn over a video, and the borders axe does not judge.
const PAIRS = [
  ['video butonu yazısı, beyaz görüntü', '#fff', 'rgb(64, 64, 67)', 4.5], ['video butonu simgesi', '#c4b5fd', 'rgb(64, 64, 67)', 3],
  ['başarı simgesi', '#6bdc9a', 'rgb(64, 64, 67)', 3], ['hata simgesi', '#ff9292', 'rgb(64, 64, 67)', 3],
  ['profil çerçevesi', '--control', '--vywo-bg', 3], ['seçili profil', '--vywo-accent', '--soft', 4.5], ['seçili sekme', '--vywo-accent', '--vywo-bg', 4.5],
  ['ilerleme / yol', '--fill', '--track', 3], ['duran ilerleme / yol', '--still', '--track', 3], ['basılı birincil düğme', '#fff', '#4c1d95', 4.5],
  ['konum seçimi', '--vywo-accent', '--soft', 3], ['bağlı yazısı', '--ok', '--ok-soft', 4.5], ['hata yazısı', '--bad', '--bad-soft', 4.5],
];
run('eklenti kontrastı', ['dark', 'light'].map((theme) => ({ name: `kontrast (${theme})`, theme, fn: async (t) => {
  const rows = await t.page.evaluate((pairs) => {
    const probe = document.querySelector('.popup').appendChild(document.createElement('i'));
    const lum = (v) => {
      probe.style.color = v.startsWith('--') ? `var(${v})` : v;
      const [r, g, b] = getComputedStyle(probe).color.match(/[\d.]+/g).map((x) => (x /= 255) <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    return pairs.map(([n, a, b, min]) => { const [x, y] = [lum(a), lum(b)]; return [n, (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05), min]; });
  }, PAIRS);
  for (const [n, v, min] of rows) if (v < min) t.problems.push(`${n}: ${v.toFixed(2)} < ${min}`);
} })));
