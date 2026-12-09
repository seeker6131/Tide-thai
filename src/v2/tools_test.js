const { chromium } = require('playwright');
const S = process.env.S;
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 400, height: 860 }, geolocation: { latitude: 13.05, longitude: 100.80, accuracy: 5 }, permissions: ['geolocation'] });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.clock.install({ time: new Date('2026-12-09T08:00:00+07:00') });
  await p.goto('file://' + S + '/site/index.html'); await p.clock.runFor(1500);
  // calendar
  await p.click('text=ดูทั้งเดือน'); await p.clock.runFor(300);
  console.log('cal cells', await p.locator('.cd:not(.e)').count(), (await p.textContent('.calhd h2')));
  await p.screenshot({ path: S + '/shots/t4_cal.png' });
  await p.locator('.cd:not(.e)').nth(14).click(); await p.clock.runFor(300);
  console.log('tide day', await p.textContent('#daylabel').catch(() => ''), await p.evaluate(() => dayOffset));
  // marks with depth
  await p.evaluate(async () => { show('marks'); });
  await p.clock.runFor(1500);
  await p.evaluate(async () => { my.list = [{ id: 'a', name: 'กองหิน', lat: 13.0520, lon: 100.8000, type: 'rock', t: Date.now() - 3 * 3600e3, dt: Date.now() - 3 * 3600e3, depth: '12' }]; await marksSave(); marksDraw(); marksList(); markSheet('a'); });
  await p.clock.runFor(300);
  console.log('depth', (await p.textContent('.depthnow')), '|', await p.locator('.depthnow + p').textContent());
  await p.evaluate(() => closeSheet());
  // drift: boat drifts north-east ~0.5 m/s
  await p.click('text=วัดเรือลอย'); await p.clock.runFor(500);
  await p.evaluate(() => { const t0 = Date.now(); for (let k = 0; k <= 14; k++) onFix({ coords: { latitude: 13.0500 + k * 5 * 0.5 / 111000 * 0.7, longitude: 100.79 + k * 5 * 0.5 / 108000 * 0.7, accuracy: 5 }, timestamp: t0 + k * 5000 }); });
  console.log('drift', (await p.innerText('#mx-drift')).replace(/\n/g, ' | '));
  await p.screenshot({ path: S + '/shots/t4_drift.png' });
  await p.click('#mx-drift >> text=ไปจุดปล่อยลอย'); await p.clock.runFor(800);
  console.log('nav to start', (await p.innerText('#mx-hud')).replace(/\n/g, ' | '));
  await p.click('text=หยุดนำทาง'); await p.evaluate(() => mapFull());
  // track: trip out and back
  await p.evaluate(() => { trk.pts = []; trk.on = false; }); await p.click('#trk-btn2'); await p.clock.runFor(300);
  await p.evaluate(() => { const t0 = Date.now(); for (let k = 0; k <= 20; k++) onFix({ coords: { latitude: 13.06 + k * 0.002, longitude: 100.81 + (k % 5) * 0.001, accuracy: 5 }, timestamp: t0 + k * 20000 }); });
  await p.evaluate(() => { onFix({ coords: { latitude: 13.10, longitude: 100.815, accuracy: 5 }, timestamp: Date.now() + 500000 }); });
  console.log('trk', await p.textContent('#trk-info'));
  await p.click('text=ย้อนกลับตามเส้นทาง'); await p.clock.runFor(800);
  console.log('back hud', (await p.innerText('#mx-hud')).replace(/\n/g, ' | '));
  await p.screenshot({ path: S + '/shots/t4_back.png' });
  await p.click('#mx-hud >> text=SOS'); await p.clock.runFor(300);
  console.log('sos', (await p.innerText('.sosbox')).replace(/\n/g, ' | ').slice(0, 200));
  await p.screenshot({ path: S + '/shots/t4_sos.png' });
  await p.evaluate(() => { closeSheet(); mxNav(false); mapFull(); });
  await p.evaluate(() => trkToggle()); await p.clock.runFor(300);
  // night
  await p.evaluate(() => { show('tide'); nightToggle(); }); await p.clock.runFor(400);
  await p.screenshot({ path: S + '/shots/t4_night.png' });
  await p.evaluate(() => nightToggle());
  // catch card
  await p.evaluate(async () => { show('log'); logs.push({ id: 'x', fish: 'อินทรี', n: 2, kg: '4.5', t: Date.now(), st: station.id, tide: tideAt(station.id, new Date()), moon: 'ขึ้น 5 ค่ำ', bait: 'ปลาหลังเขียว', img: '' }); logRender(); logSheet('x'); });
  await p.clock.runFor(300);
  await p.click('text=ทำรูปแชร์'); await p.clock.runFor(1500);
  await p.screenshot({ path: S + '/shots/t4_card.png' });
  console.log('errors', errs);
  await b.close();
})();
