/* ================= v2.4 sea tools: drift planner, track and track-back, emergency, night mode,
   catch photo card, month calendar, depth now at a mark ================= */

/* ---------- local metres <-> lat/lon around a point ---------- */
function enu(o, p) { const r = Math.PI / 180; return { x: (p.lon - o.lon) * r * 6371000 * Math.cos(o.lat * r), y: (p.lat - o.lat) * r * 6371000 }; }
function unenu(o, v) { const r = Math.PI / 180; return { lat: o.lat + v.y / 6371000 / r, lon: o.lon + v.x / (6371000 * Math.cos(o.lat * r)) / r }; }
const dirTh = b => dir16(b);

/* ================= drift: measure how the boat drifts, then where to start so it drifts over the mark ================= */
const dr = { on: false, buf: [], v: null, lead: store.get("driftLead", 3), mark: null, layer: null };
function driftFix(f) {
  if (!f || !dr.on) return;
  dr.buf.push({ t: f.t, lat: f.lat, lon: f.lon, acc: f.acc });
  const cut = f.t - 120000; dr.buf = dr.buf.filter(p => p.t >= cut && p.acc <= 40);
  dr.v = driftFit(dr.buf);
  driftDraw();
}
/* Least-squares velocity over the last two minutes; needs 45 s and several fixes. */
function driftFit(b) {
  if (b.length < 5 || b[b.length - 1].t - b[0].t < 45000) return null;
  const o = b[0], pts = b.map(p => ({ t: (p.t - o.t) / 1000, ...enu(o, p) }));
  const n = pts.length, mt = pts.reduce((s, p) => s + p.t, 0) / n;
  let stt = 0, sx = 0, sy = 0;
  pts.forEach(p => { stt += (p.t - mt) ** 2; sx += (p.t - mt) * p.x; sy += (p.t - mt) * p.y; });
  if (!stt) return null;
  const vx = sx / stt, vy = sy / stt, sp = Math.hypot(vx, vy);
  return { vx, vy, sp, dir: (Math.atan2(vx, vy) * 180 / Math.PI + 360) % 360, secs: Math.round(pts[n - 1].t), n };
}
async function driftOpen() {
  await marksLoad();
  if (current !== "marks") show("marks");
  if (ms.on) msToggle(false);
  if (mx.nav) mxNav(false);
  dr.on = true; dr.buf = []; dr.v = null;
  dr.mark = mx.tgt && mx.tgt.lat ? { name: mx.tgt.name, lat: mx.tgt.lat, lon: mx.tgt.lon } : null;
  if (!dr.mark && gps.fix && my.list.length) { const m = my.list.slice().sort((p, q) => dist(gps.fix, p) - dist(gps.fix, q))[0]; dr.mark = { name: m.name, lat: m.lat, lon: m.lon }; }
  gpsStart(); wakeOn(); gps.fns.add(driftFix);
  if (!document.querySelector(".mapwrap").classList.contains("full")) mapFull();
  document.querySelector(".mapwrap").classList.add("drifting");
  if (!dr.layer) dr.layer = L.layerGroup();
  dr.layer.addTo(map);
  driftDraw();
}
function driftClose() {
  dr.on = false; gps.fns.delete(driftFix); if (!mx.nav && !nav.on) wakeOff();
  if (dr.layer) { dr.layer.clearLayers(); dr.layer.remove(); }
  document.querySelector(".mapwrap").classList.remove("drifting");
  $("mx-drift").hidden = true;
}
function driftMarkPick() {
  if (!my.list.length) { toast("ยังไม่มีหมาย ปักหมายก่อน", true); return; }
  const f = gps.fix;
  openSheet("<h2>ลอยผ่านหมายไหน</h2>" + my.list.slice().sort((p, q) => f ? dist(f, p) - dist(f, q) : 0).map(m =>
    '<button class="mk" onclick="driftSetMark(\'' + m.id + '\')"><span class="pin" style="background:' + mtype(m.type)[2] + '">' + esc(mtype(m.type)[1].slice(0, 1)) + "</span><span><b>"
    + esc(m.name) + "</b><span>" + fmtDDM(m) + '</span></span><span class="dist">' + (f ? fmtDist(dist(f, m)) : "") + "</span></button>").join(""));
}
function driftSetMark(id) { const m = my.list.find(q => q.id === id); if (!m) return; dr.mark = { name: m.name, lat: m.lat, lon: m.lon }; closeSheet(); driftDraw(); }
function driftLead(v) { dr.lead = +v; store.set("driftLead", dr.lead); driftDraw(); }
/* Start point: back up from the mark against the drift for `lead` minutes. */
function driftStart() {
  const v = dr.v, m = dr.mark; if (!v || !m || v.sp < 0.03) return null;
  const s = v.sp * dr.lead * 60;
  return unenu(m, { x: -v.vx / v.sp * s, y: -v.vy / v.sp * s });
}
/* Where the boat passes the mark if it keeps drifting as now: closest approach and which side. */
function driftPass() {
  const v = dr.v, m = dr.mark, f = gps.fix; if (!v || !m || !f || v.sp < 0.03) return null;
  const p = enu(f, m), ux = v.vx / v.sp, uy = v.vy / v.sp, along = p.x * ux + p.y * uy, cross = p.x * uy - p.y * ux;
  return { along, miss: Math.abs(cross), side: cross > 0 ? "ซ้าย" : "ขวา", mins: along / v.sp / 60 };
}
function driftGo() {
  const s = driftStart(); if (!s) return;
  mxTgtSet({ name: "จุดปล่อยลอย → " + dr.mark.name, lat: s.lat, lon: s.lon });
  const keep = { ...dr }; driftClose(); dr.v = keep.v; dr.mark = keep.mark;
  mxNav(true);
  toast("ขับไปจุดปล่อยลอย ถึงแล้วดับเครื่องปล่อยเรือลอยผ่านหมาย");
}
function driftDraw() {
  const box = $("mx-drift");
  if (!dr.on) { box.hidden = true; return; }
  box.hidden = false;
  const v = dr.v, m = dr.mark, f = gps.fix, st = driftStart(), ps = driftPass();
  dr.layer.clearLayers();
  if (m) L.marker([m.lat, m.lon], { interactive: false, icon: L.divIcon({ className: "tgtdot", html: "<i></i>", iconSize: [22, 22], iconAnchor: [11, 11] }) }).addTo(dr.layer);
  if (v && v.sp >= 0.03) {
    if (f) {
      const ahead = unenu(f, { x: v.vx * 600, y: v.vy * 600 });
      L.polyline([[f.lat, f.lon], [ahead.lat, ahead.lon]], { color: "#fff", weight: 6, opacity: .85, interactive: false }).addTo(dr.layer);
      L.polyline([[f.lat, f.lon], [ahead.lat, ahead.lon]], { color: "#1565D8", weight: 2.5, dashArray: "6 6", interactive: false }).addTo(dr.layer);
    }
    if (st && m) {
      const past = unenu(m, { x: v.vx / v.sp * v.sp * dr.lead * 30, y: v.vy / v.sp * v.sp * dr.lead * 30 });
      L.polyline([[st.lat, st.lon], [past.lat, past.lon]], { color: "#fff", weight: 7, opacity: .9, interactive: false }).addTo(dr.layer);
      L.polyline([[st.lat, st.lon], [past.lat, past.lon]], { color: "#0E9A57", weight: 3, interactive: false }).addTo(dr.layer);
      L.marker([st.lat, st.lon], { interactive: false, zIndexOffset: 2500, icon: L.divIcon({ className: "drstart", html: "<i></i><b>จุดปล่อยลอย</b>", iconSize: [18, 18], iconAnchor: [9, 9] }) }).addTo(dr.layer);
    }
  }
  const secs = dr.buf.length ? Math.round((dr.buf[dr.buf.length - 1].t - dr.buf[0].t) / 1000) : 0;
  box.innerHTML = '<div class="hd1"><b>วัดเรือลอย</b><button class="lnk" onclick="driftMarkPick()">' + (m ? "หมาย: " + esc(m.name) : "เลือกหมาย") + " ▾</button></div>"
    + (!f ? '<p class="mhint">กำลังจับสัญญาณ GPS</p>'
      : !v ? '<p class="mhint">ดับเครื่อง ปล่อยเรือลอยนิ่งๆ แอปกำลังวัดทิศที่เรือลอย ' + Math.min(45, secs) + "/45 วินาที</p>"
      : '<div class="hgrid"><div><b>' + (v.sp * 1.94384).toFixed(1) + "</b><span>นอต</span></div><div><b>" + Math.round(v.sp * 60) + "</b><span>ม./นาที</span></div>"
        + "<div><b>" + Math.round(v.dir) + '°</b><span>ลอยไป' + dirTh(v.dir) + "</span></div></div>"
        + (v.sp < 0.03 ? '<p class="mhint">เรือแทบไม่ลอย ทิ้งสมอหรือหย่อนเหยื่อตรงหมายได้เลย</p>'
          : ps ? '<p class="mhint">' + (ps.along > 0 ? "ถ้าลอยแบบนี้ จะผ่านหมายห่าง <b>" + fmtDist(ps.miss) + "</b> ทาง" + ps.side + "ของเรือ ในอีก " + Math.max(1, Math.round(ps.mins)) + " นาที"
            : "เรือลอยเลยหมายมาแล้ว") + "</p>" : ""))
    + '<div class="hbtns"><select onchange="driftLead(this.value)" aria-label="เวลาก่อนถึงหมาย">' + [1, 2, 3, 5, 8].map(k => '<option value="' + k + '"' + (k === dr.lead ? " selected" : "") + ">ปล่อยก่อนถึง " + k + " นาที</option>").join("") + "</select>"
    + '<button class="go" onclick="driftGo()"' + (st ? "" : " disabled") + '>ไปจุดปล่อยลอย</button><button class="stop" onclick="driftClose()">ปิด</button></div>';
}

/* ================= track: record where the boat went, draw it, follow it back home ================= */
const trk = { on: false, pts: [], line: null, cas: null, back: false, loaded: false, t0: 0 };
async function trkLoad() {
  if (trk.loaded) return;
  const a = await idb.get("track"); trk.pts = a && Array.isArray(a.pts) ? a.pts : []; trk.on = !!(a && a.on); trk.t0 = a && a.t0 || 0; trk.loaded = true;
  if (trk.on) { gpsStart(); gps.fns.add(trkFix); }
}
function trkSave() { idb.set("track", { on: trk.on, pts: trk.pts, t0: trk.t0 }); }
function trkFix(f) {
  if (!f || !trk.on || f.acc > 50) return;
  const last = trk.pts[trk.pts.length - 1];
  if (last && dist(last, f) < Math.max(15, f.acc) && f.t - last.t < 60000) return;
  trk.pts.push({ lat: +f.lat.toFixed(6), lon: +f.lon.toFixed(6), t: f.t });
  if (trk.pts.length % 5 === 1 || !last) trkSave();
  trkDraw();
  if (trk.back) trkBackStep(f);
}
function trkLen(p) { let d = 0; for (let k = 1; k < p.length; k++) d += dist(p[k - 1], p[k]); return d; }
async function trkToggle() {
  await trkLoad();
  if (trk.on) {
    trk.on = false; gps.fns.delete(trkFix); trkSave(); trkUi();
    toast("หยุดบันทึกเส้นทาง " + fmtDist(trkLen(trk.pts)));
    return;
  }
  if (trk.pts.length && !confirm("เริ่มเส้นทางใหม่ เส้นทางเดิมจะถูกลบ (ส่งออก GPX ไว้ก่อนได้) ต่อเลยไหม?")) return;
  trk.pts = []; trk.on = true; trk.t0 = Date.now(); gpsStart(); wakeOn(); gps.fns.add(trkFix);
  if (gps.fix) trkFix(gps.fix);
  trkSave(); trkUi(); trkDraw();
  toast("เริ่มบันทึกเส้นทางแล้ว เปิดแอปค้างไว้ระหว่างออกเรือ");
}
function trkDraw() {
  if (!map) return;
  const ll = trk.pts.map(p => [p.lat, p.lon]);
  if (!trk.line) {
    trk.cas = L.polyline([], { color: "#fff", weight: 6, opacity: .8, interactive: false, lineJoin: "round" }).addTo(map);
    trk.line = L.polyline([], { color: "#F08A24", weight: 3, interactive: false, lineJoin: "round" }).addTo(map);
  }
  trk.cas.setLatLngs(ll); trk.line.setLatLngs(ll);
  trkUi();
}
function trkUi() {
  const el = $("trk-info"); if (!el) return;
  const b = $("trk-btn");
  b.textContent = trk.on ? "หยุดบันทึกเส้นทาง" : "บันทึกเส้นทาง";
  b.classList.toggle("rec", trk.on);
  const n = trk.pts.length, len = trkLen(trk.pts);
  el.innerHTML = n > 1 ? (trk.on ? '<span class="recdot"></span>กำลังบันทึก ' : "เส้นทางล่าสุด ") + fmtDist(len) + " · "
    + Math.max(0, Math.round(((trk.on ? Math.max(Date.now(), trk.pts[n - 1].t) : trk.pts[n - 1].t) - trk.pts[0].t) / 60000)) + " นาที"
    + ' <button class="lnk" onclick="trkBack()">ย้อนกลับตามเส้นทาง</button> <button class="lnk" onclick="trkGpx()">GPX</button>'
    : trk.on ? '<span class="recdot"></span>กำลังบันทึก รอเรือเริ่มวิ่ง' : "บันทึกเส้นทางที่เรือวิ่ง ไว้ย้อนกลับทางเดิมตอนหมอกลงหรือกลางคืน";
}
/* Track-back: aim at a point ~250 m further back along the recorded line, so the boat retraces it. */
function trkBack() {
  if (trk.pts.length < 2) { toast("ยังไม่มีเส้นทางให้ย้อน", true); return; }
  trk.back = true; gpsStart();
  const f = gps.fix || trk.pts[trk.pts.length - 1];
  trkBackStep(f, true);
  mxNav(true);
}
function trkBackStep(f, first) {
  if (!trk.back || !f) return;
  const p = trk.pts;
  let near = 0, bd = 1e12;
  for (let k = 0; k < p.length; k++) { const d = dist(f, p[k]); if (d < bd) { bd = d; near = k; } }
  if (trk.backIdx != null && !first) near = Math.min(near, trk.backIdx);
  trk.backIdx = near;
  let k = near, acc = 0;
  while (k > 0 && acc < 250) { acc += dist(p[k], p[k - 1]); k--; }
  const left = trkLen(p.slice(0, near + 1)) + bd;
  mx.tgt = { name: "ย้อนเส้นทาง เหลือ " + fmtDist(left), lat: p[k].lat, lon: p[k].lon };
  if (k === 0 && dist(f, p[0]) < 40) { trk.back = false; trk.backIdx = null; toast("ถึงจุดเริ่มเส้นทางแล้ว"); }
  mxTgtDraw(); mxCenter(); mxNavHud();
}
function trkGpx() {
  if (trk.pts.length < 2) return;
  const gpx = '<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="เช็คน้ำ เช็คลม" xmlns="http://www.topografix.com/GPX/1/1">\n<trk><name>เส้นทาง '
    + isoDay(new Date(trk.pts[0].t)) + "</name><trkseg>\n" + trk.pts.map(p => '<trkpt lat="' + p.lat + '" lon="' + p.lon + '"><time>' + new Date(p.t).toISOString() + "</time></trkpt>").join("\n")
    + "\n</trkseg></trk>\n</gpx>\n";
  if (download("เส้นทาง-" + isoDay(new Date(trk.pts[0].t)) + ".gpx", gpx, "application/gpx+xml")) toast("บันทึกไฟล์ GPX แล้ว");
}

/* ================= emergency: big coordinates for the radio, share and call ================= */
const SOS_CALLS = [["1465", "ศรชล. เหตุฉุกเฉินทางทะเล"], ["1199", "กรมเจ้าท่า ความปลอดภัยทางน้ำ"], ["1669", "เจ็บป่วยฉุกเฉิน"], ["191", "ตำรวจ"]];
function sosOpen() {
  gpsStart();
  const draw = f => {
    if (!$("sos-c")) return;
    $("sos-c").innerHTML = f ? "<b>" + esc(ddm(f.lat, "N", "S")) + "</b><b>" + esc(ddm(f.lon, "E", "W")) + "</b><span>" + fmtDD(f) + " · แม่นยำ ±" + Math.round(f.acc) + " ม.</span>"
      : "<span>กำลังหาตำแหน่ง GPS…</span>";
  };
  openSheet('<div class="sosbox"><h2>ฉุกเฉิน ส่งพิกัด</h2><p class="muted small" style="margin:0 0 6px">อ่านพิกัดนี้ทางวิทยุหรือโทรศัพท์ได้เลย</p><div class="sosc" id="sos-c"></div>'
    + '<div class="btns"><button class="btn main" onclick="sosShare()">แชร์พิกัด (LINE ฯลฯ)</button><button class="btn" onclick="sosSms()">ส่ง SMS</button></div>'
    + '<div class="soscall">' + SOS_CALLS.map(c => '<a href="tel:' + c[0] + '"><b>' + c[0] + "</b><span>" + c[1] + "</span></a>").join("") + "</div>"
    + '<p class="muted small">เบอร์ฉุกเฉินใช้โทรศัพท์ ต้องมีสัญญาณมือถือ กลางทะเลให้ใช้วิทยุ VHF ช่อง 16 คู่กันเสมอ</p></div>');
  draw(gps.fix);
  sosOpen.fn = f => draw(f); gps.fns.add(sosOpen.fn);
  const stop = () => { gps.fns.delete(sosOpen.fn); };
  setTimeout(() => { const x = document.querySelector("#sheet .x"); if (x) x.addEventListener("click", stop, { once: true }); }, 0);
}
function sosText() {
  const f = gps.fix; if (!f) return null;
  return "🆘 ขอความช่วยเหลือ ตำแหน่งเรือ\n" + ddm(f.lat, "N", "S") + " " + ddm(f.lon, "E", "W") + "\n" + fmtDD(f) + "\nhttps://www.google.com/maps?q=" + f.lat.toFixed(6) + "," + f.lon.toFixed(6)
    + "\nเวลา " + new Date(f.t).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" }) + " น.";
}
function sosShare() { const t = sosText(); if (!t) { toast("ยังไม่มีตำแหน่ง GPS", true); return; } if (navigator.share) navigator.share({ text: t }).catch(() => {}); else copyText(t); }
function sosSms() { const t = sosText(); if (!t) { toast("ยังไม่มีตำแหน่ง GPS", true); return; } location.href = "sms:?&body=" + encodeURIComponent(t); }

/* ================= night mode: dark red screen that keeps night vision ================= */
function nightSet(on) {
  document.documentElement.classList.toggle("night", on); store.set("night", on);
  document.querySelectorAll(".nightbtn").forEach(b => b.classList.toggle("on", on));
}
function nightToggle() { nightSet(!document.documentElement.classList.contains("night")); }
nightSet(!!store.get("night", false));

/* ================= catch photo card to share ================= */
async function catchCard(id) {
  const e = logs.find(q => q.id === id); if (!e) return;
  const W = 1080, H = e.img ? 1350 : 1080, c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d"), font = getComputedStyle(document.body).getPropertyValue("--text") || "sans-serif";
  const load = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  const ph = e.img ? await load(e.img) : null, logo = await load((document.querySelector(".credit img") || {}).src || "");
  if (ph) { const s = Math.max(W / ph.width, H / ph.height); g.drawImage(ph, (W - ph.width * s) / 2, (H - ph.height * s) / 2, ph.width * s, ph.height * s); }
  else { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#4FB0E6"); gr.addColorStop(1, "#0B5E97"); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
  const band = g.createLinearGradient(0, H - 520, 0, H); band.addColorStop(0, "rgba(5,20,35,0)"); band.addColorStop(.45, "rgba(5,20,35,.72)"); band.addColorStop(1, "rgba(5,20,35,.92)");
  g.fillStyle = band; g.fillRect(0, H - 520, W, 520);
  g.fillStyle = "#fff"; g.textBaseline = "alphabetic";
  g.font = "700 92px " + font; g.fillText(e.fish + (e.n > 1 ? " × " + e.n : ""), 60, H - 250);
  const d = new Date(e.t);
  const sub = [e.kg ? e.kg + " กก." : "", d.toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "2-digit" }) + " " + d.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" }) + " น."].filter(Boolean).join("  ·  ");
  g.font = "600 44px " + font; g.fillText(sub, 62, H - 180);
  const tags = [e.tide ? e.tide.dir : "", e.tide ? e.tide.range : "", e.moon || "", e.bait ? "เหยื่อ " + e.bait : ""].filter(Boolean);
  g.font = "600 34px " + font; let x = 62;
  tags.forEach(t => { const w = g.measureText(t).width + 40; if (x + w > W - 40) return; g.fillStyle = "rgba(255,255,255,.18)"; rr(g, x, H - 140, w, 56, 28); g.fill(); g.fillStyle = "#fff"; g.fillText(t, x + 20, H - 100); x += w + 14; });
  if (logo) { g.save(); rr(g, W - 152, 40, 112, 112, 26); g.clip(); g.drawImage(logo, W - 152, 40, 112, 112); g.restore(); }
  g.font = "600 30px " + font; g.fillStyle = "rgba(255,255,255,.9)"; g.textAlign = "right";
  g.fillText("เช็คน้ำ เช็คลม · Toey Seafishingclub", W - 60, H - 36); g.textAlign = "left";
  const blob = await new Promise(ok => c.toBlob(ok, "image/jpeg", .9));
  const file = new File([blob], "catch-" + isoDay(d) + ".jpg", { type: "image/jpeg" });
  openSheet('<h2>รูปพร้อมแชร์</h2><img src="' + URL.createObjectURL(blob) + '" alt="" style="width:100%;border-radius:14px">'
    + '<p class="muted small">ไม่ใส่พิกัดหมายในรูป หมายไม่รั่ว</p><div class="btns"><button class="btn main" id="cc-share">แชร์</button><button class="btn" id="cc-save">บันทึกรูป</button></div>');
  $("cc-share").onclick = () => {
    if (navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file], text: e.fish + " จากแอป เช็คน้ำ เช็คลม" }).catch(() => {});
    else $("cc-save").click();
  };
  $("cc-save").onclick = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); };
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

/* ================= month calendar: spring/neap, moon and sea forecast for planning trips ================= */
let calMonth = null;
function calOpen(dm) {
  const now = new Date();
  if (!calMonth) calMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  if (dm) calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + dm, 1);
  const y = calMonth.getFullYear(), mo = calMonth.getMonth(), n = new Date(y, mo + 1, 0).getDate();
  const days = [];
  for (let d = 1; d <= n; d++) {
    const dt = new Date(y, mo, d);
    if (!inRange(dt)) { days.push(null); continue; }
    const x = dayIndex(dt) * 24; let a = 99, b = -99;
    for (let q = 0; q <= 96; q += 2) { const v = level(x + q / 4); if (v < a) a = v; if (v > b) b = v; }
    const r = (b - a) / station.maxRange, m = moon(new Date(y, mo, d, 12));
    days.push({ d, dt, rng: b - a, cls: r > 0.72 ? "sp" : r < 0.45 ? "np" : "md", moon: m, v: wxDayVerdict(isoDay(dt)) });
  }
  const first = new Date(y, mo, 1).getDay(), today = isoDay(now);
  const cells = Array(first).fill('<div class="cd e"></div>').concat(days.map(z => !z ? '<div class="cd e"></div>' :
    '<button class="cd ' + z.cls + (isoDay(z.dt) === today ? " today" : "") + '" onclick="calPick(\'' + isoDay(z.dt) + '\')"><b>' + z.d + "</b><small>" + z.moon.text.replace("ขึ้น ", "ข").replace("แรม ", "ร").replace(" ค่ำ", "") + "</small>"
    + '<i style="width:' + Math.round(z.rng / station.maxRange * 100) + '%"></i>' + (z.v ? '<span class="dot ' + z.v + '"></span>' : "") + "</button>"));
  openSheet('<div class="cal"><div class="calhd"><button class="ibtn" onclick="calOpen(-1)" aria-label="เดือนก่อน">‹</button><h2>'
    + calMonth.toLocaleDateString("th-TH", { month: "long", year: "numeric" }) + '</h2><button class="ibtn" onclick="calOpen(1)" aria-label="เดือนถัดไป">›</button></div>'
    + '<p class="muted small" style="margin:0 0 8px">สถานี' + esc(stName(station)) + "</p>"
    + '<div class="cgrid">' + ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"].map(w => '<div class="cw">' + w + "</div>").join("") + cells.join("") + "</div>"
    + '<div class="legend" style="margin-top:10px"><span><i class="sw sp"></i>น้ำเกิด ขึ้นลงมาก</span><span><i class="sw md"></i>น้ำกลาง</span><span><i class="sw np"></i>น้ำตาย ขึ้นลงน้อย</span>'
    + '<span><span class="dot good"></span>ทะเลดี (มีพยากรณ์ 7 วัน)</span></div><p class="muted small">ข = ข้างขึ้น ร = ข้างแรม ตัวเลขคือค่ำ แถบใต้วันคือน้ำขึ้นลงมากน้อย แตะวันเพื่อดูกราฟ</p></div>');
}
function calPick(day) {
  const [y, m, d] = day.split("-").map(Number), now = new Date();
  closeSheet(); show("tide");
  dayOffset = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
  cursorX = null; drawTide(); window.scrollTo({ top: 0, behavior: "smooth" });
}

/* ================= depth now at a mark: the depth you measured, corrected by today's tide ================= */
function depthNow(m) {
  const dep = parseFloat(String(m.depth || "").replace(",", "."));
  if (!isFinite(dep) || dep <= 0) return null;
  const st = nearStation(m.lat, m.lon).s, then = new Date(m.dt || m.t), now = new Date();
  const a = tideAt(st.id, then), b = tideAt(st.id, now);
  if (!a || !b) return null;
  const x0 = dayIndex(now) * 24;
  let lo = 99, hi = -99;
  withStation(st.id, () => { for (let q = 0; q <= 96; q++) { const v = level(x0 + q / 4); if (v < lo) lo = v; if (v > hi) hi = v; } });
  const base = dep - a.lv;
  return { now: base + b.lv, lo: base + lo, hi: base + hi, diff: b.lv - a.lv, st };
}
setTimeout(() => { trkLoad().then(trkUi).catch(() => {}); }, 600);
