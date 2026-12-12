/* ================= how to install the app, step by step (v2.15) =================
   A button at the top of the tide page for newcomers; hidden once the app runs from the home screen. */
const APP_URL = "https://seeker6131.github.io/Tide-thai/";
const IG = {
  share: '<svg class="igi" viewBox="0 0 24 24"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>',
  addsq: '<svg class="igi" viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></svg>',
  dots: '<svg class="igi" viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/></svg>',
  hdots: '<svg class="igi" viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>',
};
function instBar() {
  const b = $("instbar"); if (!b) return; b.hidden = false;
  if (standalone() || window.Capacitor) b.querySelector(".ib-t").innerHTML = "<b>วิธีติดตั้งแอป ส่งให้เพื่อน</b><small>เครื่องนี้ติดตั้งแล้ว ✅ เปิดดูวิธี iPhone / Android แล้วส่งลิงก์ให้เพื่อนได้</small>";
}
function instGuide(os) {
  os = os || (isIOS() ? "ios" : "android");
  const step = (n, t, sub) => '<li><span class="ign">' + n + "</span><div><b>" + t + "</b>" + (sub ? "<small>" + sub + "</small>" : "") + "</div></li>";
  const iab = inAppBrowser() ? '<div class="note yellow igwarn"><b>⚠️ ตอนนี้เปิดอยู่ในแอป LINE หรือ Facebook</b> ติดตั้งจากตรงนี้ไม่ได้ ต้องเปิดในเบราว์เซอร์ก่อน'
    + '<ol class="igsteps">' + step(1, "แตะปุ่ม " + IG.hdots + " หรือ " + IG.dots + " มุมขวา (บนหรือล่าง)", "LINE บางรุ่นเป็นไอคอนลูกศรหรือเข็มทิศ")
    + step(2, "เลือก “เปิดในเบราว์เซอร์” หรือ “เปิดใน " + (os === "ios" ? "Safari" : "Chrome") + "”", "ถ้าไม่มีเมนูนี้ กดคัดลอกลิงก์ด้านล่าง แล้วไปวางใน " + (os === "ios" ? "Safari" : "Chrome"))
    + step(3, "หน้าแอปเปิดในเบราว์เซอร์แล้ว กดปุ่ม “วิธีติดตั้งแอป” อีกครั้ง แล้วทำตามขั้นตอนด้านล่าง") + "</ol>"
    + '<button class="btn full" onclick="copyText(APP_URL,\'คัดลอกลิงก์แล้ว ไปวางในเบราว์เซอร์\')">📋 คัดลอกลิงก์แอป</button></div>' : "";
  const ios = '<ol class="igsteps">'
    + step(1, "เปิดลิงก์นี้ใน <b>Safari</b> (ไอคอนเข็มทิศสีฟ้า)", "Chrome บน iPhone ก็ได้ ปุ่มแชร์จะอยู่มุมขวาบนแทน")
    + step(2, "แตะปุ่มแชร์ " + IG.share, "iPhone อยู่แถบล่างตรงกลาง · iPad อยู่มุมขวาบน · ถ้าไม่เห็น แตะ " + IG.hdots + " มุมขวาล่างก่อน แล้วเลือก “แชร์”")
    + step(3, "เลื่อนรายการลง แตะ “เพิ่มไปยังหน้าจอโฮม” " + IG.addsq, "ภาษาอังกฤษคือ Add to Home Screen · ถ้าหาไม่เจอ เลื่อนลงล่างสุด แตะ “แก้ไขการทำงาน” แล้วกด + ข้างเมนูนี้")
    + step(4, "ถ้ามีสวิตช์ “เปิดเป็นแอปบนเว็บ” ให้เปิดไว้ (สีเขียว) แล้วแตะ “เพิ่ม” มุมขวาบน", "ชื่อแอปแก้ได้ตามใจ")
    + step(5, "ไปที่หน้าจอโฮม จะเห็นไอคอน “เช็คน้ำ เช็คลม” ✅", "<b>ต่อไปเปิดจากไอคอนนี้ทุกครั้ง</b> เปิดเร็ว เต็มจอ ใช้ได้แม้ไม่มีเน็ต")
    + step(6, "อยากได้แจ้งเตือน: เปิดแอปจากไอคอน › แท็บชุมชน › กดกระดิ่ง 🔔 › อนุญาต", "iPhone ต้องเป็น iOS 16.4 ขึ้นไป และต้องเปิดจากไอคอนบนหน้าจอโฮมเท่านั้น")
    + "</ol>"
    + '<div class="note igtip"><b>💡 หมายของฉันกับสมุด</b> iPhone เก็บข้อมูลใน Safari กับในแอปที่ติดตั้งแยกกัน ถ้าเคยบันทึกหมายหรือสมุดใน Safari ไว้ ให้เปิดใน Safari แล้วกด “สำรองหมาย (GPX)” ในแท็บหมาย จากนั้นเปิดแอปจากไอคอน แล้วกด “นำเข้าหมาย” เลือกไฟล์นั้น</div>';
  const and = (instEvt ? '<button class="btn main full igone" onclick="installApp()">⬇️ ติดตั้งเลย (กดปุ่มเดียว)</button><p class="muted small" style="text-align:center">กดแล้วเลือก “ติดตั้ง” จบ ถ้าไม่ได้ ทำตามขั้นตอนด้านล่าง</p>' : "")
    + '<ol class="igsteps">'
    + step(1, "เปิดลิงก์นี้ใน <b>Chrome</b>", "มือถือ Samsung ใช้ Samsung Internet ได้ ดูข้อ 6")
    + step(2, "แตะปุ่ม " + IG.dots + " มุมขวาบน", "บางเครื่องอยู่มุมขวาล่าง")
    + step(3, "แตะ “ติดตั้งแอป” หรือ “เพิ่มลงในหน้าจอหลัก”", "ภาษาอังกฤษคือ Install app หรือ Add to Home screen")
    + step(4, "ถ้ามีให้เลือก “ติดตั้ง” หรือ “สร้างทางลัด” เลือก <b>ติดตั้ง</b> แล้วแตะ “เพิ่ม” หรือ “ติดตั้ง” อีกครั้ง", "รอไม่กี่วินาที จะขึ้นว่าติดตั้งแล้ว")
    + step(5, "ไอคอน “เช็คน้ำ เช็คลม” อยู่บนหน้าจอหลักหรือในลิ้นชักแอป ✅", "<b>ต่อไปเปิดจากไอคอนนี้ทุกครั้ง</b> เปิดเร็ว เต็มจอ ใช้ได้แม้ไม่มีเน็ต รับแจ้งเตือนได้")
    + step(6, "Samsung Internet: แตะ ☰ มุมขวาล่าง › “เพิ่มหน้าไปยัง” › “หน้าจอหลัก”", "")
    + "</ol>";
  openSheet('<div class="igd"><h2>📲 ติดตั้งแอป เช็คน้ำ เช็คลม</h2>'
    + '<p class="muted">ฟรี ไม่ต้องโหลดจาก Store ไม่กินเครื่อง ใช้เวลาไม่ถึง 1 นาที</p>'
    + '<div class="igwhy"><span>⚡ เปิดเร็ว</span><span>📴 ใช้ได้ไม่มีเน็ต</span><span>🔔 แจ้งเตือน</span></div>' + iab
    + '<div class="sqseg igseg"><button class="' + (os === "ios" ? "on" : "") + '" onclick="instGuide(\'ios\')">🍎 iPhone / iPad</button><button class="' + (os === "android" ? "on" : "") + '" onclick="instGuide(\'android\')">🤖 Android</button></div>'
    + (os === "ios" ? ios : and)
    + '<h3 class="mnprov">ติดตั้งแล้วมีปัญหา</h3><ul class="sqp">'
    + "<li><b>เปิดแล้วยังเป็นหน้าเว็บ มีแถบที่อยู่ด้านบน</b> แปลว่าเปิดจากเบราว์เซอร์ ให้เปิดจากไอคอนบนหน้าจอแทน</li>"
    + "<li><b>มีไอคอนซ้ำ 2 อัน</b> กดค้างที่อันเก่าแล้วลบได้ ข้อมูลไม่หาย</li>"
    + "<li><b>อยากได้เวอร์ชันใหม่</b> ปิดแอปให้สนิท (ปัดทิ้ง) แล้วเปิดใหม่ แอปอัปเดตเองเมื่อมีเน็ต</li>"
    + "<li><b>ส่งให้เพื่อน</b> กดคัดลอกลิงก์ แล้วส่งทางไลน์ได้เลย</li></ul>"
    + '<button class="btn full" onclick="copyText(APP_URL,\'คัดลอกลิงก์แอปแล้ว\')">📋 คัดลอกลิงก์แอป ส่งให้เพื่อน</button></div>');
}
setTimeout(instBar, 0);
addEventListener("appinstalled", instBar);
