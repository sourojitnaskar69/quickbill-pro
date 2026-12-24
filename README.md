# QuickBill Pro — Zero-Inventory Non-GST Business Billing & Dynamic UPI Invoice System

[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-2563eb?style=for-the-badge&logo=github)](https://sourojitnaskar69.github.io/quickbill-pro/)
[![PWA Ready](https://img.shields.io/badge/PWA-Installable%20%2F%20Android%20APK-10b981?style=for-the-badge&logo=android)](https://sourojitnaskar69.github.io/quickbill-pro/)
[![Zero Dependencies](https://img.shields.io/badge/Architecture-Vanilla%20JS%20%2B%20Zero%20Backend-f59e0b?style=for-the-badge)](https://github.com/sourojitnaskar69/quickbill-pro)
[![License: MIT](https://img.shields.io/badge/License-MIT-0f172a?style=for-the-badge)](./LICENSE)

> **A real-world, problem-solving web & mobile billing application built for small retail shops and service businesses** — generate custom-branded printable invoices (A4 / A5 / 80mm Thermal), digital SVG rubber stamps, and **dynamic exact-amount UPI payment QR codes** in seconds, with zero stock-management overhead and optional multi-device private cloud sync.

---

## Live Demo

- **Try it live right now:** **[https://sourojitnaskar69.github.io/quickbill-pro/](https://sourojitnaskar69.github.io/quickbill-pro/)**
- **Demo Password:** `demo1234` *(runs 100% locally in your browser with sample retail data — no signup required)*

> **Security Note:** This public repository is the sanitized portfolio edition. The live production deployment used for real business operations runs from a separate private repository with private credentials, private database files, and a custom-signed Android APK excluded from public source control.

---

## 1. Why I Built This (Problem Statement & Solution)

### The Real-World Problem
Small retail shops, local hardware/electronics stores, repair technicians, and neighborhood merchants in India face three daily billing bottlenecks:
1. **Heavy ERP/GST bloat:** Most billing software forces shopkeepers to maintain complex stock counts, SKU catalogs, and GST tax ledgers just to hand a customer a quick **Non-GST cash memo or invoice**.
2. **Manual UPI payment errors:** Customers scanning a static paper QR code often mistype the bill amount, underpay, or ask repeatedly for the exact total—slowing down peak-hour queues.
3. **Expensive subscriptions & lock-in:** Cloud POS platforms charge recurring monthly fees while locking basic customization (shop logo, rubber stamp, thermal/A4/A5 printing, WhatsApp bill sharing) behind paid tiers.

### How QuickBill Pro Solves It
- **Zero-Inventory Billing:** Type any item name and price directly onto a bill; newly entered items are silently remembered in an auto-saved **Rate List** for instant autocomplete next time.
- **Exact-Amount Dynamic UPI QR:** Parses any merchant's existing UPI QR screenshot (`jsQR` + native `BarcodeDetector`) and dynamically regenerates a **bill-specific QR code with the exact payable rupee amount locked in (`&am=...&cu=INR`)** — if a customer makes a partial cash payment, the QR automatically drops to the exact **balance due**.
- **Zero-Cost Multi-Device Architecture:** Built as a lightweight, **offline-first Progressive Web App (PWA)** using pure HTML5/CSS3/Vanilla JS, deployable free on GitHub Pages or Vercel, packageable as a signed **Android Mobile/Tablet APK (TWA)**, and backed by an optional **Bring-Your-Own-Private-GitHub-Repo** JSON cloud sync engine.

---

## 2. What It Does (Core Features)

### Billing & Live Invoice Engine
- **Instant Side-by-Side Live Preview** as you type line items, discounts, and customer details.
- **5 Switchable Document Headings:** `INVOICE`, `CASH MEMO`, `BILL OF SUPPLY`, `ESTIMATE / QUOTATION`, `RETAIL BILL`.
- **Auto-Incrementing Bill Numbers:** Custom prefix (`INV-001`, `INV-002`, etc.) with edit & reprint support.
- **Smart Auto-Saved Rate List:** No pre-setup required—every item you bill is saved for 1-click autocomplete with its rate and unit (`pcs`, `kg`, `gm`, `ltr`, `mtr`, `box`, `pack`, `set`, `doz`, `pair`, `service`).
- **Discounts, Extra Charges & Indian Formatting:** Item-level `%` discount, overall Flat (`₹`) or `%` bill discount, custom extra charges (delivery/packing/fitting), automatic nearest-rupee round-off, and **Amount in Indian Words** (*Lakhs / Crores*).
- **Payment Status Tracking:** `Cash`, `UPI / QR`, `Card`, `Bank Transfer`, and `Credit / Unpaid` with automatic `PAID`, `PARTIAL PAID`, or `UNPAID` status badges.

### Dynamic Exact-Amount UPI Payment QR
- **Upload Any QR Screenshot:** Upload a PhonePe / GPay / Paytm / BHIM QR photo — the app extracts the UPI ID (`pa`), Payee Name (`pn`), and Merchant Code (`mc`) using **multi-scale & center-crop QR decoding** via `BarcodeDetector` + `jsQR`.
- **Amount Locking:** Generates a standards-compliant NPCI URI (`upi://pay?pa=...&pn=...&am=1800.00&cu=INR&tn=Bill%20INV-001`) so any UPI app opens with the exact amount pre-filled.

### Shop Branding & Built-In Digital Rubber Stamp Studio
- **Custom Identity:** Shop name, tagline, address, phone, email, license/registration note, brand theme color, terms & conditions, and custom footer greeting.
- **Client-Side Logo Compression:** Resizes uploaded logos via HTML5 `<canvas>` into compact Base64 Data URLs for fast printing and cloud sync.
- **Interactive SVG Rubber Stamp & Signature Generator:** Generate crisp vector **Circular Double-Ring Seals** or **Rectangular Box Stamps** with curved `<textPath>` lettering, customizable ink color, and cursive signature — or upload a scanned photo of a real stamp.

### Multi-Format Printing, PDF Export & WhatsApp Sharing
- **4 Invoice Templates:** *Modern Executive*, *Classic Boxed*, *Clean Minimal*, and *Thermal POS*.
- **3 Paper Sizes (`@media print`):** **A4 Full Page**, **A5 Half Page**, and **80mm Thermal Roll**.
- **1-Click Exports:** Download high-res PDF (`html2pdf.js`), export bill history to **Excel-ready CSV** (UTF-8 BOM), download/restore full **JSON Backups**, and share itemized bill summaries directly via **WhatsApp**.

### Responsive Across Desktop, Tablet & Mobile (+ Android APK Ready)
| Device | Breakpoint | Tailored UX |
| :--- | :--- | :--- |
| **Desktop / Laptop** | `> 1080px` | Split-screen editor + sticky live printable invoice preview |
| **Tablet (Web / APK)** | `769px – 1080px` | Quick mode switcher (`Form + Preview` / `Edit Form` / `Preview`) + proportional sheet auto-scaler |
| **Mobile (Web / APK)** | `≤ 768px` | Thumb-friendly bottom tab bar, touch-friendly item cards, `16px` inputs (prevents iOS/Android auto-zoom) |

---

## 3. Where It Can Be Used (Real-World Use Cases)

- **Small Retail & General Stores:** Fast Non-GST cash memos and itemized receipts.
- **Electronics, Mobile & Accessory Shops:** Printable bills with warranty/terms, shop stamp, and exact-amount QR.
- **Repair Technicians, Plumbers & Service Providers:** On-site mobile billing shared instantly over WhatsApp or PDF.
- **Wholesalers & Home-Based Businesses:** Custom-branded invoices without paying for Tally/ERP subscriptions.
- **Events, Pop-Up Stalls & Freelancers:** Works offline-first on a phone or tablet with 80mm Bluetooth thermal printers.

---

## 4. How to Use It (Step-by-Step)

1. **Open the App:** Visit the [Live Demo](https://sourojitnaskar69.github.io/quickbill-pro/) (or run locally).
2. **Unlock:** Enter the demo password `demo1234` (you can change it anytime under *Shop & Stamp Setup → 5. Business Profile Password & Backup*).
3. **Configure Your Shop (One-Time):** Open **Shop & Stamp Setup** to enter your shop name, address, phone, brand color, upload a logo, customize your SVG rubber stamp, and upload your UPI QR screenshot (or type a UPI ID).
4. **Create a Bill:** In **New Bill**, choose the document type (`INVOICE`, `CASH MEMO`, etc.), add customer info (optional for walk-in sales), and add products — prices auto-fill once remembered in the Rate List.
5. **Collect Payment & Deliver:** Show or print the bill with the **exact-amount UPI QR**, then click **Print Bill**, **Download PDF**, or **WhatsApp**.
6. **Track & Export:** Switch to **Saved Bills** to search, filter, edit, reprint, or export all records to CSV/Excel.

---

## 5. System Architecture

```mermaid
flowchart LR
    subgraph Clients["Responsive Client Layer (PWA / TWA APK)"]
        PC["Desktop Browser"]
        TAB["Tablet (Split Mode)"]
        MOB["Mobile (Bottom Nav + Touch Cards)"]
    end

    subgraph Core["Client-Side Application Core (Vanilla JS)"]
        UI["UI Controller (js/app.js)"]
        UTIL["Utilities: INR Words, SVG Stamp, jsQR & UPI URI (js/utils.js)"]
        STORE["Local-First Store & Sync Engine (js/store.js)"]
    end

    subgraph Storage["Persistence & Optional Cloud Sync"]
        LS["Browser LocalStorage (Zero-Latency Offline)"]
        SW["Service Worker Cache (sw.js)"]
        GH["Optional Private GitHub Repo (data/shop-billing-db.json)"]
    end

    PC --> UI
    TAB --> UI
    MOB --> UI
    UI --> UTIL
    UI --> STORE
    STORE <--> LS
    Clients <--> SW
    STORE <-->|"Optional 2-Way REST Sync (SHA Conflict Check + ID Merge)"| GH
```

### Real-Time Multi-Device Cloud Sync Flow (Optional)

```mermaid
sequenceDiagram
    participant DevA as Device A (Mobile / Tablet)
    participant StoreA as QuickBillStore
    participant GH as User's Private GitHub Repo API
    participant DevB as Device B (Desktop Browser)

    DevA->>StoreA: Save Bill / Edit Shop Profile
    StoreA->>StoreA: Save immediately to LocalStorage (debounced 800ms)
    StoreA->>GH: PUT data/shop-billing-db.json (with current file SHA)
    GH-->>StoreA: 200 OK (returns updated SHA)

    Note over DevB,GH: Periodic 8s poll + window focus + online reconnect
    DevB->>GH: GET file metadata & SHA
    GH-->>DevB: New SHA detected
    DevB->>DevB: Merge bills/products/customers by ID & timestamp
    DevB->>DevB: Live-refresh UI without interrupting active typing
```

---

## 6. Key Technical & Security Design Decisions

- **Zero Build Step, Fast Cold Start:** Pure modular HTML5, CSS3, and ES6+ JavaScript — loads instantaneously on low-end budget Android phones and 3G shop networks.
- **Deterministic Collection Merging:** When syncing across devices, `mergeCollectionsById()` deduplicates and merges `bills`, `products`, and `customers` using per-record `updatedAt` timestamps so concurrent offline edits don't overwrite each other.
- **Dual-Stage QR Decoding:** Uses the native `BarcodeDetector` API when supported and falls back to multi-scale + center-crop `jsQR` scanning so tall mobile screenshots from PhonePe/GPay/Paytm decode reliably.
- **Proportional Print & Viewport Scaling:** `scaleBillSheetForViewport()` scales exact millimeter A4/A5/80mm layouts smoothly to fit phone and tablet screens while resetting transforms cleanly on `beforeprint`.
- **Clean Secret Separation:** No API tokens, personal passwords, or real customer/payment records are committed to this public repository. Optional cloud sync uses user-supplied credentials stored solely in the user's own browser `localStorage`.
- **Client-Side Lock Scope:** The built-in password screen acts as a quick privacy lock for shared shop counters; true data privacy for multi-device sync relies on keeping the backing GitHub repository **Private** with a user-scoped Personal Access Token.

---

## 7. Run Locally & Deploy

### Option A: Run Locally
No `npm install` or build step required!
1. Clone this repository:
   ```bash
   git clone https://github.com/sourojitnaskar69/quickbill-pro.git
   cd quickbill-pro
   ```
2. Serve locally with any static server (recommended so the Service Worker registers properly):
   ```bash
   python -m http.server 8080
   ```
   Open `http://localhost:8080` and unlock with `demo1234`.

### Option B: Free Worldwide Hosting + Optional Private Multi-Device Cloud Sync
1. Fork or import this repo into a **Private** GitHub repository (if storing real shop data).
2. Deploy for free on **Vercel** or **Netlify** (both support private GitHub repos on free plans).
3. Inside the app, click the **Cloud Sync (cloud icon)** in the top bar and enter:
   - Your private repository (`username/repo-name`)
   - A GitHub Personal Access Token with `repo` contents access
   - Branch (`main`) and database path (`data/shop-billing-db.json`)
4. *(Optional Android APK)* Package your deployed HTTPS URL into a signed Android **Trusted Web Activity (TWA) APK** using [PWABuilder](https://www.pwabuilder.com/) — the repo already includes a relative-path `manifest.json`, icons, and `sw.js`.

---

## 8. Project Structure

```text
quickbill-pro/
├── index.html                  # App shell, privacy lock screen, 5 workspace tabs & modals
├── css/
│   └── styles.css              # Responsive layouts (PC/Tablet/Mobile), 4 templates & A4/A5/80mm print CSS
├── js/
│   ├── app.js                  # UI controller, live preview engine, PDF/WhatsApp export & sync loop
│   ├── store.js                # Local-first state manager, ID-based merge & optional GitHub API sync
│   └── utils.js                # INR currency, Indian words, SVG rubber stamp, canvas compressor & UPI QR
├── data/
│   └── sample-db.example.json  # Fictional schema example for the JSON database
├── icons/
│   ├── icon-192.png            # PWA / Android launcher icon (192×192)
│   └── icon-512.png            # PWA / Android splash & maskable icon (512×512)
├── manifest.json               # Web App Manifest (relative paths for GitHub Pages & Vercel)
├── sw.js                       # Network-first Service Worker with offline cache fallback
├── vercel.json                 # Clean URL configuration for Vercel deployment
├── LICENSE                     # MIT License
└── README.md                   # Complete documentation, architecture & CV guide
```

---

## 9. Tech Stack & Libraries

- **Core:** HTML5, CSS3 (Grid/Flexbox, CSS Custom Properties, `@media print`), Vanilla JavaScript (ES6+)
- **Offline & Mobile:** Progressive Web App (Web App Manifest, Service Worker Cache API), Canvas API, Web Storage API, Android TWA-ready
- **Client-Side Libraries (CDN):**
  - [`qrcode.js`](https://davidshimjs.github.io/qrcodejs/) — Dynamic UPI QR generation
  - [`jsQR`](https://github.com/cozmo/jsQR) — Multi-scale UPI QR screenshot decoding fallback
  - [`html2pdf.js`](https://ekoopmans.github.io/html2pdf.js/) — Client-side PDF invoice export
- **Optional Sync Backend:** GitHub Contents REST API (optimistic concurrency via file SHA)

---

## 10. CV / Resume & Interview Summary

### Ready-to-Use CV Bullet Points
- **QuickBill Pro — Offline-First Business Billing & Dynamic UPI Invoice PWA** *(HTML5, CSS3, Vanilla JS, REST API, PWA)*
  - Engineered a zero-inventory, Non-GST billing web & Android-ready PWA eliminating ERP bloat for small retailers, supporting **A4, A5, and 80mm thermal** `@media print` layouts across **4 customizable invoice templates**.
  - Implemented a **dynamic exact-amount UPI QR engine** (`BarcodeDetector` + multi-scale `jsQR` decoder) that extracts merchant VPAs from QR screenshots and generates bill-specific NPCI `upi://pay` codes locked to the exact total or remaining balance due.
  - Built an **interactive SVG digital rubber stamp generator** (curved `<textPath>` seals + signature rendering) and client-side `<canvas>` logo compressor, plus 1-click PDF export, CSV reporting, and WhatsApp bill sharing.
  - Designed a **local-first multi-device sync engine** using an optional private GitHub REST API store with **SHA-based optimistic concurrency**, timestamp-based ID merging, debounced writes, and background polling with zero server hosting cost.

### Interview Talking Points
- **Why no framework (Vanilla JS)?** Minimal bundle overhead, instant cold loads on low-end budget Android phones, zero dependency churn, and full control over DOM print layouts and CSS `@media print`.
- **How do you handle sync conflicts between two offline devices?** Each write uses GitHub's blob `sha` for optimistic concurrency control, and collections (`bills`, `products`, `customers`) are merged deterministically via `mergeCollectionsById()` comparing `updatedAt` timestamps instead of blindly overwriting.
- **How do you keep secrets safe in a public portfolio?** Separated private production infrastructure (credentials, live DB, signed APK) from this public showcase repository, replaced hardcoded tokens with user-supplied runtime config, and audited all files prior to publishing.

---

## Author

**Sourojit Naskar**  
GitHub: [@sourojitnaskar69](https://github.com/sourojitnaskar69)

If this project helps you or gave you an idea, feel free to leave a ⭐ on GitHub!
