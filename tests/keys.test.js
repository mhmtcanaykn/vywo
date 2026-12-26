const { run } = require('./lib');
const routes = ['ana', 'indirmeler', 'kutuphane', 'studio', 'gecmis', 'eklentiler', 'ayarlar'];
const probe = () => {
  const e = document.activeElement;
  if (!e || e === document.body) return null;
  const r = e.getBoundingClientRect();
  const around = [e, e.nextElementSibling, e.closest('.linkrow'), e.closest('.suffix'), e.closest('.file')].filter(Boolean);
  const ring = around.some((x) => { const s = getComputedStyle(x); return (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2) || (x.matches('.linkrow') && s.boxShadow !== 'none'); }) || e.matches('.timeline input');
  const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  const box = e.closest('label') || e;
  return { tag: e.id || e.dataset.act || e.getAttribute('href') || e.name || e.textContent.trim().slice(0, 24), ring, size: r.width > 0 && r.height > 0, view: r.top < innerHeight && r.bottom > 0 && r.left < innerWidth && r.right > 0, hit: Boolean(hit && (box.contains(hit) || hit.contains(e))) || e.matches('.timeline input, .skip'), named: Boolean((e.getAttribute('aria-label') || e.labels?.[0]?.textContent || e.textContent || e.title).trim()) };
};
const cases = [];
for (const [theme, width] of [['dark', 1280], ['light', 800]]) for (const route of routes) cases.push({
  name: `klavye ${theme} ${width}: ${route}`, theme, width, route, height: 800,
  fn: async (t) => {
    await t.page.evaluate(() => { window.vywo.engine.speedup = 0.0001; document.activeElement.blur(); document.querySelector('.skip').focus(); });
    const stops = [];
    for (let i = 0; i < 90; i += 1) {
      const p = await t.page.evaluate(probe);
      if (!p) break;
      if (stops.length > 3 && p.tag === stops[0].tag) break;
      stops.push(p);
      for (const [k, text] of [['ring', 'odak halkası yok'], ['size', 'görünmez durak'], ['view', 'görünüm dışında'], ['hit', 'örtülü'], ['named', 'adı yok']]) if (!p[k]) t.problems.push(`${text}: ${p.tag}`);
      await t.page.keyboard.press('Tab');
    }
    t.ok(stops.length < 90, 'Tab döngüsü bitmiyor');
    if (theme === 'dark') console.log(`  ${route} (${stops.length}): ${stops.map((s) => s.tag).join(' > ')}`);
  },
});
cases.push({ name: 'klavye: atlama bağlantısı, başka ekranda', route: 'gecmis', fn: async (t) => {
  await t.page.focus('.skip'); await t.page.keyboard.press('Enter'); await t.page.waitForTimeout(100);
  t.eq(await t.page.evaluate(() => document.activeElement.id), 'main', 'içeriğe geç');
  t.ok(await t.page.isVisible('#page-gecmis'), 'atlama bağlantısı ekranı değiştirmemeli');
} });
cases.push({ name: 'klavye: atlama bağlantısı ve pencere odağı', fn: async (t) => {
  const { page } = t;
  await page.focus('.skip'); await page.keyboard.press('Enter');
  t.eq(await page.evaluate(() => document.activeElement.id), 'main', 'içeriğe geç');
  t.eq(await page.isVisible('#page-ana'), true, 'atlama bağlantısı ekranı değiştirmemeli');
  await page.focus('#batch-open'); await page.keyboard.press('Enter');
  t.eq(await page.evaluate(() => document.activeElement.id), 'batch-text', 'pencere açılınca odak');
  for (let i = 0; i < 12; i += 1) { await page.keyboard.press('Tab'); t.ok(await page.evaluate(() => document.activeElement === document.body || Boolean(document.activeElement.closest('dialog'))), 'odak pencereden çıktı'); }
  await page.keyboard.press('Escape');
  t.eq(await page.evaluate(() => document.activeElement.id), 'batch-open', 'kapanınca odak geri dönmeli');
} });
run('klavye', cases, { limit: 4 });
