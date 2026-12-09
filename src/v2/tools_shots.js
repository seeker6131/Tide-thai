const { chromium } = require('playwright');
const S = process.env.S;
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 400, height: 860 } })).newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await p.goto('file://' + S + '/site/index.html'); await p.waitForTimeout(1200);
  await p.evaluate(() => calOpen()); await p.waitForTimeout(800);
  await p.screenshot({ path: S + '/shots/t5_cal.png' });
  await p.evaluate(() => { closeSheet(); nightToggle(); }); await p.waitForTimeout(300);
  await p.screenshot({ path: S + '/shots/t5_night.png' }); await p.evaluate(() => nightToggle());
  await p.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 800; c.height = 600; const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 800, 600); gr.addColorStop(0, '#2b6a8a'); gr.addColorStop(1, '#c9b27a'); g.fillStyle = gr; g.fillRect(0, 0, 800, 600);
    g.fillStyle = '#ddd'; g.beginPath(); g.ellipse(400, 330, 260, 80, 0, 0, 7); g.fill();
    show('log'); await logLoad(); logs.push({ id: 'x', fish: 'อินทรี', n: 2, kg: '4.5', t: Date.now(), st: station.id, tide: tideAt(station.id, new Date()), moon: 'ขึ้น 5 ค่ำ', bait: 'ปลาหลังเขียว', img: c.toDataURL('image/jpeg', .8) });
    logRender(); catchCard('x'); });
  await p.waitForTimeout(2000);
  await p.screenshot({ path: S + '/shots/t5_card.png' });
  console.log('errors', errs);
  await b.close();
})();
