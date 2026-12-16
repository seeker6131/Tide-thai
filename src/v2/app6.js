/* ================= ตำราหมึก: a squid fishing guide for beginners (v2.7) =================
   Drawn as SVG, plus cartoon pictures the owner supplied (sqimg.js); no product photos: those belong to the makers.
   Facts follow common Japanese eging practice as published by Yamashita, Daiwa and Shimano
   and Japanese fishing guides; shown with a "beginner's guide only" note. */

/* ---------- colours of egi cloth and under-tape ---------- */
const SQ_CLOTH = {
  pink: ["ชมพู", "#FF5FA2", "#FF9CC8"], orange: ["ส้ม", "#FF7A1A", "#FFB15C"], brown: ["น้ำตาลกุ้ง", "#9C6A3C", "#C99A62"],
  olive: ["เขียวมะกอก", "#6F8A35", "#A3B866"], purple: ["ม่วง", "#7B4FC4", "#AE8BE8"], white: ["ขาว", "#EEF2F5", "#FFFFFF"],
};
const SQ_TAPE = {
  gold: ["เทปทอง", ["#8C6510", "#F6D365", "#B8860B"]], silver: ["เทปเงิน", ["#7D8B97", "#F2F6FA", "#9FB0BE"]],
  red: ["เทปแดง", ["#7A0F14", "#E8434B", "#9E1A20"]], rainbow: ["เทปรุ้ง (มาร์เบิล)", ["#4FC3F7", "#F48FB1", "#FFF176", "#81C784"]],
  glow: ["เรืองแสง (ไยโค)", ["#B9F6CA", "#E8FFE8", "#9BE7B5"]], uv: ["เคมุระ (UV)", ["#D7C7FF", "#FFFFFF", "#C4B5FD"]],
};
let sqSeq = 0;
/* side view of an egi: lead under the nose on the left, the crown of hooks on the right */
/* a cartoon picture fitted into an svg box, so it also works inside the drawn scenes */
function sqImgSvg(key, vw, vh, w) {
  const m = SQ_IMG[key], iw = Math.min(vw, vh * m[1] / m[2]), ih = iw * m[2] / m[1];
  return '<svg viewBox="0 0 ' + vw + ' ' + vh + '" width="' + w + '" aria-hidden="true"><image href="' + m[0] + '" x="' + ((vw - iw) / 2).toFixed(1)
    + '" y="' + ((vh - ih) / 2).toFixed(1) + '" width="' + iw.toFixed(1) + '" height="' + ih.toFixed(1) + '"/></svg>';
}
function egiSvg(cloth, tape, w) {
  if (typeof SQ_IMG !== "undefined" && SQ_IMG[cloth + "_" + tape]) return sqImgSvg(cloth + "_" + tape, 220, 84, w || 200).replace("<svg ", '<svg class="egi" ');
  const c = SQ_CLOTH[cloth] || SQ_CLOTH.orange, t = SQ_TAPE[tape] || SQ_TAPE.gold, id = "eg" + (++sqSeq);
  const stops = t[1].map((col, i) => '<stop offset="' + Math.round(i * 100 / (t[1].length - 1)) + '%" stop-color="' + col + '"/>').join("");
  return '<svg class="egi" viewBox="0 0 220 84" width="' + (w || 200) + '" aria-hidden="true"><defs>'
    + '<linearGradient id="' + id + 't" x1="0" x2="1">' + stops + '</linearGradient>'
    + '<linearGradient id="' + id + 'c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c[2] + '"/><stop offset="1" stop-color="' + c[1] + '"/></linearGradient>'
    + '<pattern id="' + id + 'p" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="9" height="9" fill="url(#' + id + 'c)"/><rect width="3" height="9" fill="rgba(0,0,0,.10)"/></pattern></defs>'
    /* feather fins on the back */
    + '<path d="M120 26 L132 6 L140 26 Z M135 27 L150 9 L156 28 Z" fill="' + c[1] + '" opacity=".75"/>'
    /* belly tape, seen under the cloth */
    + '<path d="M38 50 Q90 66 168 52 L168 58 Q92 74 40 58 Z" fill="url(#' + id + 't)"/>'
    /* body */
    + '<path d="M22 44 Q26 24 58 22 Q120 18 170 30 Q178 40 170 50 Q120 62 58 58 Q28 58 22 44 Z" fill="url(#' + id + 'p)" stroke="rgba(0,0,0,.25)" stroke-width="1.2"/>'
    + '<path d="M40 52 Q100 60 168 48" stroke="url(#' + id + 't)" stroke-width="5" fill="none" opacity=".9"/>'
    /* head, eye, lead */
    + '<path d="M22 44 Q24 30 44 26 Q40 44 44 58 Q26 56 22 44 Z" fill="rgba(0,0,0,.08)"/>'
    + '<circle cx="36" cy="38" r="7" fill="#fff" stroke="#333" stroke-width="1.2"/><circle cx="35" cy="38" r="3.6" fill="#111"/><circle cx="33.8" cy="36.6" r="1.2" fill="#fff"/>'
    + '<path d="M16 50 Q14 60 26 64 L46 64 Q52 60 48 56 Q30 56 16 50 Z" fill="#8F9AA5" stroke="#5E6A75" stroke-width="1"/>'
    + '<circle cx="12" cy="42" r="3" fill="none" stroke="#666" stroke-width="2"/>'
    /* crown of hooks */
    + '<path d="M170 40 H184" stroke="#777" stroke-width="3"/>'
    + [-16, -8, 0, 8, 16].map(d => '<path d="M184 40 L200 ' + (40 + d) + ' q4 0 3 -4" stroke="#555" stroke-width="1.6" fill="none"/>').join("")
    + [-12, -4, 4, 12].map(d => '<path d="M184 40 L203 ' + (40 + d) + ' q4 0 3 4" stroke="#888" stroke-width="1.4" fill="none"/>').join("")
    + '</svg>';
}
/* the three squids a Thai beginner meets */
function squidSvg(kind, w) {
  const W = w || 120;
  if (typeof SQ_IMG !== "undefined" && ["hom", "kradong", "kluai"].includes(kind) && SQ_IMG[kind]) return sqImgSvg(kind, 160, kind === "kluai" ? 70 : 96, W);
  if (kind === "hom") return '<svg viewBox="0 0 160 70" width="' + W + '" aria-hidden="true"><path d="M20 35 Q60 4 112 18 Q122 35 112 52 Q60 66 20 35 Z" fill="#E9B88F"/>'
    + '<path d="M28 26 Q70 -2 116 16 L112 22 Q70 8 32 30 Z M28 44 Q70 72 116 54 L112 48 Q70 62 32 40 Z" fill="#D9966A" opacity=".9"/>'
    + '<circle cx="104" cy="31" r="4" fill="#233"/><path d="M114 30 Q140 24 156 18 M114 34 Q140 34 158 34 M114 38 Q140 44 156 50 M116 32 Q136 28 150 26 M116 36 Q136 40 150 42" stroke="#D9966A" stroke-width="3" fill="none" stroke-linecap="round"/>'
    + '<g fill="#8E5A3B" opacity=".55"><circle cx="50" cy="30" r="2"/><circle cx="62" cy="38" r="1.6"/><circle cx="74" cy="28" r="2"/><circle cx="86" cy="40" r="1.6"/></g></svg>';
  if (kind === "kradong") return '<svg viewBox="0 0 160 70" width="' + W + '" aria-hidden="true"><path d="M18 35 Q22 10 66 10 Q108 10 112 35 Q108 60 66 60 Q22 60 18 35 Z" fill="#B99A7A"/>'
    + '<path d="M18 35 Q22 6 66 6 Q110 6 114 35 Q110 64 66 64 Q22 64 18 35 Z" fill="none" stroke="#9C7C5C" stroke-width="4" stroke-dasharray="3 3"/>'
    + '<path d="M30 30 Q60 18 96 28 M30 40 Q60 52 96 42" stroke="#7A5B3E" stroke-width="2" fill="none" opacity=".6"/>'
    + '<circle cx="104" cy="32" r="4" fill="#233"/><path d="M112 30 Q132 26 146 24 M112 34 Q132 34 148 34 M112 38 Q132 42 146 46" stroke="#9C7C5C" stroke-width="4" fill="none" stroke-linecap="round"/></svg>';
  return '<svg viewBox="0 0 160 70" width="' + W + '" aria-hidden="true"><path d="M8 35 L30 22 L36 35 L30 48 Z" fill="#E7A9A0"/>'
    + '<path d="M26 35 Q60 22 108 26 Q118 35 108 44 Q60 48 26 35 Z" fill="#F2C6BE"/><circle cx="102" cy="33" r="3.6" fill="#233"/>'
    + '<path d="M110 32 Q136 28 156 26 M110 35 Q136 35 158 35 M110 38 Q136 42 156 44" stroke="#E7A9A0" stroke-width="2.6" fill="none" stroke-linecap="round"/>'
    + '<g fill="#C0675B" opacity=".5"><circle cx="50" cy="33" r="1.4"/><circle cx="64" cy="36" r="1.4"/><circle cx="78" cy="32" r="1.4"/></g></svg>';
}
/* how the egi moves for each method */
function moveSvg(kind) {
  const sea = '<rect width="320" height="150" rx="14" fill="#E3F2FC"/><path d="M0 22 Q20 16 40 22 T80 22 T120 22 T160 22 T200 22 T240 22 T280 22 T320 22" stroke="#7CC6EE" stroke-width="3" fill="none"/>';
  const lbl = (x, y, t, c) => '<text x="' + x + '" y="' + y + '" font-size="11" font-family="IBM Plex Sans Thai,sans-serif" fill="' + (c || "#0B5E97") + '" font-weight="600">' + t + "</text>";
  if (kind === "shore") return '<svg viewBox="0 0 320 150" class="ill" aria-hidden="true">' + sea
    + '<path d="M0 140 Q80 132 160 138 T320 136 V150 H0Z" fill="#E8D3A0"/>'
    + '<path d="M20 26 L52 128 L70 92 L88 128 L106 92 L124 128 L142 92 L160 128" stroke="#FF7A1A" stroke-width="2.4" fill="none" stroke-dasharray="5 4"/>'
    + lbl(4, 46, "1 นับจม") + lbl(56, 86, "2 กระตุก") + lbl(66, 145, "3 ปล่อยจม", "#9C1A20") + lbl(178, 60, "หมึกมักกอดโย") + lbl(178, 74, "ตอนปล่อยจม ⬇")
    + '<g transform="translate(150 108) scale(.32)">' + egiSvg("orange", "gold", 120).replace(/^<svg[^>]*>|<\/svg>$/g, "") + '</g></svg>';
  if (kind === "bottom") return '<svg viewBox="0 0 320 150" class="ill" aria-hidden="true">' + sea
    + '<path d="M0 126 Q60 120 120 126 T240 124 T320 126 V150 H0Z" fill="#D9C08A"/><g fill="#C2A46E"><circle cx="40" cy="134" r="3"/><circle cx="150" cy="138" r="2.4"/><circle cx="260" cy="134" r="3"/></g>'
    + '<path d="M300 30 L280 118 Q240 122 210 120 L200 120 M170 121 Q140 122 120 121 M90 121 Q70 122 50 121" stroke="#FF7A1A" stroke-width="2.4" fill="none" stroke-dasharray="5 4"/>'
    + lbl(150, 106, "หยุด 3-5 วิ") + lbl(60, 106, "หยุด") + lbl(206, 60, "ลากช้าๆ") + lbl(206, 74, "ให้โยแตะพื้นทราย")
    + '<g transform="translate(14 104) scale(.3)">' + egiSvg("brown", "red", 120).replace(/^<svg[^>]*>|<\/svg>$/g, "") + '</g>'
    + '<g transform="translate(220 112) scale(.45)">' + squidSvg("kradong", 120).replace(/^<svg[^>]*>|<\/svg>$/g, "") + '</g></svg>';
  if (kind === "tiprun") return '<svg viewBox="0 0 320 150" class="ill" aria-hidden="true">' + sea
    + '<path d="M0 132 Q80 124 160 130 T320 128 V150 H0Z" fill="#D9C08A"/>'
    + '<path d="M60 22 L80 10 H150 L162 22 Z" fill="#fff" stroke="#0B5E97" stroke-width="2"/><path d="M100 10 V-4" stroke="#0B5E97"/>'
    + '<path d="M150 14 L160 0" stroke="#333" stroke-width="2"/><path d="M160 0 Q200 40 230 120" stroke="#555" stroke-width="1.4" fill="none"/>'
    + '<g transform="translate(196 108) scale(.32)">' + egiSvg("pink", "gold", 120).replace(/^<svg[^>]*>|<\/svg>$/g, "") + '</g>'
    + '<path d="M40 34 H12 M20 28 L12 34 L20 40" stroke="#0B5E97" stroke-width="2" fill="none"/>' + lbl(12, 54, "เรือลอยตามลม")
    + lbl(118, 74, "สายเฉียง ~45°") + lbl(232, 50, "1 จมถึงพื้น") + lbl(232, 64, "2 กระตุก แล้วหยุด") + lbl(232, 78, "3 จ้องปลายคัน") + '</svg>';
  /* night boat under lights */
  return '<svg viewBox="0 0 320 150" class="ill" aria-hidden="true"><rect width="320" height="150" rx="14" fill="#0E2A44"/>'
    + '<path d="M0 26 Q20 20 40 26 T80 26 T120 26 T160 26 T200 26 T240 26 T280 26 T320 26 V150 H0Z" fill="#123B5E"/>'
    + '<path d="M120 26 L60 150 H260 L200 26 Z" fill="rgba(255,236,150,.22)"/>'
    + '<path d="M110 26 L124 16 H196 L210 26 Z" fill="#fff"/><g fill="#FFE77A"><circle cx="140" cy="10" r="5"/><circle cx="160" cy="8" r="5"/><circle cx="180" cy="10" r="5"/></g>'
    + '<path d="M176 18 L182 8" stroke="#ddd" stroke-width="2"/><path d="M182 8 V96" stroke="#ccc" stroke-width="1.2"/><circle cx="182" cy="98" r="3.4" fill="#9AA"/>'
    + '<g transform="translate(172 74) scale(.22)">' + egiSvg("white", "glow", 120).replace(/^<svg[^>]*>|<\/svg>$/g, "") + '</g>'
    + [[58, 112], [70, 80], [262, 102], [250, 70]].map(p => '<g transform="translate(' + p[0] + ' ' + p[1] + ') scale(.32)">' + squidSvg("kluai", 120).replace(/^<svg[^>]*>|<\/svg>$/g, "") + '</g>').join("")
    + lbl(10, 46, "หมึกรออยู่ขอบเงา", "#FFE77A") + lbl(10, 60, "ระหว่างสว่างกับมืด", "#FFE77A") + lbl(200, 130, "ไล่หาระดับน้ำที่หมึกอยู่", "#BFE3FF") + '</svg>';
}
function egiParts() {
  return '<div class="egiparts">' + egiSvg("pink", "gold", 300)
    + '<span style="left:0;top:92%">ตะกั่วหัว<br><small>ทำให้จมหัวลง</small></span><span style="left:12%;top:-2%">ตา</span>'
    + '<span style="left:42%;top:-4%">ผ้า (สีผ้า)</span><span style="left:52%;top:90%">เทปท้อง<br><small>สีพื้นใต้ผ้า</small></span>'
    + '<span style="left:27%;top:90%">ครีบ</span><span style="left:80%;top:84%">ตะขอร่ม<br><small>ไม่มีเงี่ยง</small></span></div>';
}

/* ---------- lessons ---------- */
const SQ_LESSONS = [
  ["know", "รู้จักหมึก 3 แบบที่มือใหม่เจอบ่อย", () => '<div class="sq3">'
    + '<div>' + squidSvg("hom") + '<b>หมึกหอม</b><small>ญี่ปุ่นเรียก “อาโอริ” ครีบกว้างยาวตลอดตัว ชอบแนวหิน หญ้าทะเล ปะการัง ตกได้ทั้งชายฝั่งและบนเรือ ใช้โย 2.5–3.5</small></div>'
    + '<div>' + squidSvg("kradong") + '<b>หมึกกระดอง</b><small>ญี่ปุ่นเรียก “โคอิกะ” ตัวป้อม มีกระดองแข็งข้างใน อยู่ติดพื้นทรายปนโคลน ต้องลากโยเลียพื้น พ่นหมึกเยอะ</small></div>'
    + '<div>' + squidSvg("kluai") + '<b>หมึกกล้วย</b><small>ตัวเรียวยาว ครีบสามเหลี่ยมที่หาง อยู่กันเป็นฝูง ส่วนใหญ่ตกบนเรือกลางคืนใต้ไฟ ใช้โยเล็ก 1.8–2.5 หรือสุตเตะ</small></div></div>'],
  ["egi", "รู้จักโยกุ้ง (เอกิ)", () => egiParts()
    + '<table class="sqt"><tr><th>ขนาด</th><th>น้ำหนักประมาณ</th><th>ใช้เมื่อ</th></tr>'
    + '<tr><td>1.8–2.5</td><td>6–10 ก.</td><td>หมึกตัวเล็ก หมึกกล้วยใต้ไฟ ช่วงหมึกรุ่นเล็ก</td></tr>'
    + '<tr><td>3.0</td><td>14–16 ก.</td><td>ใช้ได้กว้าง หมึกขนาดกลาง น้ำตื้นถึงปานกลาง</td></tr>'
    + '<tr><td><b>3.5</b></td><td><b>19–22 ก.</b></td><td><b>ขนาดมาตรฐาน มือใหม่เริ่มที่ขนาดนี้</b> หมึกหอมตัวใหญ่ น้ำลึกขึ้น</td></tr>'
    + '<tr><td>4.0</td><td>25–28 ก.</td><td>หมึกยักษ์ น้ำลึก ลมแรง</td></tr>'
    + '<tr><td>ทิปรัน</td><td>30–40 ก.</td><td>บนเรือที่ลอยตามลม น้ำลึก 15–30 ม.</td></tr></table>'
    + '<p class="sqp">ตัวเลขเป็นค่าประมาณ แต่ละยี่ห้อ แต่ละรุ่นไม่เท่ากัน ดูที่ซองโยจะบอกน้ำหนักและความเร็วจม</p>'],
  ["sink", "ความเร็วจม เลือกรุ่นให้ถูกกับความลึก", () => '<svg viewBox="0 0 320 150" class="ill" aria-hidden="true"><rect width="320" height="150" rx="14" fill="#E3F2FC"/>'
    + '<text x="14" y="20" font-size="10.5" fill="#5C7186" font-family="IBM Plex Sans Thai,sans-serif">โย 3.5 จมลึก 5 ม. ใช้เวลาประมาณ</text>'
    + [["ซูเปอร์แชลโลว์", "#9AD0F5", 8], ["แชลโลว์", "#5FB3EE", 6], ["เบสิก", "#1C88D6", 3.3], ["ดีป", "#0B4F86", 2]]
      .map((r, i) => '<text x="14" y="' + (46 + i * 28) + '" font-size="12" font-weight="700" fill="#0C2236" font-family="IBM Plex Sans Thai,sans-serif">' + r[0] + '</text>'
        + '<rect x="104" y="' + (35 + i * 28) + '" width="' + (r[2] * 5 * 3.4).toFixed(0) + '" height="14" rx="7" fill="' + r[1] + '"/>'
        + '<text x="' + (110 + r[2] * 5 * 3.4).toFixed(0) + '" y="' + (46 + i * 28) + '" font-size="11.5" fill="#0C2236" font-family="IBM Plex Sans Thai,sans-serif">' + Math.round(r[2] * 5) + ' วิ (~' + r[2] + ' วิ/ม.)</text>').join("")
    + '</svg>'
    + '<ul class="sqp"><li><b>เบสิก</b> ใช้บ่อยสุด น้ำลึกประมาณ 3–10 ม.</li><li><b>แชลโลว์ / ซูเปอร์แชลโลว์</b> จมช้า สำหรับน้ำตื้น หญ้าทะเล หรือตอนหมึกขี้เกียจ อยากให้โยลอยอยู่นานๆ</li>'
    + '<li><b>ดีป</b> จมเร็ว สำหรับน้ำลึก น้ำไหลแรง หรือลมแรง</li>'
    + '<li>วิธีนับ: ความลึก × วินาทีต่อเมตร เช่น น้ำลึก 6 ม. ใช้เบสิก 3.5 วิ/ม. → นับประมาณ 21 วิ ถึงพื้น</li>'
    + '<li>ถ้าสายหย่อนก่อนนับครบ แปลว่าถึงพื้นแล้ว หรือหมึกกอดโยกลางทาง ลองตวัดเบาๆ</li></ul>'
    + '<button class="btn main full" onclick="sqTimer()">⏱️ เปิดตัวนับจมโย</button>'],
  ["color", "สีโย เลือกยังไง", () => '<div class="egirow">'
    + [["olive", "silver", "แดดจ้า น้ำใส"], ["pink", "gold", "เช้ามืด โพล้เพล้"], ["orange", "gold", "ครึ้ม น้ำขุ่นนิดๆ"], ["purple", "rainbow", "คืนเดือนหงาย"], ["brown", "red", "คืนมืด น้ำขุ่น"], ["white", "glow", "คืนมืดมาก น้ำลึก"]]
      .map(r => '<div>' + egiSvg(r[0], r[1], 140) + '<small>' + SQ_CLOTH[r[0]][0] + ' + ' + SQ_TAPE[r[1]][0] + '<br><b>' + r[2] + '</b></small></div>').join("") + '</div>'
    + '<p class="sqp"><b>สีโยมี 2 ชั้น:</b> สีผ้า (ข้างนอก) กับ <b>เทปท้อง</b> (ข้างใต้ผ้า สะท้อนแสงออกมา) โปรญี่ปุ่นบอกว่าเทปท้องสำคัญพอๆ กับสีผ้า</p>'
    + '<table class="sqt"><tr><th>เทปท้อง</th><th>เหมาะกับ</th></tr><tr><td>ทอง</td><td>ใช้ได้ทุกสภาพ แดด เช้า เย็น น้ำขุ่นนิดๆ เริ่มที่สีนี้</td></tr>'
    + '<tr><td>เงิน</td><td>แดดจ้า น้ำใส ดูเป็นปลาเหยื่อ</td></tr><tr><td>แดง</td><td>กลางคืน น้ำลึก น้ำขุ่น ใต้น้ำแดงจะดูเป็นเงาดำชัด</td></tr>'
    + '<tr><td>รุ้ง (มาร์เบิล)</td><td>คืนเดือนหงาย ช่วงแสงน้อย</td></tr><tr><td>เรืองแสง</td><td>คืนมืด น้ำลึกมาก</td></tr><tr><td>เคมุระ (UV)</td><td>ฟ้าครึ้ม เช้ามืด น้ำขุ่น</td></tr></table>'
    + '<ul class="sqp"><li>ตำราญี่ปุ่น: <b>วันสว่าง น้ำใส ใช้สีธรรมชาติ</b> (น้ำตาลกุ้ง เขียวมะกอก) <b>วันมืด น้ำขุ่น ใช้สีสด</b> (ชมพู ส้ม)</li>'
    + '<li>ไม่มีสีไหนดีที่สุด ให้พก 3–4 สีที่ต่างกัน ไม่มีหมึกตอดใน 15–20 นาทีให้เปลี่ยนสี</li></ul>'
    + '<button class="btn main full" onclick="sqColor()">🎨 ให้แอปช่วยเลือกสี</button>'],
  ["shore", "วิชาหมึกหอม ตกจากฝั่ง (เอกิง)", () => moveSvg("shore")
    + '<ol class="sqp"><li><b>โยนไกลๆ</b> แล้วปล่อยสายให้โยจมถึงพื้น นับวินาทีไว้ ครั้งต่อไปจะรู้ความลึก</li>'
    + '<li><b>กระตุกคัน 2–3 ครั้ง</b> (ญี่ปุ่นเรียก “ชะคุริ”) ให้โยกระโดดขึ้นเหมือนกุ้งตกใจ แล้วม้วนเก็บสายที่หย่อน</li>'
    + '<li><b>ปล่อยให้โยจมแบบสายตึงนิดๆ</b> (เทนชั่นฟอล) หมึกมักจะกอดโยตอนนี้</li>'
    + '<li><b>รอ 5–10 วินาที ดูสาย</b> ถ้าสายกระตุก หย่อนลง หรือวิ่งออก ให้ตวัดคันขึ้นแรงๆ ทันที</li>'
    + '<li>ทำวนแบบนี้จนโยกลับมาถึงตัว ค่อยๆ ไล่ไปทีละจุด</li></ol>'
    + '<ul class="sqp"><li><b>ที่ไหน:</b> แนวหิน หญ้าทะเล ท่าเรือ เขื่อนกันคลื่น ตอนกลางคืนตรงที่มีไฟส่องน้ำ</li>'
    + '<li><b>เมื่อไร:</b> เช้ามืดกับโพล้เพล้ (ญี่ปุ่นเรียก “มาซุเมะ”) และคืนเดือนมืด น้ำไหลเบาๆ ดีกว่าน้ำตายสนิท</li>'
    + '<li><b>ได้หมึกแล้ว</b> อย่ากระชากหรือหยุดม้วน ตะขอไม่มีเงี่ยง ต้องตึงสายตลอด ใกล้ตัวค่อยใช้สวิงหรือตะขอเกี่ยว</li></ul>'],
  ["kradong", "วิชาหมึกกระดอง ลากเลียพื้น", () => moveSvg("bottom")
    + '<ol class="sqp"><li>โยนแล้วรอให้โย<b>ถึงพื้น</b>จริงๆ</li><li><b>ลากช้าๆ ให้โยเลียพื้น</b> (ญี่ปุ่นเรียก “ซูรุบิกิ”) ไม่ต้องกระตุกให้ลอยสูงแบบหมึกหอม</li>'
    + '<li><b>หยุด 3–5 วินาที</b> เป็นระยะ หมึกกระดองมักตามมากดโยไว้ตอนหยุด</li>'
    + '<li>ถ้ารู้สึก<b>หนืดๆ หนักๆ</b> เหมือนติดถุงพลาสติก นั่นแหละหมึก ตวัดแล้วม้วนเข้าสม่ำเสมอ</li></ol>'
    + '<ul class="sqp"><li><b>ที่ไหน:</b> พื้นทรายปนโคลน ท่าเรือ ปากอ่าว</li><li><b>โยที่ใช้:</b> เบสิกหรือดีป สีส้ม ชมพู เทปแดงหรือทอง</li>'
    + '<li>⚠️ <b>หมึกกระดองพ่นหมึกเยอะมาก</b> ยกขึ้นแล้วหันหัวหมึกออกจากตัวและเพื่อน</li></ul>'],
  ["boat", "วิชาหมึกบนเรือ", () => '<h4 class="sqh">☀️ ทิปรัน (กลางวัน เรือลอยตามลม)</h4>' + moveSvg("tiprun")
    + '<ol class="sqp"><li>เรือดับเครื่องลอยไปตามลม คนตกอยู่ฝั่งเดียวกัน สายจะเฉียงลงน้ำ</li><li>ใช้โยหนัก 30–40 ก. ปล่อยจนถึงพื้น ความลึกส่วนใหญ่ 15–30 ม.</li>'
    + '<li>กระตุกคัน 3–5 ครั้ง แล้ว<b>หยุดนิ่ง 5–15 วินาที จ้องปลายคัน</b></li><li>ปลายคันถูกดึงลง หรือดีดกลับขึ้นนิดๆ = หมึกกอด ให้ตวัดทันที</li>'
    + '<li>ถ้าสายเฉียงมากจนจับพื้นไม่ได้ ให้เปลี่ยนโยหนักขึ้น</li></ol>'
    + '<h4 class="sqh">🌙 ตกหมึกไฟกลางคืน (หมึกกล้วย หมึกหอม)</h4>' + moveSvg("night")
    + '<ol class="sqp"><li>เรือเปิดไฟล่อ เหยื่อเล็กมารวม หมึกจะ<b>ซุ่มรออยู่ตรงขอบเงา</b> ระหว่างสว่างกับมืด</li>'
    + '<li>คล้ายวิธีญี่ปุ่น “อิกะเมทัล” หรือ “โอโมริกุ”: ใช้ตะกั่วหรือสุตเตะโลหะถ่วง ผูกโยเล็กหรือสุตเตะลอยไว้ด้านบน หย่อนตรงๆ ใต้เรือ</li>'
    + '<li>เริ่มที่พื้นแล้วค่อยๆ ไล่ขึ้น <b>ยกช้าๆ แล้วหยุด</b> หาระดับน้ำที่หมึกอยู่ ได้ตัวที่ระดับไหนให้จำไว้</li>'
    + '<li>สีที่นิยม: แดง เขียว ขาวเรืองแสง</li><li>คืนเดือนมืด ไฟเรือได้ผลดีกว่าคืนเดือนหงาย</li></ol>'],
  ["gear", "อุปกรณ์มือใหม่", () => '<table class="sqt"><tr><td>คัน</td><td>คันเอกิงยาว 8 ฟุต 3 นิ้ว – 8 ฟุต 6 นิ้ว (บนเรือใช้คันทิปรันสั้นกว่า ปลายไว)</td></tr>'
    + '<tr><td>รอก</td><td>สปินนิ่งเบอร์ 2500–3000</td></tr><tr><td>สายหลัก</td><td>PE 0.6–0.8 (ทิปรัน 0.6–1) ยาว 150 ม.</td></tr>'
    + '<tr><td>สายหน้า</td><td>ฟลูออโรคาร์บอน 2–3 เบอร์ญี่ปุ่น (ประมาณ 8–12 ปอนด์) ยาว 1.5–2 ม.</td></tr><tr><td>โย</td><td>3.5 เบสิก 3–4 สี (ทอง ชมพู ส้ม น้ำตาล) เพิ่มดีปกับแชลโลว์ทีหลัง</td></tr>'
    + '<tr><td>อื่นๆ</td><td>สวิงหรือตะขอเกี่ยวหมึก กรรไกรตัดสาย ไฟฉายคาดหัว เสื้อชูชีพ</td></tr></table>'
    + '<button class="btn full ajshop" onclick="shGo(\'หมึก\')">🛒 ดูอุปกรณ์ตกหมึกในร้านค้า</button>'],
  ["tips", "เคล็ดลับและความปลอดภัย", () => '<ul class="sqp"><li>สายตึงเสมอ ตะขอโยไม่มีเงี่ยง สายหย่อนหมึกหลุด</li><li>ตะขอโยต้องคม ทู่แล้วเปลี่ยนตะขอหรือเปลี่ยนตัว</li>'
    + '<li>ล้างโยและรอกด้วยน้ำจืดหลังใช้ เกลือทำให้ตะขอเป็นสนิม</li><li>ตกจากหินหรือเขื่อน: ใส่รองเท้ากันลื่น ระวังคลื่นซัด ไม่ไปคนเดียว</li>'
    + '<li>บนเรือ: ใส่เสื้อชูชีพ เช็คลมคลื่นในแอปก่อนออก</li><li>ปล่อยหมึกตัวเล็กและหมึกมีไข่ ทำตามกฎของพื้นที่</li></ul>'],
];

/* ---------- tonight's score: darkness, gentle current, calm weather ---------- */
function moonAltDeg(date, lat, lon) {
  const r = Math.PI / 180, d = date.getTime() / 86400000 + 2440587.5 - 2451545.0, s = x => Math.sin(x * r);
  const M1 = 134.963 + 13.064993 * d, D = 297.850 + 12.190749 * d, F = 93.272 + 13.229350 * d, g = 357.529 + 0.98560028 * d;
  const L = 218.316 + 13.176396 * d + 6.289 * s(M1) - 1.274 * s(M1 - 2 * D) + 0.658 * s(2 * D) + 0.214 * s(2 * M1) - 0.186 * s(g) - 0.114 * s(2 * F);
  const B = 5.128 * s(F), eps = 23.439 * r, lam = L * r, bet = B * r;
  const ra = Math.atan2(Math.sin(lam) * Math.cos(eps) - Math.tan(bet) * Math.sin(eps), Math.cos(lam));
  const dec = Math.asin(Math.sin(bet) * Math.cos(eps) + Math.cos(bet) * Math.sin(eps) * Math.sin(lam));
  const lst = (280.46061837 + 360.98564736629 * d + lon) * r, ha = lst - ra;
  return Math.asin(Math.sin(lat * r) * Math.sin(dec) + Math.cos(lat * r) * Math.cos(dec) * Math.cos(ha)) / r - 0.95;
}
function sqWxAt(d) {
  if (!wx || !wx.time || distKm(wx, station) > 60) return null;
  const key = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") + "T" + String(d.getHours()).padStart(2, "0") + ":00";
  const i = wx.time.indexOf(key);
  return i < 0 || wx.wind[i] == null ? null : { w: wx.wind[i], g: wx.gust[i], wave: wx.wave ? wx.wave[i] : null, mm: wx.mm ? wx.mm[i] : 0, code: wx.code ? wx.code[i] : 0 };
}
function sqNight(off) {
  const now = new Date(), day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + off - (now.getHours() < 6 ? 1 : 0));
  const next = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
  const s1 = sunTimes(day, station.lat, station.lon).set, s2 = sunTimes(next, station.lat, station.lon).rise;
  const start = new Date(day.getTime() + (s1 + 0.4) * 3600000), end = new Date(next.getTime() + (s2 - 0.4) * 3600000);
  const slots = [];
  let hasWx = false, mx = 0;
  for (let t = start.getTime(); t < end.getTime(); t += 1800000) {
    const d = new Date(t), m = moon(d), alt = moonAltDeg(d, station.lat, station.lon);
    const bright = alt > 0 ? m.lit * Math.pow(Math.min(1, alt / 25), 0.6) : 0, dark = 1 - 0.92 * bright;
    let cur = 0.8, rt = null;
    if (inRange(d)) { rt = Math.abs(rate(dayIndex(d) * 24 + d.getHours() + d.getMinutes() / 60)); cur = rt < 0.03 ? 0.72 : rt <= 0.16 ? 1 : Math.max(0.3, 1 - (rt - 0.16) / 0.3); }
    const w = sqWxAt(d);
    let wf = 1;
    if (w) {
      hasWx = true;
      wf = w.w <= 12 ? 1 : w.w <= 20 ? 0.82 : w.w <= 30 ? 0.45 : 0.15;
      if (w.wave != null && w.wave > 1.2) wf *= 0.55;
      if (w.mm > 2) wf *= 0.75;
      if (w.code >= 95) wf *= 0.2;
    }
    const hrs = (t - start.getTime()) / 3600000, left = (end.getTime() - t) / 3600000;
    const tf = hrs < 4 ? 1 : left < 2 ? 0.95 : 0.86;
    const v = Math.pow(dark, 0.9) * (0.55 + 0.45 * cur) * wf * tf;
    slots.push({ d, v, dark, up: alt > 0, rt, w });
    if (v > mx) mx = v;
  }
  const top = slots.map(s => s.v).sort((a, b) => b - a).slice(0, 6);
  const avg = slots.reduce((a, q) => a + q.v, 0) / Math.max(1, slots.length);
  const score = Math.round(100 * (0.6 * top.reduce((a, b) => a + b, 0) / Math.max(1, top.length) + 0.4 * avg));
  let best = null, run = null;
  slots.forEach((s, i) => {
    if (s.v >= 0.82 * mx) { if (!run) run = { a: i, b: i }; else run.b = i; }
    else if (run) { if (!best || run.b - run.a > best.b - best.a) best = run; run = null; }
  });
  if (run && (!best || run.b - run.a > best.b - best.a)) best = run;
  const m = moon(new Date(day.getTime() + 22 * 3600000));
  return { day, start, end, slots, score, best, m, hasWx };
}
const sqLabel = s => s >= 80 ? ["โอกาสสูง", "#0E9A57", "🦑🦑🦑"] : s >= 62 ? ["มีโอกาส", "#3BA55C", "🦑🦑"] : s >= 45 ? ["โอกาสปานกลาง", "#E0A21B", "🦑"] : ["โอกาสน้อย", "#D2543C", "·"];
const sqHm = d => String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
let sqOff = 0;
function sqScoreHtml() {
  const n = sqNight(sqOff), lb = sqLabel(n.score), mo = n.m;
  const chips = [0, 1, 2, 3, 4, 5, 6].map(o => {
    const k = sqNight(o), l = sqLabel(k.score);
    return '<button class="sqchip' + (o === sqOff ? " on" : "") + '" onclick="sqOff=' + o + ';sqRenderScore()"><small>' + (o === 0 ? "คืนนี้" : k.day.toLocaleDateString("th-TH", { weekday: "short", day: "numeric" })) + '</small><b style="color:' + l[1] + '">' + k.score + "</b></button>";
  }).join("");
  const bar = n.slots.map(s => {
    const l = sqLabel(Math.round(s.v * 100));
    return '<i style="background:' + l[1] + ';opacity:' + (0.35 + 0.65 * s.v).toFixed(2) + '"' + (s.up ? ' class="mu"' : "") + "></i>";
  }).join("");
  const why = [];
  const darkPart = n.slots.filter(s => !s.up).length / n.slots.length;
  why.push("🌙 " + mo.text + " ดวงจันทร์สว่าง " + Math.round(mo.lit * 100) + "% · " + (darkPart > 0.85 ? "มืดเกือบทั้งคืน" : darkPart < 0.15 ? "ดวงจันทร์อยู่บนฟ้าเกือบทั้งคืน" : "มืดประมาณ " + Math.round(darkPart * 100) + "% ของคืน"));
  const rts = n.slots.map(s => s.rt).filter(x => x != null);
  if (rts.length) { const a = rts.reduce((p, q) => p + q, 0) / rts.length * 100; why.push("🌊 น้ำขึ้นลงเฉลี่ย " + Math.round(a) + " ซม./ชม. · " + (a < 3 ? "น้ำนิ่งมาก" : a <= 20 ? "ไหลเบา กำลังดี" : a <= 40 ? "ไหลปานกลาง" : "ไหลแรง ตกยาก")); }
  if (n.hasWx) { const ws = n.slots.map(s => s.w).filter(Boolean), mxw = Math.max(...ws.map(w => w.w)); why.push("🌬️ ลมแรงสุด " + Math.round(mxw) + " กม./ชม." + (ws.some(w => w.code >= 95) ? " · ⚠️ มีพายุฝนฟ้าคะนอง" : "")); }
  else why.push("🌬️ ยังไม่มีพยากรณ์ลมของคืนนี้ เปิดหน้าลมคลื่นเพื่อโหลด (ได้ล่วงหน้า 7 วัน)");
  return '<div class="sqchips">' + chips + '</div><div class="sqscore"><div class="sqring" style="--p:' + n.score + ';--c:' + lb[1] + '"><b>' + n.score + '</b><small>/100</small></div>'
    + '<div><b style="color:' + lb[1] + ';font-size:22px">' + lb[0] + " " + lb[2] + '</b><p class="muted small">' + stName(station) + "</p>"
    + (n.best ? '<p class="sqbest">⏰ ช่วงมีโอกาสได้หมึก ' + sqHm(n.slots[n.best.a].d) + "–" + sqHm(new Date(n.slots[n.best.b].d.getTime() + 1800000)) + " น.</p>" : "") + "</div></div>"
    + '<div class="sqbar">' + bar + '</div><div class="sqbarlbl"><span>' + sqHm(n.start) + ' ตะวันตก</span><span>เส้นขีด = ดวงจันทร์อยู่บนฟ้า</span><span>' + sqHm(n.end) + " ใกล้สว่าง</span></div>"
    + '<ul class="sqwhy">' + why.map(t => "<li>" + t + "</li>").join("") + "</ul>"
    + '<p class="muted small">คะแนนคาดคะเนจากความมืด (ไฟล่อหมึกได้ผลดีคืนเดือนมืด) กระแสน้ำ และลมฝน ไม่ได้บอกว่าหมึกเข้าหรือไม่</p>';
}
function sqRenderScore() { const el = $("sq-score"); if (el) el.innerHTML = sqScoreHtml(); }

/* ---------- squid counter ---------- */
const SQ_KINDS = [["hom", "หมึกหอม"], ["kradong", "หมึกกระดอง"], ["kluai", "หมึกกล้วย"], ["other", "หมึกอื่นๆ"]];
function sqNightKey() { const d = new Date(); if (d.getHours() < 12) d.setDate(d.getDate() - 1); return isoDay(d); }
function sqTally() { const t = store.get("sqTally", null); return t && t.k === sqNightKey() ? t : { k: sqNightKey(), n: {}, log: [] }; }
function sqCounter() {
  const t = sqTally(), tot = Object.values(t.n).reduce((a, b) => a + b, 0);
  openSheet('<h2>นับหมึก 🦑</h2><p class="muted small">คืนที่ ' + new Date(t.k).toLocaleDateString("th-TH", { day: "numeric", month: "short" }) + ' · กดทุกครั้งที่ได้ตัว เก็บไว้ในเครื่อง</p>'
    + '<div class="sqtot"><b id="sq-tot">' + tot + '</b><small>ตัว คืนนี้</small></div><div class="sqcount">'
    + SQ_KINDS.map(k => '<button onclick="sqAdd(\'' + k[0] + '\', this)">' + (k[0] === "other" ? '<span class="sqo">🦑</span>' : squidSvg(k[0], 90)) + '<b>' + k[1] + '</b><em id="sq-n-' + k[0] + '">' + (t.n[k[0]] || 0) + "</em></button>").join("")
    + '</div><div class="row2"><button class="btn" onclick="sqUndo()">↩︎ ลบตัวล่าสุด</button><button class="btn" onclick="sqShare()">แชร์ผลคืนนี้</button></div>'
    + '<button class="lnk" style="margin-top:10px" onclick="sqReset()">เริ่มนับใหม่</button>');
}
function sqSave(t) { store.set("sqTally", t); const h = store.get("sqHist", {}); h[t.k] = t.n; store.set("sqHist", h); }
function sqAdd(k, el) {
  const t = sqTally(); t.n[k] = (t.n[k] || 0) + 1; t.log.push(k); sqSave(t);
  $("sq-n-" + k).textContent = t.n[k]; $("sq-tot").textContent = Object.values(t.n).reduce((a, b) => a + b, 0);
  try { navigator.vibrate && navigator.vibrate(40); } catch (e) {}
  if (el) { const ink = document.createElement("span"); ink.className = "sqink"; el.appendChild(ink); setTimeout(() => ink.remove(), 900); }
}
function sqUndo() { const t = sqTally(), k = t.log.pop(); if (!k) return; t.n[k] = Math.max(0, (t.n[k] || 0) - 1); sqSave(t); sqCounter(); }
function sqReset() { if (!confirm("ล้างจำนวนหมึกคืนนี้?")) return; store.set("sqTally", { k: sqNightKey(), n: {}, log: [] }); sqCounter(); }
function sqShare() {
  const t = sqTally(), tot = Object.values(t.n).reduce((a, b) => a + b, 0), n = sqNight(0);
  const text = "🦑 คืนนี้ได้หมึก " + tot + " ตัว\n" + SQ_KINDS.filter(k => t.n[k[0]]).map(k => "• " + k[1] + " " + t.n[k[0]] + " ตัว").join("\n")
    + "\n🌙 " + n.m.text + " · คะแนนโอกาสตกหมึก " + n.score + "/100\nจากแอป เช็คน้ำ เช็คลม";
  if (navigator.share) navigator.share({ text }).catch(() => {});
  else { try { navigator.clipboard.writeText(text); toast("คัดลอกแล้ว ไปวางในไลน์หรือเฟซได้เลย"); } catch (e) { toast(text); } }
}

/* ---------- sink timer with beeps ---------- */
const SQ_SINK = [["ss", "ซูเปอร์แชลโลว์", 8], ["s", "แชลโลว์", 6], ["b", "เบสิก", 3.3], ["d", "ดีป", 2]];
const sqT = { on: 0, iv: 0, ac: null };
function sqBeep(f, ms) {
  try {
    if (!sqT.ac) sqT.ac = new (window.AudioContext || window.webkitAudioContext)();
    const o = sqT.ac.createOscillator(), g = sqT.ac.createGain();
    o.frequency.value = f; o.connect(g); g.connect(sqT.ac.destination); g.gain.value = 0.15; o.start(); o.stop(sqT.ac.currentTime + ms / 1000);
  } catch (e) {}
}
function sqTimer() {
  const p = store.get("sqSink", { dep: 6, ty: "b", wait: 8 });
  openSheet('<h2>ตัวนับจมโย ⏱️</h2><p class="muted small">ใส่ความลึก เลือกรุ่นโย กดโยนพร้อมกับปล่อยโยลงน้ำ แอปจะนับและส่งเสียงบอก</p>'
    + '<label class="f"><span>ความลึกน้ำ (เมตร)</span><input class="in" id="sq-dep" type="number" inputmode="decimal" min="0.5" max="80" step="0.5" value="' + p.dep + '"></label>'
    + '<div class="sqseg" id="sq-ty">' + SQ_SINK.map(s => '<button data-v="' + s[0] + '" class="' + (s[0] === p.ty ? "on" : "") + '" onclick="sqPick(this)">' + s[1] + "<small>~" + s[2] + " วิ/ม.</small></button>").join("") + "</div>"
    + '<label class="f"><span>ปล่อยจมรอหลังกระตุก (วินาที)</span><input class="in" id="sq-wait" type="number" inputmode="numeric" min="3" max="30" value="' + p.wait + '"></label>'
    + '<div class="sqclock" id="sq-clock"><b id="sq-big">–</b><small id="sq-say">ประมาณ ' + Math.round(p.dep * SQ_SINK.find(s => s[0] === p.ty)[2]) + ' วินาทีถึงพื้น</small></div>'
    + '<button class="btn main full" id="sq-go" onclick="sqGo()">🎣 โยน! เริ่มนับ</button>');
  ["sq-dep", "sq-wait"].forEach(id => $(id).addEventListener("input", sqPrep));
}
function sqPick(b) { document.querySelectorAll("#sq-ty button").forEach(x => x.classList.toggle("on", x === b)); sqPrep(); }
function sqPrep() {
  const dep = Math.max(0.5, +$("sq-dep").value || 6), ty = (document.querySelector("#sq-ty .on") || {}).dataset.v || "b", wait = Math.max(3, +$("sq-wait").value || 8);
  store.set("sqSink", { dep, ty, wait });
  if (!sqT.on) $("sq-say").textContent = "ประมาณ " + Math.round(dep * SQ_SINK.find(s => s[0] === ty)[2]) + " วินาทีถึงพื้น";
  return { dep, ty, wait, sec: Math.round(dep * SQ_SINK.find(s => s[0] === ty)[2]) };
}
function sqStop() { clearInterval(sqT.iv); sqT.on = 0; const g = $("sq-go"); if (g) { g.textContent = "🎣 โยน! เริ่มนับ"; g.onclick = sqGo; } }
function sqGo() {
  const p = sqPrep(); sqStop(); sqT.on = 1; sqBeep(660, 120);
  $("sq-go").textContent = "หยุด"; $("sq-go").onclick = sqStop;
  let left = p.sec, phase = "sink", jerk = 0;
  const tick = () => {
    if (!$("sq-big")) return sqStop();
    if (phase === "sink") {
      $("sq-big").textContent = left; $("sq-say").textContent = "กำลังจม… ดูสายด้วย ถ้าสายหย่อนก่อนอาจถึงพื้นหรือหมึกกอด";
      if (left <= 3 && left > 0) sqBeep(880, 80);
      if (left <= 0) { phase = "jerk"; left = 2; sqBeep(1200, 400); try { navigator.vibrate && navigator.vibrate([200, 80, 200]); } catch (e) {} }
    }
    if (phase === "jerk") { $("sq-big").textContent = "⬆"; $("sq-say").textContent = "ถึงพื้นแล้ว! กระตุก 2–3 ครั้ง"; if (left <= 0) { phase = "fall"; left = p.wait; jerk++; } }
    else if (phase === "fall") {
      $("sq-big").textContent = left; $("sq-say").textContent = "ปล่อยจม ดูสาย… (รอบที่ " + jerk + ")";
      if (left <= 0) { phase = "jerk"; left = 2; sqBeep(1000, 250); try { navigator.vibrate && navigator.vibrate(150); } catch (e) {} }
    }
    left--;
  };
  tick(); sqT.iv = setInterval(tick, 1000);
}

/* ---------- colour helper ---------- */
const SQ_LIGHT = [["sun", "☀️ แดดจ้า"], ["dim", "⛅ ครึ้ม เช้า เย็น"], ["port", "💡 คืนมีไฟส่อง"], ["moon", "🌕 คืนเดือนหงาย"], ["dark", "🌑 คืนมืด"]];
const SQ_WATER = [["clear", "ใส"], ["mid", "ปกติ"], ["murky", "ขุ่น"]];
function sqColorPick(light, water) {
  const T = {
    sun: [["olive", "silver", "แสงเยอะ น้ำเห็นชัด ใช้สีธรรมชาติ เทปเงินวาวเหมือนปลาเหยื่อ"], ["orange", "gold", "สำรอง: ถ้าไม่มีตอด ลองสีสดเทปทอง"]],
    dim: [["pink", "gold", "ช่วงแสงน้อย สีชมพูเห็นง่าย เทปทองใช้ได้ทุกสภาพ"], ["orange", "gold", "สำรอง: สีส้มเห็นชัดตอนฟ้าครึ้ม"]],
    port: [["orange", "gold", "ใต้ไฟ หมึกเห็นโยชัด เทปทองสะท้อนแสงไฟ"], ["pink", "gold", "สำรอง: สลับสีเมื่อหมึกเลิกตอด"]],
    moon: [["purple", "rainbow", "แสงจันทร์ เทปรุ้งสะท้อนแสงนุ่มๆ"], ["pink", "gold", "สำรอง: สีสดกับทอง"]],
    dark: [["brown", "red", "คืนมืด เทปแดงดูเป็นเงาดำตัดกับน้ำ หมึกมองเห็นรูปร่างชัด"], ["white", "glow", "สำรอง: เรืองแสงช่วยในที่มืดมากหรือน้ำลึก"]],
  }[light].map(r => r.slice());
  if (water === "murky") T.forEach(r => { if (r[0] === "olive") { r[0] = "orange"; r[1] = "gold"; r[2] += " · น้ำขุ่นเลยเปลี่ยนเป็นสีส้มเทปทองให้เห็นชัดขึ้น"; } });
  if (water === "clear" && light !== "sun") T[1] = ["olive", "silver", "สำรอง: น้ำใส ลองสีธรรมชาติ หมึกไม่ระแวง"];
  return T;
}
function sqColor(light, water) {
  light = light || store.get("sqLight", "dim"); water = water || store.get("sqWater", "mid");
  store.set("sqLight", light); store.set("sqWater", water);
  const r = sqColorPick(light, water);
  openSheet('<h2>ให้แอปช่วยเลือกสีโย 🎨</h2><p class="muted small">ตามตำราญี่ปุ่นแบบง่าย ใช้เป็นจุดเริ่ม แล้วสลับสีเองหน้างาน</p>'
    + '<p class="sqlbl">ตอนนี้แสงเป็นยังไง</p><div class="sqseg wrap">' + SQ_LIGHT.map(l => '<button class="' + (l[0] === light ? "on" : "") + '" onclick="sqColor(\'' + l[0] + '\',\'' + water + '\')">' + l[1] + "</button>").join("") + "</div>"
    + '<p class="sqlbl">น้ำใสไหม</p><div class="sqseg">' + SQ_WATER.map(l => '<button class="' + (l[0] === water ? "on" : "") + '" onclick="sqColor(\'' + light + '\',\'' + l[0] + '\')">' + l[1] + "</button>").join("") + "</div>"
    + r.map((x, i) => '<div class="sqpick' + (i ? " alt" : "") + '"><span class="tag">' + (i ? "สีสำรอง" : "แนะนำ") + "</span>" + egiSvg(x[0], x[1], 230)
      + "<b>ผ้า" + SQ_CLOTH[x[0]][0] + " + " + SQ_TAPE[x[1]][0] + "</b><small>" + x[2] + "</small></div>").join("")
    + '<button class="btn full ajshop" onclick="closeSheet();shGo(\'หมึก\')">🛒 ดูโยตกหมึกในร้านค้า</button>'
    + '<p class="muted small">รูปโยเป็นภาพวาดประกอบ ไม่ใช่สินค้ายี่ห้อใดยี่ห้อหนึ่ง</p>');
}

/* ---------- the page ---------- */
function sqOpen() {
  const root = $("sq-root");
  if (!root) return;
  if (!root.dataset.done) {
    root.innerHTML = '<div class="note yellow sqwarn"><b>⚠️ ไกด์สำหรับมือใหม่เท่านั้น</b> ข้อมูลรวบรวมจากเทคนิคของโปรและผู้ผลิตญี่ปุ่น (Yamashita, Daiwa, Shimano) และเว็บไซต์ตกปลาญี่ปุ่น แต่ละที่แต่ละคนสอนต่างกันไป ทะเลไทยก็ไม่เหมือนญี่ปุ่น ผิดถูกประการใดขออภัย ลองแล้วปรับให้เข้ากับหมายของตัวเองนะครับ</div>'
      + '<div class="sqtools"><button onclick="document.getElementById(\'sq-score\').scrollIntoView({behavior:\'smooth\',block:\'center\'})"><span>🌙</span>คืนนี้<br>มีโอกาสไหม</button>'
      + '<button onclick="sqCounter()"><span>🔢</span>นับหมึก</button><button onclick="sqTimer()"><span>⏱️</span>นับจมโย</button><button onclick="sqColor()"><span>🎨</span>เลือกสีโย</button></div>'
      + '<div class="card"><h2>คืนนี้มีโอกาสได้หมึกไหม 🦑</h2><div id="sq-score"></div></div>'
      + '<h2 class="sqsec">ตำรา</h2>'
      + SQ_LESSONS.map((l, i) => '<details class="card sqles"' + (i === 0 ? " open" : "") + ' data-k="' + l[0] + '"><summary>' + l[1] + '</summary><div class="sqbody"></div></details>').join("")
      + '<p class="muted small sqsrc">อ้างอิงแนวทางจาก: เว็บไซต์ Yamashita (โยรุ่น Egi-Oh), Daiwa (Emeraldas), Shimano (คู่มือเอกิงและทิปรันสำหรับมือใหม่) และเว็บไซต์ตกปลาญี่ปุ่น ตัวเลขน้ำหนักและความเร็วจมเป็นค่าประมาณจากผู้ขาย ภาพทั้งหมดวาดประกอบโดยแอป</p>';
    root.querySelectorAll("details.sqles").forEach(d => {
      const fill = () => { const b = d.querySelector(".sqbody"); if (!b.innerHTML) b.innerHTML = SQ_LESSONS.find(l => l[0] === d.dataset.k)[2](); };
      if (d.open) fill();
      d.addEventListener("toggle", () => { if (d.open) fill(); });
    });
    root.dataset.done = "1";
  }
  sqRenderScore();
}
