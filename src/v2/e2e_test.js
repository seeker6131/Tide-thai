const { chromium } = require('playwright');
const S = '/tmp/claude-0/s/872342560912/scratchpad/v2/shots/';
function fakeForecast(url) {
  const now = new Date(); const t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const time = [], a = [], b = [], c = [], d = [];
  for (let i = 0; i < 168; i++) { const t = new Date(t0.getTime() + i * 3600000);
    time.push(t.getFullYear() + '-' + String(t.getMonth()+1).padStart(2,'0') + '-' + String(t.getDate()).padStart(2,'0') + 'T' + String(t.getHours()).padStart(2,'0') + ':00');
    a.push(10 + 12 * Math.sin(i / 9)  + (i > 96 ? 14 : 0)); b.push(60 + i % 360); c.push(a[i] * 1.5); d.push((i * 7) % 80); }
  if (url.includes('marine')) return { hourly: { time, wave_height: a.map(v => +(v / 25).toFixed(2)), wave_direction: b, wave_period: b.map(() => 5) } };
  return { hourly: { time, wind_speed_10m: a, wind_direction_10m: b, wind_gusts_10m: c, precipitation_probability: d } };
}
(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 400, height: 860 }, deviceScaleFactor: 1, geolocation: { latitude: 12.5501, longitude: 101.2402, accuracy: 6 }, permissions: ['geolocation'] });
  await ctx.route(/open-meteo\.com/, r => r.fulfill({ json: fakeForecast(r.request().url()), headers: { 'access-control-allow-origin': '*' } }));
  await ctx.route(/gstatic|googleapis|openstreetmap|windy/, r => r.abort());
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  const srv = require('http').createServer((q, s) => { const f = require('path').join(__dirname, 'site', q.url === '/' ? 'index.html' : q.url.split('?')[0]);
    require('fs').readFile(f, (e, d) => { if (e) { s.writeHead(404); s.end(); } else { s.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html; charset=utf-8' }); s.end(d); } }); }).listen(8765);
  await p.goto('http://localhost:8765/'); await p.waitForTimeout(3500);
  await p.screenshot({ path: S + '1-tide.png', fullPage: true });
  await p.click('#fishsw'); await p.waitForTimeout(300); await p.screenshot({ path: S + '2-fish.png' });
  await p.click('.stbtn'); await p.fill('#stq', 'สัต'); await p.waitForTimeout(200); await p.screenshot({ path: S + '3-stations.png' });
  await p.click('.strow .star'); await p.click('.strow button:first-child'); await p.waitForTimeout(300);
  console.log('station', await p.textContent('#st-name'), 'favs', await p.evaluate(() => localStorage.getItem('favs')));
  await p.click('#b-sea'); await p.waitForTimeout(800); await p.screenshot({ path: S + '4-sea.png', fullPage: true });
  console.log('sea msg', await p.textContent('#sea-msg'));
  await p.click('#b-marks'); await p.waitForTimeout(1500);
  console.log('gps', await p.evaluate(() => JSON.stringify({ fix: gps.fix, id: gps.id, err: gps.err, busy: my.busy, cur: current })));
  await p.click('#pinbtn'); for (let i=0;i<4;i++){ await p.waitForTimeout(2000); console.log('msg', await p.textContent('#mk-msg'), await p.evaluate(()=>$("sheet").hidden)); } await p.waitForSelector('#mf-name', { timeout: 40000 });
  await p.fill('#mf-name', 'กองหินปลาเยอะ'); await p.click('#mf-types button:nth-child(1)'); await p.fill('#mf-fish', 'อินทรี เก๋า'); await p.fill('#mf-depth', '18');
  await p.click('text=บันทึกหมาย'); await p.waitForTimeout(400);
  await p.evaluate(() => { markForm({ lat: 12.4300, lon: 101.1900, acc: null }); }); await p.fill('#mf-name', 'ซั้งเกาะเสม็ด'); await p.click('#mf-types button:nth-child(2)'); await p.click('text=บันทึกหมาย'); await p.waitForTimeout(400);
  await p.screenshot({ path: S + '5-marks.png', fullPage: true });
  await p.click('.mk >> nth=1'); await p.waitForTimeout(300); await p.screenshot({ path: S + '6-marksheet.png' });
  await p.click('text=เข็มทิศชี้ทาง'); await p.waitForTimeout(800); await p.screenshot({ path: S + '7-nav.png' });
  console.log('nav', await p.textContent('#nv-dist'), await p.textContent('#nv-brg'));
  await p.click('text=เฝ้าสมอตรงนี้'); await ctx.setGeolocation({ latitude: 12.5520, longitude: 101.2402, accuracy: 5 }); await p.waitForTimeout(1500);
  console.log('alarm', await p.evaluate(() => nav.alarm), await p.textContent('#nv-dist'));
  await p.screenshot({ path: S + '8-alarm.png' });
  await p.click('#navscr .btn.main'); await p.waitForTimeout(200);
  console.log('parse', JSON.stringify(await p.evaluate(() => ['12.65123, 101.27612', "12°39.074'N 101°16.567'E", '12 39 04.4 N 101 16 34 E', 'N12 39.074 E101 16.567', '101.2, 12.6', 'abc'].map(s => parseCoord(s)))));
  console.log('fmt', await p.evaluate(() => fmtDDM({ lat: 12.651233, lon: 101.276117 }) + ' | ' + fmtDMS({ lat: 12.651233, lon: 101.276117 })));
  await p.click('#b-log'); await p.waitForTimeout(400);
  for (const [f, n, h] of [['อินทรี', 2, '06:30'], ['เก๋า', 1, '09:10'], ['อินทรี', 3, '16:45']]) {
    await p.click('text=บันทึกปลาที่ได้'); await p.waitForSelector('#lf-fish'); await p.fill('#lf-fish', f); await p.fill('#lf-n', String(n));
    const d = new Date(); await p.fill('#lf-t', d.toISOString().slice(0, 10) + 'T' + h); await p.click('#lf-save'); await p.waitForTimeout(300); }
  await p.screenshot({ path: S + '9-log.png', fullPage: true });
  await p.click('#b-report'); await p.waitForTimeout(2500); console.log('report msg', await p.textContent('#rp-msg'));
  await p.click('#b-marks'); await p.waitForTimeout(400); await p.click('#mm-all'); await p.waitForTimeout(1500); console.log('spots msg', await p.textContent('#sp-msg'));
  await ctx.setOffline(true); await p.click('#mm-mine'); await p.click('#pinbtn'); await p.waitForSelector('#mf-name', { timeout: 40000 }); console.log('offline pin ok');
  await p.click('#sheet .x');
  await p.reload().catch(() => console.log('offline reload skipped: no service worker on plain http'));
  console.log('errors', errs.filter(e => !/net::ERR|Failed to load resource|firebase|gstatic/i.test(e)));
  srv.close(); await br.close();
})().catch(e => { console.error('TEST FAIL', e); process.exit(1); });
