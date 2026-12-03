# LearnSphere — EdTech Study Pass & Content Access Platform

A full-stack EdTech platform built with **React + Vite**, **Node.js + Express + TypeScript**, **PostgreSQL**, **Prisma 7**, and **Razorpay** payments.

Students browse a **Board → Class → Subject → Chapter** hierarchy, preview **Free Sample** chapters, purchase **Chapter**, **Subject**, **Monthly Class**, or **Annual Class** passes with **upgrade credits**, **flat/percentage coupons**, and **18% GST** invoicing, and view **entitlement-protected PDF notes**.

---

## Tech Stack

- **Frontend:** React 19, Vite, React Router DOM, Lucide React
- **Backend:** Node.js, Express 5, TypeScript, Multer, Razorpay SDK, bcryptjs, jsonwebtoken
- **Database:** PostgreSQL + Prisma 7 (`@prisma/adapter-pg`)

---

## Database ER Diagram

```mermaid
erDiagram
    User ||--o{ Order : "places"
    User ||--o{ Entitlement : "owns"
    User ||--o{ AuditLog : "performs"
    User ||--o{ StudyProgress : "tracks"
    Board ||--o{ ClassLevel : "has"
    ClassLevel ||--o{ Subject : "contains"
    ClassLevel ||--o{ Pass : "class pass"
    ClassLevel ||--o{ Entitlement : "full class access"
    Subject ||--o{ Chapter : "contains"
    Subject ||--o{ Pass : "subject pass"
    Subject ||--o{ Entitlement : "subject access"
    Chapter ||--o{ StudyMaterial : "has"
    Chapter ||--o{ Pass : "chapter pass"
    Chapter ||--o{ Entitlement : "chapter access"
    StudyMaterial ||--o{ StudyProgress : "completed in"
    Order ||--o{ OrderItem : "contains"
    Order ||--o| Payment : "paid via"
    Order }o--o| Coupon : "applies"
    OrderItem }o--|| Pass : "snapshots"
```

---

## Project Setup

### 1. Environment Variables

Copy the example env files and fill in your credentials:

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

### 2. Backend Setup, Migration & Seed Data

```bash
cd server
npm install
npx prisma migrate deploy
npx prisma generate
npm run seed          # Seeds Boards, Classes, Subjects, Chapters, PDFs, Passes, Coupons, Admin & Student
npm run dev           # Starts API at http://localhost:5000
```

**Seeded Demo Accounts:**
- **Admin:** `admin@edtech.com` / `admin123`
- **Student:** `student@edtech.com` / `student123`
- **Coupons:** `LEARN10` (10% off up to ₹300), `FLAT50` (₹50 off min ₹99)

### 3. Frontend Setup

```bash
cd client
npm install
npm run dev           # Starts Vite app at http://localhost:5173
```

---

## Running Tests & Type Checks

```bash
# Backend TypeScript check
cd server
npx tsc --noEmit

# Unit tests (pricing in paise, GST, coupons, upgrades, overlaps, expiry extension, HMAC signatures)
npm run test:unit

# Full API integration tests (start backend server first in another terminal)
npm run test:api

# Frontend production build check
cd ../client
npm run build
```

---

## Key Features Implemented

- **Content Hierarchy:** `Board → ClassLevel → Subject → Chapter → StudyMaterial` with free sample chapter previews.
- **4 Pass Tiers:** `CHAPTER`, `SUBJECT`, `MONTHLY` (Class-scoped), and `ANNUAL` (Class-scoped).
- **Smart Pricing Engine (Integer Paise):**
  - Automatic **Subject Upgrade Credit** deducting owned chapter prices when upgrading to a Subject Pack.
  - **Overlap Prevention** blocking duplicate lower-tier chapter/subject purchases when a higher-tier pack is owned or in cart.
  - **Repurchase Expiry Extension** extending active entitlements from their existing `endDate`.
  - **Flat & Percentage Coupons** with `maxDiscount`, `minOrderAmount`, expiry window, and `usageLimit`.
  - **18% GST Calculation** (9% CGST + 9% SGST) and downloadable GST invoices (`/api/orders/:id/invoice`).
- **Razorpay & Webhook Idempotency:** Signature verification (`timingSafeEqual`), gateway failure recording & retry, `WebhookEvent` deduplication, and `AuditLog` tracking.
- **Protected PDF Delivery:** Multer PDF uploads stored outside public static serving; streamed only via `/api/materials/:id/file` after entitlement or free-sample authorization.
- **Admin Panel:** Revenue & top-selling products dashboard, Board/Class/Subject/Chapter/Material CRUD, Pass & Coupon CRUD, date/status-filtered Orders, manual Entitlement grant/revoke with mandatory reasons, and Audit Logs.
