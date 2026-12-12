/* ================= v2.13 helping the app pay its way =================
   1. sponsored tackle shops and fishing boats near the chosen station (admin adds them)
   2. the shop tab: gear the admin posts with a picture, a note and a shop (affiliate) link
   3. "buy the admin a coffee": PromptPay QR and number
   Nothing shows until the admin fills it in, so the app looks the same as before until then. */
const mn = { cfg: null, shops: [], at: 0, busy: null, st: "" };
const mnActive = s => !s.until || s.until > Date.now();
async function mnLoad(force) {
  if (mn.busy) return mn.busy;
  if (!force && mn.at && Date.now() - mn.at < 600000) return;
  mn.busy = (async () => {
    try {
      const [c, s] = await Promise.all([cfFs.getDoc(cfFs.doc(cfDb, "cfg", "money")), cfFs.getDocs(cfFs.collection(cfDb, "shops"))]);
      mn.cfg = c.exists() ? c.data() : {};
      mn.shops = s.docs.map(d => Object.assign({ id: d.id }, d.data()));
      mn.at = Date.now();
    } catch (e) {}
    mn.busy = null; mn.st = "";
    mnRender();
  })();
  return mn.busy;
}
const mnTel = p => String(p || "").replace(/[^\d+]/g, "");
function mnLine(l) {
  l = String(l || "").trim();
  if (!l) return "";
  if (/^https:\/\//.test(l)) return l;
  return "https://line.me/R/ti/p/" + encodeURIComponent(l.startsWith("@") ? l : "~" + l);
}
const mnUrl = u => typeof u === "string" && /^https:\/\/[^\s"'<>]+$/.test(u) ? u : "";
function mnNear(lat, lon, n, km) {
  return mn.shops.filter(mnActive).map(s => Object.assign({ km: distKm({ lat, lon }, { lat: s.lat, lon: s.lon }) }, s))
    .filter(s => !km || s.km <= km).sort((a, b) => a.km - b.km).slice(0, n || 99);
}
function mnShopHtml(s, admin) {
  const img = imgOk(s.img) ? '<img src="' + esc(s.img) + '" alt="" loading="lazy">' : '<span class="mnico">' + (s.kind === "boat" ? "🚤" : "🏪") + "</span>";
  const b = [];
  if (mnTel(s.phone)) b.push('<a class="mnb" href="tel:' + esc(mnTel(s.phone)) + '">📞 โทร</a>');
  if (mnLine(s.line)) b.push('<a class="mnb line" href="' + esc(mnLine(s.line)) + '" target="_blank" rel="noopener">LINE</a>');
  if (mnUrl(s.fb)) b.push('<a class="mnb fb" href="' + esc(s.fb) + '" target="_blank" rel="noopener">เพจ</a>');
  b.push('<a class="mnb" href="https://www.google.com/maps/dir/?api=1&destination=' + (+s.lat).toFixed(5) + "," + (+s.lon).toFixed(5) + '" target="_blank" rel="noopener">🧭 นำทาง</a>');
  return '<div class="mnshop">' + img + '<div class="mntx"><b>' + esc(s.name) + "</b><small>" + (s.kind === "boat" ? "เรือตกปลา" : "ร้านอุปกรณ์") + (s.prov ? " · จ." + esc(s.prov) : "")
    + (s.km != null ? " · ห่าง " + (s.km < 10 ? s.km.toFixed(1) : Math.round(s.km)) + " กม." : "") + "</small>"
    + (s.note ? '<p>' + esc(s.note) + "</p>" : "") + '<div class="mnbs">' + b.join("") + "</div>"
    + (admin ? '<div class="mnadm"><button class="lnk" onclick="mnEdit(\'' + s.id + '\')">แก้ไข</button>'
      + (mnActive(s) ? "" : ' <span class="muted small">หมดอายุแล้ว ไม่โชว์ให้ผู้ใช้เห็น</span>') + "</div>" : "") + "</div></div>";
}
/* the card on the tide page: up to 3 sponsors within 120 km of the chosen station */
function mnRender() {
  const box = $("mn-shops"), cof = $("mn-coffee"), adm = $("mn-admin");
  if (!box || !station) return;
  const admin = !!(typeof rp !== "undefined" && rp.admin);
  const near = mnNear(station.lat, station.lon, 3, 120);
  if (adm) adm.hidden = !admin;
  if (cof) cof.hidden = !(mn.cfg && (mn.cfg.pp || imgOk(mn.cfg.img)));
  if (mn.st === station.id + near.length + admin) return;
  mn.st = station.id + near.length + admin;
  if (!near.length && !admin) { box.hidden = true; box.innerHTML = ""; return; }
  box.hidden = false;
  box.innerHTML = '<h2 class="mnh">ร้าน เรือ แนะนำใกล้' + esc(stName(station)) + '<span class="mntag">ผู้สนับสนุน</span></h2>'
    + (near.length ? near.map(s => mnShopHtml(s)).join("") : '<p class="muted small">ยังไม่มีร้านหรือเรือแถวนี้ (ข้อความนี้แอดมินเห็นคนเดียว)</p>')
    + '<div class="mnfoot"><button class="lnk" onclick="mnAll()">ดูร้านและเรือทั้งหมด ›</button>'
    + (admin ? '<button class="lnk" onclick="mnEdit()">+ เพิ่มร้าน/เรือ</button>' : "") + "</div>";
}
function mnAll() {
  const admin = !!rp.admin, list = (admin ? mn.shops : mn.shops.filter(mnActive)).map(s => Object.assign({ km: distKm({ lat: station.lat, lon: station.lon }, { lat: s.lat, lon: s.lon }) }, s));
  const prov = {};
  list.sort((a, b) => a.km - b.km).forEach(s => { (prov[s.prov || "อื่นๆ"] = prov[s.prov || "อื่นๆ"] || []).push(s); });
  openSheet('<h2>ร้านอุปกรณ์ และเรือตกปลา</h2><p class="muted small">ร้านและเรือที่สนับสนุนแอป เรียงจากใกล้สถานี' + esc(stName(station)) + "</p>"
    + (admin ? '<button class="btn main" style="width:100%;margin:6px 0 10px" onclick="mnEdit()">+ เพิ่มร้าน/เรือ</button>' : "")
    + (list.length ? Object.keys(prov).map(p => '<h3 class="mnprov">' + (p === "อื่นๆ" ? p : "จ." + esc(p)) + "</h3>" + prov[p].map(s => mnShopHtml(s, admin)).join("")).join("") : '<p class="muted">ยังไม่มีรายการ</p>')
    + '<p class="muted small">อยากให้ร้านหรือเรือของคุณขึ้นที่นี่ ทักเพจ Toey Seafishingclub</p>');
}

/* ---------- admin: add or edit a shop / boat ---------- */
function mnEdit(id) {
  if (!rp.admin) return;
  const s = mn.shops.find(x => x.id === id) || { kind: "shop", lat: station.lat, lon: station.lon, prov: stProv(station) };
  mn.form = { id: s.id || "", img: s.img || "", lat: s.lat, lon: s.lon };
  const until = s.until ? new Date(s.until - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10) : "";
  openSheet('<h2>' + (s.id ? "แก้ไข" : "เพิ่ม") + 'ร้าน/เรือ (แอดมิน)</h2>'
    + '<div class="sqseg"><button id="mn-k-shop" class="' + (s.kind === "shop" ? "on" : "") + '" onclick="mnKind(\'shop\')">🏪 ร้านอุปกรณ์</button><button id="mn-k-boat" class="' + (s.kind === "boat" ? "on" : "") + '" onclick="mnKind(\'boat\')">🚤 เรือตกปลา</button></div>'
    + '<label class="mnl">ชื่อ<input class="in" id="mn-name" maxlength="60" value="' + esc(s.name || "") + '"></label>'
    + '<label class="mnl">จังหวัด<input class="in" id="mn-prov" maxlength="40" value="' + esc(s.prov || "") + '"></label>'
    + '<label class="mnl">เบอร์โทร<input class="in" id="mn-phone" inputmode="tel" maxlength="20" value="' + esc(s.phone || "") + '"></label>'
    + '<label class="mnl">LINE (ไอดี เช่น @shop หรือลิงก์)<input class="in" id="mn-line" maxlength="60" value="' + esc(s.line || "") + '"></label>'
    + '<label class="mnl">ลิงก์เพจเฟซบุ๊ก (https://…)<input class="in" id="mn-fb" maxlength="400" value="' + esc(s.fb || "") + '"></label>'
    + '<label class="mnl">รายละเอียดสั้นๆ<textarea class="in" id="mn-note" maxlength="300">' + esc(s.note || "") + "</textarea></label>"
    + '<label class="mnl">ตำแหน่ง (วางพิกัด หรือลิงก์ Google Maps ได้)<input class="in" id="mn-pos" value="' + (+s.lat).toFixed(5) + ", " + (+s.lon).toFixed(5) + '"></label>'
    + '<button class="lnk" onclick="mnGps()">📍 ใช้ตำแหน่งที่ยืนอยู่ตอนนี้</button>'
    + '<label class="mnl">โชว์ถึงวันที่ (เว้นว่าง = ไม่มีกำหนด)<input class="in" type="date" id="mn-until" value="' + until + '"></label>'
    + '<label class="mnl">รูปร้าน/เรือ<input type="file" accept="image/*" onchange="mnPic(this.files[0],\'form\')"></label>'
    + '<img id="mn-thumb" class="mnthumb" alt=""' + (imgOk(s.img) ? ' src="' + esc(s.img) + '"' : " hidden") + ">"
    + '<p class="muted small" id="mn-msg"></p><button class="btn main" style="width:100%" onclick="mnSave()">บันทึก</button>'
    + (s.id ? '<button class="btn" style="width:100%;margin-top:8px;color:var(--bad)" onclick="mnDel(\'' + s.id + '\')">ลบรายการนี้</button>' : ""));
  mn.form.kind = s.kind;
}
function mnKind(k) { mn.form.kind = k; $("mn-k-shop").classList.toggle("on", k === "shop"); $("mn-k-boat").classList.toggle("on", k === "boat"); }
function mnPos(t) {
  const m = String(t).match(/(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/) || String(t).match(/@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/);
  return m ? { lat: +m[1], lon: +m[2] } : null;
}
function mnGps() {
  if (!navigator.geolocation) return toast("เครื่องนี้หาตำแหน่งไม่ได้", true);
  navigator.geolocation.getCurrentPosition(p => { $("mn-pos").value = p.coords.latitude.toFixed(5) + ", " + p.coords.longitude.toFixed(5); toast("ได้ตำแหน่งแล้ว"); },
    () => toast("หาตำแหน่งไม่ได้", true), { enableHighAccuracy: true, timeout: 15000 });
}
async function mnPic(file, where) {
  if (!file) return;
  const out = await mnShrink(file);
  if (!out) return toast("ใช้รูปนี้ไม่ได้ ลองรูปอื่น", true);
  if (where === "form") { mn.form.img = out; $("mn-thumb").src = out; $("mn-thumb").hidden = false; }
  else { mn.qr = out; $("mn-qrthumb").src = out; $("mn-qrthumb").hidden = false; }
}
async function mnSave() {
  const f = mn.form, pos = mnPos($("mn-pos").value), name = $("mn-name").value.trim(), fb = $("mn-fb").value.trim(), u = $("mn-until").value;
  const say = (t, bad) => { $("mn-msg").textContent = t; $("mn-msg").style.color = bad ? "var(--bad)" : ""; };
  if (!name) return say("ใส่ชื่อร้านหรือเรือก่อน", true);
  if (!pos) return say("ตำแหน่งไม่ถูก ใส่เป็น ละติจูด, ลองจิจูด เช่น 12.67, 101.27", true);
  if (fb && !mnUrl(fb)) return say("ลิงก์เพจต้องขึ้นต้นด้วย https://", true);
  const d = { name, kind: f.kind || "shop", prov: $("mn-prov").value.trim().replace(/^จ\.\s*/, ""), lat: pos.lat, lon: pos.lon, phone: $("mn-phone").value.trim(),
    line: $("mn-line").value.trim(), fb, note: $("mn-note").value.trim(), img: f.img || "", until: u ? new Date(u + "T23:59:59").getTime() : 0, t: cfFs.serverTimestamp() };
  say("กำลังบันทึก…");
  try {
    const { fs, db } = await rpInit();
    await fs.setDoc(fs.doc(db, "shops", f.id || cfId()), d);
    await mnLoad(true); closeSheet(); toast("บันทึกแล้ว");
  } catch (e) { say(rpErr(e), true); }
}
async function mnDel(id) {
  if (!confirm("ลบรายการนี้?")) return;
  try { const { fs, db } = await rpInit(); await fs.deleteDoc(fs.doc(db, "shops", id)); await mnLoad(true); closeSheet(); toast("ลบแล้ว"); }
  catch (e) { toast(rpErr(e), true); }
}

/* ---------- buy the admin a coffee ---------- */
function mnCoffee() {
  const c = mn.cfg || {};
  openSheet('<div class="mncof"><h2>☕ เลี้ยงกาแฟแอดมิน</h2><p class="muted">แอปนี้ใช้ฟรี ไม่มีโฆษณา ถ้าช่วยให้ตกปลาสนุกขึ้น เลี้ยงกาแฟแอดมินได้ตามใจ ช่วยค่าเซิร์ฟเวอร์และค่าข้อมูลครับ 🙏</p>'
    + (imgOk(c.img) ? '<img class="mnqr" src="' + esc(c.img) + '" alt="คิวอาร์ พร้อมเพย์">' : "")
    + (c.pp ? '<p class="mnpp">พร้อมเพย์ <b>' + esc(c.pp) + "</b>" + (c.ppName ? "<br><small>" + esc(c.ppName) + "</small>" : "") + "</p>"
      + '<button class="btn main" onclick="copyText(\'' + esc(c.pp).replace(/'/g, "") + '\',\'คัดลอกเลขพร้อมเพย์แล้ว\')">คัดลอกเลขพร้อมเพย์</button>' : "")
    + '<p class="muted small">บันทึกรูปคิวอาร์ แล้วเปิดแอปธนาคาร เลือกสแกนจากรูปในเครื่อง</p></div>');
}

/* ---------- admin: money settings ---------- */
function mnSettings() {
  if (!rp.admin) return;
  const c = mn.cfg || {};
  mn.qr = c.img || "";
  openSheet('<h2>ตั้งค่ารายได้ (แอดมิน)</h2>'
    + '<h3 class="mnprov">☕ เลี้ยงกาแฟ</h3><label class="mnl">เลขพร้อมเพย์ (เบอร์โทรหรือเลขบัตร)<input class="in" id="mn-pp" maxlength="30" value="' + esc(c.pp || "") + '"></label>'
    + '<label class="mnl">ชื่อบัญชี<input class="in" id="mn-ppn" maxlength="60" value="' + esc(c.ppName || "") + '"></label>'
    + '<label class="mnl">รูปคิวอาร์พร้อมเพย์<input type="file" accept="image/*" onchange="mnPic(this.files[0],\'qr\')"></label>'
    + '<img id="mn-qrthumb" class="mnthumb" alt=""' + (imgOk(c.img) ? ' src="' + esc(c.img) + '"' : " hidden") + ">"
    + (c.img ? '<button class="lnk" onclick="mn.qr=\'\';$(\'mn-qrthumb\').hidden=true">เอารูปคิวอาร์ออก</button>' : "")
    + '<p class="muted small" id="mn-msg"></p><button class="btn main" style="width:100%" onclick="mnSaveCfg()">บันทึก</button>');
}
async function mnSaveCfg() {
  const say = (t, bad) => { $("mn-msg").textContent = t; $("mn-msg").style.color = bad ? "var(--bad)" : ""; };
  say("กำลังบันทึก…");
  try {
    const { fs, db } = await rpInit();
    await fs.setDoc(fs.doc(db, "cfg", "money"), { pp: $("mn-pp").value.trim(), ppName: $("mn-ppn").value.trim(), img: mn.qr || "", t: fs.serverTimestamp() });
    await mnLoad(true); closeSheet(); toast("บันทึกแล้ว");
  } catch (e) { say(rpErr(e), true); }
}


/* redraw the sponsor card when the station changes */
const mnDraw = drawTide;
drawTide = function () { const r = mnDraw.apply(this, arguments); mnRender(); return r; };
setTimeout(() => { mnLoad(); rpInit().then(() => { mn.st = ""; mnRender(); }).catch(() => {}); }, 1200);

/* ---------- the shop tab: products the admin posts (picture, note, shop link) ---------- */
const sh = { items: [], at: 0, cat: "", busy: null };
const SH_CATS = ["อาจิ", "หมึก", "สาย", "เหยื่อ", "คัน รอก", "อุปกรณ์"];
async function shLoad(force) {
  if (sh.busy) return sh.busy;
  if (!force && sh.at && Date.now() - sh.at < 300000) return;
  sh.busy = (async () => {
    try {
      const s = await cfFs.getDocs(cfFs.collection(cfDb, "items"));
      sh.items = s.docs.map(d => Object.assign({ id: d.id }, d.data()));
      sh.items.sort((a, b) => (a.ord || 0) - (b.ord || 0) || ((b.t && b.t.ms) || 0) - ((a.t && a.t.ms) || 0));
      sh.at = Date.now();
      shFlag();
    } catch (e) { if (!sh.at) $("sh-list").innerHTML = '<p class="muted">' + (navigator.onLine === false ? "ร้านค้าต้องต่อเน็ต" : "โหลดไม่ได้ ลองใหม่อีกครั้ง") + "</p>"; }
    sh.busy = null;
  })();
  return sh.busy;
}
async function shOpen(cat) {
  if (cat !== undefined) sh.cat = cat;
  shRender();
  try { await rpInit(); } catch (e) {}
  await shLoad();
  shRender();
}
function shGo(cat) { show("shop"); shOpen(cat || ""); }
function shRender() {
  const box = $("sh-list");
  if (!box) return;
  const admin = !!(typeof rp !== "undefined" && rp.admin);
  const cats = SH_CATS.concat(sh.items.map(i => i.cat).filter(c => c && !SH_CATS.includes(c))).filter((c, i, a) => a.indexOf(c) === i && sh.items.some(x => x.cat === c));
  if (sh.cat && !cats.includes(sh.cat)) sh.cat = "";
  $("sh-cats").innerHTML = cats.length ? ['<button class="chip' + (sh.cat ? "" : " on") + '" onclick="shOpen(\'\')">ทั้งหมด</button>']
    .concat(cats.map(c => '<button class="chip' + (sh.cat === c ? " on" : "") + '" onclick="shOpen(\'' + esc(c) + '\')">' + esc(c) + "</button>")).join("") : "";
  $("sh-add").hidden = !admin;
  const list = sh.items.filter(i => !sh.cat || i.cat === sh.cat);
  if (!sh.at) { box.innerHTML = '<p class="muted">กำลังโหลด…</p>'; return; }
  box.innerHTML = list.length ? '<div class="shgrid">' + list.map(i => '<div class="shitem">'
      + (imgOk(i.img) ? '<img src="' + esc(i.img) + '" alt="" loading="lazy">' : '<div class="shnoimg">🎣</div>')
      + '<b>' + esc(i.title) + "</b>" + (i.price ? '<span class="shprice">' + esc(i.price) + "</span>" : "")
      + (i.note ? "<small>" + esc(i.note) + "</small>" : "")
      + (mnUrl(i.url) ? '<a class="mnaff" href="' + esc(i.url) + '" target="_blank" rel="noopener sponsored">🛒 ดูสินค้า</a>' : "")
      + (admin ? '<button class="lnk" onclick="shEdit(\'' + i.id + '\')">แก้ไข</button>' : "") + "</div>").join("") + "</div>"
    : '<p class="muted">' + (admin ? "ยังไม่มีสินค้า กด “+ เพิ่มสินค้า” ด้านบน" : "ยังไม่มีสินค้าในหมวดนี้") + "</p>";
}
function shEdit(id) {
  if (!rp.admin) return;
  const i = sh.items.find(x => x.id === id) || { cat: sh.cat || "" };
  sh.form = { id: i.id || "", img: i.img || "" };
  openSheet('<h2>' + (i.id ? "แก้ไข" : "เพิ่ม") + "สินค้า (แอดมิน)</h2>"
    + '<label class="mnl">ชื่อสินค้า<input class="in" id="sh-title" maxlength="80" value="' + esc(i.title || "") + '"></label>'
    + '<label class="mnl">ลิงก์ร้านค้า (ลิงก์นายหน้าช้อปปี้/ลาซาด้า)<input class="in" id="sh-url" maxlength="400" placeholder="https://s.shopee.co.th/…" value="' + esc(i.url || "") + '"></label>'
    + '<label class="mnl">หมวด<input class="in" id="sh-cat" maxlength="30" list="sh-catl" value="' + esc(i.cat || "") + '"></label>'
    + '<datalist id="sh-catl">' + SH_CATS.map(c => '<option value="' + c + '">').join("") + "</datalist>"
    + '<div class="chips" style="margin-top:6px">' + SH_CATS.map(c => '<button class="chip" onclick="$(\'sh-cat\').value=\'' + c + '\'">' + c + "</button>").join("") + "</div>"
    + '<label class="mnl">ราคา (ไม่ใส่ก็ได้ เช่น 159 บาท)<input class="in" id="sh-price" maxlength="30" value="' + esc(i.price || "") + '"></label>'
    + '<label class="mnl">รายละเอียด<textarea class="in" id="sh-note" maxlength="600">' + esc(i.note || "") + "</textarea></label>"
    + '<label class="mnl">ลำดับ (เลขน้อยขึ้นก่อน)<input class="in" id="sh-ord" inputmode="numeric" value="' + (i.ord || 0) + '"></label>'
    + '<label class="mnl">รูปสินค้า<input type="file" accept="image/*" onchange="shPic(this.files[0])"></label>'
    + '<img id="sh-thumb" class="mnthumb" alt=""' + (imgOk(i.img) ? ' src="' + esc(i.img) + '"' : " hidden") + ">"
    + '<p class="muted small" id="mn-msg"></p><button class="btn main" style="width:100%" onclick="shSave()">บันทึก</button>'
    + (i.id ? '<button class="btn" style="width:100%;margin-top:8px;color:var(--bad)" onclick="shDel(\'' + i.id + '\')">ลบสินค้านี้</button>' : ""));
}
async function shPic(file) {
  if (!file) return;
  const out = await mnShrink(file);
  if (!out) return toast("ใช้รูปนี้ไม่ได้ ลองรูปอื่น", true);
  sh.form.img = out; $("sh-thumb").src = out; $("sh-thumb").hidden = false;
}
async function shSave() {
  const say = (t, bad) => { $("mn-msg").textContent = t; $("mn-msg").style.color = bad ? "var(--bad)" : ""; };
  const title = $("sh-title").value.trim(), url = $("sh-url").value.trim();
  if (!title) return say("ใส่ชื่อสินค้าก่อน", true);
  if (!mnUrl(url)) return say("ลิงก์ต้องขึ้นต้นด้วย https://", true);
  const d = { title, url, cat: $("sh-cat").value.trim(), price: $("sh-price").value.trim(), note: $("sh-note").value.trim(),
    ord: Math.round(+$("sh-ord").value || 0), img: sh.form.img || "", t: cfFs.serverTimestamp() };
  say("กำลังบันทึก…");
  try {
    const { fs, db } = await rpInit();
    await fs.setDoc(fs.doc(db, "items", sh.form.id || cfId()), d);
    await shLoad(true); closeSheet(); shRender(); toast("บันทึกแล้ว");
  } catch (e) { say(rpErr(e), true); }
}
async function shDel(id) {
  if (!confirm("ลบสินค้านี้?")) return;
  try { const { fs, db } = await rpInit(); await fs.deleteDoc(fs.doc(db, "items", id)); await shLoad(true); closeSheet(); shRender(); toast("ลบแล้ว"); }
  catch (e) { toast(rpErr(e), true); }
}
function shFlag() { document.body.classList.toggle("noshop", !sh.items.length && !(typeof rp !== "undefined" && rp.admin)); }
document.body.classList.add("noshop");
setTimeout(() => { shLoad().then(() => rpInit()).then(shFlag).catch(() => {}); }, 1500);
/* like shrinkPhoto, on a white page: product pictures often have a see-through background, which turns black in a JPEG */
function mnShrink(file) {
  return new Promise(done => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      let out = "";
      try {
        let side = 900, q = 0.8;
        for (let k = 0; k < 6; k++) {
          const s = Math.min(1, side / Math.max(img.width, img.height)), c = document.createElement("canvas");
          c.width = Math.max(1, Math.round(img.width * s)); c.height = Math.max(1, Math.round(img.height * s));
          const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
          out = c.toDataURL("image/jpeg", q);
          if (out.length <= 300000) break;
          side *= 0.8; q -= 0.08;
        }
      } catch (e) { out = ""; }
      URL.revokeObjectURL(url);
      done(out.startsWith("data:image/jpeg") && out.length >= 1000 && out.length <= 380000 ? out : "");
    };
    img.onerror = () => { URL.revokeObjectURL(url); done(""); };
    img.src = url;
  });
}
