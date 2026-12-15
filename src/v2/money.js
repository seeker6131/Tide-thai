/* ================= v2.13 helping the app pay its way =================
   1. tackle shops and fishing boats: anyone may post theirs ("ฝากร้าน", the admin approves first);
      sponsors the admin marks show on the tide page near the chosen station
   2. the shop tab: gear the admin posts with a picture, a note and a shop (affiliate) link
   3. "buy the admin a coffee": PromptPay QR and number
   Nothing shows until the admin fills it in, so the app looks the same as before until then. */
const mn = { cfg: null, shops: [], at: 0, busy: null, st: "" };
const mnActive = s => s.ok !== false && (!s.until || s.until > Date.now());
const mnAdmin = () => !!(typeof rp !== "undefined" && rp.admin);
async function mnLoad(force) {
  if (mn.busy) { if (!force) return mn.busy; await mn.busy; }
  if (!force && mn.at && Date.now() - mn.at < 600000) return;
  mn.busy = (async () => {
    try {
      await cfDev();
      const [c, s] = await Promise.all([cfFs.getDoc(cfFs.doc(cfDb, "cfg", "money")), cfFs.getDocs(cfFs.collection(cfDb, "shops"))]);
      mn.cfg = c.exists() ? c.data() : {};
      mn.shops = s.docs.map(d => Object.assign({ id: d.id }, d.data()));
      mn.at = Date.now();
    } catch (e) {}
    mn.busy = null; mn.st = "";
    mnRender(); if (current === "shop" && sh.seg === "shops") shRender();
  })();
  return mn.busy;
}
const mnDate = ms => new Date(ms).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "2-digit" });
const mnCode = () => cfMe ? cfMe.uid.slice(0, 8) : "";
const mnTel = p => String(p || "").replace(/[^\d+]/g, "");
function mnLine(l) {
  l = String(l || "").trim();
  if (!l) return "";
  if (/^https:\/\//.test(l)) return l;
  return "https://line.me/R/ti/p/" + encodeURIComponent(l.startsWith("@") ? l : "~" + l);
}
const mnUrl = u => typeof u === "string" && /^https:\/\/[^\s"'<>]+$/.test(u) ? u : "";
function mnNear(lat, lon, n, km) {
  return mn.shops.filter(s => s.sp && mnActive(s)).map(s => Object.assign({ km: distKm({ lat, lon }, { lat: s.lat, lon: s.lon }) }, s))
    .filter(s => !km || s.km <= km).sort((a, b) => a.km - b.km).slice(0, n || 99);
}
function mnShopHtml(s, manage) {
  const img = imgOk(s.img) ? '<img src="' + esc(s.img) + '" alt="" loading="lazy">' : '<span class="mnico">' + (s.kind === "boat" ? "🚤" : "🏪") + "</span>";
  const b = [], admin = mnAdmin();
  const hit = w => ' onclick="mnHit(\'shop:' + s.id + ":" + w + '\')"';
  if (mnTel(s.phone)) b.push('<a class="mnb" href="tel:' + esc(mnTel(s.phone)) + '"' + hit("tel") + ">📞 โทร</a>");
  if (mnLine(s.line)) b.push('<a class="mnb line" href="' + esc(mnLine(s.line)) + '" target="_blank" rel="noopener"' + hit("line") + ">LINE</a>");
  if (mnUrl(s.fb)) b.push('<a class="mnb fb" href="' + esc(s.fb) + '" target="_blank" rel="noopener"' + hit("fb") + ">เพจ</a>");
  b.push('<a class="mnb" href="https://www.google.com/maps/dir/?api=1&destination=' + (+s.lat).toFixed(5) + "," + (+s.lon).toFixed(5) + '" target="_blank" rel="noopener"' + hit("map") + ">🧭 นำทาง</a>");
  const now = Date.now(), unpaid = s.paid !== undefined && s.paid < now;
  const tools = manage && (admin || s.mine) ? '<div class="mnadm">'
    + (s.ok === false ? '<span class="mnwait">แอดมินซ่อนไว้</span> ' : "")
    + (s.paid !== undefined ? '<span class="' + (unpaid ? "mnwait" : "mnpaid") + '">' + (unpaid ? "หมดอายุ ไม่ขึ้นให้คนอื่นเห็น" : "ฝากร้านถึง " + mnDate(s.paid)) + "</span> " : "")
    + (admin && s.code ? '<span class="muted small">รหัส ' + esc(s.code) + "</span> " : "") + (admin ? hitTag("shop:" + s.id) + " " : "")
    + (s.mine && !admin && s.paid !== undefined ? '<button class="lnk" onclick="mnSubSheet()">ต่ออายุ</button> ' : "")
    + '<button class="lnk" onclick="mnEdit(\'' + s.id + '\')">แก้ไข</button>'
    + (admin && s.ok !== false && s.sp && s.until && s.until < now ? ' <span class="muted small">หมดเวลาสปอนเซอร์แล้ว</span>' : "") + "</div>" : "";
  return '<div class="mnshop">' + img + '<div class="mntx"><b>' + esc(s.name) + (s.sp && mnActive(s) ? ' <span class="mntag sm">แนะนำ</span>' : "") + "</b><small>" + (s.kind === "boat" ? "เรือตกปลา" : "ร้านอุปกรณ์") + (s.prov ? " · จ." + esc(s.prov) : "")
    + (s.km != null ? " · ห่าง " + (s.km < 10 ? s.km.toFixed(1) : Math.round(s.km)) + " กม." : "") + "</small>"
    + (s.note ? '<p>' + esc(s.note) + "</p>" : "") + '<div class="mnbs">' + b.join("") + "</div>" + tools + "</div></div>";
}
/* the card on the tide page: up to 3 sponsors within 120 km of the chosen station */
function mnRender() {
  const box = $("mn-shops"), cof = $("mn-coffee"), adm = $("mn-admin");
  if (!box || !station) return;
  const admin = mnAdmin();
  const near = mnNear(station.lat, station.lon, 3, 120);
  if (adm) adm.hidden = !admin;
  if (cof) cof.hidden = !(mn.cfg && (mn.cfg.pp || imgOk(mn.cfg.img)));
  const key = station.id + near.map(s => s.id).join() + admin;
  if (mn.st === key) return;
  mn.st = key;
  if (!near.length && !admin) { box.hidden = true; box.innerHTML = ""; return; }
  box.hidden = false;
  box.innerHTML = '<h2 class="mnh">ร้าน เรือ แนะนำใกล้' + esc(stName(station)) + '<span class="mntag">ผู้สนับสนุน</span></h2>'
    + (near.length ? near.map(s => mnShopHtml(s)).join("") : '<p class="muted small">ยังไม่มีสปอนเซอร์แถวนี้ (ข้อความนี้แอดมินเห็นคนเดียว) ติ๊ก “สปอนเซอร์” ในร้านที่ต้องการให้ขึ้นตรงนี้</p>')
    + '<div class="mnfoot"><button class="lnk" onclick="shGo(\'\', \'shops\')">ดูร้านตกปลาทั้งหมด ›</button></div>';
}

/* ---------- admin: add or edit a shop / boat ---------- */
async function mnEdit(id) {
  try { await rpInit(); } catch (e) { return toast(rpErr(e), true); }
  const admin = mnAdmin();
  const s = mn.shops.find(x => x.id === id) || { kind: "shop", lat: station.lat, lon: station.lon, prov: stProv(station) };
  mn.form = { id: s.id || "", img: s.img || "", lat: s.lat, lon: s.lon };
  const until = s.until ? new Date(s.until - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10) : "";
  openSheet('<h2>' + (s.id ? "แก้ไขร้าน/เรือ" : "ฝากร้าน / เรือของคุณ") + (admin ? " (แอดมิน)" : "") + "</h2>"
    + (admin ? "" : '<p class="note yellow small">บันทึกแล้วร้านขึ้นแอปทันที ฝากได้ 1 ร้านหรือ 1 เรือต่อสมาชิก แก้ไขได้ตลอด</p>')
    + '<div class="sqseg"><button id="mn-k-shop" class="' + (s.kind === "shop" ? "on" : "") + '" onclick="mnKind(\'shop\')">🏪 ร้านอุปกรณ์</button><button id="mn-k-boat" class="' + (s.kind === "boat" ? "on" : "") + '" onclick="mnKind(\'boat\')">🚤 เรือตกปลา</button></div>'
    + '<label class="mnl">ชื่อ<input class="in" id="mn-name" maxlength="60" value="' + esc(s.name || "") + '"></label>'
    + '<label class="mnl">จังหวัด<input class="in" id="mn-prov" maxlength="40" value="' + esc(s.prov || "") + '"></label>'
    + '<label class="mnl">เบอร์โทร<input class="in" id="mn-phone" inputmode="tel" maxlength="20" value="' + esc(s.phone || "") + '"></label>'
    + '<label class="mnl">LINE (ไอดี เช่น @shop หรือลิงก์)<input class="in" id="mn-line" maxlength="60" value="' + esc(s.line || "") + '"></label>'
    + '<label class="mnl">ลิงก์เพจเฟซบุ๊ก (https://…)<input class="in" id="mn-fb" maxlength="400" value="' + esc(s.fb || "") + '"></label>'
    + '<label class="mnl">รายละเอียดสั้นๆ<textarea class="in" id="mn-note" maxlength="300">' + esc(s.note || "") + "</textarea></label>"
    + '<p class="mnl">ตำแหน่งร้าน: แตะแผนที่หรือลากหมุด 📍</p><div id="mn-map" class="mnmap"></div>'
    + '<div class="mnposrow"><input class="in" id="mn-pos" onchange="mnPosSet()" value="' + (+s.lat).toFixed(5) + ", " + (+s.lon).toFixed(5) + '"><button class="btn" onclick="mnGps()">📍 ที่ฉันยืน</button></div>'
    + '<p class="muted small">วางพิกัดหรือลิงก์ Google Maps ในช่องนี้ได้</p>'
    + (admin ? '<div class="mnchk"><label><input type="checkbox" id="mn-ok"' + (s.ok !== false ? " checked" : "") + '> อนุมัติแล้ว (ทุกคนเห็น)</label>'
      + '<label><input type="checkbox" id="mn-sp"' + (s.sp ? " checked" : "") + '> สปอนเซอร์ (ขึ้นการ์ดหน้าน้ำ)</label></div>'
      + '<label class="mnl">สปอนเซอร์ถึงวันที่ (เว้นว่าง = ไม่มีกำหนด)<input class="in" type="date" id="mn-until" value="' + until + '"></label>' : "")
    + '<label class="mnl">รูปร้าน/เรือ<input type="file" accept="image/*" onchange="mnPic(this.files[0],\'form\')"></label>'
    + '<img id="mn-thumb" class="mnthumb" alt=""' + (imgOk(s.img) ? ' src="' + esc(s.img) + '"' : " hidden") + ">"
    + '<p class="muted small" id="mn-msg"></p><button class="btn main" style="width:100%" onclick="mnSave()">บันทึก</button>'
    + (s.id ? '<button class="btn" style="width:100%;margin-top:8px;color:var(--bad)" onclick="mnDel(\'' + s.id + '\')">ลบรายการนี้</button>' : ""));
  mn.form.kind = s.kind;
  setTimeout(() => mnMap(s.lat, s.lon, !s.id), 60);
}
/* a small map in the form: tap or drag the pin to place the shop */
function mnMap(lat, lon, far) {
  const el = $("mn-map");
  if (!el || typeof L === "undefined") return;
  if (mn.map) { try { mn.map.remove(); } catch (e) {} }
  mn.map = L.map(el, { zoomControl: true, attributionControl: false }).setView([lat, lon], far ? 11 : 15);
  L.tileLayer(typeof TILES !== "undefined" ? TILES.url : "https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19 }).addTo(mn.map);
  mn.pin = L.marker([lat, lon], { draggable: true }).addTo(mn.map);
  const put = ll => { mn.pin.setLatLng(ll); $("mn-pos").value = ll.lat.toFixed(5) + ", " + ll.lng.toFixed(5); };
  mn.map.on("click", e => put(e.latlng));
  mn.pin.on("dragend", () => put(mn.pin.getLatLng()));
  setTimeout(() => mn.map && mn.map.invalidateSize(), 250);
}
function mnPosSet() { const p = mnPos($("mn-pos").value); if (p && mn.map) { mn.pin.setLatLng([p.lat, p.lon]); mn.map.setView([p.lat, p.lon], 15); } }
function mnKind(k) { mn.form.kind = k; $("mn-k-shop").classList.toggle("on", k === "shop"); $("mn-k-boat").classList.toggle("on", k === "boat"); }
function mnPos(t) {
  const m = String(t).match(/(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/) || String(t).match(/@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/);
  return m ? { lat: +m[1], lon: +m[2] } : null;
}
function mnGps() {
  if (!navigator.geolocation) return toast("เครื่องนี้หาตำแหน่งไม่ได้", true);
  navigator.geolocation.getCurrentPosition(p => { $("mn-pos").value = p.coords.latitude.toFixed(5) + ", " + p.coords.longitude.toFixed(5); mnPosSet(); toast("ได้ตำแหน่งแล้ว"); },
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
  const f = mn.form, pos = mnPos($("mn-pos").value), name = $("mn-name").value.trim(), fb = $("mn-fb").value.trim(), admin = mnAdmin(), u = admin ? $("mn-until").value : "";
  const say = (t, bad) => { $("mn-msg").textContent = t; $("mn-msg").style.color = bad ? "var(--bad)" : ""; };
  if (!name) return say("ใส่ชื่อร้านหรือเรือก่อน", true);
  if (!pos) return say("ตำแหน่งไม่ถูก ใส่เป็น ละติจูด, ลองจิจูด เช่น 12.67, 101.27", true);
  if (fb && !mnUrl(fb)) return say("ลิงก์เพจต้องขึ้นต้นด้วย https://", true);
  const d = { name, kind: f.kind || "shop", prov: $("mn-prov").value.trim().replace(/^จ\.\s*/, ""), lat: pos.lat, lon: pos.lon, phone: $("mn-phone").value.trim(),
    line: $("mn-line").value.trim(), fb, note: $("mn-note").value.trim(), img: f.img || "", until: u ? new Date(u + "T23:59:59").getTime() : 0, t: cfFs.serverTimestamp() };
  if (admin) { d.ok = $("mn-ok").checked; d.sp = $("mn-sp").checked; }
  say("กำลังบันทึก…");
  try {
    const { fs, db } = await rpInit();
    await fs.setDoc(fs.doc(db, "shops", f.id || cfId()), d);
    await mnLoad(true); closeSheet(); toast(admin ? "บันทึกแล้ว" : "บันทึกแล้ว ร้านของคุณขึ้นแอปแล้ว 🎉");
  } catch (e) { say(e.code === "resource-exhausted" ? "ฝากได้ 1 ร้านต่อสมาชิก แก้ไขร้านเดิมแทนได้" : e.code === "permission-denied" && !admin ? "สมาชิกฝากร้านหมดอายุ ต่ออายุก่อนนะครับ" : rpErr(e), true); }
}
/* "ฝากร้าน" costs 99 baht a month: pay by PromptPay, send the slip with your code, the admin unlocks your phone */
async function mnPost() {
  let me;
  try { await rpInit(); me = cfMe; } catch (e) { return toast(rpErr(e), true); }
  if (mnAdmin()) return mnEdit();
  await mnLoad(true);
  const own = mn.shops.find(x => x.mine);
  const sub = await cfFs.getDoc(cfFs.doc(cfDb, "subs", me.uid)).catch(() => null), until = sub && sub.exists() ? sub.data().until || 0 : 0;
  if (until > Date.now()) return mnEdit(own && own.id);
  mnSubSheet(until);
}
function mnSubSheet(until) {
  const c = mn.cfg || {}, code = mnCode();
  openSheet('<div class="mncof"><h2>🏪 ฝากร้าน / เรือ</h2><p class="mnprice"><b>99</b> บาท / เดือน</p>'
    + '<ul class="sqp" style="text-align:left"><li>ร้านหรือเรือของคุณขึ้นในแท็บร้านค้า ให้นักตกปลาทั่วไทยเห็น</li><li>มีปุ่มโทร LINE เพจ และนำทางไปร้าน ปักหมุดบนแผนที่</li><li>ใส่รูป รายละเอียด แก้ไขเองได้ตลอด</li></ul>'
    + (until ? '<p class="mnwait">สมาชิกหมดอายุเมื่อ ' + mnDate(until) + "</p>" : "")
    + '<h3 class="mnprov">วิธีสมัคร ทีละขั้น</h3><ol class="sqp mnsteps" style="text-align:left">'
    + '<li><b>คัดลอกรหัสเครื่อง</b> ด้านล่าง (กดปุ่ม “คัดลอกรหัส”) รหัสนี้เป็นของเครื่องนี้เครื่องเดียว</li>'
    + '<li><b>โอนเงิน</b> ทางพร้อมเพย์ด้านล่าง 1 เดือน 99 บาท · 3 เดือน 297 บาท · 1 ปี 1,188 บาท (บันทึกรูปคิวอาร์ แล้วเปิดแอปธนาคาร เลือกสแกนจากรูปในเครื่อง)</li>'
    + '<li><b>ส่งสลิป + รหัสเครื่อง</b> ทาง LINE ไอดี <b>toey1106</b> (กดปุ่มเขียว “ส่งสลิปทาง LINE”) บอกด้วยว่าโอนกี่เดือน</li>'
    + '<li><b>รอแอดมินปลดล็อค</b> ปกติภายในวัน แอดมินจะตอบกลับทางไลน์</li>'
    + '<li>กลับมาหน้านี้ กด <b>“ปลดล็อคแล้ว? กดเช็คอีกครั้ง”</b> จะเจอฟอร์มลงร้าน</li>'
    + '<li><b>กรอกร้าน</b>: เลือกร้านอุปกรณ์หรือเรือตกปลา ใส่ชื่อ จังหวัด เบอร์โทร ไลน์ เพจ รายละเอียด</li>'
    + '<li><b>ปักหมุด</b>: แตะแผนที่หรือลากหมุดไปที่ร้าน (หรือกด “ที่ฉันยืน” ถ้ายืนอยู่หน้าร้าน) แล้วใส่รูปร้าน</li>'
    + '<li>กด <b>บันทึก</b> ร้านขึ้นแอปทันที แก้ไขได้ตลอดที่แท็บร้านค้า › ร้านตกปลา › ปุ่ม “แก้ไข” ใต้ร้านของคุณ</li>'
    + '<li><b>ต่ออายุ</b>: ใต้ร้านจะบอกวันหมดอายุ ใกล้หมดกด “ต่ออายุ” แล้วทำข้อ 2–3 อีกครั้ง ระบบนับต่อจากวันเดิม ถ้าหมดอายุร้านจะซ่อนไว้ ไม่หาย ต่ออายุแล้วกลับมาเหมือนเดิม</li></ol>'
    + '<p class="mncode">รหัสเครื่องของคุณ<b>' + esc(code) + '</b></p><button class="btn" onclick="copyText(\'' + esc(code) + '\',\'คัดลอกรหัสแล้ว\')">คัดลอกรหัส</button>'
    + (imgOk(c.img) ? '<img class="mnqr" src="' + esc(c.img) + '" alt="คิวอาร์ พร้อมเพย์">' : "")
    + (c.pp ? '<p class="mnpp">พร้อมเพย์ <b>' + esc(c.pp) + "</b>" + (c.ppName ? "<br><small>" + esc(c.ppName) + "</small>" : "") + "</p>" : "")
    + '<a class="btn main" style="display:block;margin:8px 0" href="https://line.me/R/ti/p/~toey1106" target="_blank" rel="noopener">💬 ส่งสลิปทาง LINE (toey1106)</a>'
    + '<button class="btn" style="width:100%" onclick="mnPost()">ปลดล็อคแล้ว? กดเช็คอีกครั้ง</button>'
    + '<p class="muted small">ใช้รหัสเครื่องนี้ในเครื่องนี้เท่านั้น ถ้าเปลี่ยนเครื่องหรือล้างข้อมูลแอป ทัก LINE toey1106 ให้แอดมินย้ายให้</p></div>');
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
  openSheet('<h2>☕ ค่ากาแฟ / พร้อมเพย์</h2><p class="muted small">คิวอาร์นี้ใช้ทั้งปุ่มเลี้ยงกาแฟ และหน้าสมัครฝากร้าน</p>'
    + '<h3 class="mnprov">☕ เลี้ยงกาแฟ</h3><label class="mnl">เลขพร้อมเพย์ (เบอร์โทรหรือเลขบัตร)<input class="in" id="mn-pp" maxlength="30" value="' + esc(c.pp || "") + '"></label>'
    + '<label class="mnl">ชื่อบัญชี<input class="in" id="mn-ppn" maxlength="60" value="' + esc(c.ppName || "") + '"></label>'
    + '<label class="mnl">รูปคิวอาร์พร้อมเพย์<input type="file" accept="image/*" onchange="mnPic(this.files[0],\'qr\')"></label>'
    + '<img id="mn-qrthumb" class="mnthumb" alt=""' + (imgOk(c.img) ? ' src="' + esc(c.img) + '"' : " hidden") + ">"
    + (c.img ? '<button class="lnk" onclick="mn.qr=\'\';$(\'mn-qrthumb\').hidden=true">เอารูปคิวอาร์ออก</button>' : "")
    + '<p class="muted small" id="mn-msg"></p><button class="btn main" style="width:100%" onclick="mnSaveCfg()">บันทึกการตั้งค่ากาแฟ</button>');
}
function mnUnlockSheet() {
  if (!rp.admin) return;
  openSheet('<h2>🔓 ปลดล็อคฝากร้าน</h2>'
    + '<p class="muted small">99 บาท/เดือน · ทำตามนี้ทุกครั้งที่มีคนส่งสลิปมา</p><ol class="sqp mnsteps">'
    + '<li>ลูกค้าส่งสลิป + รหัสเครื่อง 8 ตัว มาทาง LINE toey1106</li>'
    + '<li><b>เปิดแอปธนาคารเช็คว่าเงินเข้าจริง</b> ยอดถูก (อย่าดูแค่รูปสลิป สลิปปลอมได้)</li>'
    + '<li>คัดลอกรหัสจากไลน์ มาวางในช่องด้านล่าง (ตัวพิมพ์เล็กใหญ่ต้องตรง)</li>'
    + '<li>กดตามที่ลูกค้าจ่าย: 99 = +1 เดือน · 297 = +3 เดือน · 1,188 = +1 ปี ระบบนับต่อจากวันหมดอายุเดิมให้เอง</li>'
    + '<li>ขึ้นข้อความสีเขียว “ปลดล็อคแล้ว” = เสร็จ ตอบลูกค้าว่าเข้าแอป ไปที่ร้านค้า › ร้านตกปลา › กดฝากร้าน › กดเช็คอีกครั้ง</li>'
    + '<li>กด “ยกเลิก” = ปิดสมาชิกทันที ร้านซ่อนไว้ (เช่น โอนผิด ขอคืนเงิน)</li>'
    + '<li>อยากให้ร้านไหนขึ้นการ์ด “แนะนำ” ในหน้าน้ำ: ไปที่ร้านนั้น › แก้ไข › ติ๊ก “สปอนเซอร์” ใส่วันหมด</li>'
    + '<li>แอดมินลงร้านเองได้ไม่จำกัด ไม่ต้องปลดล็อค: ร้านค้า › ร้านตกปลา › ฝากร้าน</li></ol>'
    + '<input class="in" id="mn-code" maxlength="8" placeholder="รหัสเครื่อง 8 ตัว" autocapitalize="off" autocomplete="off">'
    + '<div class="sqseg" style="grid-template-columns:repeat(4,1fr)"><button onclick="mnUnlock(30)">+1 เดือน</button><button onclick="mnUnlock(90)">+3 เดือน</button><button onclick="mnUnlock(365)">+1 ปี</button><button onclick="mnUnlock(0)">ยกเลิก</button></div>'
    + '<p class="muted small" id="mn-umsg"></p><div id="mn-subs"></div>');
  mnSubs();
}
async function mnUnlock(days) {
  const code = $("mn-code").value.trim(), say = (t, bad) => { $("mn-umsg").textContent = t; $("mn-umsg").style.color = bad ? "var(--bad)" : "var(--good)"; };
  if (!/^[A-Za-z0-9]{8}$/.test(code)) return say("รหัสต้องมี 8 ตัว", true);
  if (!days && !confirm("ยกเลิกสมาชิกฝากร้านของรหัส " + code + "?")) return;
  try {
    const r = await cfCall("/admin/sub", { code, days });
    say(days ? "ปลดล็อคแล้ว ใช้ได้ถึง " + mnDate(r.until) : "ยกเลิกแล้ว");
    $("mn-code").value = ""; mnSubs(); mnLoad(true);
  } catch (e) { say(e.code === "not-found" ? "ไม่พบรหัสนี้ ตรวจตัวพิมพ์เล็กใหญ่อีกที" : rpErr(e), true); }
}
async function mnSubs() {
  try {
    const r = await cfFs.getDocs(cfFs.collection(cfDb, "subs")), now = Date.now();
    const list = r.docs.map(d => d.data()).sort((a, b) => b.until - a.until);
    const box = $("mn-subs"); if (!box) return;
    box.innerHTML = list.length ? '<table class="sqt"><tr><th>รหัส</th><th>ถึง</th><th>ร้าน</th></tr>' + list.map(x => {
      const shop = mn.shops.find(s => s.code === x.code);
      return "<tr><td>" + esc(x.code || "-") + '</td><td style="color:' + (x.until > now ? "var(--good)" : "var(--bad)") + '">' + mnDate(x.until) + "</td><td>" + esc(shop ? shop.name : "ยังไม่ลงร้าน") + "</td></tr>";
    }).join("") + "</table>" : '<p class="muted small">ยังไม่มีสมาชิก</p>';
  } catch (e) {}
}
async function mnSaveCfg() {
  const say = (t, bad) => { $("mn-msg").textContent = t; $("mn-msg").style.color = bad ? "var(--bad)" : ""; };
  say("กำลังบันทึก…");
  try {
    const { fs, db } = await rpInit();
    await fs.setDoc(fs.doc(db, "cfg", "money"), { pp: $("mn-pp").value.trim(), ppName: $("mn-ppn").value.trim(), img: mn.qr || "", t: fs.serverTimestamp() });
    await mnLoad(true); closeSheet(); toast("บันทึกการตั้งค่าแล้ว");
  } catch (e) { say(rpErr(e), true); }
}


/* redraw the sponsor card when the station changes */
const mnDraw = drawTide;
drawTide = function () { const r = mnDraw.apply(this, arguments); mnRender(); return r; };
setTimeout(() => { mnLoad(); rpInit().then(() => { mn.st = ""; mnRender(); }).catch(() => {}); }, 1200);

/* ---------- the shop tab: products the admin posts (picture, note, shop link) ---------- */
const sh = { items: [], at: 0, cat: "", busy: null, seg: "", kind: "" };
const SH_CATS = ["อาจิ", "หมึก", "หน้าดิน", "สาย", "เหยื่อ", "คัน รอก", "อุปกรณ์"];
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
async function shOpen(cat, seg) {
  if (cat !== undefined) sh.cat = cat;
  if (seg) sh.seg = seg;
  if (!sh.seg) sh.seg = sh.items.length ? "items" : "shops";
  if (sh.seg === "shops") mnLoad(true);
  shRender();
  try { await rpInit(); } catch (e) {}
  await shLoad();
  shRender();
  if (mnAdmin()) hitsLoad().then(() => shRender());
}
function shGo(cat, seg) { show("shop"); shOpen(cat || "", seg || "items"); }
function shSeg(k) { sh.seg = k; shRender(); if (k === "shops") mnLoad(true); }
function shRender() {
  const box = $("sh-list");
  if (!box) return;
  $("sh-s-items").classList.toggle("on", sh.seg === "items"); $("sh-s-shops").classList.toggle("on", sh.seg === "shops");
  $("sh-items").hidden = sh.seg !== "items"; $("sh-shops").hidden = sh.seg !== "shops";
  if (sh.seg === "shops") return shShopsRender();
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
      + (mnUrl(i.url) ? '<a class="mnaff" href="' + esc(i.url) + '" target="_blank" rel="noopener sponsored" onclick="mnHit(\'item:' + i.id + '\')">🛒 ดูสินค้า</a>' : "")
      + (admin ? hitTag("item:" + i.id) + '<button class="lnk" onclick="shEdit(\'' + i.id + '\')">แก้ไข</button>' : "") + "</div>").join("") + "</div>"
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
function shFlag() { document.body.classList.toggle("noshop", !sh.items.length && !mnAdmin()); }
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
/* the shops part of the shop tab: everyone's shops and boats, nearest to the chosen station first */
function shShopsRender() {
  const admin = mnAdmin(), box = $("sh-shoplist");
  const all = mn.shops.map(x => Object.assign({ km: distKm({ lat: station.lat, lon: station.lon }, { lat: x.lat, lon: x.lon }) }, x));
  const now = Date.now(), off = x => x.ok === false || (x.paid !== undefined && x.paid < now);
  const wait = all.filter(off), live = all.filter(x => !off(x) && (!sh.kind || x.kind === sh.kind));
  $("sh-kinds").innerHTML = [["", "ทั้งหมด"], ["shop", "🏪 ร้านอุปกรณ์"], ["boat", "🚤 เรือตกปลา"]]
    .map(k => '<button class="chip' + (sh.kind === k[0] ? " on" : "") + '" onclick="sh.kind=\'' + k[0] + '\';shShopsRender()">' + k[1] + "</button>").join("");
  if (!mn.at) { box.innerHTML = '<p class="muted">กำลังโหลด…</p>'; return; }
  const prov = {};
  live.sort((a, b) => (b.sp && mnActive(b) ? 1 : 0) - (a.sp && mnActive(a) ? 1 : 0) || a.km - b.km)
    .forEach(x => { (prov[x.prov || "อื่นๆ"] = prov[x.prov || "อื่นๆ"] || []).push(x); });
  box.innerHTML = (wait.length ? '<h3 class="mnprov">' + (admin ? "ซ่อนอยู่ / หมดอายุ (" + wait.length + ")" : "ร้านของคุณ (ตอนนี้คนอื่นยังไม่เห็น)") + "</h3>" + wait.map(x => mnShopHtml(x, true)).join("") : "")
    + (live.length ? '<p class="muted small">เรียงจากใกล้สถานี' + esc(stName(station)) + ' (เปลี่ยนสถานีได้ที่หน้าน้ำ)</p>'
      + Object.keys(prov).map(p => '<h3 class="mnprov">' + (p === "อื่นๆ" ? p : "จ." + esc(p)) + "</h3>" + prov[p].map(x => mnShopHtml(x, true)).join("")).join("")
      : '<p class="muted">ยังไม่มีร้านหรือเรือ' + (sh.kind ? "ในหมวดนี้" : "") + " เป็นคนแรกที่ฝากร้านได้เลย</p>");
}
/* reload shops when the server says they changed (same live channel the community uses) */
{ const kick = live.cfKick; live.cfKick = (col, spread) => { kick(col, spread); if (col === "shops" && mn.at) setTimeout(() => mnLoad(true), spread ? 150 + Math.random() * 900 : 30); }; }

/* ---------- the admin's back office: one button, only on the admin's phone ---------- */
function adShow() {
  const a = mnAdmin();
  document.body.classList.toggle("isadmin", a);
  const b = $("ad-fab"); if (b) b.hidden = !a;
}
async function adOpen() {
  if (!mnAdmin()) return;
  await Promise.all([mnLoad(true), shLoad(true)]).catch(() => {});
  const now = Date.now(), c = mn.cfg || {};
  const shops = mn.shops, off = shops.filter(x => x.ok === false || (x.paid !== undefined && x.paid < now)).length;
  const sps = shops.filter(x => x.sp && mnActive(x));
  const paid = shops.filter(x => x.paid !== undefined && x.paid >= now).length;
  let st = {}; try { st = JSON.parse(localStorage.getItem("ustats")) || {}; } catch (e) {}
  const tile = (ico, t, sub, fn) => '<button class="adt" onclick="' + fn + '"><span>' + ico + "</span><b>" + t + "</b><small>" + sub + "</small></button>";
  openSheet('<h2>🛠️ หลังบ้าน (แอดมิน)</h2>'
    + '<div class="adstats"><div><b>' + (st.regular ?? "–") + "</b><small>ใช้ประจำ<br>(กลับมาซ้ำ)</small></div><div><b>" + (st.week ?? "–") + "</b><small>ใช้ใน 7 วัน</small></div><div><b>"
    + (st.today ?? "–") + "</b><small>ใช้วันนี้</small></div></div>"
    + '<div class="adstats"><div><b>' + (st.app ?? "–") + "</b><small>ติดตั้งแอป</small></div><div><b>" + (st.total ?? "–") + "</b><small>เคยเปิด (เครื่อง)</small></div><div><b>"
    + (st.online ?? "–") + "</b><small>ออนไลน์</small></div></div>"
    + '<p class="muted small">ใช้ประจำ = เครื่องที่กลับมาเปิดอีกวัน · เคยเปิด = ทุกเครื่องที่เคยเปิด รวมคนเปิดลิงก์ครั้งเดียว · นับเป็นเครื่อง คนเดียวมีได้หลายเครื่อง (เช่น Safari กับแอปที่ติดตั้ง)</p>'
    + '<h3 class="mnprov">💰 รายได้</h3><div class="adgrid">'
    + tile("☕", "ค่ากาแฟ / พร้อมเพย์", c.pp || imgOk(c.img) ? "ตั้งค่าแล้ว ✓" : "⚠️ ยังไม่ได้ใส่คิวอาร์", "mnSettings()")
    + tile("🔓", "ปลดล็อคฝากร้าน", "สมาชิกที่จ่ายอยู่ " + paid + " ร้าน", "mnUnlockSheet()") + "</div>"
    + '<h3 class="mnprov">🛒 สินค้าช้อปปี้</h3><div class="adgrid">'
    + tile("➕", "เพิ่มสินค้า", "ใส่ลิงก์ รูป ราคา", "shEdit()")
    + tile("📦", "จัดการสินค้า", "มีอยู่ " + sh.items.length + " ชิ้น", "closeSheet();shGo('','items')")
    + tile("📊", "คนกดตะกร้า", "ดูว่าลิงก์ไหนคนสนใจ", "adHits()") + "</div>"
    + '<h3 class="mnprov">🏪 ร้านและเรือ</h3><div class="adgrid">'
    + tile("📍", "ลงร้าน / เรือ", "ลงได้ไม่จำกัด ปักหมุดได้", "mnEdit()")
    + tile("🗂️", "จัดการร้าน", "ทั้งหมด " + shops.length + " · ซ่อน/หมดอายุ " + off, "closeSheet();shGo('','shops')") + "</div>"
    + (sps.length ? '<p class="muted small">⭐ สปอนเซอร์ที่แสดงอยู่: ' + sps.map(x => esc(x.name) + (x.until ? " (ถึง " + mnDate(x.until) + ")" : "")).join(", ") + "</p>"
      : '<p class="muted small">⭐ ยังไม่มีสปอนเซอร์ (ติ๊ก “สปอนเซอร์” ในหน้าแก้ไขร้าน)</p>')
    + '<h3 class="mnprov">📋 อื่นๆ</h3><div class="adgrid">'
    + tile("💬", "ชุมชน", "ลบโพสต์ คอมเมนต์ได้ทุกอัน", "closeSheet();show('report')")
    + tile("📢", "ดูป๊อปอัปมีอะไรใหม่", "หน้าที่ผู้ใช้เห็นตอนอัพเดท", "whatsNew(true)") + "</div>"
    + '<p class="muted small">ปุ่ม 🛠️ นี้เห็นเฉพาะเครื่องแอดมิน (รหัสเครื่อง ' + esc(mnCode()) + ")</p>");
}
setTimeout(() => { rpInit().then(adShow).catch(() => {}); }, 1300);
document.addEventListener("visibilitychange", () => { if (!document.hidden && fb) { const was = rp.admin; cfFs.getDoc(cfFs.doc(cfDb, "admins", rp.uid)).then(d => { rp.admin = d.exists(); if (rp.admin !== was) { mn.st = ""; mnRender(); shFlag(); } adShow(); }).catch(() => {}); } });
