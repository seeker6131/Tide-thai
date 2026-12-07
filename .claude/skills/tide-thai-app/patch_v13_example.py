import sys
SRC, DST, HARM = sys.argv[1], sys.argv[2], sys.argv[3]
h = open(SRC, encoding="utf8").read()
harm = open(HARM, encoding="utf8").read()

def rep(old, new, count=1):
    global h
    n = h.count(old)
    assert n == count, (n, old[:80])
    h = h.replace(old, new)

# ---------- CSS ----------
rep("""  .ver { margin: 0 20px 26px;""", """  .top .me { flex: none; display: flex; align-items: center; gap: 5px; height: 38px; padding: 0 12px;
              border: 1px solid var(--rule); border-radius: 999px; background: transparent;
              font-size: 14px; font-weight: 600; }
  .top .me svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2; }
  .hint { margin: 0 20px; color: var(--good); font-size: 14px; font-weight: 600; min-height: 0; }
  .pred { margin: 6px 20px 0; padding: 8px 12px; border-left: 3px solid var(--water);
          background: var(--night); color: var(--muted); font-size: 13px; border-radius: 0 8px 8px 0; }
  .datepick { position: relative; display: inline-flex; align-items: center; gap: 6px; padding: 6px 10px;
              border-radius: 999px; }
  .datepick svg { width: 16px; height: 16px; fill: none; stroke: var(--muted); stroke-width: 2; }
  .datepick input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; border: 0; padding: 0; }
  .share { display: flex; align-items: center; justify-content: center; gap: 8px; width: calc(100% - 40px);
           margin: 14px 20px 0; height: 44px; border: 1px solid var(--ink); border-radius: 999px;
           background: transparent; font-weight: 600; }
  .share svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2;
               stroke-linecap: round; stroke-linejoin: round; }
  .wk.spring .l { color: var(--ink); font-weight: 600; }
  .ver { margin: 0 20px 26px;""")

# ---------- header: nearest-station button ----------
rep("""  <select id="place" aria-label="เลือกสถานีน้ำ" onchange="changePlace()"></select>
</header>""", """  <select id="place" aria-label="เลือกสถานีน้ำ" onchange="changePlace()"></select>
  <button class="me" onclick="nearMe()" aria-label="เลือกสถานีที่ใกล้ตำแหน่งของฉัน"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg>ใกล้ฉัน</button>
</header>
<p class="hint" id="hint" aria-live="polite"></p>""")

# ---------- date picker + predicted-year notice ----------
rep("""    <span id="date"></span>""", """    <label class="datepick"><span id="date"></span><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>
      <input type="date" id="datein" aria-label="เลือกวันที่" onchange="pickDate(this.value)"></label>""")
rep("""  <div class="sky">""", """  <p class="pred" id="pred" hidden></p>
  <div class="sky">""")

# ---------- share button + longer outlook ----------
rep("""  <div class="rows" id="rows"></div>

  <h2 class="subhead">7 วันข้างหน้า</h2>
  <p class="subnote">แถบยิ่งยาว น้ำยิ่งขึ้นลงมากและเดินแรง แตะวันที่เพื่อดูกราฟ</p>""",
"""  <div class="rows" id="rows"></div>
  <button class="share" onclick="shareDay()"><svg viewBox="0 0 24 24"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>แชร์ตารางน้ำวันนี้ให้เพื่อน</button>

  <h2 class="subhead">15 วันข้างหน้า</h2>
  <p class="subnote">ครบรอบน้ำเกิดถึงน้ำตาย แถบยิ่งยาว น้ำยิ่งขึ้นลงมากและเดินแรง ตัวหนาคือวันน้ำเกิด แตะวันที่เพื่อดูกราฟ</p>""")

rep("""    ตารางให้ค่ารายชั่วโมงละเอียด 0.1 ม. เส้นกราฟและเวลาน้ำขึ้นลงเต็มที่คำนวณต่อจากตาราง จึงคลาดได้ราว 15 นาที""",
"""    ตารางให้ค่ารายชั่วโมงละเอียด 0.1 ม. เส้นกราฟและเวลาน้ำขึ้นลงเต็มที่คำนวณต่อจากตาราง จึงคลาดได้ราว 15 นาที
    ปี 2570 ขึ้นไปยังไม่มีตาราง แอปถอดรูปแบบน้ำ 55 ชุดคลื่นจากตารางปี 2569 แล้วคำนวณต่อ ตรงกับตารางปี 2569 เฉลี่ยราว 3 ถึง 8 ซม.""")
rep("""<p class="ver">Version 1.2</p>""", """<p class="ver">Version 1.3</p>""")

# ---------- harmonic prediction ----------
rep("""const AL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const YEAR = 2026, HOURS = 8760;""", """const AL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const YEAR = 2026, HOURS = 8760, LAST_YEAR = 2030;
/* Harmonic constants fitted by least squares to each station's 2569 table:
   mean level, then a cos and sin term per constituent, with nodal corrections.
   They carry the tide past the end of the table. */
const HARM = """ + harm + """;""")

rep("""function changePlace() {""", """const T0_DAYS = 9496.208333333334; /* 2026-01-01 00:00 UTC+7, in days after J2000 */
function nodalAt(t) {
  const N = (125.0445 - 0.05295377 * (T0_DAYS + t / 24)) * Math.PI / 180;
  const c = k => Math.cos(k * N), s = k => Math.sin(k * N), g = {};
  g["1"] = [1, 0];
  g.M2 = [1.0004 - 0.0373 * c(1) + 0.0002 * c(2), -2.14 * s(1)];
  g.O1 = [1.0089 + 0.1871 * c(1) - 0.0147 * c(2) + 0.0014 * c(3), 10.80 * s(1) - 1.34 * s(2) + 0.19 * s(3)];
  g.K1 = [1.0060 + 0.1150 * c(1) - 0.0088 * c(2) + 0.0006 * c(3), -8.86 * s(1) + 0.68 * s(2) - 0.07 * s(3)];
  g.K2 = [1.0241 + 0.2863 * c(1) + 0.0083 * c(2) - 0.0015 * c(3), -17.74 * s(1) + 0.68 * s(2) - 0.04 * s(3)];
  g.J1 = [1.0129 + 0.1676 * c(1) - 0.0170 * c(2) + 0.0016 * c(3), -12.94 * s(1) + 1.34 * s(2) - 0.19 * s(3)];
  g.OO1 = [1.1027 + 0.6504 * c(1) + 0.0317 * c(2) - 0.0014 * c(3), -36.68 * s(1) + 4.02 * s(2) - 0.57 * s(3)];
  g.Mf = [1.043 + 0.414 * c(1), -23.7 * s(1) + 2.7 * s(2) - 0.4 * s(3)];
  g.Mm = [1.000 - 0.130 * c(1), 0];
  const m = g.M2, pw = (a, k) => [Math.pow(a[0], k), a[1] * k], mul = (a, b) => [a[0] * b[0], a[1] + b[1]];
  g["M2^1.5"] = pw(m, 1.5); g["M2^2"] = pw(m, 2); g["M2^3"] = pw(m, 3); g["M2^4"] = pw(m, 4);
  g["O1^2"] = pw(g.O1, 2); g.M2O1 = mul(m, g.O1); g.M2K1 = mul(m, g.K1); g.M2K2 = mul(m, g.K2);
  return g;
}
/* Predicted hourly levels, computed 30 days at a time and kept. */
function harmChunk(k) {
  const key = "P" + k;
  if (station[key]) return station[key];
  const t0 = k * 720, out = new Float32Array(720), a = HARM.st[station.id];
  const g = nodalAt(t0 + 360), f = [], u = [], w = [];
  HARM.sp.forEach((sp, j) => { const fu = g[HARM.g[j]]; f.push(fu[0]); u.push(fu[1]); w.push(sp * Math.PI / 180); });
  for (let i = 0; i < 720; i++) {
    const t = t0 + i;
    let v = a[0];
    for (let j = 0; j < w.length; j++) {
      const ph = w[j] * t + u[j] * Math.PI / 180;
      v += f[j] * (a[1 + 2 * j] * Math.cos(ph) + a[2 + 2 * j] * Math.sin(ph));
    }
    out[i] = v;
  }
  return (station[key] = out);
}
function hp(i) { return harmChunk(Math.floor(i / 720))[((i % 720) + 720) % 720]; }
function predicted(d) { return d.getFullYear() !== YEAR; }
function inRange(d) { return d.getFullYear() >= YEAR && d.getFullYear() <= LAST_YEAR; }

function changePlace() {""")

# sv: table inside 2569, blended into the prediction over the last day, prediction after
rep("""function sv(i) { return station.S[Math.max(0, Math.min(HOURS - 1, i))]; }""",
"""function sv(i) {
  if (i < 0 || i >= HOURS) return hp(i);
  if (i < HOURS - 24) return station.S[i];
  const w = (i - (HOURS - 24)) / 24;
  return station.S[i] * (1 - w) + hp(i) * w;
}""")
rep("""  const a = Math.max(0, x0 - 8), b = Math.min(HOURS - 1, x1 + 8);""",
    """  const a = x0 - 8, b = x1 + 8;""")

# out-of-range day
rep("""  const inYear = base.getFullYear() === YEAR;""", """  const inYear = inRange(base);""")
rep("""    $("next").textContent = "แอปนี้มีมาตราน้ำเฉพาะปี 2569 กด ◀ ▶ เพื่อกลับเข้าช่วงที่มีข้อมูล";
    $("backnow").hidden = isToday; $("rows").innerHTML = ""; $("skytext").textContent = "";""",
"""    $("next").textContent = "แอปนี้ดูน้ำได้ตั้งแต่ปี 2569 ถึง " + (LAST_YEAR + 543) + " กด ◀ ▶ หรือแตะวันที่เพื่อกลับเข้าช่วงที่มีข้อมูล";
    $("backnow").hidden = isToday; $("rows").innerHTML = ""; $("skytext").textContent = ""; $("pred").hidden = true;
    shareData = null;""")
rep("""  $("date").textContent = base.toLocaleDateString("th-TH",
    { weekday: "short", day: "numeric", month: "short", year: "numeric" });""",
"""  $("date").textContent = base.toLocaleDateString("th-TH",
    { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  const din = $("datein");
  din.min = YEAR + "-01-01"; din.max = LAST_YEAR + "-12-31"; din.value = isoDay(base);
  $("pred").hidden = !inRange(base) || !predicted(base);
  $("pred").textContent = "ปี " + (base.getFullYear() + 543) + " ยังไม่มีตารางจากกรมอุทกศาสตร์ ค่านี้แอปคำนวณต่อจากรูปแบบน้ำปี 2569 อาจคลาดราว 10 ซม. และ 15 ถึง 30 นาที";""")

# remember the day's table for sharing
rep("""  $("skytext").textContent = m.text + "  ดวงอาทิตย์ขึ้น " + hhmm(sun.rise) + " ตก " + hhmm(sun.set);
""", """  $("skytext").textContent = m.text + "  ดวงอาทิตย์ขึ้น " + hhmm(sun.rise) + " ตก " + hhmm(sun.set);
  shareData = { base, moon: m.text, sun, pred: predicted(base),
    rows: items.map(i => i.html.replace(/<small[^>]*>.*?<\\/small>/g, "").replace(/<[^>]+>/g, " ").replace(/\\s+/g, " ").trim()) };
""")

# 15-day outlook with spring tides marked
rep("""  let html = "";
  for (let k = 0; k < 7; k++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + k);
    if (d.getFullYear() !== YEAR) continue;
    const x = dayIndex(d) * 24;
    let a = 99, b = -99;
    for (let q = 0; q <= 96; q++) { const v = level(x + q / 4); if (v < a) a = v; if (v > b) b = v; }
    const m = moon(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12));
    html += '<button class="wk' + (k === dayOffset ? " sel" : "") + '" onclick="goDay(' + k + ')">'""",
"""  let html = "";
  const days = [];
  for (let k = 0; k < 15; k++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + k);
    if (!inRange(d)) continue;
    const x = dayIndex(d) * 24;
    let a = 99, b = -99;
    for (let q = 0; q <= 96; q++) { const v = level(x + q / 4); if (v < a) a = v; if (v > b) b = v; }
    days.push({ k, d, a, b });
  }
  const top3 = days.map(z => z.b - z.a).sort((p, q) => q - p)[Math.min(3, days.length - 1)];
  days.forEach(({ k, d, a, b }) => {
    const m = moon(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12));
    const spring = days.length > 7 && b - a > top3 + 1e-6;
    html += '<button class="wk' + (k === dayOffset ? " sel" : "") + (spring ? " spring" : "") + '" onclick="goDay(' + k + ')">'""")
rep("""      + '<span class="l">' + m.text + "</span>\"""", """      + '<span class="l">' + m.text + (spring ? " น้ำเกิด" : "") + "</span>\"""")
rep("""      + '<span class="r">' + (b - a).toFixed(1) + " ม.</span></button>";
  }
  $("week").innerHTML = html;""", """      + '<span class="r">' + (b - a).toFixed(1) + " ม.</span></button>";
  });
  $("week").innerHTML = html;""")

# new helpers after backToNow
rep("""function backToNow() { dayOffset = 0; cursorX = null; drawTide(); }""",
"""function backToNow() { dayOffset = 0; cursorX = null; drawTide(); }
function isoDay(d) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function pickDate(v) {
  if (!v) return;
  const [y, mo, da] = v.split("-").map(Number), now = new Date();
  const picked = new Date(y, mo - 1, da);
  if (!inRange(picked)) { hint("เลือกได้ตั้งแต่ปี 2569 ถึง " + (LAST_YEAR + 543)); return; }
  dayOffset = Math.round((Date.UTC(y, mo - 1, da) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
  cursorX = null; drawTide();
}
$("datein").addEventListener("click", e => { try { e.target.showPicker(); } catch (err) {} });

let hintTimer = 0;
function hint(text) {
  $("hint").textContent = text;
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => { $("hint").textContent = ""; }, 5000);
}
/* Pick the tide station closest to the phone. */
function nearMe() {
  if (!navigator.geolocation) { hint("เครื่องนี้ไม่รองรับการหาตำแหน่ง"); return; }
  hint("กำลังหาตำแหน่งของคุณ");
  navigator.geolocation.getCurrentPosition(p => {
    const n = nearStation(p.coords.latitude, p.coords.longitude);
    sel.value = n.s.id; changePlace();
    hint("สถานีใกล้คุณที่สุด " + n.s.th.replace(/ \\(.*/, "") + " ราว " + Math.round(n.km) + " กม.");
  }, err => hint(err.code === 1 ? "ยังไม่ได้อนุญาตตำแหน่ง เปิดสิทธิ์ตำแหน่งให้แอปนี้ในตั้งค่าเครื่อง" : "หาตำแหน่งไม่ได้ เปิด GPS แล้วลองใหม่"),
  { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 });
}

/* Share the selected day's table as plain text, ready for LINE or Facebook. */
let shareData = null;
async function shareDay() {
  if (!shareData) { hint("วันนี้ไม่มีข้อมูลให้แชร์"); return; }
  const s = shareData;
  const text = ["🌊 น้ำขึ้นน้ำลง " + station.th,
    s.base.toLocaleDateString("th-TH", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) + " · " + s.moon,
    ""].concat(s.rows.length ? s.rows : ["วันนี้น้ำไม่กลับตัว"]).concat(["",
    "☀️ ขึ้น " + hhmm(s.sun.rise) + " ตก " + hhmm(s.sun.set),
    s.pred ? "(ค่าคำนวณล่วงหน้า อาจคลาดเล็กน้อย)" : "(จากมาตราน้ำ กรมอุทกศาสตร์)",
    "แอป เช็คน้ำ เช็คลม โดย Toey Seafishingclub"]);
  if (location.hostname.endsWith("github.io")) text.push(location.origin + location.pathname);
  const body = text.join("\\n");
  try {
    if (navigator.share) { await navigator.share({ text: body }); return; }
  } catch (e) { if (e && e.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(body); hint("คัดลอกแล้ว ไปวางในไลน์หรือเฟซได้เลย"); }
  catch (e) { prompt("คัดลอกข้อความนี้ไปแชร์", body); }
}""")

# report post: allow every supported year
rep("""  if (now.getFullYear() !== YEAR) return { place: "", tide: "" };""",
    """  if (!inRange(now)) return { place: "", tide: "" };""")

# nearStation is defined later with function hoisting, fine. Header hidden toggles already cover .top
rep("""  document.querySelector(".top").hidden = name !== "tide";""",
    """  document.querySelector(".top").hidden = name !== "tide";
  $("hint").hidden = name !== "tide";""")

open(DST, "w", encoding="utf8").write(h)
print("ok", len(h))
