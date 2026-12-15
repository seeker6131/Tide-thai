"""Assemble เช็คน้ำ เช็คลม v2.0 into one HTML file.

Reuses the tested v1.3 code blocks (tide maths, harmonic prediction, fishing
windows, sun and moon, Firebase reports and community spots, user count)
and adds the new v2 interface around them.
usage: build.py <v1.3 html> <out html>
"""
import re, sys, os
D = os.path.dirname(os.path.abspath(__file__))
SRC, OUT = sys.argv[1], sys.argv[2]
src = open(SRC, encoding="utf8").read()
L = src.split("\n")
def lines(a, b): return "\n".join(L[a - 1:b])
def find(pat):
    m = re.search(pat, src, re.S); assert m, pat; return m.group(0)

stations = find(r'const STATIONS = \[.*?\];')
harm = find(r'const HARM = \{.*?\};')
# v2.8: extra stations (src/v2/st_extra.json), e.g. เกาะตะเภาน้อย (ภูเก็ต) fitted to the Navy's 2027 high/low table
import json
_ex = json.load(open(os.path.join(D, "st_extra.json"), encoding="utf8"))
_ex = _ex if isinstance(_ex, list) else [_ex]
_st = json.loads(stations[len("const STATIONS = "):-1]); _hm = json.loads(harm[len("const HARM = "):-1])
for e in _ex:
    if any(q["id"] == e["station"]["id"] for q in _st): continue
    _st.insert([q["id"] for q in _st].index(e["after"]) + 1, e["station"]); _hm["st"][e["station"]["id"]] = e["harm"]
stations = "const STATIONS = " + json.dumps(_st, ensure_ascii=False, separators=(",", ":")) + ";"
harm = "const HARM = " + json.dumps(_hm, separators=(",", ":")) + ";"
appicon = find(r'<link rel="icon" id="appicon" href="data:image/png;base64,[A-Za-z0-9+/=]+">')
logo = re.search(r'<img class="logo" src="(data:image/png;base64,[A-Za-z0-9+/=]+)"', src).group(1)
assets = "\n".join(re.findall(r'<!--ASSET:[^>]*-->', src))

def check(block, first, last):
    assert block.lstrip().startswith(first), (first, block[:60])
    assert block.rstrip().endswith(last), (last, block[-60:])
    return block
harmf = check(lines(447, 485), "const T0_DAYS", "LAST_YEAR; }")
# a station fitted to another year's table (station.tbl) counts that year as the table year
assert harmf.count("function predicted(d) { return d.getFullYear() !== YEAR; }") == 1
harmf = harmf.replace("function predicted(d) { return d.getFullYear() !== YEAR; }", "function predicted(d) { return d.getFullYear() !== (station.tbl || YEAR); }")
maths = check(lines(506, 562), "/* ---------- tide maths", "}")
fishv = check(lines(568, 569), "let fishMode", "catch (e) {}")
fishf = check(lines(575, 610), "function fishInfo", "}")
sunm = check(lines(612, 639), "/* ---------- sun and moon", "}")
reports = check(lines(983, 1185), "/* ---------- reports", "}")
spots = check(lines(1187, 1393), "/* ---------- fishing spots", "}")
users = check(lines(1395, 1421), "/* ---------- how many devices", "setTimeout(usersCount, 1500);")
users = users.replace("setTimeout(usersCount, 1500);", "")
# v2.6: real numbers from our server replace the old count (usersCount lives in cf.js)
users = re.sub(r'async function usersCount\(\) \{.*?\n\}\n', '', users, flags=re.S)
assert "function usersCount" not in users

def rep(s, old, new, n=1):
    assert s.count(old) == n, (s.count(old), old[:70])
    return s.replace(old, new)

# reports: no select element any more
reports = rep(reports, """  const keep = sel.value;
  try {
    sel.value = best.id; setStation();""", """  const keep = station.id;
  try {
    setStation(best.id);""")
reports = rep(reports, "} finally { sel.value = keep; setStation(); }", "} finally { setStation(keep); }")
# posts stay for good (v2.16): older pages live in rp.old, drop a deleted post from there too
reports = rep(reports, "rp.posts = rp.posts.filter(q => q.id !== id); rpRender();", "rp.old = (rp.old || []).filter(q => q.id !== id); rp.live = (rp.live || []).filter(q => q.id !== id); rpMerge(); rpRender();")
reports = rep(reports, 'try { $("rp-name").value = localStorage.getItem("rpname") || ""; } catch (e) {}\n', "")
# v2.5 live community: full Firestore SDK (live listeners), optional local emulator for tests, new rpLoad/rpRender in app5.js
reports = rep(reports, 'import(FBV + "firebase-firestore-lite.js")', 'import(FBV + "firebase-firestore.js")')
reports = rep(reports, """  const app = a.initializeApp(FB), auth = au.getAuth(app);
  await auth.authStateReady();""", """  const app = a.initializeApp(FB), auth = au.getAuth(app), emu = (() => { try { return localStorage.getItem("fbEmu"); } catch (e) { return null; } })();
  if (emu) au.connectAuthEmulator(auth, "http://" + emu + ":9099", { disableWarnings: true });
  await auth.authStateReady();""")
reports = rep(reports, "  fb = { fs, db: fs.getFirestore(app) };", """  const db = fs.getFirestore(app);
  if (emu) fs.connectFirestoreEmulator(db, emu, 8080);
  fb = { fs: Object.assign({}, fs, { getCount: fs.getCountFromServer }), db };""")
# v2.6: the community runs on our own Cloudflare Worker (cf.js), not Firebase
reports = re.sub(r'async function rpInit\(\) \{.*?\n\}\n', """async function rpInit() {
  if (fb) return fb;
  /* one check at a time: callers that arrive while it runs wait for the same answer (v2.14: the admin buttons missed it) */
  if (!rp.initP) rp.initP = (async () => {
    await cfDev();
    rp.uid = cfMe.uid;
    const ad = await cfFs.getDoc(cfFs.doc(cfDb, "admins", rp.uid)).catch(() => null);
    rp.admin = !!(ad && ad.exists());
    fb = { fs: cfFs, db: cfDb };
    return fb;
  })().finally(() => { rp.initP = null; });
  return rp.initP;
}
""", reports, count=1, flags=re.S)
assert "cfDev()" in reports and "initializeApp" not in reports
reports = re.sub(r'async function rpLoad\(force\) \{.*?\n\}\n', '', reports, flags=re.S)
reports = re.sub(r'function rpRender\(\) \{.*?\n\}\n', '', reports, flags=re.S)
assert "function rpLoad" not in reports and "function rpRender" not in reports
reports = rep(reports, "    await fs.addDoc(fs.collection(db, \"posts\"), {", "    const ref = await fs.addDoc(fs.collection(db, \"posts\"), {")
reports = rep(reports, '$("rp-text").value = ""; rpClearImg(); rpMsg("โพสต์แล้ว");', '$("rp-text").value = ""; rpClearImg(); rpMsg("โพสต์แล้ว"); feedAdd(ref.id, tl.place);')

# spots: Leaflet is bundled, the map is shared with "my marks", pins live in their own layer
spots = re.sub(r'const LEAF = .*?\n', '', spots)
spots = re.sub(r'function spLeaflet\(\) \{.*?\n\}\n', '', spots, flags=re.S)
spots = re.sub(r'async function spOpen\(\) \{.*?\n\}\n', '''async function spOpen() {
  try { if (!$("sp-by").value) $("sp-by").value = localStorage.getItem("rpname") || ""; } catch (e) {}
  try { mapInit(); await spLoad(Date.now() - sp.at > 60000); }
  catch (e) { spMsg(navigator.onLine === false ? "หมายของน้าๆ ต้องต่อเน็ต หมายของฉันใช้ได้ตามปกติ" : rpErr(e), true); }
}
''', spots, flags=re.S)
spots = rep(spots, ".addTo(sp.map).on(\"click\", ev => { if (ev.originalEvent) ev.originalEvent.stopPropagation(); if (!sp.adding) spSelect(p.id); });",
            ".addTo(spLayer).on(\"click\", ev => { if (ev.originalEvent) L.DomEvent.stopPropagation(ev.originalEvent); if (!sp.adding) spSelect(p.id); });")
spots = rep(spots, 'if (!p || sp.adding) { $("sp-card").innerHTML = ""; return; }',
            'if (!p || sp.adding) { $("sp-card").innerHTML = ""; $("sp-card").hidden = true; return; }\n  $("sp-card").hidden = false;')
spots = rep(spots, """function spTide(id) { sel.value = id; setStation(); try { localStorage.setItem("station", id); } catch (e) {} dayOffset = 0; cursorX = null; show("tide"); }""",
            """function spTide(id) { pickStation(id); show("tide"); }""")
spots = rep(spots, '$("sp-fab").textContent = on ? "ย้ายหมุดมากลางจอ" : "กดเพื่อปักหมุด";',
            '$("sp-fab").textContent = on ? "ย้ายหมุดมากลางจอ" : "ปักหมายให้น้าๆ เห็น";')
spots = rep(spots, "function spMe() {", "function spMeOld() {")
# v2.9: community spots as small round dots like "my marks", each spot its own colour (keeps the map tidy)
spots = re.sub(r'function spIcon\(on, drop\) \{.*?\n\}\n', """const SP_COLS = ["#E5484D", "#F76B15", "#FFB224", "#30A46C", "#12A594", "#0091FF", "#3E63DD", "#8E4EC6", "#D6409F", "#A18072", "#00A2C7", "#5B5BD6"];
function spCol(id) {
  const k = String(id || "");
  let h = 0; for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0;
  return SP_COLS[h % SP_COLS.length];
}
function spIcon(on, drop, id) {
  const r = drop ? 11 : on ? 10 : 6.5, s = r * 2 + 10, col = drop ? "#D81E26" : spCol(id);
  return L.divIcon({ className: drop ? "sppin spdrop" : "sppin", iconSize: [s, s], iconAnchor: [s / 2, s / 2],
    html: '<svg width="' + s + '" height="' + s + '" viewBox="' + (-s / 2) + " " + (-s / 2) + " " + s + " " + s + '">'
      + (on || drop ? '<circle r="' + (r + 4) + '" fill="' + col + '" opacity=".25"/>' : "")
      + '<circle r="' + (r + 1.5) + '" fill="rgba(12,34,54,.18)" cy="1"/><circle r="' + r + '" fill="' + col + '" stroke="#fff" stroke-width="2.5"/></svg>' });
}
""", spots, count=1, flags=re.S)
assert "SP_COLS" in spots
spots = rep(spots, "icon: spIcon(p.id === sp.pick), title", "icon: spIcon(p.id === sp.pick, false, p.id), title")
spots = rep(spots, "sp.marks[sp.pick].setIcon(spIcon(false));", "sp.marks[sp.pick].setIcon(spIcon(false, false, sp.pick));")
spots = rep(spots, "sp.marks[id].setIcon(spIcon(true));", "sp.marks[id].setIcon(spIcon(true, false, id));")
spots = spots.replace('"แตะหมุดเพื่อดูรายละเอียด', '"แตะจุดเพื่อดูรายละเอียด')
# v2.12: photos now come from our server as https links, not only data: URLs
spots = rep(spots, 'if (typeof src === "string" && src.startsWith("data:image/")) {', 'if (imgOk(src)) {')

css_extra = """<style>
  .strow { display: flex; align-items: center; border-bottom: 1px solid var(--line); }
  .strow > button:first-child { flex: 1; border-bottom: 0; }
  .stlist .star { flex: none; width: 44px; min-height: 44px; border: 0; background: transparent; padding: 0; justify-content: center; }
  .mklabel { padding: 0 2px; border: 0; border-radius: 0; background: none; box-shadow: none; font: 600 12.5px var(--text); color: #0C2236;
             text-shadow: 0 0 2px #fff, 0 0 2px #fff, 0 0 3px #fff, 0 0 4px #fff; }
  .mklabel::before { display: none; }
  .day .v { display: inline-block; }
</style>"""

head = open(os.path.join(D, "head.html"), encoding="utf8").read()
head = head.replace("@@APPICON@@", appicon)
head = head.replace("@@LEAFLETCSS@@", open(os.path.join(D, "leaflet.css"), encoding="utf8").read())
head = head.replace("</head>", css_extra + "\n</head>")
body = open(os.path.join(D, "body.html"), encoding="utf8").read().replace("@@LOGOSRC@@", logo)
body = rep(body, """        <button class="btn" onclick="pinByCoord()">ใส่พิกัดเอง</button>
      </div>""", """        <button class="btn" onclick="pinByCoord()">ใส่พิกัดเอง</button>
        <button class="btn" onclick="anchorWatch()">เฝ้าสมอ เตือนเรือลอย</button>
      </div>""")
coast = open(os.path.join(D, "coast.txt"), encoding="utf8").read().strip()
leaflet_js = open(os.path.join(D, "leaflet.js"), encoding="utf8").read()
assert "</script" not in leaflet_js

js = "\n".join([
    stations,
    'const AL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";',
    "const YEAR = 2026, HOURS = 8760, LAST_YEAR = 2030;",
    harm,
    "/* Thai coastline from Natural Earth 1:10m (public domain), simplified; x,y deltas in 1/1000 degree. */",
    'const COAST = "' + coast + '";',
    open(os.path.join(D, "app1.js"), encoding="utf8").read(),
    harmf, maths, fishv, fishf, sunm,
    open(os.path.join(D, "app2.js"), encoding="utf8").read(),
    open(os.path.join(D, "app4.js"), encoding="utf8").read(),
    open(os.path.join(D, "sqimg.js"), encoding="utf8").read(),
    open(os.path.join(D, "app6.js"), encoding="utf8").read(),
    open(os.path.join(D, "ajimg.js"), encoding="utf8").read(),
    open(os.path.join(D, "aji.js"), encoding="utf8").read(), open(os.path.join(D, "nadin.js"), encoding="utf8").read(),
    reports, open(os.path.join(D, "app5.js"), encoding="utf8").read(), open(os.path.join(D, "cf.js"), encoding="utf8").read(), open(os.path.join(D, "money.js"), encoding="utf8").read(), open(os.path.join(D, "install.js"), encoding="utf8").read(), open(os.path.join(D, "share.js"), encoding="utf8").read(), spots, users,
    open(os.path.join(D, "app3.js"), encoding="utf8").read(),
])
html = (head + body
        + "<script>/* Leaflet 1.9.4, BSD-2-Clause, (c) Vladimir Agafonkin, CloudMade */\n" + leaflet_js + "\n</script>\n"
        + "<script>\n" + js + "\n</script>\n" + assets + "\n</body>\n</html>\n")
open(OUT, "w", encoding="utf8").write(html)
print("ok", len(html))
