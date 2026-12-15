/* ================= Cloudflare backend (v2.6, replaces Firebase) =================
   The app's community code still makes Firestore-style calls (collection, query, onSnapshot...).
   cfFs answers them with requests to our own Worker. Live updates come over one WebSocket:
   when something changes the server says which collection, and each open listener reloads. */
const CF_API = (() => { try { return localStorage.getItem("cfApi"); } catch (e) { return null; } })() || "https://sfc-app.egowenit.workers.dev";
/* a photo we may show: an old Firebase data URL, or a picture served by our own server (/img/<key>) */
function imgOk(src) { return typeof src === "string" && (src.startsWith("data:image/") || /^https:\/\/[a-z0-9-]+\.egowenit\.workers\.dev\/img\/[\w-]+(\?v=\w+)?$/.test(src)); }
let cfMe = null;
const cfDb = { api: CF_API };
class CfTs {
  constructor(ms) { this.ms = ms; this.seconds = Math.floor(ms / 1000); this.nanoseconds = (ms % 1000) * 1e6; }
  toMillis() { return this.ms; }
  toDate() { return new Date(this.ms); }
  toJSON() { return { __ts: this.ms }; }
  static fromMillis(ms) { return new CfTs(ms); }
  static now() { return new CfTs(Date.now()); }
}
function cfId() {
  const a = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789", r = crypto.getRandomValues(new Uint8Array(20));
  return Array.from(r, x => a[x % 62]).join("");
}
function cfDec(d) {
  const o = Object.assign({}, d);
  for (const k in o) if (o[k] && typeof o[k] === "object" && "__ts" in o[k]) o[k] = new CfTs(o[k].__ts);
  return o;
}
function cfErr(code, msg) { const e = new Error(msg || code); e.code = code; return e; }
async function cfCall(path, body) {
  const h = { "content-type": "application/json" };
  if (cfMe) { h["x-uid"] = cfMe.uid; h["x-key"] = cfMe.key; }
  let r;
  try { r = await fetch(CF_API + path, { method: "POST", headers: h, body: JSON.stringify(body || {}) }); }
  catch (e) { throw cfErr("unavailable"); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw cfErr(j.error || "unavailable", j.msg);
  return j;
}
/* each phone or browser gets its own id and a secret key, made by the server once and kept on the device */
/* v2.16: one registration at a time. Before, a new phone asked several times at once at start-up, got two ids,
   and its first posts were refused (the post carried one id, the request the other) */
let cfDevP = null;
async function cfDev() {
  if (cfMe) return cfMe;
  try { const s = JSON.parse(localStorage.getItem("cfDev")); if (s && s.uid && s.key) { cfMe = s; return cfMe; } } catch (e) {}
  if (!cfDevP) cfDevP = cfCall("/reg").then(r => {
    cfMe = { uid: r.uid, key: r.key };
    try { localStorage.setItem("cfDev", JSON.stringify(cfMe)); } catch (e) {}
    return cfMe;
  }).finally(() => { cfDevP = null; });
  return cfDevP;
}
function cfSnap(col, docs, prev) {
  const list = docs.map(x => {
    const data = cfDec(x.data), ref = { kind: "doc", col, id: x.id };
    return { id: x.id, ref, exists: () => true, data: () => data, metadata: { hasPendingWrites: false, fromCache: false }, _j: JSON.stringify(x.data) };
  });
  const changes = [];
  if (prev) {
    const seen = new Set();
    list.forEach(d => { seen.add(d.id); const p = prev.get(d.id); if (p === undefined) changes.push({ type: "added", doc: d }); else if (p !== d._j) changes.push({ type: "modified", doc: d }); });
    prev.forEach((j, id) => { if (!seen.has(id)) changes.push({ type: "removed", doc: { id, data: () => cfDec(JSON.parse(j)), metadata: { hasPendingWrites: false } } }); });
  } else list.forEach(d => changes.push({ type: "added", doc: d }));
  return { docs: list, size: list.length, empty: !list.length, forEach: f => list.forEach(f), docChanges: () => changes, metadata: { fromCache: false, hasPendingWrites: false } };
}
const cfQ = q => q.kind === "col" ? { col: q.col, where: [], order: null, limit: 0 } : q;
const cfFs = {
  Timestamp: CfTs,
  collection: (db, col) => ({ kind: "col", col }),
  doc: (a, col, id) => a && a.kind === "col" ? { kind: "doc", col: a.col, id: col || cfId() } : { kind: "doc", col, id },
  where: (f, op, v) => ({ w: [f, op, v] }),
  orderBy: (f, dir) => ({ o: [f, dir || "asc"] }),
  limit: n => ({ l: n }),
  query: (c, ...cs) => {
    const q = { kind: "q", col: c.col, where: [], order: null, limit: 0 };
    cs.forEach(x => { if (x.w) q.where.push(x.w); if (x.o) q.order = x.o; if (x.l) q.limit = x.l; });
    return q;
  },
  serverTimestamp: () => ({ __st: 1 }),
  deleteField: () => ({ __del: 1 }),
  async getDocs(q) { q = cfQ(q); const r = await cfCall("/q", q); return cfSnap(q.col, r.docs, null); },
  async getDoc(ref) {
    const r = await cfCall("/get", { col: ref.col, id: ref.id }), d = r.doc ? cfDec(r.doc.data) : undefined;
    return { id: ref.id, ref, exists: () => !!r.doc, data: () => d };
  },
  async addDoc(c, data) { const id = cfId(); await cfCall("/w", { ops: [{ op: "add", col: c.col, id, data }] }); live.cfKick(c.col); return { kind: "doc", col: c.col, id }; },
  async setDoc(ref, data) { await cfCall("/w", { ops: [{ op: "set", col: ref.col, id: ref.id, data }] }); live.cfKick(ref.col); },
  async updateDoc(ref, data) { await cfCall("/w", { ops: [{ op: "update", col: ref.col, id: ref.id, data }] }); live.cfKick(ref.col); },
  async deleteDoc(ref) { await cfCall("/w", { ops: [{ op: "delete", col: ref.col, id: ref.id }] }); live.cfKick(ref.col); },
  writeBatch() {
    const ops = [];
    return {
      set(ref, data) { ops.push({ op: "set", col: ref.col, id: ref.id, data }); return this; },
      update(ref, data) { ops.push({ op: "update", col: ref.col, id: ref.id, data }); return this; },
      delete(ref) { ops.push({ op: "delete", col: ref.col, id: ref.id }); return this; },
      async commit() { if (ops.length) await cfCall("/w", { ops }); ops.forEach(o => live.cfKick(o.col)); },
    };
  },
  async getCount(c) { const r = await cfCall("/count", { col: c.col }); return { data: () => ({ count: r.count }) }; },
  /* a live query: load now, then again whenever the server says this collection changed */
  onSnapshot(q, cb, onErr) {
    q = cfQ(q);
    const L = { q, cb, onErr, prev: null, timer: 0, busy: false, again: false, off: false };
    L.load = async () => {
      if (L.off) return;
      if (L.busy) { L.again = true; return; }
      L.busy = true;
      try {
        const r = await cfCall("/q", q);
        if (!L.off) { const s = cfSnap(q.col, r.docs, L.prev); L.prev = new Map(s.docs.map(d => [d.id, d._j])); cb(s); }
      } catch (e) { if (onErr && !L.off) onErr(e); }
      L.busy = false;
      if (L.again) { L.again = false; L.load(); }
    };
    live.cfL.add(L); cfSock(); L.load();
    return () => { L.off = true; live.cfL.delete(L); };
  },
};
live.cfL = new Set();
/* reload listeners of a collection, a moment later and spread out so 700 phones do not all ask at once */
live.cfKick = (col, spread) => live.cfL.forEach(L => {
  if (L.q.col !== col) return;
  clearTimeout(L.timer);
  L.timer = setTimeout(L.load, spread ? 150 + Math.random() * 900 : 30);
});
function cfSock() {
  if (live.ws || !cfMe || document.hidden) return;
  let ws;
  try { ws = new WebSocket(CF_API.replace(/^http/, "ws") + "/ws?uid=" + encodeURIComponent(cfMe.uid)); } catch (e) { return; }
  live.ws = ws;
  ws.onopen = () => {
    live.wsTry = 0;
    if (live.wsWasDown) live.cfL.forEach(L => L.load());
    live.wsWasDown = false;
    clearInterval(live.wsPing); live.wsPing = setInterval(() => { try { ws.send("ping"); } catch (e) {} }, 45000);
  };
  ws.onmessage = ev => { let m = null; try { m = JSON.parse(ev.data); } catch (e) {} if (m && m.cols) m.cols.forEach(c => live.cfKick(c, true)); };
  ws.onclose = () => {
    clearInterval(live.wsPing);
    if (live.ws === ws) live.ws = null;
    live.wsWasDown = true;
    if (!live.cfL.size || document.hidden) return;
    live.wsTry = Math.min((live.wsTry || 0) + 1, 6);
    setTimeout(cfSock, 1000 * Math.pow(2, live.wsTry));
  };
}
/* close the connection while the app is in the background (push takes over), reopen and catch up on return */
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { if (live.ws) { const w = live.ws; live.ws = null; live.wsWasDown = true; try { w.close(); } catch (e) {} } }
  else if (live.cfL.size) { cfSock(); live.cfL.forEach(L => L.load()); }
});

/* ---------- notifications on the phone (web push) ---------- */
function pushSupported() { return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window; }
function pushIsIos() { return /iPhone|iPad|iPod/.test(navigator.userAgent); }
function pushStandalone() { return (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true; }
function pushState() {
  if (!pushSupported()) return pushIsIos() && !pushStandalone() ? "ios-install" : "no";
  if (Notification.permission === "denied") return "denied";
  try { return localStorage.getItem("pushOn") === "1" && Notification.permission === "granted" ? "on" : "off"; } catch (e) { return "off"; }
}
function pushBox() {
  const s = pushState();
  const t = {
    on: '<div class="pushbox on"><b>แจ้งเตือนเข้ามือถือ: เปิดอยู่</b><small>เด้งเตือนเมื่อมีคนคอมเมนต์ ตอบกลับ หรือโพสต์รายงานใหม่ แม้ปิดแอป</small><button class="lnk" onclick="pushOff()">ปิดแจ้งเตือน</button></div>',
    off: '<div class="pushbox"><b>เปิดแจ้งเตือนเข้ามือถือ</b><small>รู้ทันทีเมื่อมีคนคอมเมนต์โพสต์ของคุณ หรือมีรายงานใหม่จากทะเล แม้ปิดแอปอยู่</small><button class="btn pri" onclick="pushOn()">เปิดแจ้งเตือน</button></div>',
    "ios-install": '<div class="pushbox"><b>iPhone: ติดตั้งแอปก่อนจึงจะเด้งแจ้งเตือนได้</b><small>กดปุ่มแชร์ ⬆ ใน Safari เลือก “เพิ่มไปยังหน้าจอโฮม” แล้วเปิดแอปจากหน้าโฮม (iOS 16.4 ขึ้นไป)</small></div>',
    denied: '<div class="pushbox"><b>แจ้งเตือนถูกปิดไว้ในเครื่อง</b><small>เปิดได้ที่ ตั้งค่าเครื่อง › การแจ้งเตือน › แอปนี้ (หรือเว็บไซต์นี้ในเบราว์เซอร์)</small></div>',
    no: "",
  };
  return t[s] || "";
}
async function pushOn() {
  try {
    if (Notification.permission !== "granted" && (await Notification.requestPermission()) !== "granted") { toast("ยังไม่ได้อนุญาตการแจ้งเตือน", true); bellRender(); return; }
    await rpInit();
    const reg = await navigator.serviceWorker.ready, vk = (await (await fetch(CF_API + "/vapid")).json()).key;
    if (!vk) throw cfErr("unavailable");
    const raw = atob(vk.replace(/-/g, "+").replace(/_/g, "/")), key = Uint8Array.from(raw, c => c.charCodeAt(0));
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    await cfCall("/push/sub", { sub: sub.toJSON(), posts: true });
    try { localStorage.setItem("pushOn", "1"); } catch (e) {}
    toast("เปิดแจ้งเตือนแล้ว");
  } catch (e) { toast("เปิดแจ้งเตือนไม่สำเร็จ " + (e && e.code ? rpErr(e) : ""), true); }
  if ($("push-box")) $("push-box").innerHTML = pushBox();
}
async function pushOff() {
  try {
    const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
    if (sub) { await cfCall("/push/unsub", { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); }
  } catch (e) {}
  try { localStorage.setItem("pushOn", "0"); } catch (e) {}
  if ($("push-box")) $("push-box").innerHTML = pushBox();
}
/* tapping a notification opens the app at #post=<id> */
function pushOpenFromHash() {
  const m = /[#&]post=([A-Za-z0-9]+)/.exec(location.hash || "");
  if (!m) return;
  history.replaceState(null, "", location.pathname + location.search);
  setTimeout(() => { postGo(m[1]).catch(() => {}); }, 800);
}
if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", ev => { if (ev.data && ev.data.post) postGo(ev.data.post).catch(() => {}); });
setTimeout(pushOpenFromHash, 1200);

/* ---------- real numbers: devices that use the app, installed on the home screen, used today, online now ---------- */
function statsShow(s) {
  if (!s || !(s.total > 0) || s.regular === undefined) return;
  const f = n => Number(n || 0).toLocaleString("th-TH");
  /* v2.18: real use only. "ใช้ประจำ" = devices that came back on another day, not everyone who once opened a link */
  const h = '<div><b>' + f(s.regular) + '</b><small>ผู้ใช้ประจำ<br>(กลับมาใช้ซ้ำ)</small></div>'
    + '<div><b>' + f(s.app) + '</b><small>ติดตั้งแอป<br>ในเครื่อง</small></div>'
    + '<div><b>' + f(s.today) + '</b><small>ใช้งาน<br>วันนี้</small></div>'
    + '<div class="on"><b>' + f(s.online) + '</b><small>ออนไลน์<br>ตอนนี้</small></div>';
  ["ustats", "ustats2"].forEach(id => { const el = $(id); if (el) { el.innerHTML = h; el.hidden = false; } });
}
async function usersCount() {
  try { statsShow(JSON.parse(localStorage.getItem("ustats"))); } catch (e) {}
  if (navigator.onLine === false || document.hidden) return;
  try {
    await cfDev();
    let s, last = 0;
    try { last = +localStorage.getItem("helloAt") || 0; } catch (e) {}
    if (Date.now() - last > 30 * 60000) {
      const os = /Android/.test(navigator.userAgent) ? "android" : /iPhone|iPad|iPod/.test(navigator.userAgent) ? "ios" : "other";
      s = await cfCall("/hello", { app: pushStandalone() || !!window.Capacitor, os });
      try { localStorage.setItem("helloAt", Date.now()); } catch (e) {}
    } else s = await (await fetch(CF_API + "/stats")).json();
    statsShow(s);
    try { localStorage.setItem("ustats", JSON.stringify(s)); } catch (e) {}
  } catch (e) {}
}
setInterval(() => { if (!document.hidden) usersCount(); }, 60000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) setTimeout(usersCount, 1500); });

/* ---------- what's new: shown once after every update (rule from the owner: every update gets this popup) ----------
   Add the newest version at the top of NEW_LOG. A user who skipped versions sees everything since the last one they saw. */
const NEW_LOG = [
  ["2.17", [
    ["🎣", "ตำราหน้าดินมาแล้ว", "แท็บ “ตำรา” มีปุ่มใหม่ “หน้าดิน” ตะกั่ววิ่งกับตะกั่วล่าง ใช้แบบไหนกับหมายทรายหรือหมายหิน ดูภาพใต้น้ำขยับได้ วิธีผูกทีละขั้น และตัวช่วยเลือกชุดกับน้ำหนักตะกั่วตามน้ำวันนี้"],
  ]],
  ["2.15", [
    ["📲", "วิธีติดตั้งแอปแบบละเอียด", "ปุ่มใหม่ด้านบนหน้ากราฟน้ำ สอนติดตั้งลงมือถือทีละขั้น ทั้ง iPhone และ Android มีรูปปุ่มให้ดู เปิดจากไลน์หรือเฟซก็มีวิธีบอก ติดตั้งแล้วเปิดเร็ว ใช้ได้แม้ไม่มีเน็ต ส่งลิงก์ให้เพื่อนได้ด้วย"],
  ]],
  ["2.13", [
    ["🐟", "ตำราอาจิ มาแล้ว", "แท็บ “ตำรา” มีตำราอาจิ 2 ฉบับ ฉบับญี่ปุ่น และฉบับไทยไมโครเกมตามสะพาน ท่าเรือ เน้นตกกลางวัน พร้อมรูปการ์ตูน ตัวช่วยเลือกน้ำหนักจิ๊กหัว และดูช่วงน้ำไหลวันนี้"],
    ["🛒", "แท็บร้านค้า", "อุปกรณ์ที่แอดมินคัดมาให้ กดดูแล้วสั่งในร้านค้าออนไลน์ได้เลย"],
    ["🏪", "ร้านตกปลา / ฝากร้าน", "ในแท็บร้านค้า รวมร้านอุปกรณ์และเรือตกปลา กดโทร ทักไลน์ เปิดเพจ นำทางได้ทันที มีร้านหรือเรือ ฝากร้านได้ เดือนละ 99 บาท"],
    ["☕", "เลี้ยงกาแฟแอดมิน", "แอปยังใช้ฟรีเหมือนเดิม ใครอยากช่วยค่าเซิร์ฟเวอร์ กดปุ่มท้ายหน้าน้ำขึ้นลง สแกนพร้อมเพย์ได้เลย ขอบคุณครับ 🙏"],
  ]],
  ["2.12", [
    ["🖼️", "แก้รูปในโพสต์ไม่ขึ้น", "รูปที่น้าๆ แนบในหน้าชุมชนและรูปหมาย ตอนนี้ขึ้นครบแล้ว รวมถึงรูปที่โพสต์ไว้ก่อนหน้านี้ ขออภัยที่ทำให้รอครับ 🙏"],
  ]],
  ["2.11", [
    ["📍", "เพิ่มสถานีน้ำอีก 11 แห่ง รวมเป็น 28 สถานี", "ชุมพร (เกาะมัตโพน) ขอบคุณน้ามิตรที่ขอมาครับ · อ่าวไทย: สันดอนเจ้าพระยา บางปะกง มาบตาพุด บางสะพาน เกาะปราบ (สุราษฎร์) ปัตตานี นราธิวาส · อันดามัน: คุระบุรี ทับละมุ (พังงา) ปากน้ำตรัง"],
    ["🧭", "เลือกสถานีใกล้ฉัน", "กดชื่อสถานีด้านบน แล้วกด “เลือกสถานีใกล้ฉัน” แอปจะเลือกสถานีที่ใกล้ที่สุดให้ ทุกสถานีใหม่คำนวณจากมาตราน้ำ กรมอุทกศาสตร์ ปี 2570 ดูได้ถึงปี 2573"],
  ]],
  ["2.10", [
    ["📍", "เพิ่มสถานีน้ำ ตราด", "สถานีแหลมงอบ (ตราด) คำนวณจากมาตราน้ำ กรมอุทกศาสตร์ ปี 2570 ดูได้ถึงปี 2573 ขอบคุณคุณ Peerada ที่ขอมาครับ"],
  ]],
  ["2.9", [
    ["🟢", "หมายของน้าๆ เป็นจุดกลม", "เปลี่ยนหมุดเป็นจุดสีเล็กๆ หลายสี ไม่รกจอ แตะจุดเพื่อดูรายละเอียดเหมือนเดิม จุดที่เลือกจะใหญ่ขึ้น"],
  ]],
  ["2.8", [
    ["📍", "เพิ่มสถานีน้ำ ภูเก็ต", "สถานีเกาะตะเภาน้อย (ภูเก็ต) คำนวณจากมาตราน้ำ กรมอุทกศาสตร์ ปี 2570 ดูได้ถึงปี 2573 ขอบคุณน้องไอซ์ที่ขอมาครับ"],
    ["✅", "เช็คความแม่นปีหน้าแล้ว", "เทียบค่าคำนวณปี 2570 ของแอปกับตารางจริงของกรมอุทกศาสตร์ครบทุกสถานี ระดับน้ำคลาด 2–7 ซม. เวลาคลาดราว 10 นาที (อันดามัน) ถึง 20 นาที (อ่าวไทย)"],
  ]],
  ["2.7", [
    ["🦑", "แท็บใหม่ “ตำราหมึก”", "วิชาหมึกหอมจากฝั่ง หมึกกระดอง หมึกบนเรือ สีโย การจม พร้อมรูปการ์ตูนโยและหมึก อิงเทคนิคโปรญี่ปุ่น (ไกด์มือใหม่)"],
    ["🌙", "คืนนี้ตกหมึกดีไหม", "คะแนนจากความมืด ดวงจันทร์ กระแสน้ำ และลม บอกช่วงทองของคืน ดูล่วงหน้า 7 คืน"],
    ["⏱️", "ตัวนับจมโย", "ใส่ความลึก แอปนับวินาทีถึงพื้น มีเสียงและสั่นบอกจังหวะกระตุก"],
    ["🎨", "ช่วยเลือกสีโย", "เลือกแสงกับความใสของน้ำ แอปโชว์รูปโยสีที่แนะนำ พร้อมสีสำรอง"],
    ["🔢", "นับหมึก", "กดนับทีละตัวแยกชนิด แชร์ผลคืนนี้ให้เพื่อนได้"],
  ]],
  ["2.6", [
    ["🎨", "โฉมใหม่ทั้งแอป", "สว่าง อ่านง่าย กราฟน้ำพร้อมลูกศรหัวน้ำ ท้ายน้ำ เขียวขึ้น แดงลง"],
    ["📍", "ปักหมายแม่นยำ ใช้ได้แม้ไม่มีเน็ต", "นำทางบนแผนที่จริง เข็มทิศชี้ทาง วัดระยะ กม./ไมล์ทะเล"],
    ["🌬️", "ลม ฝน คลื่น จากแบบจำลองจริง", "ปักหมุดเช็คลมตรงจุด เรดาร์ฝนสด ฝนเป็นมิลลิเมตรตามเกณฑ์กรมอุตุฯ"],
    ["🎣", "เครื่องมือนักตกปลา", "วัดเรือลอย บันทึกเส้นทางและย้อนกลับ ปุ่มฉุกเฉิน SOS โหมดกลางคืน ปฏิทินน้ำทั้งเดือน การ์ดรูปปลา"],
    ["💬", "ชุมชนสด เหมือนเฟซ", "โพสต์ขึ้นทันที คอมเมนต์ ตอบกลับ กระดิ่งแจ้งเตือน"],
    ["🔔", "แจ้งเตือนเข้ามือถือ", "เปิดได้ที่กระดิ่ง หน้าชุมชน รู้ทันทีเมื่อมีคนคอมเมนต์หรือมีรายงานใหม่"],
    ["🟢", "ดูจำนวนน้าๆ ที่ใช้แอป", "ผู้ใช้ทั้งหมด ติดตั้งแอป ใช้วันนี้ และออนไลน์ตอนนี้"],
  ]],
];
const NEW_VER = NEW_LOG[0][0];
const verNum = v => v.split(".").reduce((a, x) => a * 100 + (+x || 0), 0);
function whatsNew(force) {
  let seen = "";
  try { seen = localStorage.getItem("whatsNew") || ""; } catch (e) {}
  if (!force && seen === NEW_VER) return;
  if (!force && !$("sheet").hidden) { setTimeout(whatsNew, 4000); return; }
  const fresh = NEW_LOG.filter(v => force ? v === NEW_LOG[0] : !seen || verNum(v[0]) > verNum(seen));
  const list = [].concat(...fresh.map(v => v[1]));
  if (!list.length) { try { localStorage.setItem("whatsNew", NEW_VER); } catch (e) {} return; }
  openSheet('<div class="wnew"><span class="wtag">อัปเดตเวอร์ชัน ' + NEW_VER + '</span><h2>มีอะไรใหม่ในแอป</h2>'
    + list.map(r => '<div class="wrow"><span class="wi">' + r[0] + '</span><span><b>' + r[1] + '</b><small>' + r[2] + '</small></span></div>').join("")
    + (pushStandalone() || window.Capacitor ? "" : '<p class="wtip">💡 กด “ติดตั้ง” หรือ “เพิ่มไปยังหน้าจอโฮม” จะได้เปิดเร็วเหมือนแอป และรับแจ้งเตือนได้</p>')
    + '<button class="btn main wgo" onclick="closeSheet()">เริ่มใช้งาน</button></div>');
  try { localStorage.setItem("whatsNew", NEW_VER); } catch (e) {}
}
setTimeout(whatsNew, 1800);
