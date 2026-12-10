/* ================= basics ================= */
const $ = id => document.getElementById(id);
const DIRS = ["เหนือ","ตะวันออกเฉียงเหนือ","ตะวันออก","ตะวันออกเฉียงใต้","ใต้","ตะวันตกเฉียงใต้","ตะวันตก","ตะวันตกเฉียงเหนือ"];
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
/* Small key-value store in IndexedDB, falling back to localStorage. */
const idb = (() => {
  let p = null;
  const open = () => p || (p = new Promise((res, rej) => {
    const r = indexedDB.open("sfc", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kv");
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
  return {
    async get(k) {
      try {
        const db = await open();
        return await new Promise((res, rej) => { const q = db.transaction("kv").objectStore("kv").get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
      } catch (e) { return store.get("kv_" + k, undefined); }
    },
    async set(k, v) {
      try {
        const db = await open();
        await new Promise((res, rej) => { const t = db.transaction("kv", "readwrite"); t.objectStore("kv").put(v, k); t.oncomplete = res; t.onerror = () => rej(t.error); });
      } catch (e) { store.set("kv_" + k, v); }
    }
  };
})();

let toastTimer = 0;
function toast(text, bad) {
  const t = $("toast");
  t.textContent = text; t.classList.toggle("bad", !!bad); t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 3800);
}
function hint(text) { toast(text); }
const XSVG = '<svg class="i" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
function openSheet(html) {
  const s = $("sheet");
  s.innerHTML = '<div class="grab"></div><button class="ibtn x" onclick="closeSheet()" aria-label="ปิด">' + XSVG + "</button>" + html;
  s.hidden = false; $("scrim").hidden = false; s.scrollTop = 0;
}
function closeSheet() { $("sheet").hidden = true; $("scrim").hidden = true; $("sheet").innerHTML = ""; }
document.addEventListener("keydown", e => { if (e.key === "Escape") { if (!$("sheet").hidden) closeSheet(); else if (nav.on) navClose(); } });
function download(name, text, type) {
  try {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    return true;
  } catch (e) { return false; }
}
async function copyText(t, done) {
  try { await navigator.clipboard.writeText(t); toast(done || "คัดลอกแล้ว"); }
  catch (e) { openSheet('<h2>คัดลอกข้อความนี้</h2><textarea class="in" style="min-height:160px" readonly>' + esc(t) + "</textarea>"); }
}

/* ================= stations ================= */
let station = null, dayOffset = 0, cursorX = null, current = "tide";
let here = store.get("here", null);
function setStation(id) {
  station = STATIONS.find(s => s.id === id) || STATIONS[0];
  if (!station.S) {
    const raw = new Float32Array(HOURS), S = new Float32Array(HOURS);
    for (let i = 0; i < HOURS; i++) raw[i] = (AL.indexOf(station.d[i]) - 5) / 10;
    const at = i => raw[Math.max(0, Math.min(HOURS - 1, i))];
    let lo = 99, hi = -99, maxRange = 0;
    for (let i = 0; i < HOURS; i++) {
      const sg = (-3 * at(i - 2) + 12 * at(i - 1) + 17 * at(i) + 12 * at(i + 1) - 3 * at(i + 2)) / 35;
      S[i] = Math.max(raw[i] - 0.05, Math.min(raw[i] + 0.05, sg));
      if (raw[i] < lo) lo = raw[i]; if (raw[i] > hi) hi = raw[i];
    }
    for (let d = 0; d < 365; d++) {
      let a = 99, b = -99;
      for (let h = 0; h < 24; h++) { const v = raw[d * 24 + h]; if (v < a) a = v; if (v > b) b = v; }
      if (b - a > maxRange) maxRange = b - a;
    }
    station.S = S; station.lo = Math.floor(lo * 2) / 2; station.hi = Math.ceil(hi * 2) / 2; station.maxRange = maxRange;
  }
  return station;
}
function withStation(id, fn) {
  const keep = station.id;
  try { setStation(id); return fn(); } finally { setStation(keep); }
}
const stName = s => s.th.replace(/ \(.*/, "");
const stProv = s => (s.th.match(/\((.*)\)/) || [, ""])[1];
function getFavs() { const f = store.get("favs", []); return Array.isArray(f) ? f.filter(id => STATIONS.some(s => s.id === id)) : []; }
function renderTop() {
  $("st-name").textContent = stName(station);
  $("st-sub").textContent = "จ." + stProv(station) + " ฝั่ง" + (station.sea === "gulf" ? "อ่าวไทย" : "อันดามัน") + " แตะเพื่อเปลี่ยน";
  const favs = getFavs(), on = favs.includes(station.id);
  $("favbtn").classList.toggle("on", on); $("favbtn").setAttribute("aria-pressed", on);
  $("favbtn").setAttribute("aria-label", on ? "เอาดาวออก" : "ปักดาวสถานีนี้");
  $("favs").innerHTML = favs.length > 1 || (favs.length === 1 && favs[0] !== station.id)
    ? favs.map(id => { const s = STATIONS.find(q => q.id === id); return '<button class="chip' + (id === station.id ? " on" : "") + '" onclick="pickStation(\'' + id + '\')">' + esc(stName(s)) + "</button>"; }).join("")
    : "";
  $("favs").hidden = !$("favs").innerHTML;
}
function pickStation(id, keepDay) {
  setStation(id);
  try { localStorage.setItem("station", station.id); } catch (e) {}
  if (!keepDay) { dayOffset = 0; cursorX = null; }
  renderTop(); closeSheet();
  if (current === "tide") drawTide();
  if (current === "sea") seaOpen();
}
function toggleFav() {
  let f = getFavs();
  f = f.includes(station.id) ? f.filter(x => x !== station.id) : f.concat(station.id);
  store.set("favs", f); renderTop();
  toast(f.includes(station.id) ? "ปักดาวแล้ว สลับสถานีได้จากแถบด้านบน" : "เอาดาวออกแล้ว");
}
function distKm(a, b) { return dist(a, b) / 1000; }
function openStations() {
  openSheet('<h2>เลือกสถานีน้ำ</h2><p class="muted small" style="margin:0 0 10px">แตะดาวเพื่อปักไว้สลับเร็ว</p>'
    + '<input class="in" id="stq" placeholder="ค้นหา เช่น ระยอง สัตหีบ" oninput="stList()" autocomplete="off">'
    + '<button class="btn full" style="margin:10px 0 0" onclick="nearMe()"><svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>เลือกสถานีใกล้ฉัน</button>'
    + '<div class="stlist" id="stl"></div>');
  stList();
}
function stList() {
  const q = ($("stq") && $("stq").value || "").trim(), favs = getFavs();
  const row = s => '<div class="strow"><button class="' + (s.id === station.id ? "cur" : "") + '" onclick="pickStation(\'' + s.id + '\')"><b>' + esc(stName(s))
    + ' <span class="muted small">' + esc(stProv(s)) + "</span></b>"
    + (here ? "<span>" + Math.round(distKm(here, s)) + " กม.</span>" : "") + "</button>"
    + '<button class="star' + (favs.includes(s.id) ? " on" : "") + '" aria-label="ปักดาว ' + esc(stName(s)) + '" onclick="starSt(\'' + s.id + '\')"><svg class="i" viewBox="0 0 24 24"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg></button></div>';
  const list = STATIONS.filter(s => !q || s.th.includes(q));
  let html = "";
  if (!q && favs.length) html += "<h3>ดาวของฉัน</h3>" + favs.map(id => row(STATIONS.find(s => s.id === id))).join("");
  [["gulf", "อ่าวไทย"], ["anda", "ทะเลอันดามัน"]].forEach(g => {
    const part = list.filter(s => s.sea === g[0]);
    if (part.length) html += "<h3>" + g[1] + "</h3>" + part.map(row).join("");
  });
  $("stl").innerHTML = html || '<p class="empty">ไม่พบสถานี</p>';
}
function starSt(id) {
  let f = getFavs();
  f = f.includes(id) ? f.filter(x => x !== id) : f.concat(id);
  store.set("favs", f); stList(); renderTop();
}
function nearMe() {
  if (!navigator.geolocation) { toast("เครื่องนี้หาตำแหน่งไม่ได้", true); return; }
  toast("กำลังหาตำแหน่งของคุณ");
  navigator.geolocation.getCurrentPosition(p => {
    here = { lat: +p.coords.latitude.toFixed(4), lon: +p.coords.longitude.toFixed(4), t: Date.now() };
    store.set("here", here);
    const n = nearStation(here.lat, here.lon);
    pickStation(n.s.id);
    toast("สถานีใกล้คุณที่สุด " + stName(n.s) + " ราว " + Math.round(n.km) + " กม.");
  }, err => toast(err.code === 1 ? "ยังไม่ได้อนุญาตตำแหน่ง เปิดสิทธิ์ตำแหน่งในตั้งค่าเครื่อง" : "หาตำแหน่งไม่ได้ เปิด GPS แล้วลองใหม่", true),
  { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 });
}

/* ================= tide page ================= */
function toggleFish() {
  fishMode = !fishMode;
  try { localStorage.setItem("fish", fishMode ? "1" : "0"); } catch (e) {}
  drawTide();
}
const cv = $("chart");
function isoDay(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
function fmtLen(h) { const m = Math.max(0, Math.round(h * 60)), hh = Math.floor(m / 60), mm = m % 60; return (hh ? hh + " ชม. " : "") + mm + " นาที"; }
let shareData = null;

/* Fishing marks on the chart: green arrow up while the tide rises, red arrow down while it falls.
   Solid head = start of the run (หัวน้ำ), open head = end of the run (ท้ายน้ำ). */
function tideArrow(c, x, y, up, solid) {
  const col = up ? "#0E9A57" : "#DC3F3F", d = up ? -1 : 1, tip = y + d * 9, tail = y - d * 9;
  const head = () => { c.beginPath(); c.moveTo(x - 5.5, tip - d * 6.5); c.lineTo(x, tip); c.lineTo(x + 5.5, tip - d * 6.5); };
  c.save(); c.lineCap = "round"; c.lineJoin = "round"; if (!solid) c.globalAlpha = 0.7;
  c.strokeStyle = "rgba(255,255,255,.95)"; c.lineWidth = 6;
  c.beginPath(); c.moveTo(x, tail); c.lineTo(x, tip - d * 2); c.stroke(); head(); if (solid) c.closePath(); c.stroke();
  c.strokeStyle = col; c.lineWidth = 2.4;
  c.beginPath(); c.moveTo(x, tail); c.lineTo(x, tip - d * (solid ? 5 : 1)); c.stroke();
  head(); if (solid) { c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = 1.4; } c.stroke();
  c.restore();
}
function drawTide() {
  const now = new Date();
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset);
  const x0 = dayIndex(base) * 24, ok = inRange(base), isToday = dayOffset === 0;
  const nowX = dayIndex(now) * 24 + now.getHours() + now.getMinutes() / 60;
  $("date").textContent = (isToday ? "วันนี้ " : "") + base.toLocaleDateString("th-TH", { weekday: "short", day: "numeric", month: "short", year: "2-digit" });
  const din = $("datein"); din.min = YEAR + "-01-01"; din.max = LAST_YEAR + "-12-31"; din.value = isoDay(base);
  $("pred").hidden = !ok || !predicted(base);
  $("pred").textContent = station.tbl
    ? "ปี " + (base.getFullYear() + 543) + " สถานีนี้แอปคำนวณจากมาตราน้ำ กรมอุทกศาสตร์ ปี " + (station.tbl + 543) + " อาจคลาดราว 5 ถึง 10 ซม. และ 10 ถึง 20 นาที"
    : "ปี " + (base.getFullYear() + 543) + " ยังไม่มีตารางจากกรมอุทกศาสตร์ ค่านี้แอปคำนวณต่อจากรูปแบบน้ำปี 2569 อาจคลาดราว 10 ซม. และ 15 ถึง 30 นาที";
  $("fishsw").setAttribute("aria-checked", fishMode ? "true" : "false");
  $("legend").hidden = !fishMode; $("fishnote").hidden = !fishMode;

  const W = cv.clientWidth, H = cv.clientHeight, dpr = window.devicePixelRatio || 1;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const c = cv.getContext("2d");
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);

  if (!ok) {
    $("h-when").textContent = ""; $("h-lvl").textContent = "–"; $("h-state").textContent = "ไม่มีข้อมูลวันนี้"; $("h-state").className = "pill slack";
    $("h-next").textContent = "ดูน้ำได้ตั้งแต่ปี 2569 ถึง " + (LAST_YEAR + 543) + " แตะวันที่เพื่อเลือกวันอื่น";
    $("backnow").hidden = isToday; $("rows").innerHTML = ""; $("sky").innerHTML = ""; $("h-wx").innerHTML = "";
    shareData = null; cv._x0 = undefined; drawWeek(now); return;
  }
  if (cursorX === null) cursorX = isToday ? nowX : x0 + 12;
  cursorX = Math.max(x0, Math.min(x0 + 24, cursorX));
  const atNow = isToday && Math.abs(cursorX - nowX) < 1 / 60;

  const top = 26, bottom = H - 24, lo = station.lo, hi = station.hi;
  const X = x => (x - x0) / 24 * W, Y = v => bottom - (v - lo) / (hi - lo) * (bottom - top);
  const sun = sunTimes(base, station.lat, station.lon);
  c.fillStyle = "#E8EFF5"; c.fillRect(0, 0, W, bottom);
  c.fillStyle = "#FFF4CC"; c.fillRect(sun.rise / 24 * W, 0, (sun.set - sun.rise) / 24 * W, bottom);
  const fish = fishMode ? fishInfo(x0) : null;
  if (fish) fish.slack.forEach(s => {
    const a = Math.max(x0, s.from), b = Math.min(x0 + 24, s.to);
    if (b > a) { c.fillStyle = "rgba(220, 63, 63, 0.14)"; c.fillRect(X(a), 0, X(b) - X(a), bottom); }
  });
  c.beginPath(); c.moveTo(0, bottom);
  for (let px = 0; px <= W; px += 2) c.lineTo(px, Y(level(x0 + px / W * 24)));
  c.lineTo(W, bottom); c.closePath();
  const g = c.createLinearGradient(0, top, 0, bottom);
  g.addColorStop(0, "rgba(79, 176, 230, 0.85)"); g.addColorStop(1, "rgba(15, 124, 196, 0.35)");
  c.fillStyle = g; c.fill();
  c.beginPath();
  for (let px = 0; px <= W; px += 2) { const y = Y(level(x0 + px / W * 24)); px ? c.lineTo(px, y) : c.moveTo(px, y); }
  c.strokeStyle = "#0B4F80"; c.lineWidth = 2.2; c.stroke();

  c.font = "600 11px " + getComputedStyle(document.body).getPropertyValue("--num"); c.textBaseline = "middle"; c.textAlign = "left";
  const step = hi - lo > 3 ? 1 : 0.5;
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) {
    const y = Math.round(Y(v)) + 0.5;
    c.strokeStyle = "rgba(12, 34, 54, 0.08)"; c.lineWidth = 1; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke();
    if (y > top + 4 && y < bottom - 8) {
      const t = v.toFixed(step < 1 ? 1 : 0) + " ม.";
      c.lineWidth = 3; c.strokeStyle = "rgba(255,255,255,.85)"; c.strokeText(t, 6, y - 7);
      c.fillStyle = "#3D556B"; c.fillText(t, 6, y - 7);
    }
  }
  c.textAlign = "center"; c.fillStyle = "#5C7186";
  for (let h = 3; h <= 21; h += 3) c.fillText(String(h).padStart(2, "0") + ":00", h / 24 * W, H - 11);

  const list = turns(x0, x0 + 24);
  list.forEach(t => {
    c.fillStyle = "#fff"; c.beginPath(); c.arc(X(t.x), Y(t.h), 5, 0, 7); c.fill();
    c.fillStyle = t.high ? "#0B6BAA" : "#B0650A"; c.beginPath(); c.arc(X(t.x), Y(t.h), 3.2, 0, 7); c.fill();
  });
  if (fish) fish.marks.forEach(m => {
    if (m.x < x0 || m.x > x0 + 24) return;
    tideArrow(c, X(m.x), Y(m.h) - 17, m.rising, !m.tail);
  });
  if (isToday && !atNow && nowX >= x0 && nowX <= x0 + 24) {
    c.setLineDash([4, 4]); c.strokeStyle = "rgba(12,34,54,.45)"; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(X(nowX), 0); c.lineTo(X(nowX), bottom); c.stroke(); c.setLineDash([]);
  }
  const cx = X(cursorX), cy = Y(level(cursorX));
  c.strokeStyle = "#0C2236"; c.lineWidth = 1.6; c.beginPath(); c.moveTo(cx, 0); c.lineTo(cx, bottom); c.stroke();
  c.fillStyle = "#fff"; c.beginPath(); c.arc(cx, cy, 7, 0, 7); c.fill();
  c.strokeStyle = "#0C2236"; c.lineWidth = 3; c.stroke();

  /* hero */
  const lv = level(cursorX), rt = rate(cursorX) * 100;
  $("hero").style.setProperty("--fill", Math.max(0, Math.min(1, (lv - lo) / (hi - lo))).toFixed(3));
  $("h-when").textContent = (atNow ? "ตอนนี้ " : (isToday ? "วันนี้ " : "") + "เวลา ") + hhmm(cursorX - x0) + " น.";
  $("h-lvl").textContent = lv.toFixed(2);
  const slackNow = fish ? fish.slack.some(z => cursorX >= z.from && cursorX <= z.to) : false;
  const st = $("h-state");
  if (Math.abs(rt) < 3) { st.textContent = "น้ำนิ่ง แทบไม่เดิน"; st.className = "pill slack"; }
  else if (rt > 0) { st.textContent = "↑ น้ำกำลังขึ้น " + Math.round(rt) + " ซม./ชม."; st.className = "pill up"; }
  else { st.textContent = "↓ น้ำกำลังลง " + Math.round(-rt) + " ซม./ชม."; st.className = "pill down"; }
  if (slackNow) st.textContent += "  น้ำตาย";
  const ahead = turns(cursorX + 1 / 60, cursorX + 30)[0];
  let nx = ahead ? (ahead.high ? "ขึ้นสุด " : "ลงสุด ") + "<b>" + ahead.h.toFixed(1) + " ม.</b> อีก " + fmtLen(ahead.x - cursorX) : "";
  if (fish) {
    const nh = fish.marks.find(m => m.x > cursorX + 1 / 60);
    if (nh) nx += (nx ? "<br>" : "") + (nh.tail ? "ท้ายน้ำ" : "หัวน้ำ") + (nh.rising ? "ขึ้น" : "ลง") + " อีก " + fmtLen(nh.x - cursorX);
  }
  $("h-next").innerHTML = nx;
  $("backnow").hidden = atNow;
  heroWx();

  /* rows */
  const items = list.map(t => {
    let sub = "";
    if (fish) {
      const s = fish.slack.find(z => t.x >= z.from - 1e-6 && t.x <= z.to + 1e-6);
      const at = x => (x < x0 ? "เมื่อวาน " : x >= x0 + 24 ? "พรุ่งนี้ " : "") + hhmm(x - x0);
      if (s) sub = "น้ำตายปลาเงียบ " + at(s.from) + " ถึง " + at(s.to);
    }
    return { x: t.x, ic: t.high ? "hi" : "lo", sym: t.high ? "▲" : "▼", label: t.high ? "น้ำขึ้นสุด" : "น้ำลงสุด", sub, subCls: "dead", h: t.h };
  });
  if (fish) fish.marks.forEach(m => {
    if (m.x < x0 || m.x >= x0 + 24) return;
    items.push({ x: m.x, ic: "fish " + (m.rising ? "up" : "dn") + (m.tail ? " tail" : ""), sym: m.rising ? "↑" : "↓", label: (m.tail ? "ท้ายน้ำ" : "หัวน้ำ") + (m.rising ? "ขึ้น" : "ลง"),
      sub: m.tail ? "ปลากินดี" : "ปลากินดุ", subCls: "good", h: m.h });
  });
  items.sort((p, q) => p.x - q.x);
  $("rows").innerHTML = items.length ? items.map(i => '<li><span class="ic ' + i.ic + '">' + i.sym + "</span><span>" + i.label
    + (i.sub ? '<small class="' + i.subCls + '">' + i.sub + "</small>" : "") + '</span><span class="t">' + hhmm(i.x - x0)
    + '</span><span class="h">' + i.h.toFixed(1) + " ม.</span></li>").join("")
    : '<li><span></span><span class="muted">วันนี้น้ำไม่กลับตัว</span><span></span><span></span></li>';

  const m = moon(new Date(base.getFullYear(), base.getMonth(), base.getDate(), 12));
  $("sky").innerHTML = '<div><span>ดวงอาทิตย์ขึ้น</span><b>' + hhmm(sun.rise) + "</b></div><div><span>ดวงอาทิตย์ตก</span><b>" + hhmm(sun.set)
    + "</b></div><div><span>ดวงจันทร์</span>" + moonSvg(m) + '<b style="font-size:15px;font-family:var(--text)">' + m.text + "</b></div>";
  shareData = { base, moon: m.text, sun, pred: predicted(base),
    rows: items.map(i => i.label + " " + hhmm(i.x - x0) + " น. " + i.h.toFixed(1) + " ม." + (i.subCls === "good" ? " (" + i.sub + ")" : "")) };
  cv._x0 = x0;
  drawWeek(now);
}
function moonSvg(m) {
  const r = 11, rx = r * Math.abs(1 - 2 * m.lit);
  const d = "M0 " + (-r) + " A" + r + " " + r + " 0 0 1 0 " + r + " A" + rx + " " + r + " 0 0 " + (m.lit > 0.5 ? 1 : 0) + " 0 " + (-r) + " Z";
  return '<svg width="28" height="28" viewBox="-13 -13 26 26" style="display:block;margin:4px auto" aria-hidden="true"><circle r="' + r + '" fill="#D3DEE8"/><path d="' + d + '" fill="#F2C94C"'
    + (m.waxing ? "" : ' transform="scale(-1 1)"') + "/></svg>";
}
function drawWeek(now) {
  const days = [];
  for (let k = 0; k < 15; k++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + k);
    if (!inRange(d)) continue;
    const x = dayIndex(d) * 24;
    let a = 99, b = -99;
    for (let q = 0; q <= 96; q++) { const v = level(x + q / 4); if (v < a) a = v; if (v > b) b = v; }
    days.push({ k, d, r: b - a });
  }
  const cut = days.map(z => z.r).sort((p, q) => q - p)[Math.min(3, days.length - 1)];
  $("week").innerHTML = days.map(({ k, d, r }) => {
    const m = moon(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12));
    const spring = days.length > 7 && r > cut + 1e-6, v = wxDayVerdict(isoDay(d));
    return '<button class="wk' + (k === dayOffset ? " sel" : "") + '" onclick="goDay(' + k + ')"><span class="d">'
      + (k === 0 ? "วันนี้" : k === 1 ? "พรุ่งนี้" : d.toLocaleDateString("th-TH", { weekday: "short", day: "numeric" }))
      + "<small>" + m.text + "</small></span>"
      + '<span style="display:block"><span class="bar2" style="display:block"><i style="width:' + Math.round(r / station.maxRange * 100) + '%"></i></span>'
      + (spring ? '<span class="tag">น้ำเกิด</span>' : "") + "</span>"
      + '<span class="r">' + r.toFixed(1) + " ม.</span>"
      + '<span class="dot ' + (v || "none") + '" title="' + (v ? VTEXT[v] : "ยังไม่มีพยากรณ์") + '"></span></button>';
  }).join("");
}
function moveDay(n) { dayOffset += n; cursorX = null; drawTide(); }
function goDay(k) { dayOffset = k; cursorX = null; drawTide(); window.scrollTo({ top: 0, behavior: "smooth" }); }
function backToNow() { dayOffset = 0; cursorX = null; drawTide(); }
function pickDate(v) {
  if (!v) return;
  const [y, mo, da] = v.split("-").map(Number), now = new Date();
  if (!inRange(new Date(y, mo - 1, da))) { toast("เลือกได้ตั้งแต่ปี 2569 ถึง " + (LAST_YEAR + 543), true); return; }
  dayOffset = Math.round((Date.UTC(y, mo - 1, da) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
  cursorX = null; drawTide();
}
$("datein").addEventListener("click", e => { try { e.target.showPicker(); } catch (err) {} });
function drag(e) {
  if (cv._x0 === undefined) return;
  const r = cv.getBoundingClientRect();
  cursorX = cv._x0 + Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * 24;
  drawTide();
}
cv.addEventListener("pointerdown", e => { cv.setPointerCapture(e.pointerId); drag(e); });
cv.addEventListener("pointermove", e => { if (e.buttons || e.pointerType === "touch") drag(e); });
let resizeT = 0;
window.addEventListener("resize", () => { clearTimeout(resizeT); resizeT = setTimeout(() => { if (current === "tide") drawTide(); }, 120); });
setInterval(() => { if (current === "tide" && dayOffset === 0 && $("backnow").hidden && !document.hidden) { cursorX = null; drawTide(); } }, 60000);

async function shareDay() {
  if (!shareData) { toast("วันนี้ไม่มีข้อมูลให้แชร์", true); return; }
  const s = shareData;
  const text = ["🌊 น้ำขึ้นน้ำลง " + station.th,
    s.base.toLocaleDateString("th-TH", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) + " " + s.moon, ""]
    .concat(s.rows.length ? s.rows : ["วันนี้น้ำไม่กลับตัว"])
    .concat(["", "ดวงอาทิตย์ขึ้น " + hhmm(s.sun.rise) + " ตก " + hhmm(s.sun.set),
      s.pred ? "(ค่าคำนวณล่วงหน้า อาจคลาดเล็กน้อย)" : "(จากมาตราน้ำ กรมอุทกศาสตร์)", "แอป เช็คน้ำ เช็คลม โดย Toey Seafishingclub"]);
  if (/^https?:$/.test(location.protocol) && !window.Capacitor && !/localhost|127\.0\.0\.1/.test(location.hostname)) text.push(location.origin + location.pathname);
  const body = text.join("\n");
  try { if (navigator.share) { await navigator.share({ text: body }); return; } }
  catch (e) { if (e && e.name === "AbortError") return; }
  copyText(body, "คัดลอกแล้ว ไปวางในไลน์หรือเฟซได้เลย");
}
