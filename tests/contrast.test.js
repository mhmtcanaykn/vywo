const { run } = require('./lib');
const PAIRS = [
  ['alan çerçevesi', '--control', '--vywo-surface', 3], ['alan çerçevesi, sayfa', '--control', '--vywo-bg', 3],
  ['odak halkası, sayfa', '--vywo-accent', '--vywo-bg', 3], ['odak halkası, kart', '--vywo-accent', '--vywo-surface', 3],
  ['odak halkası, seçili menü', '--vywo-accent', '--soft', 3], ['ilerleme / yol', '--fill', '--track', 3], ['ilerleme / kart', '--fill', '--vywo-surface', 3],
  ['duran ilerleme / yol', '--still', '--track', 3], ['ikon düğmesi, kart', '--muted', '--vywo-surface', 4.5], ['ikon düğmesi, sayfa', '--muted', '--vywo-bg', 4.5],
  ['seçili bölme çerçevesi / zemin', '--control', '--seg', 3], ['açık anahtar / kart', '--vywo-action', '--vywo-surface', 0], ['açık anahtar çerçevesi', '--vywo-accent', '--vywo-surface', 3],
  ['anahtar topu', '#ffffff', '--vywo-action', 3], ['hata çerçevesi', '--bad', '--vywo-surface', 3], ['hata çerçevesi, alan', '--bad', '--vywo-bg', 3],
  ['hata metni / uyarı', '--bad', '--bad-soft', 4.5], ['uyarı gövdesi', '--vywo-text', '--bad-soft', 4.5], ['bağlı noktası', '--ok', '--vywo-bg', 3],
  ['bildirim odağı', '--vywo-accent', '--toast', 3], ['bildirim metni', '--vywo-text', '--toast', 4.5], ['bildirim bağlantısı', '--vywo-accent', '--toast', 4.5],
  ['bildirim bağlantısı, üzerinde', '--vywo-accent', '--toast-hover', 4.5], ['bildirim, başarı ikonu', '--ok', '--toast', 3], ['bildirim, hata ikonu', '--bad', '--toast', 3], ['bildirim, kapatma', '--muted', '--toast', 4.5],
  ['menü odağı, seçili öğe', '--vywo-text', '--soft', 3], ['menü odağı, menü', '--vywo-text', '--vywo-surface', 3],
  ['birincil düğme', '--vywo-on-action', '--vywo-action', 4.5], ['birincil düğme, üzerinde', '--vywo-on-action', '--action-hover', 4.5],
  ['ikincil düğme', '--vywo-text', '--btn', 4.5], ['ikincil düğme, üzerinde', '--vywo-text', '--btn-hover', 4.5], ['seçili menü metni', '--vywo-accent', '--soft', 4.5],
  ['seçili kutu alt metni', '--muted', '--soft', 4.5], ['sade düğme, üzerinde', '--vywo-accent', '--raise', 4.5], ['ikon, üzerinde', '--vywo-text', '--raise', 4.5],
  ['süre etiketi, en kötü zemin', '#ffffff', 'rgb(49,49,52)', 4.5], ['yer tutucu', '--muted', '--vywo-bg', 4.5], ['kesit tutamacı / zemin', '--vywo-accent', '--vywo-bg', 3],
];
run('kontrast', ['dark', 'light'].map((theme) => ({ name: `kontrast ${theme}`, theme, fn: async (t) => {
  const rows = await t.page.evaluate((pairs) => {
    const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const probe = document.body.appendChild(document.createElement('i'));
    const rgb = (v) => { probe.style.color = ''; probe.style.color = v.startsWith('--') ? `var(${v})` : v; c.fillStyle = getComputedStyle(probe).color; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3); };
    const lum = (x) => { const [r, g, b] = x.map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    return pairs.map(([n, a, b, min]) => { const [x, y] = [lum(rgb(a)), lum(rgb(b))]; return [n, (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05), min]; });
  }, PAIRS);
  for (const [n, v, min] of rows) if (v < min) t.problems.push(`${n}: ${v.toFixed(2)} < ${min}`);
  console.log(`  ${theme}: ${rows.map(([n, v]) => `${n} ${v.toFixed(1)}`).join(' | ')}`);
} })), { limit: 2 });
