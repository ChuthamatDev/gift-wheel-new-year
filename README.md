# 🎡 Gift Wheel New Year — วงล้อสุ่มสี & รางวัลใหญ่พิเศษ

เว็บแอปพลิเคชันสำหรับกิจกรรมจับสลากของขวัญปีใหม่แบบ **Full-Stack Realtime** ซิงค์ข้อมูลข้ามทุกเครื่องและทุกเบราว์เซอร์อัตโนมัติ (สถานที่จัดงาน: บ้านแปดอุ้ม ต.โดมประดิษฐ์ อ.น้ำยืน • เจ้าภาพโดย [@minari01_](https://www.instagram.com/minari01_/))

- **Live Demo:** https://gift-wheel-new-year.vercel.app

---

## 🛠️ Full-Stack Tech Stack

### Frontend
| เทคโนโลยี | เวอร์ชัน / รายละเอียด | บทบาทการใช้งาน |
| --- | --- | --- |
| **React.js** | `v19.0.0` | พัฒนา UI แบบ Component-based พร้อม Custom Hooks |
| **Vite** | `v6.2.0` | Build tool & Dev server (ES Modules) |
| **Tailwind CSS** | `v4.0.9` (`@tailwindcss/vite`) | ออกแบบ Responsive UI สไตล์ Clean Editorial Light |
| **HTML5 Canvas 2D API** | Native Browser API | วาดวงล้อสุ่ม 12 สี / คัดออก และแอนิเมชันพลุกระดาษ (Confetti) รองรับ DPR & `ResizeObserver` |
| **Lucide React** | `v0.475.0` | ชุดไอคอนเวกเตอร์ในแอป |
| **IBM Plex Sans Thai** | Google Fonts | ฟอนต์ภาษาไทย-อังกฤษทั้งหน้าเว็บและ Canvas |

### Backend, Database & Realtime Sync
| เทคโนโลยี | เวอร์ชัน / รายละเอียด | บทบาทการใช้งาน |
| --- | --- | --- |
| **Vercel Serverless API** | `GET /api/party-summary` | ส่งเฉพาะยอดสรุปจำนวนผู้ร่วมสนุก (ไม่เปิดเผยรายชื่อก่อนผ่านด่านเจ้าภาพ) |
| **Supabase** | `@supabase/supabase-js` `v2.121.0` | Backend-as-a-Service (BaaS) สำหรับเก็บข้อมูลกลางของทุกคน |
| **PostgreSQL (JSONB)** | Supabase Postgres | ตาราง `public.wheel_state` เก็บรายชื่อ ผลสุ่มสี ผลคัดออก ผู้ชนะ และยอดเบิ้ลรถ |
| **Supabase Realtime** | WebSocket (`postgres_changes`) | ซิงค์ข้อมูลอัปเดตข้ามทุกมือถือและทุกเบราว์เซอร์แบบเรียลไทม์ |
| **Row Level Security (RLS) & RPC** | PostgreSQL `SECURITY DEFINER` + `pgcrypto` + `FOR UPDATE` | ล็อกสิทธิ์แก้ตารางตรงๆ และบังคับสิทธิ์ Admin 1 Role 1 คนผ่าน bcrypt session token + RPC |
| **Admin Auth** | `/admin` (Fixed 1 Role, bcrypt in Postgres) | ยืนยันตัวตน Admin ผ่านหน้า `/admin` (`app_admin_credentials` + `app_admin_sessions`) สำหรับเพิ่ม/ลบรายชื่อและหมุนจับของขวัญ |
| **Web Storage & BroadcastChannel** | `sessionStorage`, `localStorage`, `BroadcastChannel` | เก็บตัวตนประจำแท็บ (`sessionStorage`), cache ข้อมูล และ fallback ออฟไลน์/ข้ามแท็บ |

### Audio, Media & Social Preview
| เทคโนโลยี | รายละเอียด | บทบาทการใช้งาน |
| --- | --- | --- |
| **Web Audio API** | Native Browser API | สังเคราะห์เสียงติ๊กวงล้อ, เสียงฉลองผู้ชนะ, เสียงทรอมโบนตกรอบ และเสียงเบิ้ลรถมอเตอร์ไซค์ |
| **YouTube IFrame Player API** | Pre-cued Embed (`start=68`) | เล่นเพลง Official MV (*เด๋อ - โจอี้ ภูวศิษฐ์*) เริ่มที่วินาที `01:08` ทันทีเมื่อกดโปสเตอร์เจ้าภาพ |
| **Open Graph & Twitter Card** | Meta Tags (`og:image`, `summary_large_image`) | แสดงรูปเจ้าภาพเป็น Thumbnail เมื่อแชร์ลิงก์ผ่าน LINE, Facebook, IG และ Discord |

### DevOps & Deployment
| เทคโนโลยี | รายละเอียด | บทบาทการใช้งาน |
| --- | --- | --- |
| **Vercel** | CI/CD Hosting | Deploy โปรดักชันอัตโนมัติจาก GitHub พร้อมจัดการ Environment Variables |
| **Git / GitHub** | Branching (`main`, `staging`, `production`, `release`) | แยกสภาพแวดล้อมทดสอบ (`staging`) และปล่อยจริง (`production`) พร้อม tag เวอร์ชัน |

---

## ✨ ฟีเจอร์หลัก

1. **โหมดสุ่มสี (12 สีหลัก) & สิทธิ์ Admin (1 Role, 1 คน):**
   - เลือกตัวตนก่อนหมุน (`sessionStorage`) และหมุนรับสีได้ **ท่านละ 1 ครั้ง ล็อกผลถาวร**
   - **เฉพาะ Admin คนเดียว** ที่ล็อกอินผ่านหน้า **`/admin`** (ล็อกสิทธิ์ระดับฐานข้อมูลผ่าน `app_admin_credentials` + `app_admin_sessions` เข้ารหัส bcrypt และ RPC) จึงจะเพิ่ม/ลบรายชื่อและหมุน **จับของขวัญ** ได้
   - รองรับผู้เล่นไม่จำกัดจำนวน (1–12 คนได้สีไม่ซ้ำ เกิน 12 คนวนรอบสีใหม่อัตโนมัติ)
2. **โหมดสุ่มอาชีพแต่งกายเข้างาน (20 อาชีพสุดปั่น — กิจกรรมเสริม ไม่บังคับหมุน):**
   - อาชีพสายกวน/ปั่น 20 อาชีพพร้อม **ภาพประกอบตัวอย่างกรอบ 1:1** (อาบังขายโรตี, มหาราชาอินเดียสายแดนซ์, ทรงเอน้ำท่อม, ชีคเศรษฐีดูไบ, เสี่ยสายเปย์ขับรถหรู, เอ็มออนิว, เด็กหงส์, เด็กผี ฯลฯ)
   - กดเปิด **แกลเลอรีดูตัวอย่างครบทั้ง 20 อาชีพ** ได้อิสระโดยไม่ต้องหมุนก่อน; หากหมุนจะสุ่มไม่ซ้ำ 1–20 คน (ล็อกผล 1 ครั้ง/คน เก็บซ้อนใน `assignments[ชื่อ].career`) พร้อมปุ่มรีเซ็ตสำหรับ Admin
3. **โหมดจับสลากของขวัญ (เฉพาะ Admin หมุน • ทุกคนดูสด):**
   - ดึงรายชื่อของขวัญและสีธีมของแต่ละคนขึ้นวงล้ออัตโนมัติ ตัดของขวัญตัวเองออกและกัน Deadlock คนสุดท้ายจับได้ของตัวเอง 100%
   - ซิงค์ผลให้ทุกคนดูเรียลไทม์ พร้อมปุ่มรีเซ็ตผลจับของขวัญสำหรับ Admin ทดสอบก่อนวันจริง
4. **โหมดรางวัลใหญ่พิเศษ (Last Person Standing — ทุกคนหมุนได้):**
   - ล็อกเวลาเปิดหมุนไว้ที่ **31/12/2026 เวลา 22:00 น. (UTC+7)** พร้อมตัวนับถอยหลังเรียลไทม์ (รองรับ `?unlockPrize=1` สำหรับผู้จัดทดสอบ)
   - หมุนคัดออกทีละคนพร้อม Pop-up ข้อความกวนสายปั่นและเสียงเอฟเฟกต์ คนสุดท้ายรับรางวัลใหญ่พิเศษพร้อมพลุกระดาษ
3. **การ์ดเจ้าภาพสายปั่น & คำคมทรงเอ:**
   - แสดงรูปเจ้าภาพพร้อมคำคมทรงเอสุ่มเปลี่ยนได้ ปุ่ม **เบิ้ลรถให้เจ้าภาพ** นับยอดสะสมซิงค์ทุกคนพร้อมฉายา
   - คลิกที่รูปเพื่อเปิดโปสเตอร์เต็มตัวพร้อมเพลง *เด๋อ - โจอี้ ภูวศิษฐ์* ท่อน `01:08`
4. **คู่มือนำทางการใช้งานแบบ Interactive (Mobile & Desktop):**
   - เปิดแนะนำการใช้งานอัตโนมัติ 5 ขั้นตอนสำหรับผู้เข้าชมครั้งแรก พร้อม Spotlight ไฮไลต์แต่ละจุด, Auto-scroll และการวาง Tooltip อัตโนมัติให้พอดีทั้งมือถือและ Desktop
   - กดปุ่ม **วิธีใช้งาน (`?`)** บน Header เพื่อเปิดดูคู่มือซ้ำได้ตลอดเวลา
5. **หน้าต้อนรับเจ้าภาพ & ด่านกันคนนอก (`GET /api/party-summary`):**
   - เมื่อเปิดเว็บครั้งแรกในแท็บใหม่ รูปเจ้าภาพจะออกมาทักทายพร้อมแสดงยอดผู้ร่วมสนุกแบบเรียลไทม์จาก `GET /api/party-summary` (ยังไม่โหลดหรือเปิดเผยรายชื่อทั้งหมดจนกว่าจะยืนยันว่าเป็นผู้ร่วมสนุก)
   - กด **"ใช่เลย! ฉันคือผู้ร่วมสนุก"** จะเล่นเสียงเบิ้ลรถและพาเข้าสู่หน้าเลือกตัวตน; กด **"ไม่ใช่"** จะเข้าหน้าเจ้าภาพไล่คนนอกสายปั่นพร้อมเสียงเอฟเฟกต์ (จำสถานะใน `sessionStorage` และข้ามอัตโนมัติสำหรับหน้า `/admin`)

---

## 📁 โครงสร้างโปรเจกต์

```text
├── api/
│   └── party-summary.js           # Vercel Serverless API ส่งเฉพาะยอดสรุปผู้ร่วมสนุก
├── public/
│   └── p-tor.jpg                  # รูปเจ้าภาพสำหรับ Favicon & OG Thumbnail
├── image/
│   └── p-tor.jpg                  # รูปเจ้าภาพสำหรับ bundle ใน UI
├── supabase/
│   ├── sql/                       # Source of Truth แบบ Modular SQL แยกตามโดเมนและลำดับ Dependency
│   │   ├── 01_extensions.sql      # เปิด pgcrypto และตั้งค่า search_path
│   │   ├── 02_tables/
│   │   │   ├── wheel_state.sql    # ตารางหลักเก็บ state วงล้อ (JSONB)
│   │   │   └── admin_auth.sql     # ตาราง credentials (bcrypt) และ sessions ของ Admin
│   │   ├── 03_policies/
│   │   │   ├── rls_policies.sql   # ล็อกสิทธิ์ RLS ทุกตาราง
│   │   │   └── realtime.sql       # เปิด Supabase Realtime publication
│   │   ├── 04_functions/
│   │   │   ├── helpers.sql        # Internal helper (_ensure_and_lock_wheel_room)
│   │   │   ├── admin_auth.sql     # admin_login / admin_verify_session / admin_logout
│   │   │   ├── admin_participants.sql # admin_add_participant / admin_remove_participant
│   │   │   ├── admin_gift_draws.sql   # admin_commit_gift_draw / admin_reset_gift_draws
│   │   │   ├── admin_careers.sql      # admin_reset_careers (รีเซ็ตผลสุ่มอาชีพแต่งกาย)
│   │   │   ├── admin_prize.sql        # admin_reset_prize (รีเซ็ตผลรางวัลใหญ่พิเศษ)
│   │   │   └── public_wheel.sql   # commit_color_assignment / commit_career_assignment / eliminate_prize_participant / increment_host_rev / get_party_summary
│   │   └── 05_seeds/
│   │       └── initial_data.sql   # Seed ข้อมูลเริ่มต้น + reload PostgREST schema cache
│   ├── scripts/
│   │   └── build-schema.mjs       # คอมไพล์ supabase/sql/** -> supabase/schema.sql (`npm run db:build`)
│   ├── migrations/                # ไฟล์ Migration แยกตามเวอร์ชัน (v1.0.2, v1.0.3, v1.1.0, v1.2.0)
│   └── schema.sql                 # ไฟล์รวมอัตโนมัติสำหรับรันใน Supabase SQL Editor (ห้ามแก้ตรง)
├── src/
│   ├── constants/
│   │   ├── gameData.js            # รายชื่อเริ่มต้น, 12 สีหลัก และข้อมูลสถานที่/เจ้าภาพ
│   │   ├── careersData.js         # 20 อาชีพแต่งกายสายปั่น พร้อมไอเดียพร็อพและแคปชันแซว
│   │   ├── careerImages.js        # ผูกภาพประกอบทั้ง 20 อาชีพ (แยกโหมด cover/contain)
│   │   ├── hostQuotes.js          # คำคมทรงเอ, ฉายา และข้อมูลเพลง YouTube
│   │   └── roastMessages.js       # ข้อความกวนๆ สำหรับโหมดคัดออกรางวัลใหญ่พิเศษ
│   ├── hooks/
│   │   ├── useAdminAuth.js        # ระบบล็อกอิน Admin 1 คนผ่าน Supabase Auth (?admin=1)
│   │   ├── useSyncedWheelState.js # ซิงค์สถานะผ่าน Supabase Realtime + Secure RPCs
│   │   ├── usePrizeUnlockTimer.js # นับถอยหลังและล็อกเวลาเปิดหมุน 31/12/2026 22:00 น.
│   │   └── useSound.js            # ระบบเสียงสังเคราะห์ Web Audio API
│   ├── lib/
│   │   └── supabaseClient.js      # ตัวเชื่อมต่อ Supabase Client
│   ├── utils/
│   │   ├── wheelMath.js           # คำนวณมุมเข็มหยุดกลางช่องและ Weighted Random
│   │   ├── partySummaryApi.js     # ดึงยอดสรุปผู้ร่วมสนุกจาก GET /api/party-summary
│   │   └── youtubeApi.js          # โหลด YouTube IFrame Player API แบบ Singleton
│   ├── components/
│   │   ├── ui/                    # Reusable UI primitives (ConfirmModal, LoadingOverlay, ToastContainer, ConfettiOverlay)
│   │   ├── layout/                # Page chrome (Header, RulesTicker, Footer)
│   │   ├── wheel/                 # WheelCanvas, ColorResultsPanel, ColorThemeModal, CareerResultsPanel, CareerDetailModal, CareerGalleryModal, GiftExchangePanel, PrizeHistoryPanel, ResultModal
│   │   ├── auth/                  # IdentityModal, AdminLoginPage (/admin)
│   │   ├── host/                  # HostShowcaseCard, HostPosterModal (YouTube 01:08)
│   │   └── index.js               # Barrel export รวมทุกกลุ่ม Component
│   ├── App.jsx
│   ├── index.css
│   └── main.jsx
├── .env.example
├── index.html
├── package.json
└── vite.config.js
```

---

## 🚀 การติดตั้งและรันโปรเจกต์

### 1. ติดตั้ง Dependencies
```bash
npm install
```

### 2. ตั้งค่าฐานข้อมูลและสิทธิ์ Admin บน Supabase (Migration v1.2.3)
1. สร้างโปรเจกต์ใหม่บน [Supabase](https://supabase.com/dashboard)
2. เปิด **SQL Editor** แล้วรันสคริปต์:
   - **ติดตั้งใหม่ทั้งหมด:** รัน [`supabase/schema.sql`](./supabase/schema.sql) (คอมไพล์จาก `supabase/sql/**` ครบ 13 โมดูล)
   - **อัปเกรดตามเวอร์ชัน:** ดูไฟล์ delta migration ใน [`supabase/migrations/`](./supabase/migrations/) (`v1.0.3` → `v1.2.3`)
   - สคริปต์จะเปิด `pgcrypto`, สร้างตาราง `wheel_state`, `app_admin_credentials`, `app_admin_sessions` (พร้อม fix บัญชี Admin 1 Role 1 คน แบบเข้ารหัส bcrypt), ล็อกเวลาเปิดหมุนรางวัลใหญ่ฝั่ง Server และสร้าง RPC ทั้งหมดให้ครบในครั้งเดียว
3. สร้างไฟล์ `.env.local` (คัดลอกจาก `.env.example`) และใส่ค่าจาก **Project Settings → API**:
```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-or-publishable-key
```
4. เข้าหน้า **`/admin`** เพื่อล็อกอิน Admin สำหรับเพิ่ม/ลบรายชื่อและหมุนวงล้อจับสลากของขวัญ

### 3. รันโหมดพัฒนา, จัดการ SQL Schema และ Build Production
```bash
# รัน Dev Server
npm run dev

# คอมไพล์ไฟล์ SQL ย่อยใน supabase/sql/** รวมเป็น supabase/schema.sql
npm run db:build

# ตรวจสอบว่า supabase/schema.sql ตรงกับไฟล์ย่อยใน supabase/sql/** (กัน Drift)
npm run db:check

# Build สำหรับ Production
npm run build
```

### 4. Deploy บน Vercel
1. เพิ่ม Environment Variables ทั้ง 2 ตัว (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) ใน **Project Settings → Environment Variables**
2. Push โค้ดขึ้น `staging` เพื่อทดสอบผ่าน Preview URL และ merge เข้า `production` (หรือ `main`) เพื่อปล่อยขึ้นเว็บจริงอัตโนมัติ
