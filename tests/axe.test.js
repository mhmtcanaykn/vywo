const fs = require('fs');
const { run } = require('./lib');
const states = require('./states');
const source = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
for (const lang of ['tr', 'en']) for (const theme of ['dark', 'light']) run(`erişilebilirlik, ${theme}, ${lang}`, states.map(([name, route, setup]) => ({
  name: `axe ${theme}: ${name}${lang === 'en' ? ' (en)' : ''}`, theme, lang, route,
  width: name === 'menü açık' ? 800 : 1280,
  options: { bypassCSP: true, reducedMotion: 'reduce' },
  fn: async (t) => {
    if (setup) await setup(t.page);
    await t.page.waitForTimeout(250);
    await t.page.evaluate(source);
    const { violations, incomplete } = await t.page.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'], preload: false, resultTypes: ['violations', 'incomplete'] }));
    for (const v of violations) t.problems.push(`${v.id} (${v.impact}) ×${v.nodes.length}: ${v.nodes.slice(0, 2).map((n) => `${n.target.join(' ')} ${n.any[0]?.message || n.all[0]?.message || n.none[0]?.message || ''}`).join(' || ').slice(0, 300)}`);
    const open = incomplete.filter((v) => v.id !== 'color-contrast').map((v) => `${v.id}×${v.nodes.length}`);
    if (open.length) console.log(`  elle bakılacak (${name}): ${open.join(', ')}`);
  },
})), { limit: 4 });
