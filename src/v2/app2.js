/* ================= wind, waves, rain (Open-Meteo) ================= */
const VTEXT = { good: "เหมาะออกเรือ", warn: "ระวัง", bad: "ไม่ควรออก" };
let wx = store.get("wx", null), seaMode = store.get("seaMode", "st"), seaDay = 0, seaBusy = false;
if (wx && !wx.mm) wx.t = 0; /* cache from before rain amounts and ECMWF: fetch again */
function verdict(w, g, wave, mm, code) {
  if (w == null) return null;
  if (code != null && code >= 95) return w > 30 || (g != null && g > 45) ? "bad" : "warn";
  if (mm != null && mm > 35) return "warn";
  if (w > 30 || (g != null && g > 45) || (wave != null && wave > 1.5)) return "bad";
  if (w > 20 || (g != null && g > 35) || (wave != null && wave > 1.0)) return "warn";
  return "good";
}
function dirName(deg) { return DIRS[Math.round(((deg % 360) + 360) % 360 / 45) % 8]; }
function wxDays(d) {
  if (!d || !d.time) return [];
  const out = [];
  d.time.forEach((t, i) => {
    const day = t.slice(0, 10), h = +t.slice(11, 13);
    let o = out[out.length - 1];
    if (!o || o.day !== day) out.push(o = { day, idx: [], w: 0, g: 0, wave: null, rain: 0, mm: 0, code: 0, lo: null, hi: null });
    o.idx.push(i);
    if (h >= 4 && h <= 18) {
      o.w = Math.max(o.w, d.wind[i] || 0); o.g = Math.max(o.g, d.gust[i] || 0);
      if (d.wave[i] != null) o.wave = Math.max(o.wave || 0, d.wave[i]);
      o.rain = Math.max(o.rain, d.rain[i] || 0);
      if (d.mm) o.mm += d.mm[i] || 0;
      if (d.code) o.code = Math.max(o.code, d.code[i] || 0);
      if (d.wlo && d.wlo[i] != null) { o.lo = Math.max(o.lo == null ? 0 : o.lo, d.wlo[i]); o.hi = Math.max(o.hi == null ? 0 : o.hi, d.whi[i]); }
    }
  });
  out.forEach(o => { o.v = verdict(o.w, o.g, o.wave, o.mm, o.code); });
  return out;
}
function wxDayVerdict(day) {
  if (!wx || Date.now() - wx.t > 36 * 3600000 || distKm(wx, station) > 60) return null;
  const o = wxDays(wx).find(q => q.day === day);
  return o ? o.v : null;
}
function heroWx() {
  const el = $("h-wx");
  if (!wx || Date.now() - wx.t > 12 * 3600000 || distKm(wx, station) > 60 || dayOffset !== 0) { el.innerHTML = ""; return; }
  const n = new Date(), key = isoDay(n) + "T" + String(n.getHours()).padStart(2, "0") + ":00", i = wx.time.indexOf(key);
  if (i < 0) { el.innerHTML = ""; return; }
  const v = verdict(wx.wind[i], wx.gust[i], wx.wave[i], null, wx.code ? wx.code[i] : null);
  el.innerHTML = "<span>ลม " + Math.round(wx.wind[i]) + " กม./ชม. จาก" + dirName(wx.dir[i]) + "</span>"
    + (wx.wave[i] != null ? "<span>คลื่น " + waveTxt(wx.wave[i]) + " ม.</span>" : "")
    + (v ? '<span class="v ' + v + '">' + VTEXT[v] + "</span>" : "");
}
let seaPin = store.get("seaPin", null);
function seaLoc() {
  if (seaMode === "me" && here) return { lat: here.lat, lon: here.lon, label: "ตำแหน่งของคุณ" };
  if (seaMode === "pin" && seaPin) return { lat: seaPin.lat, lon: seaPin.lon, label: seaPin.name || "หมุดที่ปัก " + ddm(seaPin.lat, "N", "S").replace(/ /g, "") + " " + ddm(seaPin.lon, "E", "W").replace(/ /g, "") };
  return { lat: station.lat, lon: station.lon, label: stName(station) };
}
function seaUse(m) {
  seaMode = m; store.set("seaMode", m);
  if (m === "me") {
    if (!navigator.geolocation) { toast("เครื่องนี้หาตำแหน่งไม่ได้", true); return; }
    $("sea-msg").textContent = "กำลังหาตำแหน่งของคุณ";
    navigator.geolocation.getCurrentPosition(p => {
      here = { lat: +p.coords.latitude.toFixed(4), lon: +p.coords.longitude.toFixed(4), t: Date.now() }; store.set("here", here);
      seaOpen(true);
    }, () => { $("sea-msg").textContent = "หาตำแหน่งไม่ได้ ใช้ตำแหน่งสถานีน้ำแทน"; seaMode = "st"; seaOpen(); },
    { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 });
    return;
  }
  if (m === "pin" && !seaPin) { seaMode = "st"; store.set("seaMode", "st"); seaSeg(); toast("แตะบนแผนที่ด้านล่างเพื่อปักหมุด"); return; }
  seaOpen(true);
}
function seaSeg() { $("sl-st").classList.toggle("on", seaMode === "st"); $("sl-me").classList.toggle("on", seaMode === "me"); $("sl-pin").classList.toggle("on", seaMode === "pin"); }
async function getJSON(url) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 15000);
  try { const r = await fetch(url, { signal: ac.signal }); if (!r.ok) throw new Error("http " + r.status); return await r.json(); }
  finally { clearTimeout(t); }
}
async function seaFetch(loc) {
  const q = "&timezone=Asia%2FBangkok&forecast_days=7";
  /* Wind and rain from ECMWF IFS (the model Windy shows by default); GFS and ICON give the spread between models. */
  const MODELS = ["ecmwf_ifs025", "gfs_seamless", "icon_seamless"];
  const f = await getJSON("https://api.open-meteo.com/v1/forecast?latitude=" + loc.lat.toFixed(3) + "&longitude=" + loc.lon.toFixed(3)
    + "&hourly=wind_speed_10m,wind_direction_10m,wind_gusts_10m,precipitation,precipitation_probability,weather_code&models=" + MODELS.join(",") + "&wind_speed_unit=kmh" + q);
  const h = f.hourly, n = h.time.length;
  const pick = k => h.time.map((_, i) => { for (const m of MODELS) { const a = h[k + "_" + m]; if (a && a[i] != null) return a[i]; } return null; });
  const wlo = [], whi = [];
  h.time.forEach((_, i) => {
    const v = MODELS.map(m => (h["wind_speed_10m_" + m] || [])[i]).filter(x => x != null);
    wlo.push(v.length > 1 ? Math.min(...v) : null); whi.push(v.length > 1 ? Math.max(...v) : null);
  });
  let wave = new Array(n).fill(null), wdir = wave.slice(), per = wave.slice();
  /* Points on the shore or in a sheltered bay have no sea cell, or one that reads 0.0 m all week.
     Step out ring by ring (each ring in parallel) until a cell has real waves. */
  const rings = [[[0, 0]], [[0, 0.1], [-0.1, 0], [0.1, 0], [0, -0.1]], [[0, 0.2], [-0.2, 0], [0.2, 0], [0, -0.2], [-0.15, -0.15], [-0.15, 0.15]],
    [[0, 0.35], [-0.35, 0], [0.35, 0], [0, -0.35], [-0.25, -0.25], [-0.25, 0.25], [0.25, -0.25], [0.25, 0.25]]];
  const one = async ([dy, dx]) => {
    try {
      const m = await getJSON("https://marine-api.open-meteo.com/v1/marine?latitude=" + (loc.lat + dy).toFixed(3) + "&longitude=" + (loc.lon + dx).toFixed(3)
        + "&hourly=wave_height,wave_direction,wave_period" + q);
      const mh = m.hourly, vals = mh && mh.wave_height ? mh.wave_height.filter(v => v != null) : [];
      return vals.length && Math.max(...vals) >= 0.05 ? { mh, d: Math.hypot(dy, dx), mean: vals.reduce((a, v) => a + v, 0) / vals.length } : null;
    } catch (e) { return null; }
  };
  for (const ring of rings) {
    const got = (await Promise.all(ring.map(one))).filter(Boolean);
    if (!got.length) continue;
    got.sort((p1, p2) => p1.mean - p2.mean);
    const mh = got[Math.floor((got.length - 1) / 2)].mh, at = {};
    mh.time.forEach((t, i) => { at[t] = i; });
    h.time.forEach((t, i) => { const j = at[t]; if (j !== undefined) { wave[i] = mh.wave_height[j]; wdir[i] = mh.wave_direction[j]; per[i] = mh.wave_period[j]; } });
    break;
  }
  return { lat: loc.lat, lon: loc.lon, label: loc.label, t: Date.now(), time: h.time, wind: pick("wind_speed_10m"), dir: pick("wind_direction_10m"),
    gust: pick("wind_gusts_10m"), rain: pick("precipitation_probability"), mm: pick("precipitation"), code: pick("weather_code"), wlo, whi, wave, wdir, per };
}
async function seaOpen(force) {
  seaSeg();
  const loc = seaLoc();
  wxMapInit(); wxPinDraw();
  $("sea-where").textContent = "พยากรณ์ 7 วันที่ " + loc.label;
  const fresh = wx && distKm(wx, loc) < 3 && Date.now() - wx.t < 3600000;
  if (wx && distKm(wx, loc) < 3) seaRender();
  else { $("days").innerHTML = ""; $("hours").innerHTML = ""; }
  if ((fresh && !force) || seaBusy) return;
  if (navigator.onLine === false) {
    $("sea-msg").textContent = wx ? "ไม่มีเน็ต แสดงพยากรณ์ที่บันทึกไว้เมื่อ " + agoText(wx.t) : "ไม่มีเน็ต ต่อเน็ตแล้วเปิดหน้านี้ใหม่";
    return;
  }
  seaBusy = true; $("sea-msg").textContent = "กำลังโหลดพยากรณ์";
  try {
    wx = await seaFetch(loc); store.set("wx", wx); seaDay = 0; seaRender(); wxPinDraw();
    $("sea-msg").textContent = "อัปเดตแล้ว " + new Date(wx.t).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" }) + " น.";
  } catch (e) {
    $("sea-msg").textContent = wx ? "โหลดใหม่ไม่ได้ แสดงพยากรณ์ที่บันทึกไว้เมื่อ " + agoText(wx.t) : "โหลดพยากรณ์ไม่ได้ ตรวจการเชื่อมต่อแล้วลองใหม่";
  } finally { seaBusy = false; }
}
function agoText(ms) {
  const m = Math.max(0, Math.round((Date.now() - ms) / 60000));
  return m < 1 ? "เมื่อสักครู่" : m < 60 ? m + " นาทีก่อน" : m < 1440 ? Math.floor(m / 60) + " ชม.ก่อน" : Math.floor(m / 1440) + " วันก่อน";
}
function seaRender() {
  const days = wxDays(wx), today = isoDay(new Date());
  const list = days.filter(o => o.day >= today).slice(0, 7);
  if (!list.length) { $("days").innerHTML = '<p class="empty">พยากรณ์เก่าเกินไป ต่อเน็ตเพื่อโหลดใหม่</p>'; $("hours").innerHTML = ""; return; }
  if (seaDay >= list.length) seaDay = 0;
  $("days").innerHTML = list.map((o, k) => {
    const d = new Date(o.day + "T12:00:00");
    return '<button class="day' + (k === seaDay ? " on" : "") + '" onclick="seaPick(' + k + ')"><b>'
      + (o.day === today ? "วันนี้" : k === 1 && list[0].day === today ? "พรุ่งนี้" : d.toLocaleDateString("th-TH", { weekday: "short", day: "numeric" }))
      + "</b>" + (o.v ? '<span class="v ' + o.v + '">' + VTEXT[o.v] + "</span>" : "")
      + "<span>ลม <em>" + Math.round(o.w) + "</em> กม./ชม.</span>"
      + (o.lo != null && Math.round(o.hi) - Math.round(o.lo) >= 3 ? '<span class="rng">สำนักอื่น ' + Math.round(o.lo) + "–" + Math.round(o.hi) + "</span>" : "")
      + (o.wave != null ? "<span>คลื่น <em>" + waveTxt(o.wave) + "</em> ม.</span>" : "")
      + "<span>" + rainTxt(o) + "</span></button>";
  }).join("");
  const o = list[seaDay], nowKey = today + "T" + String(new Date().getHours()).padStart(2, "0") + ":00";
  $("hours-title").textContent = "รายชั่วโมง " + (o.day === today ? "วันนี้" : new Date(o.day + "T12:00:00").toLocaleDateString("th-TH", { weekday: "long", day: "numeric", month: "short" }));
  $("hours").innerHTML = o.idx.filter(i => o.day !== today || wx.time[i] >= nowKey.slice(0, 13)).map(i => {
    const w = wx.wind[i], gg = wx.gust[i], d = wx.dir[i], v = verdict(w, gg, wx.wave[i], wx.mm ? wx.mm[i] * 10 : null, wx.code ? wx.code[i] : null);
    const col = v === "bad" ? "#DC3F3F" : v === "warn" ? "#D98B06" : "#0E9A57";
    return '<div class="hr' + (wx.time[i] === nowKey ? " now" : "") + '"><div class="t">' + wx.time[i].slice(11, 16) + "</div>"
      + '<svg viewBox="-12 -12 24 24" aria-label="ลมจาก' + dirName(d) + '"><g transform="rotate(' + Math.round(d + 180) + ')"><path d="M0 -10 L6 6 L0 2 L-6 6Z" fill="' + col + '"/></g></svg>'
      + "<b>" + Math.round(w) + "</b><span>กระโชก " + Math.round(gg) + "</span>"
      + (wx.wave[i] != null ? '<span class="w">' + waveTxt(wx.wave[i]) + " ม.</span>" : "")
      + (wx.mm ? '<span class="rn">' + (wx.code && wx.code[i] >= 95 ? "⚡ " : "") + (wx.mm[i] >= 0.1 ? wx.mm[i].toFixed(1) + " มม." : "ไม่มีฝน") + "</span>"
        + '<span class="rp">โอกาส ' + Math.round(wx.rain[i] || 0) + "%</span>" : '<span class="rn">ฝน ' + Math.round(wx.rain[i] || 0) + "%</span>") + "</div>";
  }).join("");
}
const waveTxt = v => v < 0.1 ? "<0.1" : v.toFixed(1);
/* Rain by amount in daylight hours (04-18), not by the hourly chance: 100% chance of 1 mm is only a drizzle. */
function rainTxt(o) {
  if (!wx.mm) return "ฝน <em>" + Math.round(o.rain) + "</em>%";
  /* Thai Meteorological Department scale for a day's rain: light to 10 mm, moderate to 35, heavy to 90, very heavy above. */
  const t = o.code >= 95 ? "⚡ ฟ้าคะนอง" : o.mm < 0.3 ? "ไม่มีฝน" : o.mm <= 10 ? "ฝนเล็กน้อย" : o.mm <= 35 ? "ฝนปานกลาง" : o.mm <= 90 ? "ฝนหนัก" : "ฝนหนักมาก";
  if (o.mm < 0.3) return t;
  return "ฝน <em>" + o.mm.toFixed(o.mm < 10 ? 1 : 0) + '</em> มม.</span><span class="rng">' + t.replace("ฝน", "");
}
function seaPick(k) { seaDay = k; seaRender(); }

/* ================= wind page map: pin any point, rain radar ================= */
let wxMap = null, wxPinMk = null, wxMarks = null;
const rad = { on: false, frames: [], layers: [], i: 0, timer: 0, host: "", t: 0 };
function wxMapInit() {
  if (wxMap) { setTimeout(() => wxMap.invalidateSize(), 60); return; }
  const loc = seaLoc();
  wxMap = L.map("wxmap", { zoomControl: false, attributionControl: false, maxZoom: 17 }).setView([loc.lat, loc.lon], 8);
  L.control.attribution({ position: "topright", prefix: false }).addTo(wxMap);
  wxMap.createPane("coast"); wxMap.getPane("coast").style.zIndex = 150;
  L.polyline(coastRings(), { pane: "coast", color: "#7B6A43", weight: 1.2, interactive: false }).addTo(wxMap);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "&copy; OpenStreetMap" }).addTo(wxMap);
  wxMarks = L.layerGroup().addTo(wxMap);
  wxMap.on("click", e => wxPinSet({ lat: e.latlng.lat, lon: e.latlng.lng }));
  setTimeout(() => wxMap.invalidateSize(), 60);
  marksLoad().then(wxMarksDraw);
}
function wxMarksDraw() {
  if (!wxMarks) return;
  wxMarks.clearLayers();
  my.list.forEach(m => L.marker([m.lat, m.lon], { icon: dotIcon(mtype(m.type)[2], 11), title: m.name })
    .bindTooltip(esc(m.name), { permanent: true, direction: "right", className: "mklabel", offset: [6, 0] })
    .on("click", ev => { L.DomEvent.stopPropagation(ev.originalEvent); wxPinSet({ lat: m.lat, lon: m.lon, name: m.name }); }).addTo(wxMarks));
}
function wxPinSet(p) {
  seaPin = { lat: +p.lat.toFixed(4), lon: +p.lon.toFixed(4), name: p.name || "" }; store.set("seaPin", seaPin);
  seaMode = "pin"; store.set("seaMode", "pin");
  seaOpen(true);
}
function wxPinDraw() {
  if (!wxMap) return;
  const loc = seaLoc();
  let tag = "";
  if (wx && distKm(wx, loc) < 3) {
    const n = new Date(), i = wx.time.indexOf(isoDay(n) + "T" + String(n.getHours()).padStart(2, "0") + ":00");
    if (i >= 0) tag = "ลม " + Math.round(wx.wind[i]) + " กม./ชม." + (wx.wave[i] != null ? " · คลื่น " + waveTxt(wx.wave[i]) + " ม." : "");
  }
  const html = (tag ? '<span class="tag">' + tag + "</span>" : "") + '<span class="dot"></span>';
  if (!wxPinMk) wxPinMk = L.marker([loc.lat, loc.lon], { interactive: false, zIndexOffset: 2000, icon: L.divIcon({ className: "wxpin", html, iconSize: [0, 0] }) }).addTo(wxMap);
  else { wxPinMk.setLatLng([loc.lat, loc.lon]); const el = wxPinMk.getElement(); if (el) el.innerHTML = html; }
  if (!wxMap.getBounds().pad(-0.1).contains([loc.lat, loc.lon])) wxMap.panTo([loc.lat, loc.lon]);
  $("wxhint").hidden = seaMode === "pin";
}
async function radarToggle() {
  rad.on = !rad.on; $("radbtn").classList.toggle("on", rad.on); $("radctl").hidden = !rad.on;
  if (!rad.on) { clearInterval(rad.timer); rad.timer = 0; rad.layers.forEach(l => l && l.remove()); rad.layers = []; return; }
  if (navigator.onLine === false) { toast("เรดาร์ฝนต้องต่อเน็ต", true); radarToggle(); return; }
  try {
    if (!rad.frames.length || Date.now() - rad.t > 5 * 60000) {
      const j = await getJSON("https://api.rainviewer.com/public/weather-maps.json");
      rad.host = j.host; rad.frames = (j.radar.past || []).concat(j.radar.nowcast || []); rad.t = Date.now(); rad.now = Math.max(0, (j.radar.past || []).length - 1);
    }
    if (!rad.on) return;
    if (!rad.frames.length) throw new Error("no frames");
    rad.layers = rad.frames.map(() => null);
    $("radpos").max = rad.frames.length - 1;
    radarShow(rad.now || 0); if (wxMap.getZoom() > 9) wxMap.setZoom(8);
    radarPlay(true);
  } catch (e) { toast("โหลดเรดาร์ฝนไม่ได้ ลองใหม่อีกครั้ง", true); if (rad.on) radarToggle(); }
}
function radarLayer(k) {
  if (!rad.layers[k]) rad.layers[k] = L.tileLayer(rad.host + rad.frames[k].path + "/256/{z}/{x}/{y}/2/1_1.png",
    { opacity: 0, maxNativeZoom: 7, maxZoom: 19, zIndex: 300, attribution: "เรดาร์ RainViewer" }).addTo(wxMap);
  return rad.layers[k];
}
function radarShow(k, user) {
  if (user) radarPlay(false);
  rad.i = k; radarLayer(k).setOpacity(0.72);
  radarLayer((k + 1) % rad.frames.length);
  rad.layers.forEach((l, j) => { if (l && j !== k) l.setOpacity(0); });
  const f = rad.frames[k], d = new Date(f.time * 1000), future = f.time * 1000 > Date.now();
  $("radtime").textContent = (future ? "คาด " : "") + d.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" }) + " น.";
  $("radpos").value = k;
}
function radarPlay(on) {
  if (on === undefined) on = !rad.timer;
  clearInterval(rad.timer); rad.timer = 0;
  if (on) rad.timer = setInterval(() => radarShow((rad.i + 1) % rad.frames.length), 700);
  $("radplay").textContent = on ? "❚❚" : "▶";
}
let overlay = "wind", windyFor = "";
function toggleWindy() {
  const on = $("windybox").hidden;
  $("windybox").hidden = !on; $("windysw").setAttribute("aria-checked", on);
  if (on) loadWindy();
}
function setOverlay(name) { overlay = name; loadWindy(); }
function loadWindy() {
  ["wind", "rain", "radar", "waves"].forEach(o => $("o-" + o).classList.toggle("on", o === overlay));
  const loc = seaLoc(), key = loc.lat.toFixed(2) + "," + loc.lon.toFixed(2) + overlay;
  if (windyFor === key) return;
  windyFor = key;
  $("windy").src = "https://embed.windy.com/embed.html?type=map&location=coordinates&metricRain=mm&metricTemp=%C2%B0C&metricWind=km%2Fh&zoom=9&overlay="
    + overlay + "&product=ecmwf&level=surface&lat=" + loc.lat + "&lon=" + loc.lon + "&detailLat=" + loc.lat + "&detailLon=" + loc.lon + "&detail=true&marker=true&message=true";
}

/* ================= geometry and coordinates ================= */
function dist(a, b) {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 12742000 * Math.asin(Math.min(1, Math.sqrt(h)));
}
function bearing(a, b) {
  const r = Math.PI / 180, y = Math.sin((b.lon - a.lon) * r) * Math.cos(b.lat * r);
  const x = Math.cos(a.lat * r) * Math.sin(b.lat * r) - Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos((b.lon - a.lon) * r);
  return (Math.atan2(y, x) / r + 360) % 360;
}
const DIR16 = ["เหนือ", "เหนือค่อนตะวันออก", "ตะวันออกเฉียงเหนือ", "ตะวันออกค่อนเหนือ", "ตะวันออก", "ตะวันออกค่อนใต้", "ตะวันออกเฉียงใต้", "ใต้ค่อนตะวันออก",
  "ใต้", "ใต้ค่อนตะวันตก", "ตะวันตกเฉียงใต้", "ตะวันตกค่อนใต้", "ตะวันตก", "ตะวันตกค่อนเหนือ", "ตะวันตกเฉียงเหนือ", "เหนือค่อนตะวันตก"];
const dir16 = b => DIR16[Math.round(b / 22.5) % 16];
let unit = store.get("unit", "km");
function fmtDist(m) {
  if (unit === "nm") return m < 185.2 ? Math.round(m) + " ม." : (m / 1852).toFixed(m < 18520 ? 2 : 1) + " NM";
  return m < 1000 ? Math.round(m) + " ม." : (m / 1000).toFixed(m < 10000 ? 2 : 1) + " กม.";
}
function unitToggle() {
  unit = unit === "km" ? "nm" : "km"; store.set("unit", unit);
  toast(unit === "nm" ? "ใช้หน่วยไมล์ทะเล (NM)" : "ใช้หน่วยกิโลเมตร");
  if (typeof mxRefresh === "function") mxRefresh();
}
function ddm(v, pos, neg) {
  const hs = v < 0 ? neg : pos; v = Math.abs(v);
  let d = Math.floor(v), m = (v - d) * 60;
  if (m >= 59.9995) { d++; m = 0; }
  return d + "° " + m.toFixed(3).padStart(6, "0") + "′ " + hs;
}
function dms(v, pos, neg) {
  const hs = v < 0 ? neg : pos; v = Math.abs(v);
  let d = Math.floor(v), m = Math.floor((v - d) * 60), s = ((v - d) * 60 - m) * 60;
  if (s >= 59.95) { s = 0; m++; } if (m >= 60) { m = 0; d++; }
  return d + "° " + String(m).padStart(2, "0") + "′ " + s.toFixed(1).padStart(4, "0") + "″ " + hs;
}
const fmtDD = p => p.lat.toFixed(5) + ", " + p.lon.toFixed(5);
const fmtDDM = p => ddm(p.lat, "N", "S") + "  " + ddm(p.lon, "E", "W");
const fmtDMS = p => dms(p.lat, "N", "S") + "  " + dms(p.lon, "E", "W");
/* Reads 12.65, 101.27 or 12°39.074'N 101°16.567'E or 12 39 04.4 N 101 16 34 E. */
function parseCoord(s) {
  s = String(s || "").toUpperCase().replace(/[°′″'"]/g, " ").replace(/\s+/g, " ").trim();
  if (!s) return null;
  let parts = s.split(/\s*[,;]\s*/);
  if (parts.length !== 2) {
    const m = s.match(/^(.*?[NS])\s*(.+[EW])$/) || s.match(/^([NS].*?)\s+([EW].*)$/);
    if (m) parts = [m[1], m[2]];
    else {
      const n = s.match(/-?\d+(?:\.\d+)?/g) || [];
      if (n.length === 2) parts = n; else if (n.length === 4) parts = [n[0] + " " + n[1], n[2] + " " + n[3]];
      else if (n.length === 6) parts = [n.slice(0, 3).join(" "), n.slice(3).join(" ")]; else return null;
    }
  }
  const one = p => {
    const n = (p.match(/\d+(?:\.\d+)?/g) || []).map(Number);
    if (!n.length || n.length > 3) return NaN;
    const v = n[0] + (n[1] || 0) / 60 + (n[2] || 0) / 3600;
    return /[SW]/.test(p) || /^\s*-/.test(p) ? -v : v;
  };
  let lat = one(parts[0]), lon = one(parts[1]);
  if ((/[EW]/.test(parts[0]) && /[NS]/.test(parts[1])) || (Math.abs(lat) > 90 && Math.abs(lon) <= 90)) [lat, lon] = [lon, lat];
  if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { lat, lon };
}

/* ================= GPS ================= */
const gps = { id: null, fix: null, base: null, cog: null, sog: null, fns: new Set(), err: "" };
function gpsStart() {
  if (gps.id !== null || !navigator.geolocation) { if (!navigator.geolocation) gpsUi(); return; }
  gps.id = navigator.geolocation.watchPosition(onFix, e => {
    gps.err = e.code === 1 ? "ยังไม่ได้อนุญาตตำแหน่ง เปิดสิทธิ์ตำแหน่งให้เบราว์เซอร์หรือแอปนี้ในตั้งค่าเครื่อง" : "ยังจับ GPS ไม่ได้ ออกไปที่โล่ง เห็นท้องฟ้า";
    gpsUi(); gps.fns.forEach(fn => { try { fn(null); } catch (x) {} });
  }, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
}
function gpsStop() { if (gps.id !== null) { navigator.geolocation.clearWatch(gps.id); gps.id = null; } }
function onFix(p) {
  const c = p.coords, f = { lat: c.latitude, lon: c.longitude, acc: c.accuracy || 999, t: p.timestamp || Date.now() };
  gps.err = "";
  if (!gps.base) gps.base = f;
  else {
    const d = dist(gps.base, f), dt = (f.t - gps.base.t) / 1000;
    if (d > Math.max(10, f.acc) && dt > 0) { gps.cog = bearing(gps.base, f); gps.sog = d / dt; gps.base = f; }
    else if (dt > 30) { gps.sog = 0; gps.base = f; }
  }
  if (c.speed != null && !isNaN(c.speed)) gps.sog = c.speed;
  if (c.heading != null && !isNaN(c.heading) && (c.speed || 0) > 0.8) gps.cog = c.heading;
  gps.fix = f;
  here = { lat: +f.lat.toFixed(4), lon: +f.lon.toFixed(4), t: Date.now() }; store.set("here", here);
  gpsUi();
  gps.fns.forEach(fn => { try { fn(f); } catch (x) {} });
}
const kn = ms => ms * 1.94384;
function accClass(a) { return a <= 12 ? "good" : a <= 35 ? "warn" : "bad"; }
function gpsUi() {
  if (current !== "marks") return;
  const f = gps.fix, el = $("gps-acc");
  if (!navigator.geolocation) { el.textContent = "ไม่รองรับ"; el.className = "acc bad"; return; }
  if (!f) { el.textContent = gps.err ? "หาไม่ได้" : "กำลังจับสัญญาณ"; el.className = "acc warn"; $("gps-more").textContent = gps.err || "ใช้ GPS ในเครื่อง ไม่ต้องมีเน็ต รอสักครู่"; return; }
  el.textContent = "แม่นยำ ±" + Math.round(f.acc) + " ม."; el.className = "acc " + accClass(f.acc);
  $("gps-pos").textContent = fmtDDM(f);
  $("gps-more").textContent = fmtDD(f) + (gps.sog != null ? "  ความเร็ว " + kn(gps.sog).toFixed(1) + " นอต" : "") + (gps.cog != null && (gps.sog || 0) > 0.8 ? " มุ่งหน้า " + Math.round(gps.cog) + "°" : "");
  meOnMap(f);
  if (!gps._lastList || Date.now() - gps._lastList > 5000) { gps._lastList = Date.now(); marksList(); }
}

/* ================= map ================= */
let map = null, coastLayer = null, myLayer = null, spLayer = null, meMk = null, meCirc = null, mMode = store.get("markMode", "mine");
function coastRings() {
  return COAST.split("|").map(r => { let x = 0, y = 0; return r.split(" ").map(p => { const [dx, dy] = p.split(",").map(Number); x += dx; y += dy; return [y / 1000, x / 1000]; }); });
}
function mapInit() {
  if (map) return map;
  map = L.map("map", { zoomControl: false, worldCopyJump: false, maxZoom: 19 }).fitBounds([[5.6, 97.4], [14.2, 103.0]]);
  L.control.zoom({ position: "bottomleft" }).addTo(map);
  map.attributionControl.setPrefix(false);
  map.createPane("coast"); map.getPane("coast").style.zIndex = 150;
  coastLayer = L.polyline(coastRings(), { pane: "coast", color: "#7B6A43", weight: 1.6, interactive: false }).addTo(map);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(map);
  myLayer = L.layerGroup().addTo(map); spLayer = L.layerGroup();
  map.on("click", e => {
    if (ms.on) { msAdd(e.latlng); return; }
    if (my.placing) { my.placing = false; markForm({ lat: e.latlng.lat, lon: e.latlng.lng, acc: null }); return; }
    if (mMode === "all") { if (sp.adding) spDrop(e.latlng); else spSelect(null); }
  });
  sp.map = map;
  mxInit();
  return map;
}
function meOnMap(f) {
  if (!map || !f) return;
  if (!meMk) {
    meMk = L.marker([f.lat, f.lon], { icon: L.divIcon({ className: "", html: '<div class="me-wrap"><svg class="me-hd" hidden viewBox="-30 -30 60 60"><defs><radialGradient id="mecone"><stop offset="0" stop-color="#1A8CFF" stop-opacity=".55"/><stop offset="1" stop-color="#1A8CFF" stop-opacity="0"/></radialGradient></defs><path d="M0 0L-13-27A30 30 0 0 1 13-27Z" fill="url(#mecone)"/></svg><div class="me-dot"></div></div>', iconSize: [18, 18], iconAnchor: [9, 9] }), interactive: false, zIndexOffset: 3000 }).addTo(map);
    meCirc = L.circle([f.lat, f.lon], { radius: f.acc, color: "#1A8CFF", weight: 1, fillOpacity: 0.12, interactive: false }).addTo(map);
  } else { meMk.setLatLng([f.lat, f.lon]); meCirc.setLatLng([f.lat, f.lon]).setRadius(f.acc); }
  const hd = meMk.getElement() && meMk.getElement().querySelector(".me-hd");
  if (hd) { const ok = gps.cog != null && (gps.sog || 0) > 0.8; hd.hidden = !ok; if (ok) hd.style.transform = "rotate(" + gps.cog.toFixed(0) + "deg)"; }
  if (mx.follow) map.panTo([f.lat, f.lon], { animate: false });
  mxTgtDraw(); mxCenter(); mxNavHud();
}
function mapToMe() {
  gpsStart();
  if (gps.fix) map.setView([gps.fix.lat, gps.fix.lon], Math.max(map.getZoom(), 15));
  else toast("กำลังหาตำแหน่ง รอสักครู่แล้วกดอีกครั้ง");
}

/* ================= map tools like OfflineMaps: centre cross, target line, follow lock, full screen ================= */
const mx = { nav: false, arrived: false, follow: false, tgt: store.get("mapTarget", null), info: null, tgtLine: null, tgtDot: null, menuAt: null };
function mxInit() {
  const Info = L.Control.extend({ options: { position: "topleft" }, onAdd() {
    const d = L.DomUtil.create("div", "mx-info"); L.DomEvent.disableClickPropagation(d); L.DomEvent.disableScrollPropagation(d); return d; } });
  mx.info = new Info().addTo(map);
  L.control.scale({ position: "topleft", imperial: false, maxWidth: 110 }).addTo(map);
  map.on("move", mxCenter);
  map.on("zoomend", mxCenter);
  map.on("dragstart", () => { if (mx.follow) mapFollow(false); mxMenuClose(); });
  map.on("contextmenu", e => { if (ms.on) { msAdd(e.latlng); return; } mapFollow(false); map.panTo(e.latlng, { animate: false }); mxMenu(); });
  map.on("click", mxMenuClose);
  mxTgtDraw(); mxCenter();
}
function mxCenter() {
  if (!map || !mx.info) return;
  const c = map.getCenter(), p = { lat: c.lat, lon: c.lng }, f = gps.fix;
  const t = mx.tgt, tf = t && f ? { d: dist(f, t), b: bearing(f, t) } : null;
  mx.info.getContainer().innerHTML = '<div class="ln">' + esc(fmtDMS(p)) + '</div><div class="sc">ซูม ' + map.getZoom()
    + '<button class="unitbtn" onclick="unitToggle()">' + (unit === "nm" ? "NM" : "กม.") + " ⇄</button></div>"
    + (t ? '<div class="mx-tgt"><b>→ ' + (tf ? fmtDist(tf.d) + "  " + tf.b.toFixed(1) + "°" : esc(t.name)) + '</b><button onclick="mxGo()">นำทาง</button><button onclick="mxTgtClear()" aria-label="ยกเลิกเป้าหมาย">✕</button></div>' : "");
  $("mx-crossd").textContent = f ? fmtDist(dist(f, p)) : "";
}
function mapFollow(on) {
  if (on === undefined) on = !mx.follow;
  mx.follow = on; $("mx-follow").classList.toggle("follow", on); document.querySelector(".mapwrap").classList.toggle("following", on);
  if (on) {
    gpsStart();
    if (gps.fix) map.setView([gps.fix.lat, gps.fix.lon], mx.nav ? map.getZoom() : Math.max(map.getZoom(), 13));
    else toast("กำลังหาตำแหน่ง แผนที่จะตามเรือเมื่อจับ GPS ได้");
  }
}
function mapFull() {
  const w = document.querySelector(".mapwrap"), on = !w.classList.contains("full");
  w.classList.toggle("full", on); document.body.classList.toggle("mapfull", on); $("mx-full").classList.toggle("follow", on);
  setTimeout(() => map.invalidateSize(), 60);
}
function mxMenu() {
  if (ms.on) { msAdd(map.getCenter()); return; }
  const c = map.getCenter(), p = { lat: c.lat, lon: c.lng };
  mx.menuAt = p;
  const m = $("mx-menu");
  m.innerHTML = "<p>" + esc(fmtDDM(p)) + "</p>"
    + '<button onclick="mxTgtSet(); mxNav(true)">🧭 นำทางไปจุดนี้</button>'
    + '<button onclick="mxTgtSet()">➜ ตั้งเป็นเป้าหมาย</button>'
    + '<button onclick="mxPin()">📍 ปักหมุดตรงนี้</button>'
    + '<button onclick="mxCopy()">📋 คัดลอกพิกัด</button>';
  m.hidden = false;
}
function mxMenuClose() { $("mx-menu").hidden = true; }
function mxPin() { mxMenuClose(); const p = mx.menuAt; markForm({ lat: p.lat, lon: p.lon, acc: null }); }
function mxCopy() { mxMenuClose(); const p = mx.menuAt; copyText(fmtDDM(p) + "\n" + fmtDD(p)); }
function mxTgtSet(p) {
  mxMenuClose();
  p = p || { name: "จุดเป้าหมาย", lat: mx.menuAt.lat, lon: mx.menuAt.lon };
  mx.tgt = { name: p.name, lat: p.lat, lon: p.lon }; store.set("mapTarget", mx.tgt);
  gpsStart(); mxTgtDraw(); mxCenter();
  toast("ตั้งเป้าหมายแล้ว เส้นสีชมพูชี้จากเรือไปเป้า");
}
function mxNavMark(id) { const m = my.list.find(q => q.id === id); if (!m) return; closeSheet(); mx.tgt = { name: m.name, lat: m.lat, lon: m.lon }; store.set("mapTarget", mx.tgt); mxTgtDraw(); mxCenter(); mxNav(true); }
function mxTgtMark(id) { const m = my.list.find(q => q.id === id); if (!m) return; closeSheet(); mxTgtSet(m); }
function mxTgtClear() { if (mx.nav) mxNav(false); mx.tgt = null; store.set("mapTarget", null); mxTgtDraw(); mxCenter(); }
function mxGo() { if (mx.tgt) mxNav(true); }
/* Navigate on the real map: full screen, map follows the boat, pink line to the target, marks stay visible. */
function mxNav(on) {
  const w = document.querySelector(".mapwrap");
  if (on && !mx.tgt) return;
  mx.nav = on; mx.arrived = false; w.classList.toggle("navon", on);
  if (on) {
    mxMenuClose(); closeSheet(); gpsStart(); wakeOn(); unlockAudio(); if (ms.on) msToggle(false);
    if (!w.classList.contains("full")) mapFull();
    const f = gps.fix, t = mx.tgt;
    setTimeout(() => {
      map.invalidateSize();
      if (f) { map.fitBounds([[f.lat, f.lon], [t.lat, t.lon]], { padding: [70, 70], maxZoom: 15, animate: false }); map.setView([f.lat, f.lon], map.getZoom(), { animate: false }); }
      else map.setView([t.lat, t.lon], Math.max(map.getZoom(), 12), { animate: false });
      mapFollow(true);
    }, 80);
  } else { trk.back = false; trk.backIdx = null; if (!nav.on && !trk.on) wakeOff(); }
  mxNavHud();
}
function mxNavHud() {
  const h = $("mx-hud"); if (!h) return;
  if (!mx.nav || !mx.tgt) { h.hidden = true; return; }
  const f = gps.fix, t = mx.tgt;
  h.hidden = false;
  let d = null, b = null, eta = "–", spd = gps.sog != null ? kn(gps.sog).toFixed(1) : "–";
  if (f) {
    d = dist(f, t); b = bearing(f, t);
    if ((gps.sog || 0) > 0.5) { const mn = Math.round(d / gps.sog / 60); eta = mn < 60 ? mn + " นาที" : Math.floor(mn / 60) + ":" + String(mn % 60).padStart(2, "0") + " ชม."; }
    const arr = d <= Math.max(30, f.acc * 1.5);
    if (arr && !mx.arrived) { try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) {} toast("ถึง " + t.name + " แล้ว"); }
    mx.arrived = arr;
  }
  h.innerHTML = '<div class="hd1"><b>' + esc(t.name) + "</b>" + (mx.arrived ? '<span class="arr">ถึงแล้ว</span>' : "") + "</div>"
    + '<div class="hgrid"><div><b>' + (d != null ? fmtDist(d) : "–") + "</b><span>ระยะ</span></div><div><b>" + (b != null ? Math.round(b) + "°" : "–") + "</b><span>" + (b != null ? dir16(b) : "ทิศ") + "</span></div>"
    + "<div><b>" + spd + "</b><span>นอต</span></div><div><b>" + eta + "</b><span>ถึงใน</span></div></div>"
    + '<div class="hbtns"><button onclick="navOpen(mx.tgt)">เข็มทิศ</button><button onclick="mapFollow(true)">ตามเรือ</button><button class="sosb" onclick="sosOpen()">SOS</button><button class="stop" onclick="mxNav(false)">หยุดนำทาง</button></div>';
}
function mxRefresh() { mxCenter(); mxTgtDraw(); mxNavHud(); msDraw(); try { marksList(); } catch (e) {} }

/* ================= measure: tap points, see each leg and the total, km or nautical miles ================= */
const ms = { on: false, pts: [], layer: null, line: null, cas: null };
function msToggle(on) {
  if (on === undefined) on = !ms.on;
  ms.on = on; $("mx-meas").classList.toggle("follow", on); document.querySelector(".mapwrap").classList.toggle("measuring", on);
  mxMenuClose();
  if (on) {
    if (mx.nav) mxNav(false);
    if (mx.follow) mapFollow(false);
    if (!document.querySelector(".mapwrap").classList.contains("full")) mapFull();
    if (!ms.layer) {
      ms.layer = L.layerGroup().addTo(map);
    } else ms.layer.addTo(map);
    toast("แตะบนแผนที่ทีละจุด เพื่อวัดระยะ ลากจุดเพื่อย้ายได้");
  } else { ms.pts = []; if (ms.layer) { ms.layer.clearLayers(); ms.layer.remove(); } }
  msDraw();
}
function msAdd(ll) { ms.pts.push({ lat: ll.lat, lon: ll.lng }); msDraw(); }
function msUndo() { ms.pts.pop(); msDraw(); }
function msClear() { ms.pts = []; msDraw(); }
function msDraw() {
  const box = $("mx-measbox");
  if (!ms.on) { box.hidden = true; return; }
  ms.layer.clearLayers();
  const ll = ms.pts.map(p => [p.lat, p.lon]);
  if (ll.length > 1) {
    L.polyline(ll, { color: "#fff", weight: 6, opacity: 0.9, interactive: false, lineCap: "round", lineJoin: "round" }).addTo(ms.layer);
    L.polyline(ll, { color: "#0C2236", weight: 2.2, interactive: false, lineCap: "round", lineJoin: "round" }).addTo(ms.layer);
  }
  let tot = 0;
  ms.pts.forEach((p, k) => {
    if (k) {
      const a = ms.pts[k - 1], d = dist(a, p); tot += d;
      L.marker([(a.lat + p.lat) / 2, (a.lon + p.lon) / 2], { interactive: false, icon: L.divIcon({ className: "mslbl", html: "<span>" + fmtDist(d) + "</span>", iconSize: [0, 0] }) }).addTo(ms.layer);
    }
    const last = k === ms.pts.length - 1;
    const mk = L.marker([p.lat, p.lon], { draggable: true, autoPan: true, zIndexOffset: 2600,
      icon: L.divIcon({ className: "msdot" + (k === 0 ? " first" : "") + (last && k ? " last" : ""), html: "<i></i>" + (last && k ? "<b>" + fmtDist(tot) + "</b>" : ""), iconSize: [16, 16], iconAnchor: [8, 8] }) }).addTo(ms.layer);
    mk.on("drag", e => { const q = e.target.getLatLng(); p.lat = q.lat; p.lon = q.lng; msBox(); });
    mk.on("dragend", msDraw);
  });
  msBox();
}
function msBox() {
  const box = $("mx-measbox"); box.hidden = false;
  let tot = 0; for (let k = 1; k < ms.pts.length; k++) tot += dist(ms.pts[k - 1], ms.pts[k]);
  const n = ms.pts.length, a = ms.pts[n - 2], b = ms.pts[n - 1];
  box.innerHTML = '<div class="mrow"><div><span>ระยะรวม</span><b>' + (n > 1 ? fmtDist(tot) : "–") + "</b></div>"
    + "<div><span>ช่วงล่าสุด</span><b>" + (n > 1 ? fmtDist(dist(a, b)) + " " + Math.round(bearing(a, b)) + "°" : "–") + "</b></div>"
    + '<button class="unitbtn big" onclick="unitToggle()">' + (unit === "nm" ? "NM" : "กม.") + " ⇄</button></div>"
    + (n < 2 ? '<p class="mhint">' + (n ? "แตะจุดต่อไป" : "แตะจุดแรกบนแผนที่ หรือกดกากบาทกลางจอ") + "</p>" : "")
    + '<div class="hbtns"><button onclick="msUndo()"' + (n ? "" : " disabled") + '>ย้อน</button><button onclick="msClear()"' + (n ? "" : " disabled") + '>ล้าง</button><button class="stop" onclick="msToggle(false)">เสร็จ</button></div>';
}
function mxTgtDraw() {
  if (!map) return;
  const t = mx.tgt, f = gps.fix;
  if (!t) { if (mx.tgtLine) { mx.tgtLine.remove(); mx.tgtCase.remove(); mx.tgtDot.remove(); mx.tgtLbl.remove(); mx.tgtLine = mx.tgtCase = mx.tgtDot = mx.tgtLbl = null; } return; }
  if (!mx.tgtDot) {
    mx.tgtCase = L.polyline([], { color: "#fff", weight: 6, opacity: 0.85, interactive: false, lineCap: "round" }).addTo(map);
    mx.tgtLine = L.polyline([], { color: "#C0268E", weight: 2.5, opacity: 1, interactive: false, lineCap: "round", dashArray: "1 7" }).addTo(map);
    mx.tgtDot = L.marker([t.lat, t.lon], { interactive: false, zIndexOffset: 2400, icon: L.divIcon({ className: "tgtdot", html: "<i></i>", iconSize: [22, 22], iconAnchor: [11, 11] }) }).addTo(map);
    mx.tgtLbl = L.marker([t.lat, t.lon], { interactive: false, keyboard: false, zIndexOffset: 2500,
      icon: L.divIcon({ className: "tgtlbl", html: "", iconSize: [0, 0] }) });
  }
  mx.tgtDot.setLatLng([t.lat, t.lon]);
  if (f) {
    mx.tgtLine.setLatLngs([[f.lat, f.lon], [t.lat, t.lon]]); mx.tgtCase.setLatLngs([[f.lat, f.lon], [t.lat, t.lon]]);
    mx.tgtLbl.setLatLng([f.lat, f.lon]).addTo(map);
    const el = mx.tgtLbl.getElement(); if (el) el.innerHTML = "<span>" + fmtDist(dist(f, t)) + "</span>";
  } else { mx.tgtLine.setLatLngs([]); mx.tgtCase.setLatLngs([]); mx.tgtLbl.remove(); }
}
function mapFitMarks() {
  const pts = (mMode === "all" ? sp.list : my.list).filter(p => typeof p.lat === "number").map(p => [p.lat, p.lon]);
  if (pts.length) map.fitBounds(pts, { padding: [40, 40], maxZoom: 15 }); else toast("ยังไม่มีหมาย");
}
function markMode(m) {
  mMode = m; store.set("markMode", m);
  $("mm-mine").classList.toggle("on", m === "mine"); $("mm-all").classList.toggle("on", m === "all");
  $("mine-panel").hidden = m !== "mine"; $("all-panel").hidden = m !== "all";
  if (!map) return;
  if (m === "all") { spLayer.addTo(map); spOpen(); }
  else { if (sp.adding) spAddMode(false); spLayer.remove(); spSelect(null); }
}

/* ================= my marks (stored on this device) ================= */
const MTYPES = [["rock", "กองหิน", "#7A5634"], ["fad", "ซั้ง", "#D98B06"], ["wreck", "เรือจม", "#5847B5"], ["reef", "ปะการัง", "#D9468F"],
  ["fish", "หมายปลา", "#0E9A57"], ["port", "ท่าเรือ", "#0F7CC4"], ["danger", "อันตราย", "#DC3F3F"]];
const mtype = id => MTYPES.find(t => t[0] === id) || MTYPES[4];
const my = { list: [], loaded: false, placing: false, editing: null, busy: false };
async function marksLoad() {
  if (my.loaded) return;
  const a = await idb.get("marks"), b = store.get("marks_bk", []);
  my.list = Array.isArray(a) && a.length >= (Array.isArray(b) ? b.length : 0) ? a : (Array.isArray(b) ? b : []);
  my.loaded = true;
}
async function marksSave() {
  await idb.set("marks", my.list); store.set("marks_bk", my.list);
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
}
/* Minimal map marks: a coloured dot with a white ring; the name sits beside it as haloed text. */
function dotIcon(col, r) {
  const s = r * 2 + 8;
  return L.divIcon({ className: "mypin", iconSize: [s, s], iconAnchor: [s / 2, s / 2], tooltipAnchor: [s / 2 - 2, 0],
    html: '<svg width="' + s + '" height="' + s + '" viewBox="' + (-s / 2) + " " + (-s / 2) + " " + s + " " + s + '"><circle r="' + (r + 1.5) + '" fill="rgba(12,34,54,.18)" cy="1"/>'
      + '<circle r="' + r + '" fill="' + col + '" stroke="#fff" stroke-width="2.5"/></svg>' });
}
function myIcon(type, big) { return dotIcon(mtype(type)[2], big ? 10 : 7.5); }
function marksDraw() {
  if (!myLayer) return;
  myLayer.clearLayers();
  my.list.forEach(m => {
    L.marker([m.lat, m.lon], { icon: myIcon(m.type), title: m.name }).bindTooltip(esc(m.name), { permanent: true, direction: "right", className: "mklabel" })
      .on("click", ev => { if (ev.originalEvent) L.DomEvent.stopPropagation(ev.originalEvent); markSheet(m.id); }).addTo(myLayer);
  });
}
function marksList() {
  const f = gps.fix;
  const rows = my.list.map(m => ({ m, d: f ? dist(f, m) : null, b: f ? bearing(f, m) : null }));
  rows.sort((p, q) => (p.d != null && q.d != null) ? p.d - q.d : (q.m.t || 0) - (p.m.t || 0));
  $("mk-count").textContent = my.list.length ? "(" + my.list.length + ")" : "";
  $("mk-list").innerHTML = rows.length ? rows.map(({ m, d, b }) => {
    const t = mtype(m.type);
    return '<button class="mk" onclick="markSheet(\'' + m.id + '\')"><span class="pin" style="background:' + t[2] + '">' + esc(t[1].slice(0, 1)) + "</span>"
      + "<span><b>" + esc(m.name) + "</b><span>" + fmtDDM(m) + "</span></span>"
      + '<span class="dist">' + (d != null ? fmtDist(d) + "<small>" + Math.round(b) + "° " + dir16(b) + "</small>" : "<small>" + esc(t[1]) + "</small>") + "</span></button>";
  }).join("") : '<p class="empty">ยังไม่มีหมาย ออกเรือไปเจอกองหิน กด ปักหมุดตรงนี้ ได้เลย ไม่ต้องมีเน็ต</p>';
}
async function marksOpen() {
  await marksLoad();
  mapInit(); setTimeout(() => map.invalidateSize(), 60);
  marksDraw(); marksList(); markMode(mMode);
  await trkLoad(); trkDraw();
  gpsStart(); gpsUi();
}
async function pinHere() {
  if (my.busy) return;
  if (!navigator.geolocation) { toast("เครื่องนี้ไม่มี GPS ให้เบราว์เซอร์ใช้", true); return; }
  gpsStart(); my.busy = true; $("pinbtn").disabled = true;
  const msg = $("mk-msg"), fixes = [], t0 = Date.now();
  msg.className = "msg"; msg.textContent = "กำลังเก็บพิกัด ถือเครื่องนิ่งๆ สักครู่";
  await new Promise(res => {
    let iv = 0;
    const done = () => { gps.fns.delete(fn); clearInterval(iv); res(); };
    const fn = f => {
      if (f && f.acc <= 150 && (!fixes.length || f.t !== fixes[fixes.length - 1].t)) fixes.push(f);
      const best = fixes.length ? Math.min.apply(null, fixes.map(q => q.acc)) : null;
      msg.textContent = fixes.length ? "เก็บได้ " + fixes.length + " ครั้ง แม่นยำ ±" + Math.round(best) + " ม." : "กำลังจับสัญญาณ GPS";
      if (fixes.length >= 10 || (fixes.length >= 3 && Date.now() - t0 > 7000) || (fixes.length && best <= 10 && Date.now() - t0 > 4000)) done();
    };
    gps.fns.add(fn);
    if (gps.fix && Date.now() - gps.fix.t < 30000) fn(gps.fix);
    /* A phone lying still may stop sending positions: ask for a fresh one. */
    navigator.geolocation.getCurrentPosition(onFix, () => {}, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
    iv = setInterval(() => { const best = fixes.length ? Math.min.apply(null, fixes.map(q => q.acc)) : 999;
      if (Date.now() - t0 > 25000 || (fixes.length && Date.now() - t0 > 12000) || (best <= 10 && Date.now() - t0 > 4000)) done(); }, 500);
  });
  my.busy = false; $("pinbtn").disabled = false;
  if (!fixes.length) { msg.className = "msg bad"; msg.textContent = gps.err || "ยังจับ GPS ไม่ได้ ออกไปที่โล่ง แล้วกดใหม่"; return; }
  let p;
  if ((gps.sog || 0) > 1) p = fixes[fixes.length - 1];
  else {
    let sw = 0, la = 0, lo = 0;
    fixes.forEach(f => { const w = 1 / Math.max(1, f.acc) ** 2; sw += w; la += f.lat * w; lo += f.lon * w; });
    p = { lat: la / sw, lon: lo / sw, acc: Math.min.apply(null, fixes.map(f => f.acc)) };
  }
  msg.textContent = "";
  markForm({ lat: p.lat, lon: p.lon, acc: Math.round(p.acc) });
}
function pinOnMap() {
  my.placing = true; window.scrollTo({ top: 0, behavior: "smooth" });
  toast("แตะบนแผนที่ตรงจุดที่จะปัก ซูมเข้าใกล้ๆ ก่อนจะได้แม่น");
}
function pinByCoord() {
  openSheet('<h2>ใส่พิกัดเอง</h2><p class="muted small" style="margin:0 0 10px">พิมพ์ได้หลายแบบ เช่น 12.65123, 101.27612 หรือ 12°39.074 N 101°16.567 E จากเครื่องโซนาร์</p>'
    + '<input class="in" id="cin" inputmode="text" autocomplete="off" placeholder="12.65123, 101.27612" oninput="coordPreview()">'
    + '<p class="msg" id="cpv"></p><div class="btns"><button class="btn main" onclick="coordGo()">ต่อไป</button></div>');
}
function coordPreview() { const p = parseCoord($("cin").value); $("cpv").textContent = p ? "อ่านได้ " + fmtDDM(p) : "ยังอ่านพิกัดไม่ได้"; $("cpv").className = "msg" + (p ? "" : " bad"); }
function coordGo() { const p = parseCoord($("cin").value); if (!p) { coordPreview(); return; } markForm({ lat: p.lat, lon: p.lon, acc: null }); }
function markForm(p, id) {
  const m = id ? my.list.find(q => q.id === id) : null, cur = m || { name: "", type: "rock", fish: "", depth: "", note: "" };
  my.editing = { id: m ? m.id : null, lat: m ? m.lat : p.lat, lon: m ? m.lon : p.lon, acc: m ? m.acc : p.acc, type: cur.type };
  const n = my.list.length + 1;
  openSheet("<h2>" + (m ? "แก้ไขหมาย" : "ปักหมายใหม่") + '</h2><p class="coord" style="font-size:16px;margin:4px 0 2px">' + fmtDDM(my.editing) + "</p>"
    + '<p class="muted small" style="margin:0 0 12px">' + fmtDD(my.editing) + (my.editing.acc ? " ความแม่นยำ ±" + my.editing.acc + " ม." : "") + "</p>"
    + '<label class="f"><span>ชื่อหมาย</span><input class="in" id="mf-name" maxlength="40" value="' + esc(cur.name || "หมาย " + n) + '"></label>'
    + '<div class="types" id="mf-types">' + MTYPES.map(t => '<button type="button" class="' + (t[0] === cur.type ? "on" : "") + '" onclick="mfType(\'' + t[0] + '\')"><i style="background:' + t[2] + '"></i>' + t[1] + "</button>").join("") + "</div>"
    + '<div class="two"><label class="f"><span>ปลาที่เจอ</span><input class="in" id="mf-fish" maxlength="60" value="' + esc(cur.fish) + '" placeholder="อินทรี เก๋า"></label>'
    + '<label class="f"><span>ความลึก (ม.)</span><input class="in" id="mf-depth" inputmode="decimal" maxlength="8" value="' + esc(cur.depth) + '"></label></div>'
    + '<label class="f"><span>โน้ต</span><textarea class="in" id="mf-note" maxlength="300" placeholder="ช่วงน้ำที่กินดี เหยื่อ จุดทอดสมอ">' + esc(cur.note) + "</textarea></label>"
    + '<div class="btns"><button class="btn main" onclick="markSave()">บันทึกหมาย</button></div>');
}
function mfType(t) { my.editing.type = t; document.querySelectorAll("#mf-types button").forEach((b, i) => b.classList.toggle("on", MTYPES[i][0] === t)); }
async function markSave() {
  const e = my.editing; if (!e) return;
  const name = $("mf-name").value.trim() || "หมาย " + (my.list.length + 1);
  const data = { name, type: e.type, fish: $("mf-fish").value.trim(), depth: $("mf-depth").value.trim(), note: $("mf-note").value.trim() };
  const old = e.id ? my.list.find(q => q.id === e.id) : null;
  if (data.depth && (!old || old.depth !== data.depth)) data.dt = Date.now();
  if (e.id) Object.assign(old, data);
  else my.list.push(Object.assign({ id: "m" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), lat: +e.lat.toFixed(6), lon: +e.lon.toFixed(6), acc: e.acc, t: Date.now() }, data));
  await marksSave(); closeSheet(); marksDraw(); marksList();
  toast(e.id ? "แก้ไขแล้ว" : "ปักหมาย " + name + " แล้ว");
  if (!e.id && map) map.setView([e.lat, e.lon], Math.max(map.getZoom(), 14));
}
function markSheet(id) {
  const m = my.list.find(q => q.id === id); if (!m) return;
  const f = gps.fix, t = mtype(m.type);
  openSheet('<h2>' + esc(m.name) + '</h2><p class="muted small" style="margin:0 0 10px">' + esc(t[1]) + " ปักเมื่อ "
    + new Date(m.t).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "2-digit" }) + (m.acc ? " แม่นยำ ±" + m.acc + " ม." : "") + "</p>"
    + (f ? '<p class="note blue" style="margin:0 0 10px">ห่างจากคุณ <b>' + fmtDist(dist(f, m)) + "</b> ทิศ " + Math.round(bearing(f, m)) + "° (" + dir16(bearing(f, m)) + ")</p>" : "")
    + coordRow("องศา ลิปดา (โซนาร์)", fmtDDM(m)) + coordRow("ทศนิยม", fmtDD(m)) + coordRow("องศา ลิปดา ฟิลิปดา", fmtDMS(m))
    + (m.fish ? "<p><b>ปลา</b> " + esc(m.fish) + "</p>" : "") + depthHtml(m)
    + (m.note ? '<p style="white-space:pre-wrap">' + esc(m.note) + "</p>" : "")
    + '<div class="btns"><button class="btn main" onclick="mxNavMark(\'' + m.id + '\')">นำทางบนแผนที่</button><button class="btn" onclick="navOpen(\'' + m.id + '\')">เข็มทิศชี้ทาง</button>'
    + '<a class="btn" href="https://www.google.com/maps/dir/?api=1&destination=' + m.lat + "," + m.lon + '" target="_blank" rel="noopener">Google Maps</a></div>'
    + '<div class="btns"><button class="btn" onclick="shareMark(\'' + m.id + '\')">แชร์พิกัด</button><button class="btn" onclick="markForm(null,\'' + m.id + '\')">แก้ไข</button>'
    + '<button class="btn" onclick="markToPublic(\'' + m.id + '\')">ปักให้น้าๆ เห็น</button><button class="btn danger" onclick="markDel(\'' + m.id + '\')">ลบ</button></div>');
  if (map) map.setView([m.lat, m.lon], Math.max(map.getZoom(), 13));
}
function depthHtml(m) {
  if (!m.depth) return "";
  const d = depthNow(m);
  if (!d) return "<p><b>ลึก</b> " + esc(m.depth) + " ม.</p>";
  return '<div class="depthnow"><div><span>ลึกตอนนี้ประมาณ</span><b>' + d.now.toFixed(1) + ' ม.</b></div><div><span>วันนี้ตื้นสุด</span><b>' + d.lo.toFixed(1)
    + '</b></div><div><span>ลึกสุด</span><b>' + d.hi.toFixed(1) + '</b></div></div><p class="muted small" style="margin:4px 0 10px">วัดได้ ' + esc(m.depth) + " ม. ตอนปัก ปรับตามระดับน้ำสถานี"
    + esc(stName(d.st)) + " (ตอนนี้น้ำ" + (d.diff >= 0 ? "สูงกว่า" : "ต่ำกว่า") + "ตอนวัด " + Math.abs(d.diff).toFixed(1) + " ม.) ใช้คร่าวๆ เท่านั้น</p>";
}
function coordRow(label, v) {
  return '<div style="display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--line)"><div style="flex:1"><span class="muted small">' + label
    + '</span><div class="coord" style="font-size:16px">' + esc(v) + '</div></div><button class="btn" style="min-height:40px" onclick="copyText(\'' + esc(v) + '\')">คัดลอก</button></div>';
}
function shareMark(id) {
  const m = my.list.find(q => q.id === id); if (!m) return;
  const t = "📍 " + m.name + "\n" + fmtDDM(m) + "\n" + fmtDD(m) + "\nhttps://www.google.com/maps?q=" + m.lat + "," + m.lon;
  if (navigator.share) navigator.share({ text: t }).catch(() => {}); else copyText(t);
}
async function markDel(id) {
  const m = my.list.find(q => q.id === id); if (!m) return;
  if (!confirm("ลบหมาย " + m.name + " ?")) return;
  my.list = my.list.filter(q => q.id !== id); await marksSave(); closeSheet(); marksDraw(); marksList(); toast("ลบแล้ว");
}
function markToPublic(id) {
  const m = my.list.find(q => q.id === id); if (!m) return;
  closeSheet(); markMode("all");
  if (!sp.adding) spAddMode(true);
  spDrop(L.latLng(m.lat, m.lon)); map.setView([m.lat, m.lon], 15);
  $("sp-title").value = m.name; $("sp-fish").value = m.fish || ""; $("sp-note").value = m.note || "";
  toast("ตรวจข้อมูลแล้วกด ปักหมาย ทุกคนที่ใช้แอปจะเห็นหมายนี้");
}
function exportMarks() {
  if (!my.list.length) { toast("ยังไม่มีหมายให้สำรอง", true); return; }
  const x = s => esc(s).replace(/&#39;/g, "&apos;");
  const gpx = '<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="เช็คน้ำ เช็คลม" xmlns="http://www.topografix.com/GPX/1/1">\n'
    + my.list.map(m => '  <wpt lat="' + m.lat + '" lon="' + m.lon + '"><time>' + new Date(m.t).toISOString() + "</time><name>" + x(m.name) + "</name><desc>"
      + x([mtype(m.type)[1], m.fish, m.depth ? "ลึก " + m.depth + " ม." : "", m.note].filter(Boolean).join(" | ")) + "</desc><type>" + m.type + "</type></wpt>").join("\n")
    + "\n</gpx>\n";
  if (download("หมายของฉัน-" + isoDay(new Date()) + ".gpx", gpx, "application/gpx+xml")) toast("บันทึกไฟล์ GPX แล้ว ใช้กับเครื่อง GPS และแอปแผนที่อื่นได้");
  else copyText(gpx);
}
async function importMarks(file) {
  if (!file) return;
  try {
    const text = await file.text(); let add = [];
    if (/<gpx/i.test(text)) {
      const doc = new DOMParser().parseFromString(text, "application/xml");
      add = Array.from(doc.getElementsByTagName("wpt")).map(w => {
        const g = n => { const e = w.getElementsByTagName(n)[0]; return e ? e.textContent.trim() : ""; };
        const tp = g("type");
        return { name: g("name") || "หมายนำเข้า", lat: +w.getAttribute("lat"), lon: +w.getAttribute("lon"), type: MTYPES.some(t => t[0] === tp) ? tp : "fish", note: g("desc"), fish: "", depth: "" };
      });
    } else if (/^\s*[\[{]/.test(text)) {
      const j = JSON.parse(text); add = (Array.isArray(j) ? j : j.marks || []).map(m => ({ name: String(m.name || "หมายนำเข้า"), lat: +m.lat, lon: +m.lon, type: m.type || "fish", fish: m.fish || "", depth: m.depth || "", note: m.note || "" }));
    } else {
      add = text.split(/\r?\n/).map(l => { const p = parseCoord(l.replace(/^[^\d\-NSEW]*/i, "")); return p ? { name: "หมายนำเข้า", lat: p.lat, lon: p.lon, type: "fish", fish: "", depth: "", note: l.trim() } : null; }).filter(Boolean);
    }
    add = add.filter(m => isFinite(m.lat) && isFinite(m.lon) && Math.abs(m.lat) <= 90 && Math.abs(m.lon) <= 180
      && !my.list.some(q => Math.abs(q.lat - m.lat) < 1e-6 && Math.abs(q.lon - m.lon) < 1e-6));
    add.forEach((m, i) => { m.id = "m" + Date.now().toString(36) + i + Math.random().toString(36).slice(2, 5); m.t = Date.now(); m.acc = null; });
    my.list = my.list.concat(add); await marksSave(); marksDraw(); marksList();
    toast(add.length ? "นำเข้า " + add.length + " หมายแล้ว" : "ไม่พบหมายใหม่ในไฟล์นี้", !add.length);
  } catch (e) { toast("อ่านไฟล์นี้ไม่ได้", true); }
}

/* ================= navigate to a mark, anchor watch ================= */
const nav = { on: false, target: null, anchor: null, radius: 50, heading: null, rot: 0, wake: null, cmp: null, alarm: false, ac: null, beep: 0, arrived: false, raf: 0 };
function navOpen(id) {
  const m = id && typeof id === "object" ? id : id ? my.list.find(q => q.id === id) : null;
  closeSheet();
  nav.on = true; nav.target = m; nav.arrived = false;
  gpsStart(); compassStart(); wakeOn();
  if (!m && !nav.anchor && gps.fix) nav.anchor = { lat: gps.fix.lat, lon: gps.fix.lon };
  $("navscr").hidden = false; navShell(); gps.fns.add(navUpdate); navUpdate(gps.fix);
}
function anchorWatch() { navOpen(null); unlockAudio(); }
function navClose() {
  nav.on = false; gps.fns.delete(navUpdate); compassStop(); wakeOff(); alarmStop(); nav.anchor = null;
  $("navscr").hidden = true; $("navscr").className = "navscr";
  if (mx.nav) wakeOn(); else if (current !== "marks" && !trk.on && !dr.on) gpsStop();
}
function navShell() {
  const m = nav.target;
  $("navscr").innerHTML = '<h2>' + (m ? "ไป " + esc(m.name) : "เฝ้าสมอ เตือนเมื่อเรือลอย") + '</h2><p class="src2" id="nv-src"></p>'
    + '<div class="arrowbox"><div class="ring"><b id="nv-n">N</b></div><svg class="arrow" id="nv-arrow" viewBox="-50 -50 100 100">'
    + (m ? '<path d="M0 -46 L24 30 L0 16 L-24 30Z" fill="#fff"/>' : '<circle r="10" fill="#fff"/><circle id="nv-boat" r="7" fill="#FFD34D" cx="0" cy="0"/>') + "</svg></div>"
    + '<div class="dist" id="nv-dist">–</div><p class="src2" id="nv-sub"></p><div id="nv-arr"></div>'
    + '<div class="navgrid"><div><b id="nv-brg">–</b><span>ทิศไปหมาย</span></div><div><b id="nv-spd">–</b><span>ความเร็ว นอต</span></div><div><b id="nv-eta">–</b><span>' + (m ? "ถึงใน" : "GPS ±") + "</span></div></div>"
    + '<div class="btns" style="margin-top:16px">'
    + (nav.anchor ? '<select id="nv-rad" onchange="nav.radius=+this.value" aria-label="รัศมีเตือน">' + [20, 30, 50, 80, 120, 200].map(r => '<option value="' + r + '"' + (r === nav.radius ? " selected" : "") + ">รัศมี " + r + " ม.</option>").join("") + "</select>"
      + '<button class="btn" onclick="anchorOff()">เลิกเฝ้าสมอ</button>'
      : '<button class="btn" onclick="anchorOn()">เฝ้าสมอตรงนี้</button>')
    + '<button class="btn main" onclick="navClose()">ปิด</button></div>'
    + '<p class="src2" style="margin-top:12px">เปิดหน้าจอนี้ค้างไว้ แอปจะกันจอดับให้ ถ้าปิดจอหรือสลับแอป การเตือนจะหยุด</p>';
}
function anchorOn() { if (!gps.fix) { toast("ยังไม่มีตำแหน่ง GPS รอสักครู่", true); return; } nav.anchor = { lat: gps.fix.lat, lon: gps.fix.lon }; unlockAudio(); navShell(); navUpdate(gps.fix); toast("เฝ้าสมอแล้ว จะเตือนเมื่อเรือลอยเกินรัศมี"); }
function anchorOff() { nav.anchor = null; alarmStop(); if (!nav.target) { navClose(); return; } navShell(); navUpdate(gps.fix); }
function navUpdate(f) {
  if (!nav.on) return;
  cancelAnimationFrame(nav.raf);
  nav.raf = requestAnimationFrame(() => {
    const m = nav.target, hd = nav.heading != null ? nav.heading : (gps.cog != null && (gps.sog || 0) > 1 ? gps.cog : null);
    $("nv-src").textContent = !f ? (gps.err || "กำลังจับสัญญาณ GPS") : nav.heading != null ? "ลูกศรหมุนตามเข็มทิศเครื่อง ถือเครื่องแบนราบ"
      : hd != null ? "ลูกศรหมุนตามทิศที่เรือแล่น" : "ยังไม่รู้ทิศเครื่อง ลูกศรชี้แบบทิศเหนืออยู่บน";
    $("nv-n").textContent = hd != null ? "หัวเรือ" : "N";
    if (!f) return;
    $("nv-spd").textContent = gps.sog != null ? kn(gps.sog).toFixed(1) : "–";
    if (m) {
      const d = dist(f, m), b = bearing(f, m), rot = hd != null ? b - hd : b;
      nav.rot += ((rot - nav.rot) % 360 + 540) % 360 - 180;
      $("nv-arrow").style.transform = "rotate(" + nav.rot.toFixed(1) + "deg)";
      $("nv-dist").innerHTML = d < 1000 ? Math.round(d) + "<small>ม.</small>" : (d / 1000).toFixed(d < 10000 ? 2 : 1) + "<small>กม.</small>";
      $("nv-sub").textContent = (d / 1852).toFixed(2) + " ไมล์ทะเล  GPS ±" + Math.round(f.acc) + " ม.";
      $("nv-brg").textContent = Math.round(b) + "°";
      { const mins = (gps.sog || 0) > 0.5 ? Math.round(d / gps.sog / 60) : null;
        $("nv-eta").textContent = mins == null ? "–" : mins < 60 ? mins + " นาที" : Math.floor(mins / 60) + ":" + String(mins % 60).padStart(2, "0") + " ชม."; }
      const arrived = d <= Math.max(15, Math.min(f.acc, 40));
      $("nv-arr").innerHTML = arrived ? '<div class="arrived">ถึงหมายแล้ว</div>' : "";
      if (arrived && !nav.arrived) { try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) {} }
      nav.arrived = arrived;
    } else {
      $("nv-eta").textContent = Math.round(f.acc);
    }
    if (nav.anchor) {
      const da = dist(f, nav.anchor), out = da > nav.radius + Math.min(f.acc, 25);
      if (!m) {
        $("nv-dist").innerHTML = Math.round(da) + "<small>ม. จากจุดสมอ</small>";
        $("nv-sub").textContent = "เตือนเมื่อเกิน " + nav.radius + " ม.";
        $("nv-brg").textContent = Math.round(bearing(nav.anchor, f)) + "°";
        const k = Math.min(1, da / (nav.radius * 1.5)), b = bearing(nav.anchor, f) * Math.PI / 180;
        const boat = $("nv-boat"); if (boat) { boat.setAttribute("cx", (Math.sin(b) * k * 40).toFixed(1)); boat.setAttribute("cy", (-Math.cos(b) * k * 40).toFixed(1)); }
      }
      if (out && !nav.alarm) alarmStart(); else if (!out && nav.alarm) alarmStop();
    }
  });
}
function compassStart() {
  if (nav.cmp) return;
  nav.cmp = e => {
    let h = null;
    if (e.webkitCompassHeading != null && !isNaN(e.webkitCompassHeading)) h = e.webkitCompassHeading;
    else if (e.absolute && e.alpha != null) h = 360 - e.alpha;
    if (h == null) return;
    const so = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
    nav.heading = (h + so + 360) % 360; navUpdate(gps.fix);
  };
  try {
    if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function")
      DeviceOrientationEvent.requestPermission().then(r => { if (r === "granted") addEventListener("deviceorientation", nav.cmp); }).catch(() => {});
    else { addEventListener("deviceorientationabsolute", nav.cmp); addEventListener("deviceorientation", nav.cmp); }
  } catch (e) {}
}
function compassStop() {
  if (!nav.cmp) return;
  removeEventListener("deviceorientationabsolute", nav.cmp); removeEventListener("deviceorientation", nav.cmp);
  nav.cmp = null; nav.heading = null;
}
async function wakeOn() { try { if ("wakeLock" in navigator) nav.wake = await navigator.wakeLock.request("screen"); } catch (e) {} }
function wakeOff() { try { if (nav.wake) nav.wake.release(); } catch (e) {} nav.wake = null; }
document.addEventListener("visibilitychange", () => { if (!document.hidden && (nav.on || mx.nav) && !nav.wake) wakeOn(); });
function unlockAudio() {
  try { if (!nav.ac) nav.ac = new (window.AudioContext || window.webkitAudioContext)(); if (nav.ac.state === "suspended") nav.ac.resume(); } catch (e) {}
}
function alarmStart() {
  nav.alarm = true; $("navscr").classList.add("alarm"); toast("เรือลอยออกนอกรัศมีสมอ!", true);
  const beep = () => {
    try {
      const o = nav.ac.createOscillator(), g = nav.ac.createGain();
      o.frequency.value = 1180; o.type = "square"; g.gain.value = 0.25;
      o.connect(g); g.connect(nav.ac.destination); o.start(); o.stop(nav.ac.currentTime + 0.35);
    } catch (e) {}
    try { navigator.vibrate && navigator.vibrate(400); } catch (e) {}
  };
  beep(); clearInterval(nav.beep); nav.beep = setInterval(beep, 900);
}
function alarmStop() { nav.alarm = false; clearInterval(nav.beep); $("navscr").classList.remove("alarm"); }

/* ================= fishing log (stored on this device) ================= */
const FISH_QUICK = ["อินทรี", "กะพง", "สาก", "ทู", "หมึก", "เก๋า", "กะมง", "ทรายแดง", "กุเลา", "จาระเม็ด", "อีคุด", "ช่อนทะเล"];
let logs = [], logsLoaded = false, logImg = "";
async function logLoad() { if (logsLoaded) return; const a = await idb.get("logs"); logs = Array.isArray(a) ? a : []; logsLoaded = true; }
async function logSave() { await idb.set("logs", logs); try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {} }
function localInput(d) { return isoDay(d) + "T" + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); }
function tideAt(stId, date) {
  if (!inRange(date)) return null;
  return withStation(stId, () => {
    const x0 = dayIndex(date) * 24, x = x0 + date.getHours() + date.getMinutes() / 60, rt = rate(x) * 100;
    const slack = fishInfo(x0).slack.some(z => x >= z.from && x <= z.to);
    let a = 99, b = -99;
    for (let q = 0; q <= 96; q++) { const v = level(x0 + q / 4); if (v < a) a = v; if (v > b) b = v; }
    const r = (b - a) / station.maxRange;
    return { lv: +level(x).toFixed(2), rt: Math.round(rt), dir: slack || Math.abs(rt) < 3 ? "น้ำนิ่ง" : rt > 0 ? "น้ำขึ้น" : "น้ำลง",
      range: r > 0.72 ? "น้ำเกิด" : r < 0.45 ? "น้ำตาย" : "น้ำกลาง" };
  });
}
async function logForm(id) {
  await marksLoad(); await logLoad();
  const e = id ? logs.find(q => q.id === id) : null, when = e ? new Date(e.t) : new Date();
  const stId = e ? e.st : (gps.fix ? nearStation(gps.fix.lat, gps.fix.lon).s.id : station.id);
  logImg = e ? e.img || "" : "";
  openSheet("<h2>" + (e ? "แก้ไขบันทึก" : "บันทึกปลาที่ได้") + "</h2>"
    + '<label class="f"><span>ปลาอะไร</span><input class="in" id="lf-fish" maxlength="40" value="' + esc(e ? e.fish : "") + '" placeholder="พิมพ์หรือแตะด้านล่าง"></label>'
    + '<div class="types">' + FISH_QUICK.map(f => '<button type="button" onclick="$(\'lf-fish\').value=\'' + f + '\'">' + f + "</button>").join("") + "</div>"
    + '<div class="two"><label class="f"><span>จำนวน (ตัว)</span><input class="in" id="lf-n" type="number" min="1" max="999" inputmode="numeric" value="' + (e ? e.n : 1) + '"></label>'
    + '<label class="f"><span>น้ำหนักรวม (กก.)</span><input class="in" id="lf-kg" inputmode="decimal" maxlength="8" value="' + esc(e ? e.kg || "" : "") + '"></label></div>'
    + '<label class="f"><span>เวลา</span><input class="in" id="lf-t" type="datetime-local" value="' + localInput(when) + '"></label>'
    + '<label class="f"><span>สถานีน้ำ (ใช้คำนวณสภาพน้ำ)</span><select class="in" id="lf-st">' + STATIONS.map(s => '<option value="' + s.id + '"' + (s.id === stId ? " selected" : "") + ">" + esc(s.th) + "</option>").join("") + "</select></label>"
    + '<label class="f"><span>หมาย</span><select class="in" id="lf-mk"><option value="">ไม่ระบุ</option>' + my.list.map(m => '<option value="' + m.id + '"' + (e && e.mark === m.id ? " selected" : "") + ">" + esc(m.name) + "</option>").join("") + "</select></label>"
    + '<div class="two"><label class="f"><span>เหยื่อ</span><input class="in" id="lf-bait" maxlength="40" value="' + esc(e ? e.bait || "" : "") + '" placeholder="กุ้งเป็น ปลาหลังเขียว"></label>'
    + '<label class="f"><span>ความลึก (ม.)</span><input class="in" id="lf-depth" inputmode="decimal" maxlength="8" value="' + esc(e ? e.depth || "" : "") + '"></label></div>'
    + '<label class="f"><span>โน้ต</span><textarea class="in" id="lf-note" maxlength="400">' + esc(e ? e.note || "" : "") + "</textarea></label>"
    + '<img class="thumb" id="lf-thumb" alt=""' + (logImg ? ' src="' + logImg + '"' : " hidden") + ">"
    + '<div class="btns"><label class="btn">' + (logImg ? "เปลี่ยนรูป" : "เพิ่มรูป") + '<input type="file" accept="image/*" hidden onchange="logPick(this.files[0])"></label>'
    + '<button class="btn main" id="lf-save" onclick="logSaveForm(\'' + (e ? e.id : "") + '\')">บันทึก</button></div>');
}
function logPick(file) {
  if (!file) return;
  $("lf-save").disabled = true; toast("กำลังย่อรูป");
  shrinkPhoto(file).then(out => {
    $("lf-save").disabled = false;
    if (!out) { toast("ใช้รูปนี้ไม่ได้ ลองรูปอื่น", true); return; }
    logImg = out; $("lf-thumb").src = out; $("lf-thumb").hidden = false;
  });
}
async function logSaveForm(id) {
  const fish = $("lf-fish").value.trim();
  if (!fish) { toast("ใส่ชื่อปลาก่อน", true); $("lf-fish").focus(); return; }
  const t = new Date($("lf-t").value || Date.now()), st = $("lf-st").value;
  const data = { fish, n: Math.max(1, Math.min(999, parseInt($("lf-n").value, 10) || 1)), kg: $("lf-kg").value.trim(), t: t.getTime(), st,
    mark: $("lf-mk").value, bait: $("lf-bait").value.trim(), depth: $("lf-depth").value.trim(), note: $("lf-note").value.trim(), img: logImg,
    tide: tideAt(st, t), moon: moon(new Date(t.getFullYear(), t.getMonth(), t.getDate(), 12)).text };
  if (id) Object.assign(logs.find(q => q.id === id), data);
  else logs.push(Object.assign({ id: "l" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5) }, data));
  logs.sort((p, q) => q.t - p.t);
  try { await logSave(); } catch (e) { toast("พื้นที่ในเครื่องเต็ม ลองบันทึกโดยไม่มีรูป", true); return; }
  closeSheet(); logRender(); toast("บันทึกแล้ว");
}
async function logRender() {
  await logLoad(); await marksLoad();
  const total = logs.reduce((s, e) => s + (e.n || 1), 0), sp = {};
  logs.forEach(e => { sp[e.fish] = (sp[e.fish] || 0) + (e.n || 1); });
  const top = Object.entries(sp).sort((p, q) => q[1] - p[1])[0];
  $("lg-stats").innerHTML = "<div><b>" + logs.length + "</b><span>บันทึก</span></div><div><b>" + total + "</b><span>ปลาทั้งหมด (ตัว)</span></div>"
    + "<div><b style=\"font-size:18px;font-family:var(--text);line-height:1.5\">" + (top ? esc(top[0]) : "–") + "</b><span>ได้บ่อยสุด</span></div>";
  const withTide = logs.filter(e => e.tide);
  if (withTide.length < 3) $("lg-insight").innerHTML = "<h2>น้ำแบบไหนได้ปลา</h2><p class=\"muted\" style=\"margin:0\">จดอย่างน้อย 3 ครั้ง แอปจะสรุปให้ว่าได้ปลาช่วงน้ำขึ้น น้ำลง หรือน้ำนิ่ง และน้ำเกิดหรือน้ำตาย</p>";
  else {
    const group = (key, order) => {
      const c = {}; withTide.forEach(e => { const k = key(e); c[k] = (c[k] || 0) + (e.n || 1); });
      const max = Math.max.apply(null, Object.values(c));
      return order.map(k => '<div class="hbar"><span>' + k + '</span><i style="width:' + Math.round((c[k] || 0) / max * 100) + '%"></i><em>' + (c[k] || 0) + "</em></div>").join("");
    };
    $("lg-insight").innerHTML = "<h2>น้ำแบบไหนได้ปลา</h2><p class=\"sub\">นับจำนวนปลาจากบันทึก " + withTide.length + " ครั้ง</p>"
      + group(e => e.tide.dir, ["น้ำขึ้น", "น้ำลง", "น้ำนิ่ง"]) + '<div style="height:8px"></div>'
      + group(e => e.tide.range, ["น้ำเกิด", "น้ำกลาง", "น้ำตาย"]) + '<div style="height:8px"></div>'
      + group(e => /^ขึ้น/.test(e.moon || "") ? "ข้างขึ้น" : "ข้างแรม", ["ข้างขึ้น", "ข้างแรม"]);
  }
  $("lg-list").innerHTML = logs.length ? logs.map(e => {
    const s = STATIONS.find(q => q.id === e.st), mk = my.list.find(q => q.id === e.mark);
    return '<div class="entry" role="button" tabindex="0" onclick="logSheet(\'' + e.id + '\')"><div class="ph"' + (e.img ? ' style="background-image:url(' + e.img + ')"' : "") + ">"
      + (e.img ? "" : '<svg class="i" viewBox="0 0 24 24"><path d="M3 12c3-5 9-6 13-3l4-3v12l-4-3c-4 3-10 2-13-3z"/><circle cx="8" cy="11" r="1"/></svg>') + "</div>"
      + "<div><b>" + esc(e.fish) + " × " + (e.n || 1) + "</b>" + (e.kg ? ' <span class="muted small">' + esc(e.kg) + " กก.</span>" : "")
      + "<p>" + new Date(e.t).toLocaleString("th-TH", { day: "numeric", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit" }) + " น. "
      + esc(mk ? mk.name : s ? stName(s) : "") + "</p>"
      + (e.tide ? '<span class="tg">' + e.tide.dir + '</span><span class="tg">' + e.tide.range + "</span>" : "") + '<span class="tg">' + esc(e.moon || "") + "</span></div></div>";
  }).join("") : '<p class="empty">ยังไม่มีบันทึก ตกปลาได้แล้วกด บันทึกปลาที่ได้</p>';
}
function logSheet(id) {
  const e = logs.find(q => q.id === id); if (!e) return;
  const s = STATIONS.find(q => q.id === e.st), mk = my.list.find(q => q.id === e.mark);
  openSheet("<h2>" + esc(e.fish) + " × " + (e.n || 1) + "</h2><p class=\"muted small\" style=\"margin:0 0 8px\">"
    + new Date(e.t).toLocaleString("th-TH", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) + " น.</p>"
    + (e.img ? '<img src="' + e.img + '" alt="" style="width:100%;border-radius:14px">' : "")
    + (e.tide ? '<p class="note blue">ตอนนั้น ' + e.tide.dir + " " + (e.tide.dir !== "น้ำนิ่ง" ? Math.abs(e.tide.rt) + " ซม./ชม. " : "") + "ระดับ " + e.tide.lv + " ม. " + e.tide.range + " " + esc(e.moon) + (s ? " สถานี" + esc(stName(s)) : "") + "</p>" : "")
    + (mk ? "<p><b>หมาย</b> " + esc(mk.name) + "</p>" : "") + (e.kg ? "<p><b>น้ำหนัก</b> " + esc(e.kg) + " กก.</p>" : "")
    + (e.bait ? "<p><b>เหยื่อ</b> " + esc(e.bait) + "</p>" : "") + (e.depth ? "<p><b>ลึก</b> " + esc(e.depth) + " ม.</p>" : "")
    + (e.note ? '<p style="white-space:pre-wrap">' + esc(e.note) + "</p>" : "")
    + '<div class="btns"><button class="btn main" onclick="catchCard(\'' + e.id + '\')">ทำรูปแชร์</button><button class="btn" onclick="logForm(\'' + e.id + '\')">แก้ไข</button>' + (mk ? '<button class="btn" onclick="show(\'marks\');setTimeout(()=>markSheet(\'' + mk.id + '\'),300)">ดูหมาย</button>' : "")
    + '<button class="btn danger" onclick="logDel(\'' + e.id + '\')">ลบ</button></div>');
}
async function logDel(id) { if (!confirm("ลบบันทึกนี้?")) return; logs = logs.filter(q => q.id !== id); await logSave(); closeSheet(); logRender(); toast("ลบแล้ว"); }
function exportLog() {
  if (!logs.length && !my.list.length) { toast("ยังไม่มีข้อมูลให้สำรอง", true); return; }
  const data = JSON.stringify({ app: "sfc-tide", v: 2, t: Date.now(), logs, marks: my.list });
  if (download("สมุดตกปลา-" + isoDay(new Date()) + ".json", data, "application/json")) toast("บันทึกไฟล์สำรองแล้ว รวมหมายของฉันด้วย");
  else copyText(data);
}
async function importLog(file) {
  if (!file) return;
  try {
    const j = JSON.parse(await file.text()); await logLoad(); await marksLoad();
    const nl = (j.logs || []).filter(e => e && e.id && e.fish && !logs.some(q => q.id === e.id));
    const nm = (j.marks || []).filter(m => m && m.id && isFinite(m.lat) && !my.list.some(q => q.id === m.id));
    logs = logs.concat(nl).sort((p, q) => q.t - p.t); my.list = my.list.concat(nm);
    await logSave(); await marksSave(); logRender();
    toast("กู้คืน " + nl.length + " บันทึก และ " + nm.length + " หมาย");
  } catch (e) { toast("อ่านไฟล์นี้ไม่ได้", true); }
}

/* ================= install to home screen ================= */
let instEvt = null;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const inAppBrowser = () => /FBAN|FBAV|FB_IAB|Line\/|Instagram|TikTok|musical_ly/i.test(navigator.userAgent);
const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
addEventListener("beforeinstallprompt", e => { e.preventDefault(); instEvt = e; installCheck(); });
addEventListener("appinstalled", () => { instEvt = null; installCheck(); toast("ติดตั้งแล้ว เปิดจากหน้าจอโฮมได้เลย"); });
function installCheck() { $("installcard").hidden = standalone() || !!window.Capacitor || location.protocol === "file:"; }
async function installApp() {
  if (instEvt) { instEvt.prompt(); try { await instEvt.userChoice; } catch (e) {} instEvt = null; installCheck(); return; }
  const shareIc = '<svg class="i" viewBox="0 0 24 24" style="vertical-align:-4px"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>';
  if (inAppBrowser()) openSheet('<h2>เปิดในเบราว์เซอร์ก่อน</h2><p>แอป Facebook หรือ LINE เปิดเว็บในตัวเอง จึงติดตั้งไม่ได้</p><ol style="padding-left:20px;line-height:1.8">'
    + "<li>กดปุ่ม ⋯ หรือ ⋮ มุมขวา</li><li>เลือก <b>เปิดในเบราว์เซอร์</b> (" + (isIOS() ? "Safari" : "Chrome") + ")</li><li>กดปุ่ม <b>ติดตั้ง</b> ในแอปอีกครั้ง</li></ol>"
    + '<button class="btn full" onclick="copyText(location.href,\'คัดลอกลิงก์แล้ว ไปวางในเบราว์เซอร์\')">คัดลอกลิงก์</button>');
  else if (isIOS()) openSheet('<h2>ติดตั้งบน iPhone / iPad</h2><ol style="padding-left:20px;line-height:2">'
    + "<li>เปิดหน้านี้ใน <b>Safari</b></li><li>กดปุ่มแชร์ " + shareIc + " ด้านล่างจอ</li><li>เลื่อนลงแล้วแตะ <b>เพิ่มไปยังหน้าจอโฮม</b></li><li>กด <b>เพิ่ม</b> มุมขวาบน</li></ol>"
    + '<p class="muted small">ไอคอนแอปจะอยู่บนหน้าจอโฮม เปิดได้เหมือนแอปทั่วไป</p>');
  else openSheet('<h2>ติดตั้งบน Android</h2><ol style="padding-left:20px;line-height:2"><li>เปิดหน้านี้ใน <b>Chrome</b></li><li>กดเมนู ⋮ มุมขวาบน</li>'
    + "<li>แตะ <b>ติดตั้งแอป</b> หรือ <b>เพิ่มลงในหน้าจอหลัก</b></li><li>กด <b>ติดตั้ง</b></li></ol>");
}

/* ================= app shell ================= */
function show(name) {
  if (!document.getElementById(name) || !document.querySelector("#" + name + ".page")) name = "tide";
  if (current === "marks" && name !== "marks" && dr.on) driftClose();
  if (current === "marks" && name !== "marks" && !nav.on && !trk.on) gpsStop();
  if (current === "marks" && name !== "marks") { my.placing = false; if (ms.on) msToggle(false); if (mx.nav) mxNav(false); if (document.body.classList.contains("mapfull")) mapFull(); }
  if (current === "sea" && name !== "sea" && rad.on) radarToggle();
  current = name;
  document.querySelectorAll(".page").forEach(p => p.classList.toggle("on", p.id === name));
  document.querySelectorAll("nav.tabs button").forEach(b => b.classList.toggle("on", b.id === "b-" + name));
  try { localStorage.setItem("tab", name); } catch (e) {}
  window.scrollTo(0, 0);
  try {
    if (name === "tide") { renderTop(); drawTide(); }
    if (name === "sea") seaOpen();
    if (name === "marks") marksOpen();
    if (name === "log") logRender();
    if (name === "report") rpOpen();
    if (name === "squid") guideTab(store.get("guide", "sq"));
    if (name === "shop") shOpen();
  } catch (e) { console.error(e); toast("หน้านี้มีปัญหา ลองเปิดใหม่อีกครั้ง", true); }
}
function netUi() { $("offpill").hidden = navigator.onLine !== false; }
addEventListener("online", () => { netUi(); toast("ต่อเน็ตแล้ว"); if (current === "sea") seaOpen(); });
addEventListener("offline", () => { netUi(); toast("ไม่มีเน็ต หน้าน้ำ หมายของฉัน และสมุดยังใช้ได้"); });
let errAt = 0;
addEventListener("error", e => { if (Date.now() - errAt > 10000 && e.message && !/Script error/i.test(e.message)) { errAt = Date.now(); console.error(e.error || e.message); } });
