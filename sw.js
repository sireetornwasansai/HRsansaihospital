/* Service worker — ทำให้ติดตั้งเป็นแอปบน PC ได้ และเปิดหน้าเว็บได้แม้เน็ตหลุดชั่วคราว
 * หลักการ: หน้าเว็บ/ไฟล์ตั้งค่า = "เครือข่ายก่อน" (ได้เวอร์ชันล่าสุดเสมอ) แล้วค่อยใช้แคชสำรอง
 * ไม่แตะคำขอไปยัง Google Apps Script (ข้ามโดเมน/POST) จึงไม่มีข้อมูลผู้ยื่นหรือโทเค็นถูกเก็บในแคช
 * เปลี่ยน CACHE เมื่ออยากล้างแคชเก่า */
const CACHE = 'awc-v4';
const SHELL = ['/', '/index.html', '/config.js', '/manifest.webmanifest', '/assets/logo.png', '/assets/icon-192.png', '/assets/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.startsWith('/api/')) return;
  if (u.pathname.startsWith('/assets/forms/files/')) return;   // ไฟล์เอกสารขนาดใหญ่: ไม่เก็บลงแคชแอป
  e.respondWith(fetch(r).then(res => {
    if (res && res.ok && res.type === 'basic') { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); }
    return res;
  }).catch(() => caches.match(r).then(m => m || (r.mode === 'navigate' ? caches.match('/index.html') : Response.error()))));
});
/* ประกาศความเป็นส่วนตัว (PDPA) + คุกกี้/ที่เก็บข้อมูลในเครื่อง — ใช้ร่วมกันทั้งระบบ อวช. (/) และระบบ FTE (/fte/)
 *
 * หลักการ
 *  1) ผู้ใช้ต้องกดในหน้าต่างประกาศก่อนจึงจะเห็น/ใช้งานระบบ (เนื้อหาถูกซ่อน + inert จนกว่าจะกด)
 *  2) ทรัพยากรภายนอกที่ไม่จำเป็นต่อการแสดงหน้าประกาศ (ฟอนต์/ไอคอน = data-assets, สถิติ = data-analytics) ไม่โหลดจนกว่าจะกดรับทราบ
 *     สถิติการใช้งานเป็นตัวเลือก ปิดเป็นค่าตั้งต้น และโหลดเฉพาะเมื่อผู้ใช้เปิดเองเท่านั้น
 *  3) ผลการเลือกเก็บในเครื่องคีย์ awc_pdpa (อายุ 1 ปี หรือเมื่อเปลี่ยน VER) และส่งหลักฐานแบบไม่ระบุตัวตนไปบันทึก (consentLog)
 *  4) เปลี่ยน/ถอนได้ทุกเมื่อที่ลิงก์ "ความเป็นส่วนตัวและคุกกี้" ท้ายหน้า หรือเรียก PDPA.open()
 *
 * วิธีใส่ในหน้าเว็บ (ต้องเป็นสคริปต์แรกใน <head>):
 *   <script src="consent.js" data-logo="assets/logo.png" data-assets="URL1 URL2" data-analytics="https://…/t.js" data-site="…"></script>
 *
 * ผู้ดูแลระบบ: CONTACT ด้านล่างกรอกเพิ่มได้ (ไม่บังคับ) และเปลี่ยน VER/VERTXT ทุกครั้งที่แก้เนื้อหาประกาศอย่างมีนัยสำคัญ
 * เพื่อให้ผู้ใช้ทุกคนต้องอ่านและกดใหม่ */
(function () {
  'use strict';
  var D = document, H = D.documentElement, SC = D.currentScript;
  function at(n, d) { return (SC && SC.getAttribute(n)) || d || ''; }

  var VER = '2026-12', VERTXT = '1 ธ.ค. 2569', KEY = 'awc_pdpa', TTL = 365 * 864e5;
  var ORG = 'กลุ่มงานทรัพยากรบุคคล โรงพยาบาลสันทราย จังหวัดเชียงใหม่';
  var CONTACT = { email: '', phone: '' };   // (ไม่บังคับ) ถ้าต้องการแสดงอีเมล/เบอร์โทรของกลุ่มงานเพิ่ม ให้กรอกที่นี่ — เว้นว่างได้ ประกาศจะระบุกลุ่มงานทรัพยากรบุคคลเป็นผู้ควบคุมข้อมูลและช่องทางติดต่อ
  var ASSETS = at('data-assets').split(/\s+/).filter(Boolean), AN_SRC = at('data-analytics'), AN_SITE = at('data-site'), LOGO = at('data-logo', 'assets/logo.png');

  /* ---------- ที่เก็บผลการเลือก ---------- */
  function rd() { try { var j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j && j.v === VER && j.id && Date.now() - Date.parse(j.t) < TTL) return j; } catch (e) {} return null; }
  function wr(r) { try { localStorage.setItem(KEY, JSON.stringify(r)); return true; } catch (e) { return false; } }
  function rid() { var a = new Uint8Array(20), s = ''; (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach(function (_, i) { a[i] = Math.random() * 256; }); for (var i = 0; i < 20; i++) s += 'abcdefghijklmnopqrstuvwxyz0123456789'[a[i] % 36]; return s; }

  /* ---------- โหลดทรัพยากรหลังกดรับทราบ ---------- */
  var done = { css: 0, an: 0 };
  function apply(r) {
    if (!done.css) { done.css = 1; ASSETS.forEach(function (u) { var l = D.createElement('link'); l.rel = 'stylesheet'; l.href = u; D.head.appendChild(l); }); }
    if (r && r.a && AN_SRC && !done.an) { done.an = 1; var s = D.createElement('script'); s.async = true; s.src = AN_SRC; if (AN_SITE) s.setAttribute('data-site', AN_SITE); D.head.appendChild(s); }
  }
  /* หลักฐานการเลือก: รหัสสุ่ม + เวลา + เวอร์ชันประกาศ + ตัวเลือก (ไม่มี IP/ชื่อ/เลขบัตร) — ล้มเหลวได้เงียบ ๆ ไม่กระทบการใช้งาน */
  function logIt(r) {
    try {
      if (typeof DEMO !== 'undefined' && DEMO && DEMO.on) return;
      var u = (window.APP_CONFIG && APP_CONFIG.GAS_URL) || '/api/gas';
      fetch(u, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ fn: 'consentLog', args: [r.id, r.v, r.a ? 1 : 0] }), keepalive: true }).catch(function () {});
    } catch (e) {}
  }

  var rec = rd();
  if (rec) apply(rec);
  else {
    H.classList.add('pdpa-pend');   // ซ่อนเนื้อหาตั้งแต่ก่อนวาดหน้า กันภาพวูบ
    var ps = D.createElement('style'); ps.id = 'pdpa-pre';
    ps.textContent = 'html.pdpa-pend body>*:not(#pdpa-root){visibility:hidden!important}html.pdpa-pend{background:#dbe9e9}';
    D.head.appendChild(ps);
  }

  /* ---------- สไตล์ (ค่าสีตามโทเค็นของระบบ อวช.: เขียวทีล เรียบ ไม่ไล่สี) ---------- */
  var CSS = [
    '#pdpa-root{--p:#0f766e;--pd:#0b5a54;--ink:#12303a;--mut:#51676f;--line:#d5e3e5;--bg:#f3f8f8;--f:#f59e0b;position:fixed;inset:0;z-index:2147483000;font:15px/1.7 "IBM Plex Sans Thai","Noto Sans Thai","Leelawadee UI","Tahoma",system-ui,sans-serif;color:var(--ink)}',
    '#pdpa-root[hidden]{display:none}#pdpa-root *{box-sizing:border-box}',
    '.pdpa-ov{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(18,48,58,.62)}',
    'html.pdpa-pend .pdpa-ov{background:#dbe9e9}',
    '.pdpa-card{width:100%;max-width:780px;max-height:calc(100vh - 32px);max-height:calc(100dvh - 32px);display:flex;flex-direction:column;background:#fff;border:1px solid var(--line);border-radius:12px;box-shadow:0 12px 32px rgba(18,48,58,.28);outline:0;animation:pdpa-in .18s ease-out}',
    '@keyframes pdpa-in{from{opacity:0}to{opacity:1}}@media(prefers-reduced-motion:reduce){.pdpa-card{animation:none}}',
    '.pdpa-hd{display:flex;align-items:center;gap:14px;padding:16px 20px;border-bottom:1px solid var(--line)}',
    '.pdpa-hd img{width:48px;height:48px;flex:none;border-radius:50%}',
    '.pdpa-hd h2{margin:0;font-size:19px;line-height:1.35;font-weight:700}',
    '.pdpa-hd p{margin:2px 0 0;font-size:13px;color:var(--mut)}',
    '.pdpa-ver{margin-left:auto;flex:none;font-size:12px;color:var(--mut);border:1px solid var(--line);border-radius:999px;padding:2px 10px;white-space:nowrap}',
    '.pdpa-bd{flex:1;min-height:0;overflow:auto;padding:18px 20px;-webkit-overflow-scrolling:touch}',
    '.pdpa-bd:focus-visible,.pdpa-card :focus-visible{outline:3px solid var(--f);outline-offset:2px}',
    '.pdpa-bd p{margin:0 0 12px}.pdpa-bd h3{margin:20px 0 8px;font-size:16px;line-height:1.4;font-weight:700}',
    '.pdpa-sum{margin:0 0 4px;border:1px solid var(--line);border-radius:8px;background:var(--bg)}',
    '.pdpa-sum div{display:grid;grid-template-columns:112px 1fr;gap:12px;padding:10px 14px}.pdpa-sum div+div{border-top:1px solid var(--line)}',
    '.pdpa-sum dt{font-weight:700;color:var(--pd)}.pdpa-sum dd{margin:0}',
    '.pdpa-bd details{border:1px solid var(--line);border-radius:8px;margin:0 0 8px;background:#fff}',
    '.pdpa-bd summary{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:46px;padding:8px 14px;font-weight:600;cursor:pointer;list-style:none}',
    '.pdpa-bd summary::-webkit-details-marker{display:none}',
    '.pdpa-bd summary::after{content:"";flex:none;width:9px;height:9px;border-right:2px solid var(--pd);border-bottom:2px solid var(--pd);transform:rotate(45deg) translateY(-2px);transition:transform .15s}',
    '.pdpa-bd details[open]>summary::after{transform:rotate(-135deg) translateY(-1px)}',
    '.pdpa-bd details[open]>summary{border-bottom:1px solid var(--line)}',
    '.pdpa-dt{padding:12px 14px 4px}.pdpa-dt ul{margin:0 0 10px;padding-left:20px}.pdpa-dt li{margin:2px 0}',
    '.pdpa-tw{overflow-x:auto;margin:0 0 10px}.pdpa-tw table{width:100%;border-collapse:collapse;font-size:14px}',
    '.pdpa-tw th,.pdpa-tw td{padding:8px 10px;border:1px solid var(--line);text-align:left;vertical-align:top}.pdpa-tw th{background:var(--bg);font-weight:600;white-space:nowrap}',
    '.pdpa-tw code,.pdpa-dt code{font-size:12.5px;background:var(--bg);border:1px solid var(--line);border-radius:4px;padding:0 4px}',
    '.pdpa-ch{display:flex;gap:14px;align-items:flex-start;justify-content:space-between;border:1px solid var(--line);border-radius:8px;padding:12px 14px;margin:0 0 8px}',
    '.pdpa-ch b{display:block}.pdpa-ch small{display:block;color:var(--mut);font-size:13.5px;line-height:1.6;margin-top:2px}',
    '.pdpa-ch details{margin:8px 0 0;border:0}.pdpa-ch summary{min-height:40px;padding:4px 0;font-weight:500;color:var(--pd);justify-content:flex-start}',
    '.pdpa-ch details>.pdpa-dt{padding:4px 0 0}.pdpa-ch details[open]>summary{border-bottom:0}.pdpa-card [hidden]{display:none!important}',
    '.pdpa-fix{flex:none;font-size:13px;font-weight:600;color:var(--pd);background:#e6f2f1;border-radius:999px;padding:3px 12px;white-space:nowrap}',
    '.pdpa-sw{flex:none;display:flex;align-items:center;gap:10px;background:none;border:0;padding:6px 0;cursor:pointer;font-weight:600;color:var(--ink)}',
    '.pdpa-sw i{position:relative;width:52px;height:30px;border-radius:999px;background:#64748b;transition:background .15s}',
    '.pdpa-sw i::after{content:"";position:absolute;top:3px;left:3px;width:24px;height:24px;border-radius:50%;background:#fff;transition:transform .15s}',
    '.pdpa-sw[aria-checked="true"] i{background:var(--p)}.pdpa-sw[aria-checked="true"] i::after{transform:translateX(22px)}',
    '.pdpa-sw span{min-width:2.2em}',
    '.pdpa-ft{padding:14px 20px;border-top:1px solid var(--line);background:#fff;border-radius:0 0 12px 12px}',
    '.pdpa-note{margin:0 0 10px;font-size:13px;color:var(--mut);line-height:1.6}',
    '.pdpa-bt{display:flex;gap:10px;flex-wrap:wrap}.pdpa-bt .sp{margin-left:auto;display:flex;gap:10px;flex-wrap:wrap}',
    '.pdpa-b{min-height:46px;padding:0 18px;border-radius:10px;font:inherit;font-weight:600;cursor:pointer;border:2px solid var(--p);background:#fff;color:var(--pd)}',
    '.pdpa-b:hover{background:#eaf5f4}.pdpa-b.pri{background:var(--p);color:#fff}.pdpa-b.pri:hover{background:var(--pd)}',
    '.pdpa-b.no{border-color:#94a3b8;color:#334155}.pdpa-b.no:hover{background:#f1f5f9}',
    '.pdpa-lk2{background:none;border:0;padding:8px 0;font:inherit;font-size:13.5px;color:var(--mut);text-decoration:underline;cursor:pointer}',
    '.pdpa-dec{padding:28px 24px;text-align:center}.pdpa-dec svg{width:52px;height:52px;color:var(--mut)}.pdpa-dec h2{margin:10px 0 6px;font-size:19px}.pdpa-dec p{max-width:520px;margin:0 auto 16px;color:var(--ink)}',
    '.pdpa-fl{margin-top:6px;font-size:13px}.pdpa-lk{background:none;border:0;padding:8px 4px;font:inherit;color:inherit;text-decoration:underline;cursor:pointer}',
    'html.pdpa-lock{overflow:hidden}',
    '.pdpa-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}',
    '@media(max-width:600px){.pdpa-ov{padding:0;align-items:flex-end}.pdpa-card{max-height:100vh;max-height:100dvh;border-radius:12px 12px 0 0}.pdpa-hd{padding:12px 14px}.pdpa-hd img{width:40px;height:40px}.pdpa-hd h2{font-size:17px}.pdpa-ver{display:none}.pdpa-bd{padding:14px}',
    '.pdpa-sum div{grid-template-columns:1fr;gap:2px}.pdpa-ch{flex-direction:column;gap:6px}.pdpa-ft{padding:12px 14px}.pdpa-bt{flex-direction:column}.pdpa-bt .sp{margin:0;flex-direction:column}.pdpa-b{width:100%}.pdpa-bt .no{order:3}}'
  ].join('');

  /* ---------- เนื้อหา ---------- */
  function contactHtml() {
    var r = '<li>ผู้ควบคุมข้อมูล: ' + ORG + '</li><li>ช่องทางติดต่อ: ติดต่อเจ้าหน้าที่กลุ่มงานทรัพยากรบุคคล โรงพยาบาลสันทราย ได้โดยตรงในเวลาราชการ เพื่อใช้สิทธิตามข้างต้น</li>';
    if (CONTACT.email) r += '<li>อีเมล: <a href="mailto:' + CONTACT.email + '">' + CONTACT.email + '</a></li>';
    if (CONTACT.phone) r += '<li>โทรศัพท์: ' + CONTACT.phone + '</li>';
    return r;
  }
  var BODY = [
    '<p id="pdpa-d">ระบบนี้ใช้ข้อมูลส่วนบุคคลของท่านเพื่อรับเอกสาร ติดตามสถานะ และแจ้งผลการประเมินผลงาน (อวช.) ก่อนเข้าใช้งาน โปรดอ่านว่าเราเก็บอะไร ส่งให้ใคร และท่านเลือกอะไรได้บ้าง</p>',
    '<dl class="pdpa-sum">',
    '<div><dt>ข้อมูลที่เก็บ</dt><dd>เลขบัตรประชาชน ชื่อ-สกุล ตำแหน่ง หน่วยงาน ชื่อผลงานและไฟล์ที่ท่านแนบ และรหัสผู้ใช้ LINE เมื่อท่านเชื่อมต่อเอง</dd></div>',
    '<div><dt>ใช้เพื่อ</dt><dd>ยืนยันตัวตน ติดตามและแจ้งสถานะ และดำเนินการตามขั้นตอนการประเมินผลงาน</dd></div>',
    '<div><dt>ท่านเลือกได้</dt><dd>การเก็บสถิติการใช้งานเป็นตัวเลือก ปิดไว้ตั้งแต่ต้น และเปลี่ยนใจได้ทุกเมื่อที่ท้ายหน้า</dd></div>',
    '</dl>',
    '<h3>อ่านรายละเอียด</h3>',
    '<details><summary>ข้อมูลที่เราเก็บและเหตุผล</summary><div class="pdpa-dt"><div class="pdpa-tw"><table><thead><tr><th>ข้อมูล</th><th>ใช้เพื่อ</th><th>ฐานในการใช้ข้อมูล</th></tr></thead><tbody>',
    '<tr><td>เลขบัตรประชาชน</td><td>ยืนยันตัวตนและค้นหารายการของท่านเมื่อติดตามสถานะ</td><td>ภารกิจของรัฐ</td></tr>',
    '<tr><td>ชื่อ-สกุล ตำแหน่ง หน่วยงาน ข้อมูลติดต่อ</td><td>ระบุผู้ยื่นและติดต่อกลับ</td><td>ภารกิจของรัฐ</td></tr>',
    '<tr><td>ชื่อผลงานและไฟล์เอกสารที่แนบ</td><td>พิจารณาผลงานตามขั้นตอนการประเมิน</td><td>ภารกิจของรัฐ</td></tr>',
    '<tr><td>รหัสผู้ใช้ LINE</td><td>ส่งการแจ้งเตือนสถานะทาง LINE เฉพาะผู้ที่เชื่อมต่อ</td><td>ความยินยอมของท่านเมื่อเชื่อมต่อ ยกเลิกได้โดยพิมพ์ “ยกเลิกการผูก” ในแชท</td></tr>',
    '<tr><td>บันทึกการใช้งาน (เวลา การดำเนินการ)</td><td>รักษาความปลอดภัยและตรวจสอบย้อนหลัง</td><td>ภารกิจของรัฐ</td></tr>',
    '</tbody></table></div></div></details>',
    '<details><summary>ผู้ที่ได้รับข้อมูลของท่าน</summary><div class="pdpa-dt"><ul>',
    '<li><b>Google</b> (Sheets, Drive, Apps Script) เป็นฐานข้อมูลและที่เก็บไฟล์เอกสาร</li>',
    '<li><b>Vercel</b> เป็นที่โฮสต์เว็บและส่งต่อคำขอไปยังระบบหลังบ้าน</li>',
    '<li><b>LINE</b> เฉพาะผู้ที่เชื่อมต่อ เพื่อส่งข้อความแจ้งเตือน</li>',
    '<li><b>Google Fonts และ jsDelivr</b> ส่งฟอนต์และไอคอน ผู้ให้บริการจะเห็นที่อยู่ IP ของท่าน โหลดหลังจากท่านกดรับทราบเท่านั้น</li>',
    '<li><b>SAND Tools</b> เก็บสถิติการใช้งาน เฉพาะเมื่อท่านเปิดตัวเลือกด้านล่าง</li>',
    '</ul><p>ผู้ให้บริการบางรายตั้งอยู่นอกประเทศไทย ข้อมูลอาจถูกส่งไปประมวลผลในต่างประเทศ เจ้าหน้าที่ที่ได้รับมอบหมายเท่านั้นที่เข้าถึงข้อมูลผู้ยื่นผ่านการเข้าสู่ระบบ</p></div></details>',
    '<details><summary>ระยะเวลาเก็บและความปลอดภัย</summary><div class="pdpa-dt"><ul>',
    '<li>เก็บเท่าที่จำเป็นต่อกระบวนการประเมินผลงาน และตามระเบียบการเก็บเอกสารของทางราชการ</li>',
    '<li>การเชื่อมต่อทั้งหมดเข้ารหัสด้วย HTTPS ข้อมูลผู้ยื่นไม่ถูกเก็บไว้ในแคชของเบราว์เซอร์</li>',
    '<li>ผลการเลือกในประกาศนี้เก็บในเครื่องของท่าน 1 ปี แล้วระบบจะถามใหม่ และบันทึกหลักฐานแบบไม่ระบุตัวตน (รหัสสุ่ม เวลา เวอร์ชันประกาศ ตัวเลือก) ไว้ที่ระบบ เพื่อแสดงว่าได้แจ้งท่านแล้ว</li>',
    '</ul></div></details>',
    '<details><summary>สิทธิของท่านและช่องทางติดต่อ</summary><div class="pdpa-dt"><p>ท่านมีสิทธิขอเข้าถึงและรับสำเนาข้อมูล ขอให้แก้ไขให้ถูกต้อง ขอให้ลบหรือระงับการใช้ คัดค้านการประมวลผล ถอนความยินยอมที่เคยให้ไว้ และร้องเรียนต่อสำนักงานคณะกรรมการคุ้มครองข้อมูลส่วนบุคคล</p>',
    '<p>ติดต่อผู้ควบคุมข้อมูล:</p><ul>' + contactHtml() + '</ul></div></details>',
    '<h3 id="pdpa-ck">การเก็บข้อมูลในอุปกรณ์ของท่าน</h3>',
    '<div class="pdpa-ch"><div><b>ที่จำเป็นต่อการทำงาน</b><small>ทำให้ล็อกอิน จำค่าตั้งค่า และเปิดหน้าเว็บได้ ปิดไม่ได้เพราะระบบจะใช้งานไม่ได้</small>',
    '<details><summary>ดูรายการ</summary><div class="pdpa-dt"><ul>',
    '<li><code>awc_pdpa</code> ผลการเลือกในประกาศนี้</li>',
    '<li><code>awc_tk</code> โทเค็นเข้าสู่ระบบ เฉพาะเจ้าหน้าที่ที่ล็อกอิน</li>',
    '<li><code>awc_cfg</code> ค่าตั้งค่าระบบ (ขั้นตอนและชื่อหน่วยงาน) เพื่อเปิดหน้าได้เร็ว</li>',
    '<li><code>awc_fv</code> <code>awc_mn</code> <code>awc_notes</code> <code>awc_lt_uid</code> ความชอบส่วนตัว เช่น คำถามที่ให้คะแนนแล้ว หน้าคู่มือที่อ่านค้าง ข้อความสำเร็จรูปที่เจ้าหน้าที่บันทึกไว้</li>',
    '<li><code>spk</code> <code>dcl</code> <code>dcg-*</code> ค่าชั่วคราว หายเมื่อปิดแท็บ</li>',
    '<li>แคชไฟล์หน้าเว็บ (service worker) ไม่มีข้อมูลผู้ยื่น</li>',
    '</ul></div></details></div><span class="pdpa-fix">เปิดเสมอ</span></div>',
    '<div class="pdpa-ch"><div><b id="pdpa-an">สถิติการใช้งาน (ไม่บังคับ)</b><small>นับจำนวนผู้เข้าใช้และจุดที่ระบบขัดข้อง ผ่านบริการ SAND Tools (sandtools.vercel.app) ปิดไว้จนกว่าท่านจะเปิดเอง</small></div>',
    '<button type="button" class="pdpa-sw" role="switch" aria-checked="false" data-act="sw" aria-labelledby="pdpa-an"><i></i><span>ปิด</span></button></div>'
  ].join('');

  var DECLINED = '<div class="pdpa-dec" hidden id="pdpa-dec"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6l8-3z"/><path d="M9 9l6 6M15 9l-6 6"/></svg>' +
    '<h2 tabindex="-1" id="pdpa-dt">ยังไม่สามารถใช้ระบบออนไลน์ได้</h2><p>ระบบต้องใช้ข้อมูลตามที่ระบุในประกาศจึงจะทำงานได้ ท่านยังติดต่อยื่นเอกสารและสอบถามสถานะได้โดยตรงที่ ' + ORG + '</p>' +
    '<button type="button" class="pdpa-b pri" data-act="back">กลับไปอ่านประกาศ</button></div>';

  /* ---------- หน้าต่าง ---------- */
  var root, card, bd, ft, live, prev, mode = 'gate', on = 0;
  function build() {
    if (root) return;
    var s = D.createElement('style'); s.id = 'pdpa-css'; s.textContent = CSS; D.head.appendChild(s);
    root = D.createElement('div'); root.id = 'pdpa-root'; root.hidden = true;
    root.innerHTML = '<div class="pdpa-ov"><section class="pdpa-card" role="dialog" aria-modal="true" aria-labelledby="pdpa-t" aria-describedby="pdpa-d" tabindex="-1">' +
      '<div class="pdpa-hd"><img src="' + LOGO + '" alt="" width="48" height="48"><div><h2 id="pdpa-t">ประกาศความเป็นส่วนตัวและการใช้คุกกี้</h2><p>' + ORG + '</p></div><span class="pdpa-ver">ฉบับ ' + VERTXT + '</span></div>' +
      '<div class="pdpa-bd" id="pdpa-bd" tabindex="0">' + BODY + '</div>' + DECLINED + '<div class="pdpa-ft" id="pdpa-ft"></div></section></div><div class="pdpa-sr" role="status" aria-live="polite" id="pdpa-live"></div>';
    D.body.appendChild(root);
    card = root.querySelector('.pdpa-card'); bd = root.querySelector('#pdpa-bd'); ft = root.querySelector('#pdpa-ft'); live = root.querySelector('#pdpa-live');
    root.addEventListener('click', onClick); root.addEventListener('keydown', onKey);
  }
  function lock(v) {
    if (v) {
      [].forEach.call(D.body.children, function (el) { if (el === root || el.hasAttribute('inert')) return; el.setAttribute('inert', ''); el.setAttribute('data-pdpa-i', ''); if (!el.hasAttribute('aria-hidden')) { el.setAttribute('aria-hidden', 'true'); el.setAttribute('data-pdpa-a', ''); } });
      H.classList.add('pdpa-lock');
    } else {
      [].forEach.call(D.querySelectorAll('[data-pdpa-i]'), function (el) { el.removeAttribute('inert'); el.removeAttribute('data-pdpa-i'); if (el.hasAttribute('data-pdpa-a')) { el.removeAttribute('aria-hidden'); el.removeAttribute('data-pdpa-a'); } });
      H.classList.remove('pdpa-lock');
    }
  }
  function paintSw() { var b = root.querySelector('.pdpa-sw'); b.setAttribute('aria-checked', on ? 'true' : 'false'); b.lastChild.textContent = on ? 'เปิด' : 'ปิด'; var m = ft.querySelector('[data-act="ok"]'); if (m) m.textContent = mode === 'settings' ? 'บันทึกการเลือก' : (on ? 'รับทราบ พร้อมสถิติการใช้งาน' : 'รับทราบ ใช้เฉพาะที่จำเป็น'); }
  function paintFt() {
    if (mode === 'gate') {
      ft.innerHTML = '<p class="pdpa-note">การกดปุ่มรับทราบถือว่าท่านได้อ่านประกาศฉบับนี้แล้ว ส่วนสถิติการใช้งานจะเปิดเมื่อท่านเลือกเท่านั้น</p>' +
        '<div class="pdpa-bt"><button type="button" class="pdpa-b no" data-act="decline">ไม่ยอมรับ</button><div class="sp"><button type="button" class="pdpa-b pri" data-act="ok"></button><button type="button" class="pdpa-b" data-act="all">ยอมรับทั้งหมด</button></div></div>';
    } else {
      ft.innerHTML = '<div class="pdpa-bt"><button type="button" class="pdpa-lk2" data-act="wipe">ล้างข้อมูลที่เก็บในเครื่องนี้</button><div class="sp"><button type="button" class="pdpa-b" data-act="close">ปิด</button><button type="button" class="pdpa-b pri" data-act="ok"></button></div></div>';
    }
    paintSw();
  }
  function show(m, keepOn) {
    build(); mode = m; if (!keepOn) on = (m === 'settings' && rec && rec.a) ? 1 : 0;
    if (m === 'settings') prev = D.activeElement;
    root.hidden = false; card.querySelector('.pdpa-hd').hidden = false; bd.hidden = false; ft.hidden = false; root.querySelector('#pdpa-dec').hidden = true;
    lock(true); paintFt(); bd.scrollTop = 0; card.focus();
  }
  function hide() { lock(false); root.hidden = true; H.classList.remove('pdpa-pend'); if (prev && prev.focus) { try { prev.focus(); } catch (e) {} } prev = null; }
  function say(t) { if (live) { live.textContent = ''; setTimeout(function () { live.textContent = t; }, 30); } }
  function save() {
    var was = rec && rec.a, r = { v: VER, t: new Date().toISOString(), a: on ? 1 : 0, id: (rec && rec.id) || rid() };
    wr(r); rec = r; logIt(r); apply(r); hide(); say('บันทึกการเลือกของท่านแล้ว');
    if (was && !r.a) location.reload();   // สคริปต์สถิติที่โหลดไปแล้วต้องรีเฟรชจึงหยุด
  }
  function wipe() {
    try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf('awc_') === 0) localStorage.removeItem(k); }); sessionStorage.clear(); } catch (e) {}
    var p = [];
    try { if (window.caches) p.push(caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); })); } catch (e) {}
    try { if (navigator.serviceWorker) p.push(navigator.serviceWorker.getRegistrations().then(function (rs) { return Promise.all(rs.map(function (r) { return r.unregister(); })); })); } catch (e) {}
    Promise.all(p).catch(function () {}).then(function () { location.reload(); });
  }
  var wipeArmed = 0;
  function onClick(e) {
    var t = e.target.closest ? e.target.closest('[data-act]') : null; if (!t) return;
    var a = t.getAttribute('data-act');
    if (a === 'sw') { on = on ? 0 : 1; paintSw(); }
    else if (a === 'ok') save();
    else if (a === 'all') { on = 1; save(); }
    else if (a === 'close') hide();
    else if (a === 'decline') { card.querySelector('.pdpa-hd').hidden = true; bd.hidden = true; ft.hidden = true; var d = root.querySelector('#pdpa-dec'); d.hidden = false; card.focus(); root.querySelector('#pdpa-dt').focus(); say('ยังไม่สามารถใช้ระบบออนไลน์ได้'); }
    else if (a === 'back') show('gate', true);
    else if (a === 'wipe') { if (!wipeArmed) { wipeArmed = 1; t.textContent = 'กดอีกครั้งเพื่อยืนยัน (จะออกจากระบบและล้างการตั้งค่า)'; } else wipe(); }
  }
  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); if (mode === 'settings') hide(); return; }
    if (e.key !== 'Tab') return;
    var f = [].filter.call(card.querySelectorAll('summary,button,a[href],[tabindex="0"]'), function (el) { return !el.disabled && el.offsetParent !== null; });
    if (!f.length) return;
    var i = f.indexOf(D.activeElement), last = f.length - 1;
    if (e.shiftKey && (i <= 0)) { e.preventDefault(); f[last].focus(); }
    else if (!e.shiftKey && i === last) { e.preventDefault(); f[0].focus(); }
  }

  /* ลิงก์ท้ายหน้าสำหรับเปลี่ยน/ถอนการเลือก */
  function footLink() {
    var ft0 = D.querySelector('footer'); if (!ft0 || D.getElementById('pdpa-fl')) return;
    var d = D.createElement('div'); d.id = 'pdpa-fl'; d.className = 'pdpa-fl';
    d.innerHTML = '<button type="button" class="pdpa-lk">ความเป็นส่วนตัวและคุกกี้</button>';
    d.firstChild.onclick = function () { build(); show('settings'); };
    ft0.appendChild(d);
  }
  function init() {
    try { footLink(); if (!rec) show('gate'); }
    catch (e) { H.classList.remove('pdpa-pend'); try { console.error('PDPA gate error', e); } catch (x) {} }   // ข้อผิดพลาดของหน้าด่านต้องไม่ล็อกผู้ใช้ทั้งระบบ (ไม่โหลดทรัพยากรเสริม)
  }
  window.PDPA = { open: function () { build(); show('settings'); }, status: function () { return rec ? { v: rec.v, a: !!rec.a, t: rec.t } : null; } };
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', init); else init();
})();
