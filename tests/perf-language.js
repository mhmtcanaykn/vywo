// Prints opening time, language switch time, event listeners, memory and idle cost of both prototypes.
// VYWO_HTML and VYWO_EXTENSION_HTML compare another copy. A copy without languages prints only what it has.
const { HTML, launch } = require('./lib');
const { HTML: EXTENSION } = require('./extension-lib');
const middle = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
const show = (list) => `ortanca ${middle(list).toFixed(1)}, en çok ${Math.max(...list).toFixed(1)}`;

(async () => {
  const browser = await launch();
  const metrics = async (cdp) => {
    await cdp.send('HeapProfiler.collectGarbage');
    return Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
  };
  for (const [name, url, hash, key, ready] of [
    ['masaüstü', HTML, '#indirmeler', 'vywo-language', () => window.vywo],
    ['eklenti', EXTENSION, '#popup/02', 'vywo-extension', () => window.vywoExt],
  ]) {
    const open = async (lang) => {
      const context = await browser.newContext({ viewport: { width: 1280, height: 860 }, reducedMotion: 'reduce' });
      const page = await context.newPage();
      const value = key === 'vywo-extension' ? JSON.stringify({ language: lang }) : lang;
      await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [key, value]);
      await page.goto(url + hash);
      await page.waitForFunction(ready);
      return page;
    };
    for (const lang of ['en', 'tr']) {
      const load = [];
      const paint = [];
      for (let i = 0; i < 12; i += 1) {
        const page = await open(lang);
        await page.waitForFunction(() => performance.getEntriesByName('first-contentful-paint').length);
        const [l, p] = await page.evaluate(() => [performance.getEntriesByType('navigation')[0].loadEventEnd, performance.getEntriesByName('first-contentful-paint')[0].startTime]);
        load.push(l);
        paint.push(p);
        await page.context().close();
      }
      console.log(`${name}, ${lang}: yükleme ${show(load)} ms; ilk içerik ${show(paint)} ms`);
    }

    const page = await open('en');
    // No running downloads, so everything that is measured comes from the page itself.
    await page.evaluate(() => (window.vywo ? document.querySelector('#sc-empty').click() : window.vywoExt.ext.apply(1)));
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Performance.enable');
    if (await page.evaluate(() => Boolean(window.VYWO_I18N))) {
      const flip = (n) => page.evaluate((count) => {
        const times = [];
        for (let i = 0; i < count; i += 1) {
          const next = i % 2 ? 'en' : 'tr';
          const start = performance.now();
          if (window.vywo) window.VYWO_I18N.setMode(next);
          else window.vywoExt.ext.setPref({ language: next });
          document.body.getBoundingClientRect(); // includes layout
          times.push(performance.now() - start);
        }
        return times;
      }, n);
      await flip(4);
      const before = await metrics(cdp);
      const times = await flip(100);
      const after = await metrics(cdp);
      console.log(`${name}: dil değişimi ${show(times)} ms`);
      console.log(`${name}: 100 değişimde dinleyici ${before.JSEventListeners} → ${after.JSEventListeners}, düğüm ${before.Nodes} → ${after.Nodes}, bellek ${(before.JSHeapUsedSize / 1e6).toFixed(2)} → ${(after.JSHeapUsedSize / 1e6).toFixed(2)} MB`);
    }
    await page.waitForTimeout(1000);
    const a = await metrics(cdp);
    await page.waitForTimeout(8000);
    const b = await metrics(cdp);
    console.log(`${name}: boşta 8 sn, betik ${((b.ScriptDuration - a.ScriptDuration) * 1000).toFixed(2)} ms, bellek ${(b.JSHeapUsedSize / 1e6).toFixed(2)} MB`);
    await page.context().close();
  }
  await browser.close();
})();
