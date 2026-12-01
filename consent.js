/* ประกาศความเป็นส่วนตัว (PDPA) + คุกกี้/ที่เก็บข้อมูลในเครื่อง — ใช้ร่วมกันทั้งระบบ อวช. (/) และระบบ FTE (/fte/)
 *
 * หลักการ
 *  1) ผู้ใช้ต้องกดในหน้าต่างประกาศก่อนจึงจะใช้งานระบบ (หน้าเว็บมองเห็นอยู่ด้านหลังแบบมัว แต่กดไม่ได้ + inert จนกว่าจะกด)
 *  2) ทรัพยากรภายนอกที่ไม่จำเป็นต่อการแสดงหน้าประกาศ (ฟอนต์/ไอคอน = data-assets, สถิติ = data-analytics) ไม่โหลดจนกว่าจะกดรับทราบ
 *     สถิติการใช้งานเป็นตัวเลือก ปิดเป็นค่าตั้งต้น และโหลดเฉพาะเมื่อผู้ใช้เปิดเองเท่านั้น
 *  3) ผลการเลือกเก็บในเครื่องคีย์ awc_pdpa (อายุ 1 ปี หรือเมื่อเปลี่ยน VER) และส่งหลักฐานแบบไม่ระบุตัวตนไปบันทึก (consentLog)
 *  4) เปลี่ยน/ถอนได้ทุกเมื่อที่ลิงก์ "การใช้ข้อมูลของท่าน" ท้ายหน้า หรือเรียก PDPA.open()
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
    H.classList.add('pdpa-pend');   // ทำให้หน้ามัวตั้งแต่ก่อนวาดหน้าต่าง กันภาพวูบ (ยังมองเห็นหน้าเว็บด้านหลัง)
    var ps = D.createElement('style'); ps.id = 'pdpa-pre';
    ps.textContent = 'html.pdpa-pend::before{content:"";position:fixed;inset:0;z-index:2147482999;background:rgba(18,48,58,.45)}';
    D.head.appendChild(ps);
  }

  /* ---------- สไตล์ ---------- */
  var CSS = [
    '#pdpa-root{--p:#0f766e;--pd:#0b5a54;--ink:#12303a;--mut:#51676f;--line:#d5e3e5;--bg:#f3f8f8;--f:#f59e0b;position:fixed;inset:0;z-index:2147483000;font:15px/1.65 "IBM Plex Sans Thai","Noto Sans Thai","Leelawadee UI","Tahoma",system-ui,sans-serif;color:var(--ink)}',
    '#pdpa-root[hidden]{display:none}#pdpa-root *{box-sizing:border-box}',
    '.pdpa-ov{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(18,48,58,.45);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px)}',
    '.pdpa-card{width:100%;max-width:440px;max-height:calc(100vh - 32px);max-height:calc(100dvh - 32px);display:flex;flex-direction:column;background:#fff;border-radius:14px;box-shadow:0 18px 48px rgba(18,48,58,.35);outline:0;animation:pdpa-in .18s ease-out}',
    '@keyframes pdpa-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}@media(prefers-reduced-motion:reduce){.pdpa-card{animation:none}}',
    '.pdpa-hd{display:flex;align-items:center;gap:12px;padding:18px 20px 4px}',
    '.pdpa-hd img{width:40px;height:40px;flex:none;border-radius:50%}',
    '.pdpa-hd h2{margin:0;font-size:18px;line-height:1.35;font-weight:700}',
    '.pdpa-bd{flex:1;min-height:0;overflow:auto;padding:8px 20px 4px;-webkit-overflow-scrolling:touch}',
    '.pdpa-bd:focus-visible,.pdpa-card :focus-visible{outline:3px solid var(--f);outline-offset:2px}',
    '.pdpa-bd p{margin:0 0 10px}',
    '.pdpa-tg{display:inline-flex;align-items:center;gap:8px;min-height:40px;padding:4px 0;background:none;border:0;font:inherit;font-weight:600;color:var(--pd);cursor:pointer}',
    '.pdpa-tg::after{content:"";width:8px;height:8px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(45deg) translateY(-2px);transition:transform .15s}',
    '.pdpa-tg[aria-expanded="true"]::after{transform:rotate(-135deg) translateY(-1px)}',
    '.pdpa-more{padding:4px 0 8px;font-size:14px;color:var(--ink);border-top:1px solid var(--line);margin-top:2px}',
    '.pdpa-more h3{margin:14px 0 4px;font-size:14.5px;font-weight:700;color:var(--pd)}',
    '.pdpa-more ul{margin:0 0 6px;padding-left:20px}.pdpa-more li{margin:3px 0}',
    '.pdpa-more p{margin:0 0 6px}',
    '.pdpa-more code{font-size:12.5px;background:var(--bg);border:1px solid var(--line);border-radius:4px;padding:0 4px}',
    '.pdpa-more details summary{display:inline-block;cursor:pointer;color:var(--pd);min-height:32px;padding:2px 0}',
    '.pdpa-more small{color:var(--mut)}',
    '.pdpa-sw{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;margin:8px 0 0;padding:10px 12px;background:var(--bg);border:1px solid var(--line);border-radius:10px;cursor:pointer;font:inherit;font-weight:600;color:var(--ink);text-align:left}',
    '.pdpa-sw i{position:relative;flex:none;width:48px;height:28px;border-radius:999px;background:#64748b;transition:background .15s}',
    '.pdpa-sw i::after{content:"";position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;transition:transform .15s}',
    '.pdpa-sw[aria-checked="true"] i{background:var(--p)}.pdpa-sw[aria-checked="true"] i::after{transform:translateX(20px)}',
    '.pdpa-card:not(.set) .only-set,.pdpa-card.set .only-gate,.pdpa-card [hidden]{display:none!important}',
    '.pdpa-ft{padding:12px 20px 16px;display:flex;flex-direction:column;gap:8px}',
    '.pdpa-b{min-height:46px;padding:0 18px;border-radius:10px;font:inherit;font-weight:600;cursor:pointer;border:2px solid var(--p);background:#fff;color:var(--pd);width:100%}',
    '.pdpa-b:hover{background:#eaf5f4}.pdpa-b.pri{background:var(--p);color:#fff}.pdpa-b.pri:hover{background:var(--pd)}',
    '.pdpa-lk2{align-self:center;background:none;border:0;padding:8px 10px;font:inherit;font-size:13.5px;color:var(--mut);text-decoration:underline;cursor:pointer}',
    '.pdpa-dec{padding:28px 24px;text-align:center}.pdpa-dec h2{margin:0 0 6px;font-size:18px}.pdpa-dec p{margin:0 auto 16px;color:var(--ink)}',
    '.pdpa-fl{margin-top:6px;font-size:13px}.pdpa-lk{background:none;border:0;padding:8px 4px;font:inherit;color:inherit;text-decoration:underline;cursor:pointer}',
    'html.pdpa-lock{overflow:hidden}',
    '.pdpa-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}',
    '@media(max-width:480px){.pdpa-ov{padding:12px}.pdpa-hd{padding:16px 16px 2px}.pdpa-bd{padding:6px 16px 2px}.pdpa-ft{padding:10px 16px 14px}}'
  ].join('');

  /* ---------- เนื้อหา ---------- */
  function contactHtml() {
    var r = '<li>หน่วยงานที่ดูแลข้อมูล: ' + ORG + '</li><li>ติดต่อเจ้าหน้าที่กลุ่มงานทรัพยากรบุคคลได้โดยตรงในเวลาราชการ</li>';
    if (CONTACT.email) r += '<li>อีเมล: <a href="mailto:' + CONTACT.email + '">' + CONTACT.email + '</a></li>';
    if (CONTACT.phone) r += '<li>โทรศัพท์: ' + CONTACT.phone + '</li>';
    return r;
  }
  var INTRO = '<p id="pdpa-d">ระบบนี้ใช้เลขบัตรประชาชน ชื่อ ตำแหน่ง และเอกสารที่ท่านแนบ เพื่อรับเรื่องและแจ้งความคืบหน้าการประเมินผลงาน (อวช.) เท่านั้น</p>' +
    '<p>ปุ่ม “ยอมรับทั้งหมด” รวมการนับจำนวนผู้เข้าใช้งานด้วย ซึ่งไม่บังคับ ถ้าไม่ต้องการ กด “ดูรายละเอียด” แล้วเลือก “เฉพาะที่จำเป็น” ได้</p>';
  var SAND = 'SAND Tools ซึ่งเป็นเครื่องมือกลางสำหรับเฝ้าระวังข้อมูลของกลุ่มงาน ที่ผู้พัฒนาระบบเข้าถึงได้แต่เพียงผู้เดียว';
  var MORE = [
    '<h3>ข้อมูลที่เก็บและใช้ทำอะไร</h3><ul>',
    '<li>เลขบัตรประชาชน ชื่อ-สกุล ตำแหน่ง หน่วยงาน และข้อมูลติดต่อ: ใช้ยืนยันว่าเป็นท่าน ค้นหาเรื่องของท่าน และติดต่อกลับ (ตามหน้าที่ของหน่วยงานรัฐ)</li>',
    '<li>ชื่อผลงานและไฟล์ที่แนบ: ใช้พิจารณาผลงานตามขั้นตอนการประเมิน (ตามหน้าที่ของหน่วยงานรัฐ)</li>',
    '<li>รหัสบัญชี LINE: ใช้ส่งแจ้งเตือนความคืบหน้า เฉพาะผู้ที่เชื่อมต่อเอง (เพราะท่านยินยอม) ยกเลิกได้โดยพิมพ์ “ยกเลิกการผูก” ในแชท</li>',
    '<li>ประวัติการใช้งานระบบ (เวลาและสิ่งที่ทำ): ใช้ป้องกันการใช้งานผิดปกติและตรวจสอบย้อนหลัง (ตามหน้าที่ของหน่วยงานรัฐ)</li></ul>',
    '<h3>ใครได้รับข้อมูลบ้าง</h3><ul>',
    '<li><b>Google</b>: เป็นที่เก็บข้อมูลและไฟล์เอกสารของระบบ</li>',
    '<li><b>Vercel</b>: ผู้ให้บริการที่ทำให้หน้าเว็บนี้เปิดใช้งานได้</li>',
    '<li><b>LINE</b>: เฉพาะผู้ที่เชื่อมต่อ เพื่อส่งข้อความแจ้งเตือน</li>',
    '<li><b>Google Fonts และ jsDelivr</b>: ส่งตัวอักษรและสัญลักษณ์ให้หน้าเว็บ ผู้ให้บริการจะเห็นเลขที่อยู่อินเทอร์เน็ต (IP) ของท่าน และจะโหลดหลังจากท่านกดตอบรับเท่านั้น</li>',
    '<li><b>' + SAND + '</b>: ใช้นับจำนวนผู้เข้าใช้งานและตรวจดูจุดที่ระบบขัดข้อง จะทำงานเฉพาะเมื่อท่านยอมรับ</li></ul>',
    '<p>ผู้ให้บริการบางรายอยู่นอกประเทศไทย ข้อมูลจึงอาจถูกเก็บหรือใช้งานในต่างประเทศ เจ้าหน้าที่ที่ได้รับมอบหมายเท่านั้นที่เปิดดูข้อมูลผู้ขอเข้ารับการประเมินได้ โดยต้องเข้าสู่ระบบก่อน</p>',
    '<h3>เก็บนานแค่ไหน และปลอดภัยอย่างไร</h3><ul>',
    '<li>เก็บเท่าที่จำเป็นต่อการประเมินผลงาน และตามระเบียบการเก็บเอกสารของทางราชการ</li>',
    '<li>ข้อมูลที่ส่งผ่านระบบถูกเข้ารหัสระหว่างทาง และไม่เก็บข้อมูลผู้ขอเข้ารับการประเมินค้างไว้ในเครื่องของท่าน</li></ul>',
    '<h3>สิ่งที่จดจำไว้ในเครื่องของท่าน</h3>',
    '<p>มีเฉพาะที่จำเป็นต่อการใช้งาน เช่น ผลการเลือกในหน้านี้ (จำไว้ 1 ปี แล้วถามใหม่) และค่าตั้งค่าที่ทำให้หน้าเว็บเปิดเร็ว ระบบยังบันทึกไว้ว่ามีผู้กดรับทราบประกาศนี้เมื่อใดและเลือกอะไร โดยไม่ระบุว่าเป็นใคร เพื่อเป็นหลักฐานว่าได้แจ้งท่านแล้ว</p>',
    '<details><summary>ดูรายการ</summary><ul>',
    '<li>ผลการเลือกในหน้านี้</li>',
    '<li>ข้อมูลที่ยืนยันว่าเข้าสู่ระบบแล้ว (เฉพาะเจ้าหน้าที่)</li>',
    '<li>ค่าตั้งค่าของระบบ เช่น รายชื่อขั้นตอนและชื่อหน่วยงาน</li>',
    '<li>ความชอบส่วนตัว เช่น คำถามที่เคยให้คะแนนแล้ว หน้าคู่มือที่อ่านค้างไว้ และข้อความสำเร็จรูปที่เจ้าหน้าที่บันทึกไว้</li>',
    '<li>ค่าชั่วคราวที่หายไปเมื่อปิดแท็บ</li>',
    '<li>ไฟล์หน้าเว็บที่เครื่องจำไว้เพื่อให้เปิดเร็ว ไม่มีข้อมูลของผู้ขอเข้ารับการประเมิน</li></ul></details>',
    '<h3>สิทธิของท่าน</h3>',
    '<p>ท่านขอดูและขอสำเนาข้อมูลของตนได้ ขอให้แก้ไขให้ถูกต้อง ขอให้ลบหรือหยุดใช้ ขอไม่ให้ใช้ข้อมูลในบางกรณี ถอนความยินยอมที่เคยให้ไว้ และร้องเรียนต่อสำนักงานคณะกรรมการคุ้มครองข้อมูลส่วนบุคคลได้</p><ul>' + contactHtml() + '</ul>',
    '<p><small>ประกาศฉบับ ' + VERTXT + '</small></p>',
    '<div class="only-set"><h3>นับจำนวนผู้เข้าใช้งาน</h3><p>ใช้ ' + SAND + ' เพื่อนับจำนวนผู้เข้าใช้งานและตรวจดูจุดที่ระบบขัดข้อง ปิดไว้จนกว่าท่านจะเปิดเอง</p>',
    '<button type="button" class="pdpa-sw" role="switch" aria-checked="false" data-act="sw" aria-labelledby="pdpa-an"><span id="pdpa-an">นับจำนวนผู้เข้าใช้งาน (ไม่บังคับ)</span><span class="pdpa-sw-s"><span class="pdpa-sr" id="pdpa-sv">ปิด</span><i></i></span></button></div>'
  ].join('');

  var DECLINED = '<div class="pdpa-dec" hidden id="pdpa-dec"><h2 tabindex="-1" id="pdpa-dt">ยังใช้ระบบออนไลน์ไม่ได้</h2><p>ระบบต้องใช้ข้อมูลตามที่ระบุจึงจะทำงานได้ ท่านยังติดต่อยื่นเอกสารและสอบถามสถานะได้โดยตรงที่ ' + ORG + '</p>' +
    '<button type="button" class="pdpa-b pri" data-act="back">กลับไปอ่านประกาศ</button></div>';

  /* ---------- หน้าต่าง ---------- */
  var root, card, bd, ft, live, prev, mode = 'gate', on = 0, minShown = 0;
  function build() {
    if (root) return;
    var s = D.createElement('style'); s.id = 'pdpa-css'; s.textContent = CSS; D.head.appendChild(s);
    root = D.createElement('div'); root.id = 'pdpa-root'; root.hidden = true;
    root.innerHTML = '<div class="pdpa-ov"><section class="pdpa-card" role="dialog" aria-modal="true" aria-labelledby="pdpa-t" aria-describedby="pdpa-d" tabindex="-1">' +
      '<div class="pdpa-hd"><img src="' + LOGO + '" alt="" width="40" height="40"><h2 id="pdpa-t">การใช้ข้อมูลของท่าน</h2></div>' +
      '<div class="pdpa-bd" id="pdpa-bd" tabindex="0">' + INTRO +
      '<button type="button" class="pdpa-tg only-gate" data-act="more" aria-expanded="false" aria-controls="pdpa-more">ดูรายละเอียด</button>' +
      '<div class="pdpa-more" id="pdpa-more" hidden>' + MORE + '</div></div>' + DECLINED + '<div class="pdpa-ft" id="pdpa-ft"></div></section></div><div class="pdpa-sr" role="status" aria-live="polite" id="pdpa-live"></div>';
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
  function paintSw() { var b = root.querySelector('.pdpa-sw'); b.setAttribute('aria-checked', on ? 'true' : 'false'); root.querySelector('#pdpa-sv').textContent = on ? 'เปิด' : 'ปิด'; }
  function expand(v) {
    var m = root.querySelector('#pdpa-more'), t = root.querySelector('.pdpa-tg');
    m.hidden = !v; t.setAttribute('aria-expanded', v ? 'true' : 'false'); t.textContent = v ? 'ซ่อนรายละเอียด' : 'ดูรายละเอียด';
    if (v) minShown = 1;
    var mb = ft.querySelector('[data-act="min"]'); if (mb) mb.hidden = !minShown;   // ปุ่ม "เฉพาะที่จำเป็น" ซ่อนไว้ก่อน แสดงเมื่อผู้ใช้กดดูรายละเอียด
  }
  function paintFt() {
    card.classList.toggle('set', mode === 'settings');
    if (mode === 'gate') {
      ft.innerHTML = '<button type="button" class="pdpa-b pri" data-act="all">ยอมรับทั้งหมด</button><button type="button" class="pdpa-b" data-act="min" hidden>เฉพาะที่จำเป็น</button><button type="button" class="pdpa-lk2" data-act="decline">ไม่ยอมรับ</button>';
    } else {
      ft.innerHTML = '<button type="button" class="pdpa-b pri" data-act="ok">บันทึกการเลือก</button><button type="button" class="pdpa-b" data-act="close">ปิด</button><button type="button" class="pdpa-lk2" data-act="wipe">ล้างข้อมูลที่จำไว้ในเครื่องนี้</button>';
    }
    paintSw();
  }
  function show(m, keepOn) {
    build(); mode = m; if (!keepOn) on = (m === 'settings' && rec && rec.a) ? 1 : 0;
    if (m === 'settings') prev = D.activeElement;
    root.hidden = false; H.classList.remove('pdpa-pend'); card.querySelector('.pdpa-hd').hidden = false; bd.hidden = false; ft.hidden = false; root.querySelector('#pdpa-dec').hidden = true;
    lock(true); paintFt(); expand(m === 'settings'); bd.scrollTop = 0; card.focus();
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
    else if (a === 'min') { on = 0; save(); }
    else if (a === 'more') { expand(root.querySelector('#pdpa-more').hidden); }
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
    d.innerHTML = '<button type="button" class="pdpa-lk">การใช้ข้อมูลของท่าน</button>';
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
