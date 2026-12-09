const { chromium } = require('playwright');
const S = process.env.S, API = process.env.API || 'http://127.0.0.1:8787';
async function user(b, name) {
  const ctx = await b.newContext({ viewport: { width: 400, height: 860 }, geolocation: { latitude: 13.12, longitude: 100.82 }, permissions: ['geolocation'] });
  await ctx.addInitScript(n => { localStorage.setItem('cfApi', n[1]); localStorage.setItem('rpname', n[0]); }, [name, API]);
  await ctx.route(/^https?:\/\//, r => {
    const u = new URL(r.request().url());
    if (u.hostname === '127.0.0.1' || u.hostname.endsWith('.workers.dev')) return r.continue();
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
  // reactions, spots with a photo, admin code, device count, deleting a post with its comments
  console.log('more', await A.evaluate(async () => {
    const { fs, db } = await rpInit(), out = [];
    const pid = rp.posts[0].id;
    await fs.updateDoc(fs.doc(db, 'posts', pid), { ['reacts.' + rp.uid]: 'fish' });
    out.push('react ' + JSON.stringify((await fs.getDoc(fs.doc(db, 'posts', pid))).data().reacts));
    try { await fs.updateDoc(fs.doc(db, 'posts', pid), { ['reacts.someoneelse']: 'fish' }); out.push('react as other: ALLOWED'); } catch (e) { out.push('react as other: denied'); }
    const c = document.createElement('canvas'); c.width = c.height = 40; c.getContext('2d').fillRect(0, 0, 20, 20);
    const img = c.toDataURL('image/jpeg', 0.7);
    const ref = await fs.addDoc(fs.collection(db, 'spots'), { uid: rp.uid, by: 'น้าเอ', title: 'กองหินทดสอบ', fish: 'อินทรี', note: '', lat: 13.1, lon: 100.8, hasImg: true, likes: {}, t: fs.serverTimestamp() });
    await fs.setDoc(fs.doc(db, 'spotimgs', ref.id), { uid: rp.uid, img });
    const si = (await fs.getDoc(fs.doc(db, 'spotimgs', ref.id))).data().img;
    out.push('spot img url ' + si.replace(/^https?:\/\/[^/]+/, '') + ' fetch ' + (await fetch(si)).status);
    const all = await fs.getDocs(fs.query(fs.collection(db, 'spots'), fs.orderBy('t', 'desc'), fs.limit(400)));
    out.push('spots ' + all.size);
    try { await fs.setDoc(fs.doc(db, 'admins', rp.uid), { code: 'wrong', t: fs.serverTimestamp() }); out.push('admin wrong code: ALLOWED'); } catch (e) { out.push('admin wrong code: denied'); }
    out.push('visitors ' + (await fs.getCount(fs.collection(db, 'visitors'))).data().count);
    return out; }));
  console.log('B delete A post', await B.evaluate(async () => { const { fs, db } = await rpInit(); try { await fs.deleteDoc(fs.doc(db, 'posts', rp.posts[0].id)); return 'ALLOWED'; } catch (e) { return 'denied ' + e.code; } }));
  await B.evaluate(async ac => { const { fs, db } = await rpInit(); await fs.setDoc(fs.doc(db, 'admins', rp.uid), { code: ac, t: fs.serverTimestamp() }); }, process.env.AC || 'test-admin-123');
  console.log('B admin delete', await B.evaluate(async () => { fb = null; const { fs, db } = await rpInit(); const id = rp.posts[0].id; await fs.deleteDoc(fs.doc(db, 'posts', id)); return rp.admin + ' ' + id; }));
  await A.waitForTimeout(2500);
  console.log('A posts after admin delete', await A.locator('.post').count());
  await A.evaluate(() => bellOpen()); await A.waitForTimeout(300);
  console.log('push box', (await A.innerText('#push-box')).replace(/\n/g, ' | '));
  await A.screenshot({ path: S + '/shots/cf_bell.png' });
  console.log('errors A', A.errs.filter(e => !/ERR_|Failed to load/.test(e)), 'B', B.errs.filter(e => !/ERR_|Failed to load/.test(e)));
  await b.close();
})();
