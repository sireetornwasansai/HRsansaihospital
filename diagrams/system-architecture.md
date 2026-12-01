# สถาปัตยกรรมระบบติดตามสถานะการประเมินผลงาน (อวช.)

แสดงองค์ประกอบทั้งหมดของระบบและทิศทางการส่งข้อมูล: ผู้ใช้ → Vercel (หน้าเว็บ + ด่านพร็อกซี) → Google Apps Script → Google Sheets/Drive, รวมถึงช่องทาง LINE และอีเมล

![สถาปัตยกรรมระบบ](./system-architecture.svg)

- **ชนิดแผนภาพ:** Mermaid flowchart (ไหลบนลงล่าง) เพราะต้องการให้เห็นชั้นของระบบชัด และแคบพอดีหน้าจอ
- **สี:** น้ำเงิน = ผู้ใช้, เขียว = Vercel, ม่วง = Apps Script, เหลือง = ที่เก็บข้อมูล, ชมพู = บริการภายนอก
- **ข้อสังเกต:** เส้นประ = อ่านค่าตั้งค่าจาก Script Properties; `Fte.gs` ใช้ชีทชุดเดียวกับระบบ อวช.
- **ต้นฉบับ:** [system-architecture.mmd](./system-architecture.mmd) (แก้แล้วเรนเดอร์ใหม่ด้วย `mmdc -i system-architecture.mmd -o system-architecture.svg`)
