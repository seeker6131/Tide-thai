/* ================= community, live: posts appear by themselves, comments, a notification bell =================
   Firestore listeners (free Spark plan). New collections, so old app versions keep working:
   - comments {post, uid, name, text, to, t}   to = uid of the post's owner
   - notes    {to, from, name, kind, post, text, t}   one per person to notify; read only by `to`
   - feed     {post, uid, name, place, t}   a small copy of each new post, so every open app can show a badge
     without downloading the photos. */
const live = { feedOff: null, notesOff: null, postsOff: null, comOff: null, notes: [], feed: [], com: {}, open: {}, started: false, firstNotes: true };
const seenAt = k => +(store.get(k, 0) || 0);
const tms = t => t && t.toMillis ? t.toMillis() : (t && t.seconds ? t.seconds * 1000 : Date.now());

async function liveStart() {
  if (live.started || navigator.onLine === false) return;
  live.started = true;
  try {
    const { fs, db } = await rpInit();
    const day = fs.Timestamp.fromMillis(Date.now() - 2 * 86400000);
    live.feedOff = fs.onSnapshot(fs.query(fs.collection(db, "feed"), fs.where("t", ">", day), fs.orderBy("t", "desc"), fs.limit(30)), s => {
      live.feed = s.docs.map(d => Object.assign({ id: d.id }, d.data()));
      s.docChanges().forEach(ch => {
        const f = ch.doc.data();
        if (ch.type === "added" && !s.metadata.fromCache && f.uid !== rp.uid && tms(f.t) > Date.now() - 120000 && live.feedReady)
          liveToast("📢 " + (f.name || "น้าๆ") + " รายงานใหม่" + (f.place ? " " + f.place.replace(/^ใกล้สถานี/, "แถว").replace(/ ราว.*/, "") : ""), () => show("report"));
      });
      live.feedReady = true;
      liveBadge();
    }, () => {});
    live.notesOff = fs.onSnapshot(fs.query(fs.collection(db, "notes"), fs.where("to", "==", rp.uid), fs.limit(60)), s => {
      live.notes = s.docs.map(d => Object.assign({ id: d.id }, d.data())).sort((a, b) => tms(b.t) - tms(a.t));
      if (!live.firstNotes) s.docChanges().forEach(ch => {
        if (ch.type !== "added" || ch.doc.metadata.hasPendingWrites) return;
        const n = ch.doc.data();
        liveToast("💬 " + noteText(n), () => noteGo(ch.doc.id));
      });
      live.firstNotes = false;
      liveBadge(); if ($("bell-list")) bellRender();
      liveTidy();
    }, () => {});
  } catch (e) { live.started = false; }
}
function liveBadge() {
  const posts = live.feed.filter(f => f.uid !== rp.uid && tms(f.t) > seenAt("seenFeed")).length;
  const notes = live.notes.filter(n => tms(n.t) > seenAt("seenNotes")).length;
  const tab = $("b-report"); if (!tab) return;
  let b = tab.querySelector(".badge");
  const n = posts + notes;
  if (!b) { b = document.createElement("span"); b.className = "badge"; tab.appendChild(b); }
  b.textContent = n > 9 ? "9+" : n; b.hidden = !n || (current === "report" && !notes);
  const bell = $("bell-n"); if (bell) { bell.textContent = notes > 9 ? "9+" : notes; bell.hidden = !notes; }
}
function liveToast(text, go) {
  try { navigator.vibrate && navigator.vibrate(60); } catch (e) {}
  const el = document.createElement("button");
  el.className = "ltoast"; el.textContent = text;
  el.onclick = () => { el.remove(); go && go(); };
  document.body.appendChild(el);
  setTimeout(() => el.classList.add("out"), 5200); setTimeout(() => el.remove(), 5800);
}
function noteText(n) {
  const who = n.name || "น้าๆ", t = n.text ? " “" + n.text.slice(0, 50) + (n.text.length > 50 ? "…" : "") + "”" : "";
  return n.kind === "reply" ? who + " ตอบในโพสต์ที่คุณคอมเมนต์" + t : who + " คอมเมนต์โพสต์ของคุณ" + t;
}
/* Notes older than 7 days go, like the posts they point to. */
async function liveTidy() {
  if (live.tidied) return; live.tidied = true;
  const { fs, db } = await rpInit(), old = Date.now() - 7 * 86400000;
  live.notes.filter(n => tms(n.t) < old).slice(0, 20).forEach(n => fs.deleteDoc(fs.doc(db, "notes", n.id)).catch(() => {}));
}

/* ---------- the bell ---------- */
function bellOpen() {
  openSheet('<h2>การแจ้งเตือน</h2><div id="push-box">' + pushBox() + '</div><div id="bell-list"></div><p class="muted small">แจ้งเตือนเก็บไว้ 7 วัน</p>');
  bellRender();
  store.set("seenNotes", Date.now()); liveBadge();
}
function bellRender() {
  const seen = seenAt("seenNotesShown") || seenAt("seenNotes");
  $("bell-list").innerHTML = live.notes.length ? live.notes.map(n => '<button class="note1' + (tms(n.t) > seen ? " new" : "") + '" onclick="noteGo(\'' + n.id + '\')"><span class="av">'
    + esc((n.name || "?").slice(0, 1)) + "</span><span><b>" + esc(noteText(n)) + "</b><small>" + rpAgo(tms(n.t)) + "</small></span></button>").join("")
    : '<p class="empty">ยังไม่มีการแจ้งเตือน มีคนคอมเมนต์โพสต์ของคุณ จะขึ้นที่นี่</p>';
  store.set("seenNotesShown", Date.now());
}
async function noteGo(id) {
  const n = live.notes.find(q => q.id === id); closeSheet();
  if (current !== "report") show("report");
  if (n) await postGo(n.post);
}
/* open the community page at one post (from the bell or from a phone notification) */
async function postGo(post) {
  if (current !== "report") show("report");
  rpOpen();
  live.open[post] = true;
  await liveWait(post);
  const el = document.getElementById("post-" + post);
  if (el) { el.scrollIntoView({ behavior: "smooth", block: "start" }); el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 1600); }
  else toast("โพสต์นี้ถูกลบหรือหมดอายุแล้ว", true);
}
function liveWait(id) { return new Promise(ok => { let k = 0; const t = setInterval(() => { if (document.getElementById("post-" + id) || ++k > 30) { clearInterval(t); ok(); } }, 150); }); }

/* ---------- the feed itself: a live query while the community page has been opened ---------- */
async function rpLoad(force) {
  if (live.postsOff) { if (force) rpRender(); return; }
  try {
    const { fs, db } = await rpInit();
    /* from v2.16 posts stay for good: the newest 30 live, older ones a page at a time (rpMore) */
    live.postsOff = fs.onSnapshot(fs.query(fs.collection(db, "posts"), fs.orderBy("t", "desc"), fs.limit(30)), s => {
      rp.live = s.docs.map(d => Object.assign({ id: d.id }, d.data({ serverTimestamps: "estimate" })));
      if (rp.oldEnd === undefined) rp.oldEnd = rp.live.length < 30;
      rpMerge(); rp.at = Date.now(); rpRender(); comWatch();
      if ($("rp-msg").textContent === "กำลังโหลด") rpMsg("");
    }, e => { live.postsOff = null; rpMsg(rpErr(e), true); });
  } catch (e) { rpMsg(rpErr(e), true); }
  store.set("seenFeed", Date.now()); liveBadge();
}
function rpMerge() {
  const ids = new Set((rp.live || []).map(p => p.id));
  rp.posts = (rp.live || []).concat((rp.old || []).filter(p => !ids.has(p.id)));
}
/* older posts, 20 at a time, with their comments (read once, not live) */
async function rpMore() {
  if (rp.moreBusy || !rp.posts.length) return;
  rp.moreBusy = true; const b = $("rp-more"); if (b) { b.disabled = true; b.textContent = "กำลังโหลด…"; }
  try {
    const { fs, db } = await rpInit(), last = rp.posts[rp.posts.length - 1];
    const s = await fs.getDocs(fs.query(fs.collection(db, "posts"), fs.where("t", "<", fs.Timestamp.fromMillis(tms(last.t))), fs.orderBy("t", "desc"), fs.limit(20)));
    const got = s.docs.map(d => Object.assign({ id: d.id }, d.data()));
    rp.old = (rp.old || []).concat(got); rp.oldEnd = got.length < 20;
    if (got.length) {
      const c = await fs.getDocs(fs.query(fs.collection(db, "comments"), fs.where("post", "in", got.map(p => p.id))));
      live.comOld = live.comOld || {};
      c.docs.forEach(d => { const x = Object.assign({ id: d.id }, d.data()); (live.comOld[x.post] = live.comOld[x.post] || []).push(x); });
      Object.values(live.comOld).forEach(a => a.sort((x, y) => tms(x.t) - tms(y.t)));
      Object.assign(live.com, live.comOld);
    }
    rpMerge(); rpRender();
  } catch (e) { toast(rpErr(e), true); }
  rp.moreBusy = false;
  const b2 = $("rp-more"); if (b2) { b2.disabled = false; b2.textContent = "ดูโพสต์เก่ากว่านี้"; }
}
/* One listener for the comments of every post on screen (Firestore allows 30 values in an "in" query). */
async function comWatch() {
  const ids = rp.posts.map(p => p.id).slice(0, 30), key = ids.join(",");
  if (live.comKey === key) return;
  live.comKey = key;
  if (live.comOff) { live.comOff(); live.comOff = null; }
  if (!ids.length) return;
  const { fs, db } = await rpInit();
  live.comOff = fs.onSnapshot(fs.query(fs.collection(db, "comments"), fs.where("post", "in", ids)), s => {
    const by = {};
    s.docs.forEach(d => { const c = Object.assign({ id: d.id }, d.data({ serverTimestamps: "estimate" })); (by[c.post] = by[c.post] || []).push(c); });
    Object.values(by).forEach(a => a.sort((x, y) => tms(x.t) - tms(y.t)));
    live.com = Object.assign({}, live.comOld || {}, by); rpRender();
  }, () => {});
}
function rpRender() {
  const feed = $("rp-feed");
  if (!rp.posts.length) { feed.innerHTML = '<p class="rp-sub" style="margin-top:18px">ยังไม่มีโพสต์ เป็นคนแรกที่รายงานได้เลย</p>'; return; }
  const keep = {};
  feed.querySelectorAll("input.cin").forEach(i => { if (i.value || document.activeElement === i) keep[i.dataset.p] = { v: i.value, f: document.activeElement === i }; });
  feed.innerHTML = rp.posts.map(p => {
    const ms = tms(p.t), rs = p.reacts || {}, mine = rs[rp.uid];
    const when = new Date(ms).toLocaleString("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    const img = imgOk(p.img) ? '<img src="' + p.img + '" alt="รูปจาก ' + rpEsc(p.name) + '" loading="lazy">' : "";
    const cs = live.com[p.id] || [], open = live.open[p.id], shown = open ? cs : cs.slice(-2);
    return '<article class="post" id="post-' + p.id + '"><div class="who"><span class="av">' + rpEsc((p.name || "?").slice(0, 1)) + "</span><div><b>" + rpEsc(p.name) + "</b><span>" + rpAgo(ms) + " · " + when + " น.</span></div></div>"
      + (p.place ? '<p class="meta">📍 ' + rpEsc(p.place) + "</p>" : "")
      + (p.tide ? '<p class="meta">🌊 ' + (/ \(ตอนได้ปลา\)$/.test(p.tide) ? "ตอนได้ปลา " + rpEsc(p.tide.replace(/ \(ตอนได้ปลา\)$/, "")) : "ตอนโพสต์ " + rpEsc(p.tide)) + "</p>" : "")
      + (p.text ? '<p class="txt">' + rpEsc(p.text) + "</p>" : "") + img
      + '<div class="re">' + REACTS.map(r => {
          const n = Object.values(rs).filter(v => v === r[0]).length;
          return '<button class="' + (mine === r[0] ? "on" : "") + '" aria-pressed="' + (mine === r[0]) + '" onclick="rpReact(\'' + p.id + "','" + r[0] + '\')">' + r[1] + (n ? " " + n : "") + "</button>";
        }).join("")
      + '<button class="cbtn" onclick="comToggle(\'' + p.id + '\')">💬 ' + (cs.length ? cs.length : "คอมเมนต์") + "</button>"
      + (p.uid === rp.uid || rp.admin ? '<button class="del" onclick="rpDelete(\'' + p.id + '\')">ลบ</button>' : "") + "</div>"
      + '<div class="coms">' + (!open && cs.length > 2 ? '<button class="lnk more" onclick="comToggle(\'' + p.id + '\')">ดูความคิดเห็นทั้งหมด ' + cs.length + " รายการ</button>" : "")
      + shown.map(c => '<div class="c1"><span class="av s">' + rpEsc((c.name || "?").slice(0, 1)) + '</span><div class="cb"><b>' + rpEsc(c.name) + (c.uid === p.uid ? ' <em>เจ้าของโพสต์</em>' : "") + "</b><p>" + rpEsc(c.text) + "</p><small>" + rpAgo(tms(c.t))
        + (c.uid === rp.uid || p.uid === rp.uid || rp.admin ? ' · <button class="lnk" onclick="comDel(\'' + c.id + '\')">ลบ</button>' : ' · <button class="lnk" onclick="comReport(\'' + c.id + '\')">รายงาน</button>') + "</small></div></div>").join("")
      + (open || cs.length ? '<div class="cform"><input class="in cin" data-p="' + p.id + '" maxlength="300" placeholder="เขียนความคิดเห็น…" enterkeyhint="send" onkeydown="if(event.key===\'Enter\')comSend(\'' + p.id + '\')"><button onclick="comSend(\'' + p.id + '\')" aria-label="ส่ง">➤</button></div>' : "")
      + "</div></article>";
  }).join("");
  feed.insertAdjacentHTML("beforeend", rp.oldEnd ? '<p class="rp-sub" style="text-align:center;margin:14px 0">หมดแล้ว ไม่มีโพสต์เก่ากว่านี้</p>'
    : '<button class="btn full" id="rp-more" style="margin:12px 0" onclick="rpMore()">ดูโพสต์เก่ากว่านี้</button>');
  Object.entries(keep).forEach(([id, k]) => { const i = feed.querySelector('input.cin[data-p="' + id + '"]'); if (i) { i.value = k.v; if (k.f) i.focus(); } });
}
function comToggle(id) {
  live.open[id] = !live.open[id] || !(live.com[id] || []).length; rpRender();
  const i = document.querySelector('input.cin[data-p="' + id + '"]'); if (i && live.open[id]) i.focus();
}
async function comSend(id) {
  const i = document.querySelector('input.cin[data-p="' + id + '"]'), text = i ? i.value.trim() : "";
  const p = rp.posts.find(q => q.id === id);
  if (!text || !p) return;
  let name = ($("rp-name").value || "").trim() || store.get("rpname", "") || "";
  try { name = name || localStorage.getItem("rpname") || ""; } catch (e) {}
  if (!name) { name = (prompt("ชื่อที่จะแสดงในคอมเมนต์") || "").trim().slice(0, 30); if (!name) return; }
  try { localStorage.setItem("rpname", name); } catch (e) {}
  $("rp-name").value = name;
  i.value = ""; i.disabled = true;
  try {
    const { fs, db } = await rpInit(), b = fs.writeBatch(db);
    b.set(fs.doc(fs.collection(db, "comments")), { post: id, uid: rp.uid, name, text, to: p.uid || "", t: fs.serverTimestamp() });
    /* Tell the owner, and everyone else who commented on this post, once each. */
    const who = new Set([p.uid].concat((live.com[id] || []).map(c => c.uid)));
    who.delete(rp.uid); who.delete(undefined); who.delete("");
    [...who].slice(0, 20).forEach(u => b.set(fs.doc(fs.collection(db, "notes")), { to: u, from: rp.uid, name, kind: u === p.uid ? "comment" : "reply", post: id, text: text.slice(0, 120), t: fs.serverTimestamp() }));
    await b.commit();
  } catch (e) { i.value = text; toast(rpErr(e), true); }
  finally { i.disabled = false; }
}
async function comDel(cid) {
  if (!confirm("ลบความคิดเห็นนี้?")) return;
  try { const { fs, db } = await rpInit(); await fs.deleteDoc(fs.doc(db, "comments", cid)); } catch (e) { toast(rpErr(e), true); }
}
function comReport(cid) {
  let c = null; Object.values(live.com).forEach(a => a.forEach(x => { if (x.id === cid) c = x; }));
  if (!c) return;
  const t = "รายงานคอมเมนต์ไม่เหมาะสม\nโดย: " + c.name + "\nข้อความ: " + c.text + "\nรหัส: " + cid;
  if (navigator.share) navigator.share({ text: t }).catch(() => {}); else copyText(t);
  toast("ส่งข้อความนี้ให้แอดมินเพจ แอดมินลบได้จากในแอป");
}
/* Every new post also leaves a small feed entry for the badge in other people's apps. */
async function feedAdd(post, place) {
  try {
    const { fs, db } = await rpInit();
    await fs.addDoc(fs.collection(db, "feed"), { post, uid: rp.uid, name: rp.name, place: place || "", t: fs.serverTimestamp() });
  } catch (e) {}
}
/* Phone notifications are sent by the server when a comment or a feed record is written (cf.js, worker.js). */
addEventListener("online", () => { if (!live.started) setTimeout(liveStart, 2000); });
setTimeout(liveStart, 2500);
