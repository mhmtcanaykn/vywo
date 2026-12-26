// Prints idle cost and bulk-add time. Set VYWO_HTML to compare two copies.
const { HTML, launch } = require('./lib');
const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];

(async () => {
  const browser = await launch();
  const open = async () => {
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 860 }, reducedMotion: 'reduce' })).newPage();
    await page.goto(`${HTML}#indirmeler`);
    await page.waitForFunction(() => window.vywo);
    return page;
  };

  const idle = [];
  for (let i = 0; i < 5; i += 1) {
    const page = await open();
    await page.evaluate(() => document.querySelector('#sc-empty').click());
    await page.waitForTimeout(1000);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Performance.enable');
    const read = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
    await page.evaluate(() => {
      window.changes = 0;
      new MutationObserver((list) => (window.changes += list.length)).observe(document, { subtree: true, childList: true, characterData: true, attributes: true });
    });
    const a = await read();
    await page.waitForTimeout(10000);
    const b = await read();
    idle.push({ script: (b.ScriptDuration - a.ScriptDuration) * 1000, task: (b.TaskDuration - a.TaskDuration) * 1000, dom: await page.evaluate(() => window.changes) });
    await page.context().close();
  }
  for (const key of ['script', 'task', 'dom']) console.log(`boşta 10 sn, ${key}: ortanca ${median(idle.map((x) => x[key])).toFixed(2)} (${idle.map((x) => x[key].toFixed(2)).join(', ')})`);

  for (const count of [10, 100, 300, 1000]) {
    const times = [];
    for (let i = 0; i < 5; i += 1) {
      const page = await open();
      times.push(await page.evaluate((n) => {
        document.querySelector('#batch-open').click();
        document.querySelector('#batch-text').value = Array.from({ length: n }, (_, k) => `https://example.org/video-${k}`).join('\n');
        const start = performance.now();
        document.querySelector('#batch-ok').click();
        document.body.getBoundingClientRect(); // includes layout
        return performance.now() - start;
      }, count));
      await page.context().close();
    }
    console.log(`toplu ekleme, ${count} bağlantı: ortanca ${median(times).toFixed(1)} ms (${times.map((x) => x.toFixed(1)).join(', ')})`);
  }
  await browser.close();
})();
