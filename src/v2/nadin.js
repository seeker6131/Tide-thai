/* ================= ตำราหน้าดิน: bottom fishing in the Gulf of Thailand (v2.17) =================
   Running sinker (sand) vs bottom rig with droppers (rock). Animated SVG drawn here, no picture files.
   A rig picker, a sinker-weight helper that reads today's tide, step-by-step rigging. */
const ndShop = t => '<button class="btn full ajshop" onclick="shGo(\'หน้าดิน\')">🛒 ' + (t || "ดูอุปกรณ์หน้าดินในร้านค้า") + "</button>";

/* ---------- pictures ---------- */
const ND_SEA = '<defs><linearGradient id="ndw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2B7BB9"/><stop offset="1" stop-color="#0E3F66"/></linearGradient></defs>'
  + '<rect width="320" height="210" fill="url(#ndw)"/>'
  + '<g fill="#fff" opacity=".25"><circle cx="40" cy="40" r="2"><animate attributeName="cy" values="60;10" dur="5s" repeatCount="indefinite"/></circle>'
  + '<circle cx="270" cy="90" r="1.6"><animate attributeName="cy" values="110;20" dur="6s" repeatCount="indefinite"/></circle>'
  + '<circle cx="200" cy="50" r="1.3"><animate attributeName="cy" values="80;0" dur="7s" repeatCount="indefinite"/></circle></g>'
  + '<g stroke="#9FD3FF" stroke-width="1.5" fill="none" opacity=".55" stroke-dasharray="6 5"><path d="M10 30h50"><animate attributeName="stroke-dashoffset" values="22;0" dur="1.2s" repeatCount="indefinite"/></path>'
  + '<path d="M230 70h60"><animate attributeName="stroke-dashoffset" values="22;0" dur="1.2s" repeatCount="indefinite"/></path></g>';
const ndFish = (c, s) => '<g transform="scale(' + (s || 1) + ')"><path d="M0 0c8-9 24-9 32 0c-8 9-24 9-32 0z" fill="' + c + '"/><path d="M32 0l10-8v16z" fill="' + c + '"/><circle cx="7" cy="-2" r="2" fill="#fff"/><circle cx="7" cy="-2" r="1" fill="#123"/></g>';
const ndBait = '<path d="M0 0c4-4 12-4 16 0c-4 4-12 4-16 0z" fill="#FFB38A"/><path d="M-2 -6v8a4 4 0 0 0 6 2" stroke="#ddd" stroke-width="1.6" fill="none"/>';

/* running sinker: the fish takes the bait and swims off; the line slides through the sinker, which stays put */
function ndSvgRun() {
  return '<svg class="ndsvg" viewBox="0 0 320 210" role="img" aria-label="ตะกั่ววิ่ง ปลาลากเหยื่อ สายไหลผ่านตะกั่ว">' + ND_SEA
    + '<path d="M0 178c40-6 80 4 120-2s90 6 130 0s50 2 70 0v34H0z" fill="#C9A36A"/><path d="M0 190c60-4 120 4 180 0s100 4 140 0v20H0z" fill="#B48C55"/>'
    + '<path d="M30 0L112 166" stroke="#fff" stroke-width="2"/>'
    + '<path d="M30 0L112 166" stroke="#FFE066" stroke-width="2.4" stroke-dasharray="4 10" opacity="0"><animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;.38;.42;.85;.9;1" dur="5s" repeatCount="indefinite"/>'
    + '<animate attributeName="stroke-dashoffset" values="0;-56" dur=".6s" repeatCount="indefinite"/></path>'
    + '<ellipse cx="116" cy="170" rx="17" ry="9" fill="#8A97A6" stroke="#5C6B7A" stroke-width="2"/><path d="M103 170h26" stroke="#3E4C5A" stroke-dasharray="3 2"/>'
    + '<g><circle cx="138" cy="170" r="3.2" fill="#E5484D"/><rect x="142" y="167" width="10" height="6" rx="2" fill="#D4A017"/>'
    + '<line x1="152" y1="170" x2="232" y2="168" stroke="#fff" stroke-width="1.6"><animate attributeName="x2" values="232;232;300;300;232" keyTimes="0;.4;.8;.9;1" dur="5s" repeatCount="indefinite"/>'
    + '<animate attributeName="y2" values="168;168;150;150;168" keyTimes="0;.4;.8;.9;1" dur="5s" repeatCount="indefinite"/></line>'
    + "</g>"
    + '<g><g transform="translate(232 168)">' + ndBait + '</g><animateTransform attributeName="transform" type="translate" values="0 0;0 0;68 -18;68 -18;0 0" keyTimes="0;.4;.8;.9;1" dur="5s" repeatCount="indefinite"/>'
    + '<animate attributeName="opacity" values="1;1;0;0;1;1" keyTimes="0;.4;.41;.88;.92;1" dur="5s" repeatCount="indefinite"/></g>'
    /* fish 1 swims in from the right, head first, to the bait; fish 2 (the same fish, turned) runs off with it in its mouth */
    + '<g><g transform="translate(250 168)">' + ndFish("#F08AA0", 1) + '</g>'
    + '<animateTransform attributeName="transform" type="translate" values="80 -40;80 -40;0 0;0 0" keyTimes="0;.05;.38;1" dur="5s" repeatCount="indefinite"/>'
    + '<animate attributeName="opacity" values="0;1;1;0;0" keyTimes="0;.08;.4;.41;1" dur="5s" repeatCount="indefinite"/></g>'
    + '<g opacity="0"><g transform="translate(262 168) scale(-1 1)">' + ndFish("#F08AA0", 1) + '</g>'
    + '<animateTransform attributeName="transform" type="translate" values="0 0;0 0;68 -18;68 -18;0 0" keyTimes="0;.4;.8;.9;1" dur="5s" repeatCount="indefinite"/>'
    + '<animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;.4;.41;.86;.9;1" dur="5s" repeatCount="indefinite"/></g>'
    + '<text x="116" y="203" class="ndlb" text-anchor="middle">ตะกั่วอยู่กับที่</text><text x="230" y="203" class="ndlb" text-anchor="middle">สายหน้า 1–1.5 ม.</text>'
    + '<g opacity="0"><rect x="150" y="14" width="162" height="26" rx="13" fill="#0B2A44" stroke="#FFE066"/><text x="231" y="32" class="ndcap" text-anchor="middle">ปลาลาก สายไหลผ่านตะกั่ว</text>'
    + '<animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;.4;.45;.88;.92;1" dur="5s" repeatCount="indefinite"/></g>'
    + "</svg>";
}
/* bottom rig: the sinker sits between rocks, the baits hang above them and sway in the current */
function ndSvgBot() {
  const drop = (y, d, c) => '<g><path d="M160 ' + y + 'q30 4 62 2" stroke="#fff" stroke-width="1.5" fill="none"/><circle cx="160" cy="' + y + '" r="3" fill="#FFD43B"/>'
    + '<g transform="translate(224 ' + (y + 2) + ')">' + ndBait.replace("#FFB38A", c) + "</g>"
    + '<animateTransform attributeName="transform" type="rotate" values="-5 160 ' + y + ';5 160 ' + y + ';-5 160 ' + y + '" dur="' + d + 's" repeatCount="indefinite"/></g>';
  return '<svg class="ndsvg" viewBox="0 0 320 210" role="img" aria-label="ตะกั่วล่าง เหยื่อลอยเหนือกองหิน">' + ND_SEA
    + '<path d="M0 210V176l22-20 18 14 20-26 22 22 26-16 14 14 20-2 18 8 22-24 20 20 18-14 22 22 24-18 20 16 34-10v54z" fill="#6E6258"/>'
    + '<path d="M0 210v-18l40-8 40 10 50-6 60 8 50-10 80 6v18z" fill="#5A4F47"/>'
    + '<path d="M60 148v-14M66 150v-10M250 152v-16M256 150v-9" stroke="#3FB37F" stroke-width="3" stroke-linecap="round"/>'
    + '<path d="M0 134H320" stroke="#7CF2B0" stroke-width="1.5" stroke-dasharray="6 5"/><text x="314" y="128" class="ndlb g" text-anchor="end">▲ โซนปลอดภัย เหนือกองหิน</text>'
    + '<path d="M160 0V150" stroke="#fff" stroke-width="2"/><path d="M160 150V160" stroke="#FFB020" stroke-width="1.2" stroke-dasharray="2 2"/>'
    + drop(64, 3.2, "#FFB38A") + drop(104, 2.6, "#F6E3F0")
    + '<path d="M152 160h16l5 18h-26z" fill="#8A97A6" stroke="#5C6B7A" stroke-width="2"/><circle cx="160" cy="159" r="3" fill="none" stroke="#D4A017" stroke-width="2"/>'
    + '<g><g transform="translate(290 86) scale(-1 1)">' + ndFish("#F2994A", .9) + '</g><animateTransform attributeName="transform" type="translate" values="40 10;-34 18;-34 18;40 10" keyTimes="0;.45;.6;1" dur="6s" repeatCount="indefinite"/></g>'
    + '<text x="146" y="172" class="ndlb o" text-anchor="end">สายตะกั่วเส้นเล็ก →</text><text x="146" y="184" class="ndlb o" text-anchor="end">ติดหินขาดแค่ตะกั่ว</text>'
    + "</svg>";
}
/* the parts of a running rig, left to right */
function ndSvgParts() {
  const lab = (x, t, y) => '<text x="' + x + '" y="' + (y || 74) + '" class="ndlb d" text-anchor="middle">' + t + "</text>";
  return '<svg class="ndsvg lite" viewBox="0 0 320 90" role="img" aria-label="ส่วนประกอบชุดตะกั่ววิ่ง"><rect width="320" height="90" rx="14" fill="#F1F7FC"/>'
    + '<path d="M8 40H120" stroke="#334" stroke-width="1.6"/><ellipse cx="62" cy="40" rx="18" ry="9" fill="#8A97A6" stroke="#5C6B7A" stroke-width="2"/>'
    + '<circle cx="92" cy="40" r="4" fill="#E5484D"/><rect x="100" y="36" width="16" height="8" rx="3" fill="#D4A017"/>'
    + '<path d="M116 40H262" stroke="#7AA7C7" stroke-width="1.6"/><path d="M264 30v14a7 7 0 0 0 12 2" stroke="#556" stroke-width="2.2" fill="none"/>'
    + lab(22, "สายหลัก") + lab(62, "ตะกั่วไข่") + lab(92, "ลูกปัด", 24) + lab(108, "ลูกหมุน") + lab(190, "สายหน้า 1–1.5 ม.") + lab(270, "ตาเบ็ด")
    + "</svg>";
}

/* ---------- helpers: which rig, how heavy ---------- */
function ndPick(g) {
  g = g || store.get("ndGround", "");
  if (g) store.set("ndGround", g);
  const opt = (k, t) => '<button class="' + (g === k ? "on" : "") + '" onclick="ndPick(\'' + k + '\')">' + t + "</button>";
  const ans = { sand: ["ตะกั่ววิ่ง", "พื้นทราย โคลน ไม่ค่อยติดหมาย ใช้ตะกั่ววิ่งให้ปลาลากเหยื่อได้โดยไม่รู้สึกถึงน้ำหนัก กินลึก ตัวใหญ่ไม่ค่อยหลุด", ndSvgRun],
    rock: ["ตะกั่วล่าง (สายโสก)", "หมายหิน ซั้ง กองปะการัง ตะกั่ววิ่งลากไปติดซอกหินง่าย ใช้ตะกั่วล่างให้เหยื่อลอยเหนือหิน ผูกตะกั่วด้วยสายเส้นเล็กกว่า ติดก็เสียแค่ตะกั่ว", ndSvgBot],
    mix: ["เริ่มด้วยตะกั่วล่าง", "ยังไม่รู้พื้น ใช้ตะกั่วล่างก่อน ปลอดภัยกว่า ปล่อยถึงพื้นแล้วสังเกต ถ้าลากแล้วรู้สึกนุ่มลื่นคือทราย ถ้าสะดุดกึกๆ คือหิน แล้วค่อยเปลี่ยนชุด", ndSvgBot] }[g];
  openSheet('<h2>ใช้ชุดไหนดี 🎣</h2><p class="sqlbl">พื้นใต้น้ำที่หมายเป็นแบบไหน</p><div class="sqseg wrap">'
    + opt("sand", "ทราย / โคลน") + opt("rock", "หิน ซั้ง ปะการัง") + opt("mix", "ไม่รู้ / ปนกัน") + "</div>"
    + (ans ? '<div class="ajres"><small>แนะนำ</small><b style="font-size:26px">' + ans[0] + "</b></div>" + ans[2]() + '<p class="sqp">' + ans[1] + "</p>"
      + '<button class="btn main full" onclick="ndLead()">⚖️ ต่อไป: ตะกั่วหนักเท่าไร</button>' : '<p class="muted">เลือกพื้นด้านบน แอปจะบอกว่าใช้ชุดไหน</p>'));
}
/* sinker weight in grams (worked out in 15 g steps, the size sinkers are sold in), from depth, current and whether the boat drifts; today's tide sets the default current */
function ndLead(dep, cur, boat) {
  const t = tideAt(station.id, new Date());
  const auto = t ? (t.range === "น้ำเกิด" ? "fast" : t.range === "น้ำตาย" ? "still" : "slow") : "slow";
  dep = dep || store.get("ndDep", "mid"); cur = cur || store.get("ndCur", auto); boat = boat || store.get("ndBoat", "anchor");
  store.set("ndDep", dep); store.set("ndCur", cur); store.set("ndBoat", boat);
  const base = { shallow: 2, mid: 4, deep: 7, vdeep: 11 }[dep] * { still: 1, slow: 1.4, fast: 2 }[cur] * (boat === "drift" ? 1.3 : 1);
  const lo = Math.min(30, Math.max(1, Math.round(base))), hi = Math.min(40, Math.round(base * 1.5));
  const seg = (k, v, opts) => '<div class="sqseg wrap">' + opts.map(o => '<button class="' + (o[0] === v ? "on" : "") + '" onclick="ndLead(' + ["dep", "cur", "boat"].map(n => n === k ? "'" + o[0] + "'" : "'" + { dep, cur, boat }[n] + "'").join(",") + ')">' + o[1] + "</button>").join("") + "</div>";
  openSheet('<h2>ตะกั่วหนักเท่าไร ⚖️</h2><p class="muted small">ใช้เบาที่สุดที่ยังรู้สึกว่าตะกั่วถึงพื้นและสายไม่กินมุมมาก ถ้าสายเฉียงไปไกลให้เพิ่มน้ำหนัก</p>'
    + (t ? '<div class="note blue">🌊 ตอนนี้สถานี' + esc(stName(station)) + " " + t.dir + " " + t.range + (cur === auto ? " แอปเลือกระดับน้ำไหลให้แล้ว" : "") + "</div>" : "")
    + '<p class="sqlbl">น้ำลึก</p>' + seg("dep", dep, [["shallow", "ไม่ถึง 10 ม."], ["mid", "10–20 ม."], ["deep", "20–40 ม."], ["vdeep", "ลึกกว่า 40 ม."]])
    + '<p class="sqlbl">น้ำไหล</p>' + seg("cur", cur, [["still", "นิ่ง / น้ำตาย"], ["slow", "ไหลปานกลาง"], ["fast", "ไหลแรง / น้ำเกิด"]])
    + '<p class="sqlbl">เรือ</p>' + seg("boat", boat, [["anchor", "ทอดสมอ / ตกฝั่ง"], ["drift", "ลอยลำ (ปล่อยไหล)"]])
    + '<div class="ajres"><small>ลองตะกั่วหนัก</small><b>' + lo * 15 + "–" + hi * 15 + ' กรัม</b></div>'
    + '<p class="muted small">ตัวเลขเป็นค่าเริ่มต้นคร่าวๆ แต่ละหมายไม่เหมือนกัน พกตะกั่วหลายขนาดไปเปลี่ยนหน้างาน</p>'
    + '<button class="btn full" onclick="ajFlow()">🌊 ดูช่วงน้ำไหลวันนี้</button>' + ndShop("ดูตะกั่วในร้านค้า"));
}

/* ---------- lessons ---------- */
const ND_FISH = [
  ["🐟", "ปลาทรายแดง", "ตัวหลักของหน้าดินอ่าวไทย อยู่พื้นทรายปนโคลน กินกุ้ง หมึกหั่น ตอดเร็ว ใช้ตาเบ็ดเล็ก"],
  ["🐠", "ปลาเก๋า", "อยู่ซอกหิน ซั้ง กองปะการัง งับแล้วมุดเข้าหิน ต้องรีบยกให้พ้นพื้น ใช้ตะกั่วล่าง"],
  ["🐡", "ปลากะพงแดง / ปลาอีคุด", "ตามกองหินและซากเรือ กินเหยื่อเป็นดี ชอบน้ำเริ่มไหล"],
  ["🐟", "ปลาสร้อยนกเขา / ปลาจวด", "พื้นทราย โคลน แถวน้ำตื้นถึงกลาง กินกุ้งตายกับเหยื่อหั่น"],
  ["🐠", "ปลากดทะเล / ปลาเห็ดโคน", "หน้าดินทรายโคลน กินเหยื่อมีกลิ่น ปลากดมีเงี่ยง จับระวังมือ"],
];
const ND_LESSONS = [
  ["run", "แบบที่ 1 · ตะกั่ววิ่ง (พื้นทราย โคลน)", () => ndSvgRun()
    + '<ul class="sqp"><li><b>สายหลักร้อยทะลุรูตะกั่ว</b> ตะกั่ววิ่งขึ้นลงบนสายได้อิสระ กั้นด้วยลูกปัดกับลูกหมุน แล้วต่อสายหน้า <b>1–1.5 เมตร</b></li>'
    + '<li>ปลางับเหยื่อแล้วลากไป <b>สายไหลผ่านรูตะกั่ว</b> ปลาไม่รู้สึกถึงน้ำหนักตะกั่ว ไม่คายเหยื่อ กินลึกขึ้น</li>'
    + '<li>เหมาะกับ<b>พื้นทราย โคลน พื้นเรียบ</b> และปลาที่กินระวังตัว เช่น ทรายแดง สร้อยนกเขา ปลาตัวใหญ่ที่ชอบลากเหยื่อ</li>'
    + '<li><b>ข้อเสีย:</b> ใส่ได้ตาเดียว และบนหมายหินตะกั่วกับสายหน้าจะลากไปติดซอกหินง่าย</li></ul>' + ndSvgParts()],
  ["bot", "แบบที่ 2 · ตะกั่วล่าง สายโสก (หมายหิน ซั้ง)", () => ndSvgBot()
    + '<ul class="sqp"><li><b>ตะกั่วอยู่ปลายสุดของสาย</b> ตาเบ็ดแยกออกเป็นแขนด้านบน 1–3 ตา เรียกว่าสายโสก</li>'
    + '<li>ตะกั่วนั่งพื้น <b>เหยื่อลอยเหนือกองหิน</b> อยู่ในโซนที่ปลากินแต่ไม่ติดหมาย</li>'
    + '<li>ปลากินแล้วรู้สึกที่ปลายคันทันที เพราะสายตึงตรงจากคันถึงตะกั่ว <b>วัดได้เร็ว</b> ดึงปลาเก๋าออกจากหินได้ทัน</li>'
    + '<li><b>เคล็ดลับ:</b> ผูกตะกั่วด้วย<b>สายเส้นเล็กกว่าสายหลัก</b> (สายหลัก 40 ปอนด์ ใช้สายตะกั่ว 20–25 ปอนด์) ถ้าตะกั่วติดหิน ดึงแล้วขาดแค่ตะกั่ว ไม่เสียทั้งชุด</li></ul>'],
  ["cmp", "เทียบกัน ใช้แบบไหนดี", () => '<table class="sqt"><tr><th></th><th>ตะกั่ววิ่ง</th><th>ตะกั่วล่าง</th></tr>'
    + '<tr><td>พื้น</td><td>ทราย โคลน เรียบ</td><td>หิน ซั้ง ปะการัง ซากเรือ</td></tr><tr><td>ตาเบ็ด</td><td>1 ตา</td><td>1–3 ตา</td></tr>'
    + '<tr><td>ปลารู้สึก</td><td>แทบไม่รู้สึกน้ำหนัก กินลึก</td><td>รู้สึกบ้าง แต่คนตกรู้ไวกว่า</td></tr><tr><td>ติดหมาย</td><td>ติดง่ายบนหิน</td><td>ติดน้อย ติดก็เสียแค่ตะกั่ว</td></tr>'
    + '<tr><td>วัดเบ็ด</td><td>ปล่อยปลาลากสักพักแล้วค่อยวัด</td><td>ตอดแรงแล้ววัดทันที</td></tr></table>'
    + '<button class="btn main full" onclick="ndPick()">🎣 ให้แอปช่วยเลือกชุด</button>'],
  ["tie", "ผูกชุดทีละขั้น", () => '<h4 class="sqh">ตะกั่ววิ่ง</h4>' + ndSvgParts()
    + '<ol class="sqp"><li>ร้อยสายหลักผ่าน<b>ตะกั่วไข่</b> (ตะกั่วมีรูตรงกลาง)</li><li>ร้อย<b>ลูกปัดยาง</b> 1 เม็ด กันตะกั่วกระแทกปมจนปมขาด</li>'
    + '<li>ผูกสายหลักเข้ากับ<b>ลูกหมุน</b> (เงื่อนปาโลมาร์ หรือคลินช์)</li><li>ตัด<b>สายหน้า 1–1.5 ม.</b> ผูกปลายหนึ่งกับลูกหมุน อีกปลายผูกตาเบ็ด</li>'
    + '<li>ลองดึงตะกั่วเลื่อนขึ้นลง ต้องลื่น ไม่ติดลูกปัด</li></ol>'
    + '<h4 class="sqh">ตะกั่วล่าง (สายโสก)</h4><ol class="sqp"><li>ผูก<b>ห่วงแขนเบ็ด</b> (ดรอปเปอร์ลูป) บนสาย ห่างกันราว 40–50 ซม. หรือใช้ลูกหมุนสามทาง</li>'
    + '<li>แขนเบ็ดยาว <b>20–30 ซม.</b> สั้นกว่าระยะห่างระหว่างแขน จะได้ไม่พันกัน</li><li>ปลายล่างสุดต่อ<b>สายตะกั่วเส้นเล็ก</b> ยาว 20–40 ซม. ผูกตะกั่ว</li>'
    + '<li>แขนล่างสุดควรอยู่<b>สูงกว่าตะกั่ว</b> พอให้เหยื่อพ้นกองหิน</li></ol>' + ndShop("ดูลูกหมุน ตาเบ็ด ตะกั่วในร้านค้า")],
  ["how", "เหยื่อ จังหวะ และน้ำ", () => '<ul class="sqp"><li><b>เหยื่อ:</b> กุ้งเป็น กุ้งตาย ปลาหมึกหั่นเส้น ปลาหลังเขียวหั่นชิ้น เสียบให้ปลายตาเบ็ดโผล่นิดๆ</li>'
    + '<li><b>ปล่อยถึงพื้นแล้วเก็บสายให้ตึง</b> ยกตะกั่วขึ้นจากพื้นนิดหน่อยแล้ววางใหม่เป็นระยะ ให้เหยื่อขยับเรียกปลา</li>'
    + '<li><b>ช่วงน้ำเริ่มไหล</b> หลังน้ำนิ่ง มีโอกาสปลาหน้าดินกินเหยื่อ ตอนน้ำไหลแรงสุดให้เพิ่มน้ำหนักตะกั่ว</li>'
    + '<li><b>น้ำเกิด</b> น้ำไหลแรง ตะกั่วต้องหนัก · <b>น้ำตาย</b> น้ำนิ่ง ใช้ตะกั่วเบาได้ ปลาบางชนิดกินช้าลง</li>'
    + '<li>ได้เก๋าหรือปลาหิน <b>ยกให้พ้นพื้นทันที</b> อย่าปล่อยให้มุดเข้าซอกหิน</li></ul>'
    + '<div class="btns"><button class="btn main" onclick="ajFlow()">🌊 ช่วงน้ำไหลวันนี้</button><button class="btn" onclick="ndLead()">⚖️ ตะกั่วหนักเท่าไร</button></div>'],
];
function ndOpen() {
  const root = $("nd-root");
  if (!root || root.dataset.done) return;
  root.innerHTML = '<div class="note yellow sqwarn"><b>⚠️ ไกด์สำหรับมือใหม่</b> รวบรวมจากวิธีที่นักตกหน้าดินอ่าวไทยใช้กันทั่วไป ภาพวาดประกอบให้เห็นภาพใต้น้ำ แต่ละหมายไม่เหมือนกัน ลองแล้วปรับให้เข้ากับหมายของตัวเองครับ</div>'
    + '<div class="sqtools ajtools"><button onclick="ndPick()"><span>🎣</span>ใช้ชุด<br>ไหนดี</button><button onclick="ndLead()"><span>⚖️</span>ตะกั่ว<br>หนักเท่าไร</button><button onclick="shGo(\'หน้าดิน\')"><span>🛒</span>อุปกรณ์<br>ในร้านค้า</button></div>'
    + '<div class="card ndvs"><h2>ตะกั่ววิ่ง หรือ ตะกั่วล่างดี?</h2><p class="muted small">หมายทรายกับหมายหิน ใช้ชุดเดียวกันไม่ได้ ดูภาพใต้น้ำด้านล่าง</p>'
    + '<div class="ndpair"><button onclick="ndGo(\'run\')"><b class="b">ตะกั่ววิ่ง</b><small>พื้นทราย โคลน</small></button><button onclick="ndGo(\'bot\')"><b class="o">ตะกั่วล่าง</b><small>หิน ซั้ง ปะการัง</small></button></div></div>'
    + '<details class="card sqles" data-k="fish"><summary>รู้จักปลาหน้าดินอ่าวไทย</summary><div class="sqbody"><div class="ndfish">'
    + ND_FISH.map(f => "<div><span>" + f[0] + "</span><b>" + f[1] + "</b><small>" + f[2] + "</small></div>").join("") + "</div></div></details>"
    + ND_LESSONS.map(l => '<details class="card sqles" id="nd-' + l[0] + '" data-k="' + l[0] + '"><summary>' + l[1] + '</summary><div class="sqbody"></div></details>').join("")
    + '<p class="muted small sqsrc">ภาพทั้งหมดวาดประกอบ ไม่ใช่สินค้ายี่ห้อใดยี่ห้อหนึ่ง น้ำหนักตะกั่วและขนาดสายเป็นค่าที่นิยมใช้ ปรับได้ตามหมาย</p>';
  root.querySelectorAll("details.sqles").forEach(d => {
    if (d.dataset.k === "fish") return;
    const fill = () => { const b = d.querySelector(".sqbody"); if (!b.innerHTML) b.innerHTML = ND_LESSONS.find(l => l[0] === d.dataset.k)[2](); };
    d.addEventListener("toggle", () => { if (d.open) fill(); });
  });
  root.dataset.done = "1";
}
function ndGo(k) { const d = $("nd-" + k); if (!d) return; d.open = true; setTimeout(() => d.scrollIntoView({ behavior: "smooth", block: "start" }), 60); }
