/* เช็คน้ำ เช็คลม: backend on Cloudflare (Worker + D1 + one Durable Object).
   Replaces Firebase. The app keeps its Firestore-shaped calls; a small client shim turns them
   into the requests below, and this file enforces the same rules the Firestore rules did.

   POST /reg            new device: returns {uid, key}
   POST /q              query a collection        {col, where:[[field, op, value]], order:[field, dir], limit}
   POST /get            one record                {col, id}
   POST /count          count a collection        {col}
   POST /w              write, all or nothing     {ops:[{op: add|set|update|delete, col, id, data}]}
   GET  /img/<key>      a photo
   GET  /ws             live updates (WebSocket to the Hub Durable Object)
   GET  /vapid          public key for web push
   POST /push/sub       save a push subscription  {sub, posts}
   POST /push/unsub     remove it                 {endpoint}
   POST /admin/import   copy data over from Firebase (header x-admin: ADMIN_CODE)
   POST /hit            someone tapped a shop link    {k: "item:<id>" | "shop:<id>:<button>"}
   POST /admin/hits     the admin's click counts, per link
*/

const COLS = ["posts", "spots", "spotimgs", "comments", "notes", "feed", "admins", "visitors", "shops", "cfg", "items", "subs"];
const PUBLIC_READ = ["posts", "spots", "spotimgs", "comments", "feed", "shops", "cfg", "items"];
const DAY = 86400000;
const enc = new TextEncoder();

function cors(h = {}) {
  return Object.assign({
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET,POST,OPTIONS",
    "access-control-allow-headers": "content-type,x-uid,x-key,x-admin",
    "access-control-max-age": "86400",
  }, h);
}
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: cors({ "content-type": "application/json" }) });
class Bad extends Error { constructor(code, msg) { super(msg || code); this.code = code; } }
const deny = m => { throw new Bad("permission-denied", m); };

const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = s => { s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
const sha = async s => hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
const AL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
const rid = (n = 20) => { const r = crypto.getRandomValues(new Uint8Array(n)); return [...r].map(x => AL[x % 62]).join(""); };

/* ---------- devices ---------- */
async function who(req, env) {
  const uid = req.headers.get("x-uid") || "", key = req.headers.get("x-key") || "";
  if (!/^[A-Za-z0-9]{20,40}$/.test(uid) || key.length < 20) return null;
  const row = await env.DB.prepare("SELECT kh FROM users WHERE uid = ?").bind(uid).first();
  if (!row || row.kh !== await sha(key)) return null;
  const ad = await env.DB.prepare("SELECT 1 FROM docs WHERE col = 'admins' AND id = ?").bind(uid).first();
  return { uid, admin: !!ad };
}
async function register(env) {
  const uid = rid(24), key = rid(40);
  await env.DB.prepare("INSERT INTO users (uid, kh, t) VALUES (?, ?, ?)").bind(uid, await sha(key), Date.now()).run();
  return { uid, key };
}

/* ---------- reading ---------- */
function fieldSql(f) {
  if (f === "t") return "t";
  if (f === "uid") return "uid";
  if (!/^[A-Za-z]{1,20}$/.test(f)) throw new Bad("invalid-argument", "field");
  return "json_extract(data, '$." + f + "')";
}
const val = v => (v && typeof v === "object" && "__ts" in v) ? +v.__ts : v;
function out(row, origin) {
  const d = JSON.parse(row.data);
  d.t = { __ts: row.t };
  if (typeof d.img === "string" && d.img.startsWith("/img/")) d.img = origin + d.img;
  return { id: row.id, data: d };
}
async function query(env, me, b, origin) {
  const col = b.col, where = Array.isArray(b.where) ? b.where.slice(0, 4) : [];
  if (!COLS.includes(col)) throw new Bad("invalid-argument", "col");
  if (!PUBLIC_READ.includes(col) && !(col === "subs" && me && me.admin)) {
    if (col !== "notes" || !me || !where.some(w => w[0] === "to" && w[1] === "==" && w[2] === me.uid)) deny("read");
  }
  const sql = ["SELECT id, t, data, uid FROM docs WHERE col = ?"], args = [col];
  for (const [f, op, v] of where) {
    const fs = fieldSql(f);
    if (op === "in") {
      const vs = (Array.isArray(v) ? v : []).slice(0, 30).map(val);
      if (!vs.length) return [];
      sql.push("AND " + fs + " IN (" + vs.map(() => "?").join(",") + ")"); args.push(...vs);
    } else if (["==", "<", ">", "<=", ">=", "!="].includes(op)) {
      sql.push("AND " + fs + " " + (op === "==" ? "=" : op) + " ?"); args.push(val(v));
    } else throw new Bad("invalid-argument", "op");
  }
  if (b.order) sql.push("ORDER BY " + fieldSql(b.order[0]) + (b.order[1] === "desc" ? " DESC" : " ASC"));
  sql.push("LIMIT ?"); args.push(Math.max(1, Math.min(400, +b.limit || 400)));
  const r = await env.DB.prepare(sql.join(" ")).bind(...args).all();
  if (col === "shops") { const sc = await shopCtx(env); return r.results.filter(x => shopSee(x, me, sc)).map(x => shopOut(x, me, origin, sc)); }
  return r.results.map(x => out(x, origin));
}
/* shops: the admin's are always on; a shop owner's ("ฝากร้าน", 99 baht a month) shows while their month is paid.
   The owner and the admin still see an expired or hidden one, so it can be renewed. */
async function shopCtx(env) {
  const r = await env.DB.prepare("SELECT col, id, data FROM docs WHERE col IN ('subs', 'admins')").all(), now = Date.now(), sc = { admins: new Set(), subs: new Map() };
  for (const x of r.results) { if (x.col === "admins") sc.admins.add(x.id); else sc.subs.set(x.id, JSON.parse(x.data).until || 0); }
  sc.paid = uid => sc.admins.has(uid) || (sc.subs.get(uid) || 0) > now;
  return sc;
}
function shopSee(row, me, sc) { return (JSON.parse(row.data).ok !== false && sc.paid(row.uid)) || (me && (me.admin || me.uid === row.uid)); }
function shopOut(row, me, origin, sc) {
  const o = out(row, origin);
  o.data.mine = !!me && me.uid === row.uid;
  if (me && (me.admin || o.data.mine) && !sc.admins.has(row.uid)) { o.data.paid = sc.subs.get(row.uid) || 0; o.data.code = row.uid.slice(0, 8); }
  return o;
}
async function getOne(env, me, col, id, origin) {
  if (!COLS.includes(col) || typeof id !== "string") throw new Bad("invalid-argument", "col");
  const row = await env.DB.prepare("SELECT id, t, data, uid FROM docs WHERE col = ? AND id = ?").bind(col, id).first();
  if (col === "shops") { const sc = await shopCtx(env); return row && shopSee(row, me, sc) ? shopOut(row, me, origin, sc) : null; }
  if (col === "subs" && (!me || (me.uid !== id && !me.admin))) deny("read");
  if (col === "admins") { if (!me || id !== me.uid) deny("read"); return row ? { id, data: { t: { __ts: row.t } } } : null; }
  if (col === "visitors") deny("read");
  if (col === "notes") { if (!row) return null; if (!me || JSON.parse(row.data).to !== me.uid) deny("read"); }
  return row ? out(row, origin) : null;
}

/* ---------- rules for writing (same as the Firestore rules) ---------- */
const isStr = (v, lo, hi) => typeof v === "string" && v.length >= lo && v.length <= hi;
const isNum = (v, lo, hi) => typeof v === "number" && isFinite(v) && v >= lo && v <= hi;
function only(d, keys) { for (const k of Object.keys(d)) if (!keys.includes(k)) deny("field " + k); }
const isUrl = v => typeof v === "string" && v.length <= 400 && /^https:\/\/[^\s"'<>]+$/.test(v);
const isImg = v => v === "" || (typeof v === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v) && v.length <= 520000);

function checkCreate(col, id, d, me, env) {
  const own = d.uid === me.uid;
  switch (col) {
    case "posts":
      only(d, ["uid", "name", "text", "img", "lat", "lon", "place", "tide", "reacts", "t"]);
      if (!own || !isStr(d.name, 1, 30) || !isStr(d.text, 0, 2000) || !isImg(d.img || "")) deny("post");
      if (!d.text && !d.img) deny("empty");
      if (!(d.lat === null || d.lat === undefined || isNum(d.lat, -90, 90)) || !(d.lon === null || d.lon === undefined || isNum(d.lon, -180, 180))) deny("pos");
      if (!isStr(d.place || "", 0, 80) || !isStr(d.tide || "", 0, 200)) deny("post");
      d.reacts = {}; return;
    case "spots":
      only(d, ["uid", "by", "title", "fish", "note", "lat", "lon", "hasImg", "likes", "t"]);
      if (!own || !isStr(d.by, 1, 30) || !isStr(d.title, 1, 60) || !isStr(d.fish || "", 0, 120) || !isStr(d.note || "", 0, 600)
        || !isNum(d.lat, -90, 90) || !isNum(d.lon, -180, 180) || typeof d.hasImg !== "boolean") deny("spot");
      d.likes = {}; return;
    case "spotimgs":
      only(d, ["uid", "img"]);
      if (!own || !isImg(d.img) || !d.img) deny("spotimg"); return;
    case "comments":
      only(d, ["post", "uid", "name", "text", "to", "t"]);
      if (!own || !isStr(d.post, 1, 39) || !isStr(d.to, 0, 63) || !isStr(d.name, 1, 30) || !isStr(d.text, 1, 300)) deny("comment"); return;
    case "notes":
      only(d, ["to", "from", "name", "kind", "post", "text", "t"]);
      if (d.from !== me.uid || !isStr(d.to, 1, 63) || d.to === me.uid || !["comment", "reply"].includes(d.kind)
        || !isStr(d.name, 0, 30) || !isStr(d.text, 0, 120) || !isStr(d.post || "", 0, 39)) deny("note");
      d.uid = me.uid; return;
    case "feed":
      only(d, ["post", "uid", "name", "place", "t"]);
      if (!own || !isStr(d.post, 1, 39) || !isStr(d.name, 0, 30) || !isStr(d.place, 0, 80)) deny("feed"); return;
    case "visitors":
      only(d, ["t"]); if (id !== me.uid) deny("visitor"); d.uid = me.uid; return;
    case "shops": /* tackle shops and fishing boats: anyone may post their own ("ฝากร้าน"), the admin approves; sponsors (sp) only by the admin */
      only(d, ["name", "kind", "prov", "lat", "lon", "phone", "line", "fb", "note", "img", "until", "ok", "sp", "t"]);
      if (!isStr(d.name, 1, 60) || !["shop", "boat"].includes(d.kind) || !isStr(d.prov || "", 0, 40)
        || !isNum(d.lat, -90, 90) || !isNum(d.lon, -180, 180) || !isStr(d.phone || "", 0, 20) || !isStr(d.line || "", 0, 60)
        || !(d.fb === undefined || d.fb === "" || isUrl(d.fb)) || !isStr(d.note || "", 0, 300) || !isImg(d.img || "") || !isNum(d.until || 0, 0, 9e15)) deny("shop");
      if (me.admin) { d.ok = d.ok !== false; d.sp = d.sp === true; }
      else { d.ok = true; d.sp = false; d.until = 0; }
      delete d.uid; return;
    case "items": /* the app's shop page: products with a shop link, admin only */
      only(d, ["title", "note", "url", "img", "cat", "price", "ord", "t"]);
      if (!me.admin || !isStr(d.title, 1, 80) || !isStr(d.note || "", 0, 600) || !isUrl(d.url) || !isImg(d.img || "")
        || !isStr(d.cat || "", 0, 30) || !isStr(d.price || "", 0, 30) || !isNum(d.ord || 0, -1e6, 1e6)) deny("item");
      d.uid = me.uid; return;
    case "cfg": /* money settings: PromptPay QR and affiliate links, admin only */
      only(d, ["pp", "ppName", "img", "aff", "t"]);
      if (!me.admin || id !== "money" || !isStr(d.pp || "", 0, 30) || !isStr(d.ppName || "", 0, 60) || !isImg(d.img || "")) deny("cfg");
      if (d.aff !== undefined) {
        if (!d.aff || typeof d.aff !== "object" || Array.isArray(d.aff) || Object.keys(d.aff).length > 30) deny("cfg");
        for (const [k, v] of Object.entries(d.aff)) if (!/^[a-z_]{1,30}$/.test(k) || !isUrl(v)) deny("cfg");
      }
      d.uid = me.uid; return;
    case "admins":
      only(d, ["code", "t"]);
      if (id !== me.uid || !env.ADMIN_CODE || String(d.code || "").trim() !== env.ADMIN_CODE) deny("admin");
      delete d.code; d.uid = me.uid; return;
  }
  deny("col");
}
/* updates: only your own reaction (posts) or like (spots) */
function applyUpdate(col, old, patch, me) {
  const field = col === "posts" ? "reacts" : col === "spots" ? "likes" : null;
  if (!field) deny("update");
  const keys = Object.keys(patch);
  if (keys.length !== 1 || keys[0] !== field + "." + me.uid) deny("update");
  const v = patch[keys[0]], bag = Object.assign({}, old[field] || {});
  if (v && v.__del) delete bag[me.uid];
  else if (col === "posts" && ["like", "fish", "wow"].includes(v)) bag[me.uid] = v;
  else if (col === "spots" && v === true) bag[me.uid] = true;
  else deny("update");
  return Object.assign({}, old, { [field]: bag });
}
function canDelete(col, old, me) {
  if (me.admin && ["posts", "spots", "spotimgs", "comments", "feed", "shops", "cfg", "items"].includes(col)) return true;
  if (col === "notes") return old.to === me.uid;
  if (col === "shops") return old.uid === me.uid;
  if (col === "comments") return old.uid === me.uid || old.to === me.uid;
  if (["posts", "spots", "spotimgs", "feed"].includes(col)) return old.uid === me.uid;
  return false;
}

async function write(env, me, ops, origin) {
  if (!Array.isArray(ops) || !ops.length || ops.length > 25) throw new Bad("invalid-argument", "ops");
  const now = Date.now(), st = [], ids = [], changed = new Set(), noteTo = new Set(), pushes = [];
  for (const o of ops) {
    const col = o.col;
    if (!COLS.includes(col)) throw new Bad("invalid-argument", "col");
    let id = o.id;
    if (!id) id = rid(20);
    if (typeof id !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) throw new Bad("invalid-argument", "id");
    const row = await env.DB.prepare("SELECT uid, t, data FROM docs WHERE col = ? AND id = ?").bind(col, id).first();
    const old = row ? Object.assign(JSON.parse(row.data), { uid: row.uid }) : null;
    if (o.op === "delete") {
      if (!old) { ids.push(id); continue; }
      if (!canDelete(col, old, me)) deny("delete");
      st.push(env.DB.prepare("DELETE FROM docs WHERE col = ? AND id = ?").bind(col, id));
      if (["posts", "spotimgs", "shops", "cfg", "items"].includes(col)) st.push(env.DB.prepare("DELETE FROM imgs WHERE k = ?").bind(col + "-" + id));
      if (col === "posts") st.push(env.DB.prepare("DELETE FROM docs WHERE col IN ('comments', 'feed') AND json_extract(data, '$.post') = ?").bind(id));
      if (col === "spots") st.push(env.DB.prepare("DELETE FROM docs WHERE col = 'spotimgs' AND id = ?").bind(id), env.DB.prepare("DELETE FROM imgs WHERE k = ?").bind("spotimgs-" + id));
      changed.add(col); if (col === "posts") { changed.add("comments"); changed.add("feed"); }
      if (col === "notes") noteTo.add(old.to);
      ids.push(id); continue;
    }
    let d, t = now;
    if (o.op === "update") {
      if (!old) throw new Bad("not-found");
      d = applyUpdate(col, old, o.data || {}, me); t = row.t;
    } else if (o.op === "add" || o.op === "set") {
      if (old && !(col === "visitors" || col === "admins" || col === "shops" || col === "cfg" || col === "items")) deny("exists");
      d = Object.assign({}, o.data || {});
      /* shops and cfg are edited in place: an unchanged picture comes back as its link, keep the stored one */
      let keepImg = "";
      if ((col === "shops" || col === "cfg" || col === "items") && typeof d.img === "string" && d.img && !d.img.startsWith("data:")) {
        if (old && old.img && d.img.split("?")[0].endsWith(old.img.split("?")[0])) keepImg = old.img;
        d.img = "";
      }
      if (col === "shops" && !me.admin) {
        if (old && old.uid !== me.uid) deny("shop");
        const sub = await env.DB.prepare("SELECT data FROM docs WHERE col = 'subs' AND id = ?").bind(me.uid).first();
        if (!sub || !(JSON.parse(sub.data).until > now)) throw new Bad("permission-denied", "sub");
        if (!old) {
          const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM docs WHERE col = 'shops' AND uid = ?").bind(me.uid).first();
          if (n && n.n >= 1) throw new Bad("resource-exhausted", "one shop");
        }
      }
      checkCreate(col, id, d, me, env);
      if (col === "shops" && !me.admin && old && old.ok === false) d.ok = false; /* the admin hid it: editing does not bring it back */
      if (col === "spotimgs") {
        const spot = await env.DB.prepare("SELECT uid FROM docs WHERE col = 'spots' AND id = ?").bind(id).first();
        if (!spot || spot.uid !== me.uid) deny("spotimg");
      }
      if (["posts", "spots", "comments", "feed"].includes(col)) {
        const last = await env.DB.prepare("SELECT MAX(t) AS m FROM docs WHERE col = ? AND uid = ?").bind(col, me.uid).first();
        if (last && last.m && now - last.m < 4000) throw new Bad("resource-exhausted", "too fast");
      }
      if (keepImg) d.img = keepImg;
      else if (["posts", "spotimgs", "shops", "cfg", "items"].includes(col) && d.img) {
        const m = /^data:(image\/\w+);base64,(.*)$/.exec(d.img), k = col + "-" + id;
        st.push(env.DB.prepare("INSERT OR REPLACE INTO imgs (k, mime, b64, t) VALUES (?, ?, ?, ?)").bind(k, m[1], m[2], now));
        d.img = "/img/" + k + "?v=" + now.toString(36);
      }
    } else throw new Bad("invalid-argument", "op");
    delete d.t;
    const uid = d.uid || (old && old.uid) || me.uid;
    delete d.uid;
    const keepUid = ["posts", "spots", "spotimgs", "comments", "feed"].includes(col);
    const data = keepUid ? Object.assign({ uid }, d) : d;
    st.push(env.DB.prepare("INSERT OR REPLACE INTO docs (col, id, uid, t, data) VALUES (?, ?, ?, ?, ?)").bind(col, id, uid, t, JSON.stringify(data)));
    changed.add(col);
    if (col === "notes") { noteTo.add(d.to); if (o.op !== "update") pushes.push({ to: d.to, title: d.name || "เช็คน้ำ เช็คลม", body: (d.kind === "comment" ? "แสดงความคิดเห็นในโพสต์ของคุณ: " : "ตอบกลับความคิดเห็นของคุณ: ") + d.text, post: d.post }); }
    if (col === "feed" && o.op !== "update") pushes.push({ all: true, from: me.uid, title: (d.name || "น้าๆ") + " โพสต์รายงานใหม่", body: d.place || "รายงานจากทะเล", post: d.post });
    ids.push(id);
  }
  if (st.length) await env.DB.batch(st);
  return { ids, changed: [...changed], noteTo: [...noteTo], pushes };
}

/* ---------- web push (RFC 8291 aes128gcm + VAPID) ---------- */
async function hkdf(salt, ikm, info, len) {
  const k = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, k, len * 8));
}
const cat = (...a) => { const n = a.reduce((s, x) => s + x.length, 0), o = new Uint8Array(n); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
export async function encryptPush(sub, payload) {
  const ua = unb64u(sub.p256dh), auth = unb64u(sub.auth);
  const eph = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const as = new Uint8Array(await crypto.subtle.exportKey("raw", eph.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", ua, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, eph.privateKey, 256));
  const ikm = await hkdf(auth, secret, cat(enc.encode("WebPush: info\0"), ua, as), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, cat(enc.encode(payload), new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0]), new Uint8Array([65]), as, ct);
}
export async function vapidAuth(env, endpoint) {
  const jwk = JSON.parse(env.VAPID_JWK);
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const head = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const body = b64u(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: env.VAPID_SUB || "https://seeker6131.github.io/Tide-thai/" })));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(head + "." + body));
  const pub = b64u(cat(new Uint8Array([4]), unb64u(jwk.x), unb64u(jwk.y)));
  return "vapid t=" + head + "." + body + "." + b64u(sig) + ", k=" + pub;
}
const vapidPublic = env => { const j = JSON.parse(env.VAPID_JWK); return b64u(cat(new Uint8Array([4]), unb64u(j.x), unb64u(j.y))); };
export async function sendPush(env, sub, msg) {
  const body = await encryptPush(sub, JSON.stringify(msg));
  const r = await fetch(sub.endpoint, { method: "POST", body, headers: {
    "content-encoding": "aes128gcm", "content-type": "application/octet-stream", ttl: "86400", urgency: "normal",
    authorization: await vapidAuth(env, sub.endpoint) } });
  if (r.status === 404 || r.status === 410) await env.DB.prepare("DELETE FROM subs WHERE endpoint = ?").bind(sub.endpoint).run();
  return r.status;
}

/* ---------- live updates and push fan-out: one Durable Object for everyone ---------- */
export class Hub {
  constructor(state, env) {
    this.state = state; this.env = env;
    /* keep-alive pings are answered without waking this object */
    try { state.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong")); } catch (e) {}
  }
  async fetch(req) {
    const u = new URL(req.url);
    if (u.pathname === "/ws") {
      const pair = new WebSocketPair(), uid = (u.searchParams.get("uid") || "").slice(0, 40);
      this.state.acceptWebSocket(pair[1], uid ? ["u:" + uid] : []);
      return new Response(null, { status: 101, webSocket: pair[0] });
    }
    if (u.pathname === "/online") {
      const who = new Set();
      for (const ws of this.state.getWebSockets()) { const t = this.state.getTags(ws)[0]; if (t) who.add(t); }
      return new Response(String(who.size));
    }
    if (u.pathname === "/notify") {
      const b = await req.json();
      const msg = JSON.stringify({ cols: b.changed.filter(c => c !== "notes") });
      if (b.changed.some(c => c !== "notes")) for (const ws of this.state.getWebSockets()) { try { ws.send(msg); } catch (e) {} }
      for (const to of b.noteTo || []) for (const ws of this.state.getWebSockets("u:" + to)) { try { ws.send('{"cols":["notes"]}'); } catch (e) {} }
      if (b.pushes && b.pushes.length && this.env.VAPID_JWK) {
        const q = (await this.state.storage.get("q")) || [];
        for (const p of b.pushes) q.push(Object.assign({ after: "" }, p));
        await this.state.storage.put("q", q.slice(-200));
        if (!(await this.state.storage.getAlarm())) await this.state.storage.setAlarm(Date.now() + 500);
      }
      return new Response("ok");
    }
    return new Response("no", { status: 404 });
  }
  webSocketMessage(ws, m) { if (m === "ping") ws.send("pong"); }
  webSocketClose(ws) { try { ws.close(); } catch (e) {} }
  /* send at most 40 pushes per run, then come back for the rest */
  async alarm() {
    const q = (await this.state.storage.get("q")) || [];
    if (!q.length) return;
    const job = q[0], db = this.env.DB, msg = { title: job.title, body: job.body.slice(0, 160), post: job.post || "" };
    let subs;
    if (job.all) subs = (await db.prepare("SELECT * FROM subs WHERE posts = 1 AND uid != ? AND endpoint > ? ORDER BY endpoint LIMIT 40").bind(job.from || "", job.after).all()).results;
    else subs = (await db.prepare("SELECT * FROM subs WHERE uid = ? LIMIT 10").bind(job.to).all()).results;
    await Promise.all(subs.map(s => sendPush(this.env, s, msg).catch(() => 0)));
    if (job.all && subs.length === 40) job.after = subs[subs.length - 1].endpoint; else q.shift();
    await this.state.storage.put("q", q);
    if (q.length) await this.state.storage.setAlarm(Date.now() + 300);
  }
}
const hub = env => env.HUB.get(env.HUB.idFromName("all"));

/* ---------- copy existing data from Firebase (run once, by the admin) ---------- */
function fromFs(v) {
  if (!v) return null;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return +v.integerValue;
  if ("doubleValue" in v) return v.doubleValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("nullValue" in v) return null;
  if ("timestampValue" in v) return { __ts: Date.parse(v.timestampValue) };
  if ("mapValue" in v) { const o = {}; for (const [k, x] of Object.entries(v.mapValue.fields || {})) o[k] = fromFs(x); return o; }
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(fromFs);
  return null;
}
async function importFirebase(env, b) {
  const key = b.apiKey, project = b.project || "sfc-tide";
  const su = await (await fetch("https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=" + key, { method: "POST", headers: { "content-type": "application/json" }, body: '{"returnSecureToken":true}' })).json();
  if (!su.idToken) throw new Bad("internal", "firebase sign-in failed");
  const H = { authorization: "Bearer " + su.idToken, "content-type": "application/json" };
  const base = "https://firestore.googleapis.com/v1/projects/" + project + "/databases/(default)/documents";
  const report = {};
  for (const col of b.cols || ["spots", "spotimgs", "posts", "comments", "feed"]) {
    let page = "", n = 0;
    const since = col === "posts" ? Date.now() - 7 * DAY : col === "feed" ? Date.now() - 2 * DAY : 0;
    do {
      const r = await (await fetch(base + "/" + col + "?pageSize=" + (col.endsWith("imgs") || col === "posts" ? 20 : 300) + (page ? "&pageToken=" + page : ""), { headers: H })).json();
      const st = [];
      for (const doc of r.documents || []) {
        const id = doc.name.split("/").pop(), d = fromFs({ mapValue: { fields: doc.fields || {} } });
        const t = d.t && d.t.__ts ? d.t.__ts : Date.parse(doc.createTime);
        if (t < since) continue;
        delete d.t;
        const uid = d.uid || null;
        if ((col === "posts" || col === "spotimgs") && typeof d.img === "string" && d.img.startsWith("data:")) {
          const m = /^data:(image\/\w+);base64,(.*)$/.exec(d.img), k = col + "-" + id;
          if (m) { st.push(env.DB.prepare("INSERT OR REPLACE INTO imgs (k, mime, b64, t) VALUES (?, ?, ?, ?)").bind(k, m[1], m[2], t)); d.img = "/img/" + k + "?v=" + t.toString(36); }
        }
        st.push(env.DB.prepare("INSERT OR IGNORE INTO docs (col, id, uid, t, data) VALUES (?, ?, ?, ?, ?)").bind(col, id, uid, t, JSON.stringify(d)));
        n++;
      }
      if (st.length) await env.DB.batch(st);
      page = r.nextPageToken || "";
    } while (page);
    report[col] = n;
  }
  /* how many devices had opened the app on Firebase: carried over as a starting number */
  const agg = await (await fetch(base + ":runAggregationQuery", { method: "POST", headers: H,
    body: JSON.stringify({ structuredAggregationQuery: { structuredQuery: { from: [{ collectionId: "visitors" }] }, aggregations: [{ alias: "n", count: {} }] } }) })).json();
  const nv = agg && agg[0] && agg[0].result ? +agg[0].result.aggregateFields.n.integerValue : 0;
  if (nv) await env.DB.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('visitorsBase', ?)").bind(String(nv)).run();
  report.visitorsBase = nv;
  return report;
}

/* ---------- clean old records once a day ---------- */
async function clean(env) {
  const now = Date.now();
  await env.DB.batch([
    /* community posts, their photos and comments are kept for good (v2.16): nothing deleted here */
    env.DB.prepare("DELETE FROM docs WHERE col = 'feed' AND t < ?").bind(now - 3 * DAY),
    env.DB.prepare("DELETE FROM docs WHERE col = 'notes' AND t < ?").bind(now - 30 * DAY),
  ]);
}

/* real numbers for the app (v2.18): no carried-over Firebase count (those people were counted again here).
   regular = devices that came back on another day (last open at least a day after the first), the number that is really used;
   total = every device that opened the app; week / today = opened in the last 7 days / 24 hours. Cached a minute per isolate. */
let statsMemo = { at: 0, v: null };
async function stats(env) {
  const now = Date.now();
  if (!statsMemo.v || now - statsMemo.at > 60000) {
    const r = await env.DB.prepare("SELECT COUNT(*) AS total, SUM(CASE WHEN json_extract(v.data, '$.app') = 1 THEN 1 ELSE 0 END) AS app,"
      + " SUM(CASE WHEN v.t > ? THEN 1 ELSE 0 END) AS today, SUM(CASE WHEN v.t > ? THEN 1 ELSE 0 END) AS week,"
      + " SUM(CASE WHEN u.t IS NOT NULL AND v.t - u.t > ? THEN 1 ELSE 0 END) AS regular,"
      + " SUM(CASE WHEN u.t IS NOT NULL AND v.t - u.t > ? AND v.t > ? THEN 1 ELSE 0 END) AS regular7"
      + " FROM docs v LEFT JOIN users u ON u.uid = v.id WHERE v.col = 'visitors'").bind(now - DAY, now - 7 * DAY, DAY, DAY, now - 7 * DAY).first();
    statsMemo = { at: now, v: { total: r.total || 0, app: r.app || 0, today: r.today || 0, week: r.week || 0, regular: r.regular || 0, regular7: r.regular7 || 0 } };
  }
  const online = await hub(env).fetch("https://hub/online").then(x => x.text()).catch(() => "0");
  return Object.assign({}, statsMemo.v, { online: Math.max(1, +online || 0) });
}

export default {
  async fetch(req, env, ctx) {
    const u = new URL(req.url), p = u.pathname;
    if (req.method === "OPTIONS") return new Response(null, { headers: cors() });
    try {
      if (p === "/" || p === "/health") return json({ ok: true, app: "sfc", t: Date.now() });
      if (p.startsWith("/img/") && req.method === "GET") {
        const row = await env.DB.prepare("SELECT mime, b64 FROM imgs WHERE k = ?").bind(p.slice(5)).first();
        if (!row) return new Response("not found", { status: 404, headers: cors() });
        return new Response(Uint8Array.from(atob(row.b64), c => c.charCodeAt(0)), { headers: cors({ "content-type": row.mime, "cache-control": "public, max-age=31536000, immutable" }) });
      }
      if (p === "/ws") {
        if (req.headers.get("upgrade") !== "websocket") return new Response("expected websocket", { status: 426 });
        return hub(env).fetch(new Request("https://hub/ws?uid=" + encodeURIComponent(u.searchParams.get("uid") || ""), req));
      }
      if (p === "/stats") return new Response(JSON.stringify(await stats(env)), { headers: cors({ "content-type": "application/json", "cache-control": "no-store" }) });
      if (p === "/vapid") return json({ key: env.VAPID_JWK ? vapidPublic(env) : "" });
      if (req.method !== "POST") return json({ error: "method" }, 405);
      const b = await req.json().catch(() => ({}));
      if (p === "/reg") return json(await register(env));
      if (p === "/admin/import") {
        if (!env.ADMIN_CODE || req.headers.get("x-admin") !== env.ADMIN_CODE) deny("admin");
        return json(await importFirebase(env, b));
      }
      const me = await who(req, env);
      const origin = u.origin;
      if (p === "/q") return json({ docs: await query(env, me, b, origin) });
      if (p === "/get") return json({ doc: await getOne(env, me, b.col, b.id, origin) });
      /* admin: unlock "ฝากร้าน" for a phone, by the 8-letter code the shop owner sends with their PromptPay slip */
      if (p === "/admin/sub") {
        if (!me || !me.admin) deny("admin");
        const code = String(b.code || "").trim(), days = Math.round(+b.days);
        if (!/^[A-Za-z0-9]{8}$/.test(code) || !isFinite(days) || days < 0 || days > 800) throw new Bad("invalid-argument", "code");
        const r = await env.DB.prepare("SELECT uid FROM users WHERE substr(uid, 1, 8) = ?").bind(code).all();
        if (r.results.length !== 1) throw new Bad("not-found", "code");
        const uid = r.results[0].uid, now = Date.now();
        const old = await env.DB.prepare("SELECT data FROM docs WHERE col = 'subs' AND id = ?").bind(uid).first();
        const was = old ? JSON.parse(old.data).until || 0 : 0, until = days ? Math.max(now, was) + days * 86400000 : now;
        await env.DB.prepare("INSERT OR REPLACE INTO docs (col, id, uid, t, data) VALUES ('subs', ?, ?, ?, ?)").bind(uid, uid, now, JSON.stringify({ until, code })).run();
        ctx.waitUntil(hub(env).fetch("https://hub/notify", { method: "POST", body: JSON.stringify({ changed: ["shops"] }) }).catch(() => {}));
        return json({ until, code });
      }
      /* clicks on shop links: one row per link and device, so the admin sees how many people, not only taps */
      if (p === "/hit") {
        if (!me) return json({ ok: false });
        const k = String(b.k || "");
        if (!/^(item|shop):[A-Za-z0-9_-]{1,40}(:[a-z]{2,8})?$/.test(k)) throw new Bad("invalid-argument", "k");
        const now = Date.now();
        await env.DB.prepare("INSERT INTO hits (k, uid, n, t, t0) VALUES (?, ?, 1, ?, ?) ON CONFLICT (k, uid) DO UPDATE SET n = n + 1, t = excluded.t").bind(k, me.uid, now, now).run();
        return json({ ok: true });
      }
      if (p === "/admin/hits") {
        if (!me || !me.admin) deny("admin");
        const wk = Date.now() - 7 * DAY;
        const r = await env.DB.prepare("SELECT k, COUNT(*) AS people, SUM(n) AS taps, SUM(CASE WHEN t > ? THEN 1 ELSE 0 END) AS week FROM hits WHERE uid NOT IN (SELECT id FROM docs WHERE col = 'admins') GROUP BY k").bind(wk).all();
        return json({ hits: r.results });
      }
      if (p === "/count") {
        if (b.col !== "visitors") deny("count");
        const r = await env.DB.prepare("SELECT COUNT(*) AS n FROM docs WHERE col = 'visitors'").first();
        return json({ count: r.n });
      }
      if (!me) throw new Bad("unauthenticated", "device");
      if (p === "/w") {
        const r = await write(env, me, b.ops, origin);
        ctx.waitUntil(hub(env).fetch("https://hub/notify", { method: "POST", body: JSON.stringify(r) }).catch(() => {}));
        return json({ ids: r.ids });
      }
      if (p === "/hello") {
        const d = { app: b.app === true ? 1 : 0, os: String(b.os || "").slice(0, 12) };
        await env.DB.prepare("INSERT OR REPLACE INTO docs (col, id, uid, t, data) VALUES ('visitors', ?, ?, ?, ?)").bind(me.uid, me.uid, Date.now(), JSON.stringify(d)).run();
        return json(await stats(env));
      }
      if (p === "/push/sub") {
        const s = b.sub || {};
        if (!/^https:\/\//.test(s.endpoint || "") || !s.keys || !s.keys.p256dh || !s.keys.auth || s.endpoint.length > 1000) throw new Bad("invalid-argument", "sub");
        await env.DB.prepare("INSERT OR REPLACE INTO subs (endpoint, uid, p256dh, auth, posts, t) VALUES (?, ?, ?, ?, ?, ?)")
          .bind(s.endpoint, me.uid, s.keys.p256dh, s.keys.auth, b.posts === false ? 0 : 1, Date.now()).run();
        return json({ ok: true });
      }
      if (p === "/push/unsub") {
        await env.DB.prepare("DELETE FROM subs WHERE endpoint = ? AND uid = ?").bind(String(b.endpoint || ""), me.uid).run();
        return json({ ok: true });
      }
      return json({ error: "not found" }, 404);
    } catch (e) {
      const code = e instanceof Bad ? e.code : "internal";
      if (!(e instanceof Bad)) console.log("error", p, e && e.stack);
      return json({ error: code, msg: e instanceof Bad ? e.message : "" }, code === "permission-denied" ? 403 : code === "unauthenticated" ? 401 : code === "internal" ? 500 : 400);
    }
  },
  async scheduled(ev, env, ctx) { ctx.waitUntil(clean(env)); },
};
