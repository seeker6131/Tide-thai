/* ================= v2.13 helping the app pay its way =================
   1. sponsored tackle shops and fishing boats near the chosen station (admin adds them)
   2. shop links next to the egi colours in the squid guide (affiliate links the admin pastes in)
   3. "buy the admin a coffee": PromptPay QR and number
   Nothing shows until the admin fills it in, so the app looks the same as before until then. */
const mn = { cfg: null, shops: [], at: 0, busy: null, st: "" };
const MN_AFF = [["pink_gold", "ผ้าชมพู เทปทอง"], ["orange_gold", "ผ้าส้ม เทปทอง"], ["brown_red", "ผ้าน้ำตาล เทปแดง"], ["olive_silver", "ผ้าเขียวขี้ม้า เทปเงิน"],
  ["purple_rainbow", "ผ้าม่วง เทปรุ้ง"], ["white_glow", "ผ้าขาว เรืองแสง"], ["egi_any", "โยตกหมึก (ลิงก์รวม ใช้เมื่อสีนั้นไม่มีลิงก์)"]];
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
  const out = await shrinkPhoto(file);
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
  const c = mn.cfg || {}, aff = c.aff || {};
  mn.qr = c.img || "";
  openSheet('<h2>ตั้งค่ารายได้ (แอดมิน)</h2>'
    + '<h3 class="mnprov">☕ เลี้ยงกาแฟ</h3><label class="mnl">เลขพร้อมเพย์ (เบอร์โทรหรือเลขบัตร)<input class="in" id="mn-pp" maxlength="30" value="' + esc(c.pp || "") + '"></label>'
    + '<label class="mnl">ชื่อบัญชี<input class="in" id="mn-ppn" maxlength="60" value="' + esc(c.ppName || "") + '"></label>'
    + '<label class="mnl">รูปคิวอาร์พร้อมเพย์<input type="file" accept="image/*" onchange="mnPic(this.files[0],\'qr\')"></label>'
    + '<img id="mn-qrthumb" class="mnthumb" alt=""' + (imgOk(c.img) ? ' src="' + esc(c.img) + '"' : " hidden") + ">"
    + (c.img ? '<button class="lnk" onclick="mn.qr=\'\';$(\'mn-qrthumb\').hidden=true">เอารูปคิวอาร์ออก</button>' : "")
    + '<h3 class="mnprov">🛒 ลิงก์นายหน้า ช้อปปี้/ลาซาด้า (ตำราหมึก)</h3><p class="muted small">วางลิงก์ที่ได้จากระบบ Affiliate ช่องไหนว่าง ปุ่มนั้นไม่ขึ้น</p>'
    + MN_AFF.map(a => '<label class="mnl">' + a[1] + '<input class="in" id="mn-a-' + a[0] + '" placeholder="https://s.shopee.co.th/…" value="' + esc(aff[a[0]] || "") + '"></label>').join("")
    + '<p class="muted small" id="mn-msg"></p><button class="btn main" style="width:100%" onclick="mnSaveCfg()">บันทึก</button>');
}
async function mnSaveCfg() {
  const say = (t, bad) => { $("mn-msg").textContent = t; $("mn-msg").style.color = bad ? "var(--bad)" : ""; };
  const aff = {};
  for (const a of MN_AFF) {
    const v = $("mn-a-" + a[0]).value.trim();
    if (v && !mnUrl(v)) return say("ลิงก์ " + a[1] + " ต้องขึ้นต้นด้วย https://", true);
    if (v) aff[a[0]] = v;
  }
  say("กำลังบันทึก…");
  try {
    const { fs, db } = await rpInit();
    await fs.setDoc(fs.doc(db, "cfg", "money"), { pp: $("mn-pp").value.trim(), ppName: $("mn-ppn").value.trim(), img: mn.qr || "", aff, t: fs.serverTimestamp() });
    await mnLoad(true); closeSheet(); toast("บันทึกแล้ว");
  } catch (e) { say(rpErr(e), true); }
}

/* ---------- shop link under each suggested egi colour ---------- */
const mnSqColor = sqColor;
sqColor = function (light, water) {
  mnSqColor(light, water);
  const aff = (mn.cfg && mn.cfg.aff) || {}, picks = sqColorPick(light || store.get("sqLight", "dim"), water || store.get("sqWater", "mid"));
  let any = false;
  document.querySelectorAll("#sheet .sqpick").forEach((el, i) => {
    const k = picks[i] && picks[i][0] + "_" + picks[i][1], u = mnUrl(aff[k]) || mnUrl(aff.egi_any);
    if (!u) return;
    any = true;
    el.insertAdjacentHTML("beforeend", '<a class="mnaff" href="' + esc(u) + '" target="_blank" rel="noopener sponsored">🛒 ดูโยสีนี้ในร้านค้าออนไลน์</a>');
  });
  if (any) document.querySelector("#sheet").insertAdjacentHTML("beforeend", '<p class="muted small">ลิงก์ร้านค้าเป็นลิงก์นายหน้า ถ้าซื้อผ่านลิงก์ แอปได้ค่าคอมเล็กน้อยไว้จ่ายค่าเซิร์ฟเวอร์ ราคาเท่าเดิมครับ</p>');
};

/* redraw the sponsor card when the station changes */
const mnDraw = drawTide;
drawTide = function () { const r = mnDraw.apply(this, arguments); mnRender(); return r; };
setTimeout(() => { mnLoad(); rpInit().then(() => { mn.st = ""; mnRender(); }).catch(() => {}); }, 1200);
