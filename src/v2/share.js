/* ================= v2.16: fish photos from the log go up to the community, and link-tap counts for the admin ================= */

/* --- the log's fish photos, shared as a community post: the photo, the fish, weight, bait and the tide; never the mark or GPS --- */
function lgFit(img) {
  if (img.length <= 500000) return Promise.resolve(img);
  return new Promise(done => {
    const im = new Image();
    im.onload = () => {
      let out = img, side = 1000, q = 0.62;
      for (let k = 0; k < 6 && out.length > 380000; k++) {
        const s = Math.min(1, side / Math.max(im.width, im.height)), c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(im.width * s)); c.height = Math.max(1, Math.round(im.height * s));
        const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
        out = c.toDataURL("image/jpeg", q); side *= 0.8; q -= 0.06;
      }
      done(out.length <= 500000 ? out : "");
    };
    im.onerror = () => done("");
    im.src = img;
  });
}
function lgName() {
  let n = (typeof rp !== "undefined" && rp.name) || "";
  try { n = n || localStorage.getItem("rpname") || ""; } catch (e) {}
  if (!n) n = (prompt("ชื่อที่จะแสดงในชุมชน") || "").trim().slice(0, 30);
  if (n) { rp.name = n; try { localStorage.setItem("rpname", n); } catch (e) {} }
  return n;
}
async function lgShare(id, quiet, name) {
  await logLoad();
  const e = logs.find(q => q.id === id);
  if (!e || !e.img || e.shared) return false;
  name = name || lgName(); if (!name) return false;
  const s = STATIONS.find(q => q.id === e.st);
  const when = new Date(e.t).toLocaleString("th-TH", { day: "numeric", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit" }) + " น.";
  const text = ("🎣 ได้" + e.fish + " " + (e.n || 1) + " ตัว" + (e.kg ? " · " + e.kg + " กก." : "")
    + (e.bait ? "\nเหยื่อ " + e.bait : "") + (e.depth ? " · ลึก " + e.depth + " ม." : "")
    + "\nเมื่อ " + when + (e.moon ? " " + e.moon : "")).slice(0, 2000);
  const tide = e.tide ? (e.tide.dir + (e.tide.dir !== "น้ำนิ่ง" ? " " + Math.abs(e.tide.rt) + " ซม./ชม." : "") + " " + e.tide.range + " (ตอนได้ปลา)").slice(0, 200) : "";
  try {
    if (!quiet) toast("กำลังแชร์รูปขึ้นชุมชน");
    const img = await lgFit(e.img);
    if (!img) { toast("รูปนี้ใหญ่เกินไป แชร์ไม่ได้", true); return false; }
    const { fs, db } = await rpInit(), place = s ? "แถว" + stName(s) : "";
    const ref = await fs.addDoc(fs.collection(db, "posts"), { uid: rp.uid, name, text, img, lat: null, lon: null, place, tide, reacts: {}, t: fs.serverTimestamp() });
    e.shared = ref.id; await logSave(); feedAdd(ref.id, place);
    if (!quiet) { toast("แชร์ขึ้นชุมชนแล้ว ทุกคนเห็นได้เลย"); closeSheet(); }
    if (current === "log") logRender();
    return true;
  } catch (err) { toast(rpErr(err), true); return false; }
}
async function lgShareAll() {
  await logLoad();
  const todo = logs.filter(e => e.img && !e.shared), name = lgName();
  if (!todo.length || !name) return;
  const b = $("lg-shareall"); if (b) b.disabled = true;
  let ok = 0;
  for (const e of todo) {
    if (ok) await new Promise(r => setTimeout(r, 4300)); /* the server takes one post per 4 seconds from each phone */
    toast("กำลังแชร์ " + (ok + 1) + " / " + todo.length + " อย่าเพิ่งปิดแอป"); if (await lgShare(e.id, true, name)) ok++; else break;
  }
  toast("แชร์ขึ้นชุมชนแล้ว " + ok + " รูป");
  if (current === "log") logRender();
}
function lgShareBar() {
  const box = $("lg-sharebar"); if (!box) return;
  const n = logs.filter(e => e.img && !e.shared).length;
  box.innerHTML = n && store.get("lgbarOff", 0) !== n ? '<div class="card lgbar"><b>📣 มีรูปปลา ' + n + ' รูปในสมุดที่ยังไม่ได้แชร์</b>'
    + '<p class="muted small">แชร์ขึ้นแท็บชุมชนให้เพื่อนๆ เห็น ขึ้นแค่รูป ชื่อปลา น้ำหนัก เหยื่อ และสภาพน้ำ ไม่บอกหมายและพิกัด</p>'
    + '<div class="btns"><button class="btn main" id="lg-shareall" onclick="lgShareAll()">แชร์ทั้งหมด</button><button class="btn" onclick="store.set(\'lgbarOff\',' + n + ');lgShareBar()">ไม่ใช่ตอนนี้</button></div>'
    + '<p class="muted small" style="margin:6px 0 0">หรือกดที่บันทึก แล้วเลือกแชร์ทีละรูป</p></div>' : "";
}

/* --- link taps: the app tells the server once per tap; the admin sees how many people tapped each link --- */
function mnHit(k) { try { cfDev().then(() => cfCall("/hit", { k })).catch(() => {}); } catch (e) {} }
const HITS = { at: 0, by: {} };
async function hitsLoad(force) {
  if (!mnAdmin()) return HITS;
  if (!force && Date.now() - HITS.at < 60000) return HITS;
  try { const r = await cfCall("/admin/hits", {}); HITS.by = {}; (r.hits || []).forEach(h => { HITS.by[h.k] = h; }); HITS.at = Date.now(); } catch (e) {}
  return HITS;
}
function hitSum(prefix) {
  const o = { people: 0, taps: 0, week: 0 };
  Object.keys(HITS.by).forEach(k => { if (k === prefix || k.startsWith(prefix + ":")) { const h = HITS.by[k]; o.people += h.people; o.taps += h.taps; o.week += h.week; } });
  return o;
}
function hitTag(prefix) {
  if (!mnAdmin() || !HITS.at) return "";
  const h = hitSum(prefix);
  return '<span class="hittag">👆 ' + h.people + " คน · " + h.taps + " ครั้ง" + (h.week ? " · 7 วัน " + h.week + " คน" : "") + "</span>";
}
async function adHits() {
  openSheet('<h2>📊 คนกดลิงก์</h2><p class="muted">กำลังโหลด…</p>');
  await Promise.all([hitsLoad(true), shLoad(true), mnLoad(true)]).catch(() => {});
  const items = sh.items.map(i => Object.assign({ h: hitSum("item:" + i.id) }, i)).sort((a, b) => b.h.people - a.h.people || b.h.taps - a.h.taps);
  const shops = mn.shops.map(s => Object.assign({ h: hitSum("shop:" + s.id) }, s)).sort((a, b) => b.h.people - a.h.people);
  const all = items.reduce((t, i) => t + i.h.people, 0), wk = items.reduce((t, i) => t + i.h.week, 0);
  const row = (t, h, sub) => '<div class="hitrow"><div><b>' + esc(t) + "</b>" + (sub ? "<small>" + sub + "</small>" : "") + '</div><span><b>' + h.people + "</b> คน<small>" + h.taps + " ครั้ง · 7 วัน " + h.week + "</small></span></div>";
  const btn = s => ["tel", "line", "fb", "map"].map(b => { const x = HITS.by["shop:" + s.id + ":" + b]; return x ? { tel: "📞", line: "LINE", fb: "เพจ", map: "🧭" }[b] + " " + x.people : ""; }).filter(Boolean).join(" · ");
  openSheet('<h2>📊 คนกดลิงก์</h2>'
    + '<div class="adstats"><div><b>' + all + '</b><small>คนกดตะกร้า (รวม)</small></div><div><b>' + wk + '</b><small>ใน 7 วันนี้</small></div><div><b>' + items.length + "</b><small>สินค้า</small></div></div>"
    + '<p class="muted small">นับเป็นคน (เครื่อง) ไม่นับซ้ำ ไม่นับเครื่องแอดมิน · “ครั้ง” คือจำนวนกดทั้งหมด · เริ่มนับตั้งแต่เวอร์ชัน 2.16</p>'
    + '<h3 class="mnprov">🛒 สินค้าช้อปปี้ (กด “ดูสินค้า”)</h3>' + (items.length ? items.map(i => row(i.title, i.h, i.cat)).join("") : '<p class="muted">ยังไม่มีสินค้า</p>')
    + '<h3 class="mnprov">🏪 ร้านและเรือ (กดโทร ไลน์ เพจ นำทาง)</h3>' + (shops.length ? shops.map(s => row(s.name, s.h, btn(s))).join("") : '<p class="muted">ยังไม่มีร้าน</p>'));
}
