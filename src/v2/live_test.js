const { chromium } = require('playwright');
const S = process.env.S, NM = process.env.NM;
async function user(b, name) {
  const ctx = await b.newContext({ viewport: { width: 400, height: 860 }, geolocation: { latitude: 13.12, longitude: 100.82 }, permissions: ['geolocation'] });
  await ctx.addInitScript(n => { localStorage.setItem('fbEmu', '127.0.0.1'); localStorage.setItem('rpname', n); }, name);
  await ctx.route(/^https?:\/\//, r => {
    const u = new URL(r.request().url());
    if (u.hostname === 'www.gstatic.com' && u.pathname.startsWith('/firebasejs/')) return r.fulfill({ path: NM + '/firebase/' + u.pathname.split('/').pop(), contentType: 'text/javascript' });
    if (u.hostname === '127.0.0.1') return r.continue();
    return r.abort();
  });
  const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') p.errs.push(m.text().slice(0, 200)); });
  await p.goto('file://' + S + '/site/index.html'); await p.waitForTimeout(4000);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const A = await user(b, 'น้าเอ'), B = await user(b, 'น้าบี');
  console.log('uids', await A.evaluate(() => rp.uid), await B.evaluate(() => rp.uid));
  // B stays on tide page; A posts
  await A.evaluate(() => show('report')); await A.waitForTimeout(1500);
  await A.fill('#rp-text', 'ลมเบา น้ำใส ปลาอินทรีเข้า'); await A.click('#rp-send'); await A.waitForTimeout(3000);
  console.log('A msg', await A.textContent('#rp-msg'), '| A feed posts', await A.locator('.post').count());
  console.log('B toast', await B.locator('.ltoast').allTextContents(), '| B tab badge', await B.locator('#b-report .badge').textContent().catch(() => '-'));
  await B.screenshot({ path: S + '/shots/live_b_toast.png' });
  // B opens community, sees post live, comments
  await B.evaluate(() => show('report')); await B.waitForTimeout(2000);
  console.log('B posts', await B.locator('.post').count());
  await B.click('.post .cbtn'); await B.fill('input.cin', 'ไปแถวไหนครับน้า'); await B.press('input.cin', 'Enter'); await B.waitForTimeout(2500);
  console.log('A sees comment live', (await A.locator('.c1').allInnerTexts()).map(t => t.replace(/\n/g, ' ')));
  console.log('A toast', await A.locator('.ltoast').allTextContents(), '| A bell', await A.textContent('#bell-n'));
  await A.screenshot({ path: S + '/shots/live_a.png' });
  // A replies, B (commenter) gets a reply note
  await A.fill('input.cin', 'หน้าเกาะสีชังครับ'); await A.press('input.cin', 'Enter'); await A.waitForTimeout(2500);
  console.log('B toast2', await B.locator('.ltoast').allTextContents(), '| B bell', await B.textContent('#bell-n'));
  await B.click('.bell'); await B.waitForTimeout(500);
  console.log('B bell list', (await B.innerText('#bell-list')).replace(/\n/g, ' | '));
  await B.screenshot({ path: S + '/shots/live_b_bell.png' });
  await B.click('.note1'); await B.waitForTimeout(1200);
  // A deletes B's comment (owner can), B cannot delete A's post
  A.on('dialog', d => d.accept()); B.on('dialog', d => d.accept());
  const n0 = await B.locator('.c1').count();
  await A.locator('.c1').first().locator('text=ลบ').click(); await A.waitForTimeout(2000);
  console.log('comments before/after owner delete on B', n0, await B.locator('.c1').count());
  // rules: B tries to read A's notes, and to forge a comment as A
  console.log('rules', await B.evaluate(async () => {
    const { fs, db } = await rpInit(), out = [];
    try { await fs.getDocs(fs.query(fs.collection(db, 'notes'), fs.where('to', '==', 'someone-else'))); out.push('read others notes: ALLOWED'); } catch (e) { out.push('read others notes: denied'); }
    try { await fs.addDoc(fs.collection(db, 'comments'), { post: 'x', uid: 'fake', name: 'x', text: 'x', to: '', t: fs.serverTimestamp() }); out.push('forge: ALLOWED'); } catch (e) { out.push('forge: denied'); }
    try { await fs.addDoc(fs.collection(db, 'comments'), { post: 'x', uid: rp.uid, name: 'x', text: 'x'.repeat(301), to: '', t: fs.serverTimestamp() }); out.push('long: ALLOWED'); } catch (e) { out.push('long: denied'); }
    return out; }));
  console.log('errors A', A.errs.filter(e => !/ERR_|Failed to load/.test(e)), 'B', B.errs.filter(e => !/ERR_|Failed to load/.test(e)));
  await b.close();
})();
