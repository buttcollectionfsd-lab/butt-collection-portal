# Butt Collection Portal — Complete Code Guide

> Yeh document project ke **actual code** ko padh kar banaya gaya hai (README ke bajaye current source of truth).
> Language: Hinglish + technical terms English mein. Paths repo root se relative hain.

---

## 1. Project kya hai?

**Butt Collection (Faisalabad, Pakistan)** ke garment merchandiser ke liye ek internal web portal:

- Production orders track karna (items, GSM, colors, cartons, size breakdown XS–XL)
- Shipment deadlines aur **Late / Urgent** alerts
- Payment ledger — **Wasool** (received) aur **Bakaya** (balance due), currency **£ GBP**
- **Carton label studio** — 4 print-ready templates (default "Bold Poster" style)
- Instant exports: **Excel (.xlsx)**, **Word (.docx)**, **PDF** (work orders + labels)
- Urdu/Arabic script guard — kyunki exports Latin-only fonts use karte hain

Yeh koi public/e-commerce app nahi hai — single-company internal tool hai, bina authentication ke (localhost use ke liye).

---

## 2. Tech Stack

| Layer | Technology | Version (package.json) |
|---|---|---|
| Frontend | React | 18.3.1 |
| Build tool | Vite | 6.0.1 |
| Styling | Tailwind CSS | 3.4.16 |
| Icons | lucide-react | 0.460.0 |
| Backend | Express | 4.21.2 |
| Database | MongoDB + Mongoose (optional) | 9.12.3 |
| DB fallback | Local JSON file (`data.json`) | — |
| Excel export | ExcelJS | 4.4.0 |
| PDF export | PDFKit | 0.16.0 |
| Client PDF print | pdfjs-dist (lazy-loaded) | 6.5.438 |
| Word export | docx | 9.1.1 |
| Env config | dotenv | 18.0.10 |
| CORS | cors | 2.8.5 |

**Patterns:** koi Redux/React Router nahi — sab kuch `App.jsx` ke local state + tab switching se chalta hai. HTTP calls plain `fetch()` se hoti hain. Frontend aur backend dono ki apni `node_modules` aur `package.json` hain.

---

## 3. Kaise chalayein

**Sabse aasan (Windows):**

```bat
run-portal.bat
```

Yeh batch file:
1. `server/` mein `node server.js` (port **5000**) naya cmd window mein start karta hai
2. `client/` mein `npm run dev` (Vite, port **3000**) start karta hai
3. 4 second baad browser mein `http://localhost:3000` kholta hai

**Manual:**

```bash
# Terminal 1 — backend
cd server
npm install        # pehli baar
node server.js     # http://localhost:5000

# Terminal 2 — frontend
cd client
npm install        # pehli baar
npm run dev        # http://localhost:3000
```

**Root `package.json`** ke convenience scripts (optional):

```bash
npm run server   # cd server && node server.js
npm run client   # cd client && npm run dev
```

**Environment (`server/.env`)** — `.env.example` ka template:

```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/butt_collection
# Atlas: mongodb+srv://<user>:<pass>@cluster.mongodb.net/butt_collection?retryWrites=true&w=majority
```

> `.env` gitignored hai. Mongo na mile to server crash **nahi** hota — `data.json` par chalta rehta hai.

---

## 4. Folder Structure (actual)

```text
butt-collection-portal/
├── run-portal.bat              # One-click Windows launcher
├── package.json                # Root workspace scripts (koi dependency nahi)
├── README.md                   # Purana/partially outdated documentation
├── PROJECT_GUIDE.md            # Yeh file
├── .gitignore                  # node_modules, .env, dist, build
│
├── server/                     # Express backend
│   ├── server.js               # Saare API routes + export endpoints (688 lines)
│   ├── db.js                   # JSON fallback store + INITIAL_DATA seed (454 lines)
│   ├── data.json               # Live persisted data (JSON mode)
│   ├── data.json.urdu-backup   # Purana backup (Urdu text wala, app use nahi karta)
│   ├── .env / .env.example     # PORT + MONGO_URI
│   ├── config/
│   │   └── db.js               # Mongoose connect + auto-seeder
│   ├── models/                 # Mongoose schemas
│   │   ├── Order.js
│   │   ├── Payment.js
│   │   ├── CartonLabel.js
│   │   └── Company.js
│   ├── services/               # Document generators
│   │   ├── excelService.js     # 3-sheet styled workbook
│   │   ├── pdfService.js       # Work order, gate pass, packing list, invoice PDFs + 4 label templates
│   │   ├── buyerDocsPdf.js     # Buyer packing/weight list + buyer & bank commercial invoice PDFs
│   │   └── docxService.js      # Word work order, gate pass, packing list, invoice
│   └── utils/
│       ├── arabicScript.js     # Urdu/Arabic detect + strip + field labels
│       ├── companyInfo.js      # Factory address fallback for document headers
│       ├── gatePass.js         # Gate pass number + meta + totals
│       ├── packingList.js      # Packing list number, carton groups, weights, CBM
│       ├── invoice.js          # Invoice number + totals + payment status
│       ├── exportFormats.js    # Buyer/bank formats: rows, packing blocks, invoice details
│       └── orderNumber.js      # "6" → "ORDER #006"
│
└── client/                     # React frontend (Vite)
    ├── index.html              # Fonts (Inter, JetBrains Mono), BC favicon
    ├── vite.config.js          # port 3000 + /api proxy → 5000
    ├── tailwind.config.js      # brand blue palette
    ├── postcss.config.js
    ├── dist/                   # Vite build output (generated)
    └── src/
        ├── main.jsx            # React root
        ├── index.css           # Tailwind + scrollbar + @media print
        ├── App.jsx             # Data loading, tab routing, handlers
        ├── components/
        │   ├── Navbar.jsx
        │   ├── DashboardTab.jsx
        │   ├── OrdersTab.jsx
        │   ├── CreateOrderPage.jsx     # Full-page entry form (modal nahi)
        │   ├── OrderDetailsModal.jsx
        │   ├── PaymentLedgerTab.jsx
        │   ├── PaymentModal.jsx
        │   ├── CartonLabelTab.jsx
        │   ├── OrderDocumentsTab.jsx     # Dedicated Gate Pass / Packing List / Invoice create page (+ standalone docs)
        │   ├── ExportsTab.jsx
        │   ├── GatePassModal.jsx         # Gate pass editor + live preview + PDF
        │   ├── GatePassDocument.jsx      # Gate pass A4 paper markup
        │   ├── PackingListModal.jsx      # Packing list editor + live preview + PDF
        │   ├── PackingListDocument.jsx   # Packing list A4 paper markup
        │   ├── BuyerPackingListDocument.jsx # AQA-style buyer packing / weight list preview
        │   ├── InvoiceModal.jsx          # Invoice editor + live preview + PDF
        │   ├── InvoiceDocument.jsx       # Invoice A4 paper markup
        │   ├── BuyerInvoiceDocument.jsx  # MG-style buyer commercial invoice preview
        │   ├── BankInvoiceDocument.jsx   # AQA-style bank commercial invoice preview
        │   ├── CreateDocumentsModal.jsx  # Create/open gate pass, packing list & invoice
        │   ├── DocumentEditorModal.jsx   # Shared editor/preview shell for order documents
        │   ├── DocumentItemsEditor.jsx   # Items editor used by standalone packing list / invoice
        │   ├── PrintCenterModal.jsx      # Saved doc / computer file print karo (layout + copies)
        │   ├── ScriptWarning.jsx
        │   └── OrderModal.jsx          # ⚠️ LEGACY — kahin import nahi hota
        └── utils/
            ├── arabicScript.js
            ├── company.js      # Company/factory address helper
            ├── buyerFormats.js # Buyer/bank formats: rows, packing blocks, invoice details
            ├── gatePass.js     # Client mirror of gate pass meta/totals
            ├── packingList.js  # Client mirror of packing groups/totals
            ├── invoice.js      # Client mirror of invoice meta
            ├── printPdf.js     # PDF/Image ko browser print dialog se print karta hai (pdf.js)
            └── orderNumber.js
```

---

## 5. High-Level Architecture

```text
┌──────────────────────────────────────────────┐
│  React + Vite  (http://localhost:3000)       │
│  App.jsx  ── fetch(API_BASE = :5000/api)     │
│  <a download href="http://localhost:5000/.."> │
└───────────────────┬──────────────────────────┘
                    │ JSON / file downloads
                    ▼
┌──────────────────────────────────────────────┐
│  Express API  (http://localhost:5000)        │
│  server.js                                    │
│                                               │
│  getIsConnected() ?                           │
│    ├─ YES → MongoDB (Mongoose models)        │
│    └─ NO  → server/data.json (atomic write)  │
│                                               │
│  Services: ExcelJS | PDFKit | docx            │
└──────────────────────────────────────────────┘
```

**Important:** har read/write route pehle check karta hai `getIsConnected()` — Mongo connected hai to Mongo use hoga, warna JSON file. Dono stores ka shape same rakha gaya hai (JSON record mein `id`, Mongo doc mein `_id` → route `id` mein convert karta hai).

---

## 6. Backend Deep Dive

### 6.1 Startup flow (`server/server.js`)

1. `dotenv.config()` — `.env` load
2. Express app + `cors()` + `express.json()`
3. `connectDB()` **async** call hoti hai — await nahi hoti, isliye Mongo down ho to bhi server 5000 par start ho jata hai
4. Mongo connect hote hi `seedOrSync()` chalta hai (neeche dekhein)
5. `app.listen(PORT)` — default 5000

### 6.2 Mongo connection + auto-seeding (`server/config/db.js`)

- `MONGO_URI` (ya default `mongodb://localhost:27017/butt_collection`) se connect, `serverSelectionTimeoutMS: 5000`
- Fail hone par sirf warning log — JSON fallback continue
- **Seeding condition:** `Order.countDocuments() === 0` — sirf empty DB par `data.json` se Company, Orders, Payments, CartonLabels copy hote hain (JSON ke `id` fields remove karke)
- `getIsConnected()` = `isConnected && mongoose.connection.readyState === 1`

> Agar DB mein orders already hain to seed skip — partial seeding repair nahi karta.

### 6.3 JSON fallback store (`server/db.js`)

- `DB_PATH = server/data.json`
- `readDb()`: file na mile to `INITIAL_DATA` likh kar return; parse error par bhi `INITIAL_DATA`
- `writeDb()`: **atomic write** — pehle `data.json.tmp` likhta hai, phir `rename` karta hai
- `INITIAL_DATA` = notebook ke 5 orders (Shahid Sab), 5 payments, 2 carton labels (ALOO7, ALOO9), company profile

### 6.4 Order number formatting (`server/utils/orderNumber.js`)

```
Regex: /^(?:order|po|article|item)?\s*#?\s*(\d{1,4})$/i
"6" / "order 6" / "PO #6" / "Order #6"  →  "ORDER #006"
"ALOO9" / "JY008"                        →  waise hi rehta hai (custom buyer ref preserve)
```
Same logic client (`client/src/utils/orderNumber.js`) mein duplicate hai taake form aur server consistent rahein.

### 6.5 Urdu / Arabic script guard (`server/utils/arabicScript.js`)

**Kyun:** PDFKit/docx/ExcelJS ke Latin fonts Urdu glyphs render nahi karte — export corrupt/blank aata hai.

- Detect: Unicode ranges `0600–06FF`, `0750–077F`, `08A0–08FF`, `FB50–FDFF`, `FE70–FEFF`
- `rejectArabicPayload` middleware `POST/PUT /orders`, `POST /payments`, `POST/PUT /labels` par 400 return karta hai agar koi field mein Arabic script ho
- `sanitizeTextFields()` — Arabic chars, Arabic-wale parentheses groups, extra spaces, dangling punctuation strip karta hai; `reference` → fallback `"Wasool"`, `style` → `"Standard Style"`
- `getFieldLabel()` — path `items.0.style` ko human label `Item #1 — Style / Item Name` banata hai
- Maintenance routes: scan (list) aur clean (DB/JSON update)

Client side bhi same logic ka mirror hai: forms mein red **ScriptWarning** banner + save block + **Remove Urdu text** button.

### 6.6 API Endpoints

Base: `http://localhost:5000/api`

| Method | Route | Kya karta hai |
|---|---|---|
| GET | `/health` | Status + `database` mode + `mongoConnected` |
| GET | `/dashboard` | Company, stats, annotated orders, `recentPayments`, today date |
| GET | `/orders` | Orders list; query: `status`, `customer`, `search` (standalone documents `/orders` list mein nahi aate) |
| GET | `/orders/:id` | Single order (standalone document bhi id se milega) |
| POST | `/orders` | Naya order; totals server par recalculate hote hain |
| PUT | `/orders/:id` | Partial update; items aayein to totals + balance recalc |
| DELETE | `/orders/:id` | Order / standalone document delete (payments delete nahi hote) |
| GET | `/standalone-documents` | Bina order ke banaye gaye documents; query: `?type=gatePass\|packingList\|invoice` |
| POST | `/standalone-documents` | Naya standalone document `{ type, customer?, reference?, date? }`; `isStandalone: true`, auto `GP-###/PL-###/INV-###`, customer default `Walk-in Customer`, orderNumber default `MANUAL-###`, `date` (YYYY-MM-DD) optional — na dein to today |
| GET | `/payments` | Saari payments (date desc) |
| POST | `/payments` | Naya Wasool; linked order ka `amountReceived`/`balance` update |
| DELETE | `/payments/:id` | Payment delete; linked order se amount minus + balance recalc |
| GET | `/labels` | Carton labels |
| POST | `/labels` | Naya label |
| PUT | `/labels/:id` | Label update |
| GET | `/maintenance/arabic-scan` | Arabic-script wale saved fields list |
| POST | `/maintenance/arabic-clean` | Saare records sanitize karke save |
| GET | `/export/excel` | Full tracker workbook `.xlsx` |
| GET | `/export/pdf/order/:id` | Work order PDF |
| GET | `/export/pdf/label/:id?template=` | Carton label PDF (4 templates) |
| GET | `/export/pdf/gate-pass/:id` | Dispatch gate pass PDF (`?inline=1` iframe; `?layout=form` portrait form, `?layout=landscape-2up` A4 landscape with 2 copies) |
| GET | `/export/pdf/packing-list/:id?format=form\|buyer\|aqa` | Packing list PDF (`?inline=1` for iframe; `format=buyer` AQA block style; `format=aqa` AQA Excel-style carton table) |
| GET | `/export/pdf/invoice/:id?format=form\|buyer\|bank` | Commercial invoice PDF (`?inline=1` for iframe; `format=buyer` MG-style buyer invoice, `format=bank` AQA-style bank invoice; our format `?layout=landscape-2up` A4 landscape with 2 copies) |
| GET | `/export/docx/order/:id` | Work order Word document |
| GET | `/export/docx/gate-pass/:id` | Gate pass Word document |
| GET | `/export/docx/packing-list/:id` | Packing list Word document |
| GET | `/export/docx/invoice/:id` | Commercial invoice Word document |

**Labels ke liye DELETE endpoint nahi hai.**

### 6.7 Dashboard calculations (`GET /dashboard`)

```text
totalOrders      = orders.length
shippedOrders    = status === "Shipped"
inProgressOrders = status === "In Progress"
lateOrders       = status !== "Shipped" && deadline < today (string ISO compare)
urgentOrders     = status !== "Shipped" && 0 <= daysLeft <= 7
totalBilled      = Σ order.totalAmount
totalReceived    = Σ payment.amount          (ledger se, order fields se nahi)
balanceDue       = totalBilled - totalReceived
totalPieces      = Σ order.totalPieces
```

Har order par annotate hota hai:

```js
{ ...order,
  daysLeft: ceil((deadline - now) / 1 day),
  alert: "Shipped" | "LATE" | "Urgent (N days)" | "On time (N days)" | "Normal"
}
```

`recentPayments` = `payments.slice(-5)` — payments date **desc** sorted hain, is liye yeh technically **purani 5** deta hai, latest 5 nahi (minor bug).

### 6.8 Order create/update rules

**POST `/orders`:**
- `orderNumber` + `customer` required
- Har item normalize: `qty`, `rate`, `amount = qty × rate` (agar amount missing)
- `totalPieces = Σ qty`, `totalAmount = Σ amount`
- `orderNumber` auto-format
- **`amountReceived` hamesha 0 set hota hai**, `balance = totalAmount`
- Shipped ho to `shippedOn` default orderDate

**Advance payment kaise handle hota hai?**
Client order create karne ke baad, agar `advancePaid > 0` hai, to alag se `POST /payments` bhejta hai. Server wahan order ka `amountReceived += amount` aur `balance = totalAmount - amountReceived` karta hai. Is liye double-count nahi hota (POST order incoming amountReceived ignore karta hai).

**PUT `/orders/:id`:**
- `id`, `_id`, `__v` payload se remove
- Items aayein to totals recalc; `balance = totalAmount - amountReceived`
- Mongo mode mein `findByIdAndUpdate(..., { runValidators: false })`

**⚠️ Caveat:** editing form `advancePaid` ko order ke current `amountReceived` se prefill karta hai aur PUT usse direct set karta hai. Agar payments ledger mein multiple entries hain, order-level `amountReceived` aur ledger ka sum drift kar sakta hai.

### 6.9 Payment create/delete

**POST `/payments`:** amount > 0 required; defaults `customer="Shahid Sab"`, `date=today`, `method="Bank Transfer"`, `reference="Wasool"`; `orderId` ho to linked order update.

**DELETE `/payments/:id`:** linked order se `amountReceived -= amount` (min 0 clamp), `balance = totalAmount - amountReceived`, phir payment remove.

Order delete karne par uske payments **orphan** reh jate hain (delete nahi hote).

### 6.10 Standalone documents (bina order ke)

Orders store hi documents ka single source hai; standalone records `isStandalone: true` + `standaloneType` (`gatePass` / `packingList` / `invoice`) ke saath usi collection mein rehte hain, lekin `getAllOrders()` default inhe filter kar deta hai. Is liye `/orders` list, dashboard stats aur Excel tracker par inka koi asar nahi hota.

- `GET /standalone-documents` — sirf standalone docs (newest first, optional `?type=`)
- `POST /standalone-documents` — `{ type, customer?, reference?, date? }`; customer default `Walk-in Customer`, `orderNumber` default `MANUAL-###`; per-type number `GP-###` / `PL-###` / `INV-###` (max existing + 1), `date` (YYYY-MM-DD) optional — na dein to today; wahi date `orderDate` + `gatePassDate` / `packingDate` / `invoiceDate` mein set hoti hai
- PDF/DOCX export routes `findAnyOrder()` use karte hain, is liye standalone documents bhi same export endpoints se nikalte hain
- Frontend: `App.jsx` `standaloneDocs` state + `handleCreateStandalone` / `handleDeleteStandalone`; `OrderDocumentsTab` ka top section ("ALAG DOCUMENT — ORDER KE BAGHAIR") party/reference/date inputs + teen Create buttons + saved docs list (Open/Delete). Date input woh din set karta hai jis din document use hoga (blank/today default). Har document editor mein bhi date field editable hai (`gatePassDate` / `packingDate` / `invoiceDate`) — save karne par preview, PDF aur Word sab new date dikhate hain. Standalone Packing List / Invoice modals `DocumentItemsEditor` se items add karne dete hain; invoice `invoiceReceived` field se received amount set hota hai.

### 6.11 Export services

**`excelService.js` — `generateFullTrackerWorkbook(orders, payments, company)`**
3 sheets, styled headers/cards/borders, GBP number formats:
1. **Order Tracker** — 4 summary cards + order rows (items summary, pieces, cartons, status colors, balance)
2. **Order Details** — har line item ki row (style, GSM, color, qty, rate, amount, notes)
3. **Payment Ledger** — Billed / Received / Balance cards + payments table

**`pdfService.js`** — PDFKit, A4:
- `generateOrderPdfBuffer(order, company)` — branded header, order meta box, items table, size matrix, financial box, signature lines. Header/footer customizable: `docTitle` (blank = hidden), `docStatus` (optional badge), `footerLeft`, `footerRight`.
- `generateCartonLabelPdfBuffer(label, company, templateId)` — 4 templates:
  - `screenshot_bold` (**default**) — double border, buyer, style title, size table, bottom-left TOTAL SETS, bottom-right CTN# box
  - `classic_box` — description + top-right CTN# box + bottom full-width total
  - `minimal_clean` — rounded border, ruled lines
  - `top_ctn` — top CTN# box, buyer/sets dual box, table, bottom total

  **Style suffix editable:** `label.styleSuffix` (default `SET`) style title ke aage ka lafz control karta hai — `SUIT`, `PCS` ya khali (to title mein kuch nahi judta, exactly jo type kiya wohi chhapta hai). Wahi suffix TOTAL wording bhi badalta hai (`70 SETS` / `70 SUITS` / sirf `70`). Preview (CartonLabelTab) aur PDF dono same logic use karte hain.

  **Master line optional:** `label.masterLabel` (default `MASTER`) + `label.masterValue` (free text, e.g. `6 PCS`). Value khali = label par kuch nahi aata. `screenshot_bold` mein TOTAL aur CTN # ke beech teesra MASTER box banta hai; baaki 3 templates mein total ke neeche chhoti line.

  **CTN # marker guide:** `label.ctnGuide` = `line` (default) ya `none`. `line` par CTN box ke andar seedhi horizontal line print hoti hai taake marker se `1 - 39`, `2 - 39` seedha likha jaye; `none` = bilkul khali box. Setting CartonLabelTab ke "CTN # Box — Marker Line" toggle se save hoti hai (screenshot_bold, classic_box, aur minimal/top_ctn ke inline line par bhi lagu). CTN box ab sab se wide element hai (TOTAL 122pt / MASTER 86pt / CTN 218pt with master; 12pt gaps).
- `generateGatePassPdfBuffer(order, company)` — legacy blue-header gate pass (kept as fallback).
- `generateGatePassFormPdfBuffer(order, company, { copies, blank })` — factory stationery form: company header + GATE PASS box (OUTWARD/RETURNABLE checkboxes, SR. NO.), underlined Party/Date/Through/Vehicle/Driver fields, 12-row SR · DESCRIPTION · BORA / CTN · QTY (PCS) · WEIGHT (KG/G) · REMARKS table with Total row (bora + pcs + weight totals; wazan unit `gatePassWeightUnit` = kg ya g — grams bina comma print hote hain) aur table ke neeche bold `Total Weight: 127050 g` line, dispatch reference strip, 3 signature lines. `copies: 1` → A4 portrait; `copies: 2` → A4 landscape sheet with two identical copies side by side + dashed cut guide. 12 se zyada items hon to har page 12 rows ke saath continuation sheet banti hai (2-up mein har sheet par do copies). `blank: true` → empty form for handwriting.
- `generatePackingListPdfBuffer(order, company)` — 8-field meta, colour/size breakdown table, carton details (range, description, pcs/carton, cartons, pcs), weight & volume box (net/gross/CBM), notes, 2 signatures.
- `generateInvoicePdfBuffer(order, company, { copies })` — invoice meta + payment status badge, bill-to box, items table, totals, three financial cards (subtotal/received/balance), notes & bank details, signature. `copies: 2` → A4 landscape sheet with two scaled copies side by side + dashed cut guide (12 line items tak; zyada items par single-copy pages).

**`docxService.js`** — editable Word documents:
- `generateOrderDocx(order, company)` — company header, meta table, items table (with total row), ledger section, signature block. `docTitle`, `docStatus`, `footerLeft`, `footerRight` bhi print hote hain.
- `generateGatePassDocx(order, company)` — same gate-pass form structure in Word: header block + GATE PASS box, underlined party/transport fields, 12-row table, bold `Total Weight:` line, reference strip, 3 signature lines, footer note.
- `generatePackingListDocx(order, company)` — size breakdown, carton details, weight table with blanks when values are empty, notes, 2 signatures.
- `generateInvoiceDocx(order, company)` — meta table, items, totals table, notes/bank table, signature.

All order documents share the company address fallback (`server/utils/companyInfo.js` → client `utils/company.js`): **Ayub Colony, Fsd, Street No 9, Center Mill Road** (factory / office).

**Gate pass editability:** gate pass ke har visible element ke overrides order par save hote hain — `gatePassTitle`, `gatePassGeneratedOn`, `gatePassCompanyName/Tagline/Address`, `gatePassCustomer`, `gatePassOrderNo` + `gatePassOrderLabel` (reference line ka label; default "Order #" — user yahan "GP No." bhi likh sakta hai), `gatePassTotalWeightLabel` + `gatePassTotalWeightValue` (table ke neeche wali total weight line ka label/value manually editable; value khali = rows ka auto total), `gatePassPreparedBy/AuthorizedBy/ReceivedBy`, `gatePassFooterNote`, aur `gatePassItems[]` (style/description, GSM, color, cartons=bora, qty, weight, remarks) — har dispatch line alag row. Agar bora-wise sirf wazan likhna ho, `gatePassPcsMode = 'total'` + `gatePassTotalPcs` (e.g. 199) — rows ke pcs khali rehte hain aur Total row mein hi total pieces print hote hain. `gatePassThrough` + `gatePassDriverCell` blank-form ke Through Mr. / Driver Cell No. fields bharte hain. Wording detail `gatePassVehicle`, `gatePassDriver`, `gatePassDestination`, `gatePassPurpose`, `gatePassRemarks` reference strip mein print hoti hai. Empty override ka matlab fallback (company profile / order items). Shared logic `server/utils/gatePass.js` + client `utils/gatePass.js`; PDF/Word/preview teeno same values use karte hain.

**Gate pass print layouts:** `GatePassModal` mein **Print Layout** toggle — `1 per page` (A4 portrait, 12 rows), `Compact` (A4 portrait, sirf itni rows jitne items — khali numbered lines nahi, signatures table ke qareeb), `2 copies (2 pages)` (do full-size portrait pages, har page par ek copy) ya `2 per page` (A4 landscape, do copies ek paper par, beech mein dashed cut guide). Toggle PDF + inline preview URL dono ko `?layout=form` / `?layout=landscape-2up` bhejta hai; in-app paper preview bhi do copies dikhata hai. Wohi **Print Layout** toggle ab `InvoiceModal` mein bhi hai (invoice do chhoti copies ek landscape page par, 12 items tak).

**Buyer / bank document formats:** `PackingListModal` aur `InvoiceModal` mein **Document Format** toggle + `PrintCenterModal` mein format picker:

| Document | Format | Kya milta hai |
|---|---|---|
| Packing List | Our Format | Butt Collection factory packing list (colour/size breakdown, carton details, weights) |
| Packing List | Buyer Format | AQA style packing / weight list — letterhead, ORDER #/CUSTOMER/DATED/TOTAL CARTONS/TOTAL PCS strip, 30-pcs carton-mix blocks with black XS–XL size header, Pcs / Colour, Total Pcs / Carton, Total PCS, block TOTAL, footer carton/pcs/weight summary and carton-size note |
| Packing List | AQA Export Format | Excel-style grid: exporter + Date/Invoice#/Contract#/PO#/Term of Delivery/Term of Payment, importer + Style#/Description/Composition, Marks & nos + Description of goods, one table per style (CARTON #, TOTAL CARTONS, COLOR/RATIO, XS–XL, TOTAL QTY-SETS, net/gross weights, carton L/W/H, volume CBM), style TOTAL rows, grand TOTAL, FOR <company> / EXPORT MANAGER signature. `format=aqa` |
| Invoice | Our Format | Butt Collection commercial invoice (1 per page ya 2-up landscape) |
| Invoice | Buyer Invoice | MG style buyer commercial invoice — rounded consignee/notify boxes, yellow bank + F.I highlight, shipping-marks table, statement on origin |
| Invoice | Bank Invoice | AQA style bank commercial invoice — gradient letterhead, PO#/style#/CTN# grid, colour rows, say value, DCTS declaration, bank account box, export manager signature |

PDF query `?format=form|buyer|aqa|bank` (packing list: `form|buyer|aqa`) — `format=buyer|aqa|bank` ignore karta hai `layout` ko; Word export sirf Our Format mein milta hai. Shared data shaping: `server/utils/exportFormats.js` (server) aur `client/src/utils/buyerFormats.js` (preview; AQA ke liye `buildAqaTables`). PDF generators `server/services/buyerDocsPdf.js`; previews `BuyerPackingListDocument.jsx`, `AqaPackingListDocument.jsx`, `BuyerInvoiceDocument.jsx`, `BankInvoiceDocument.jsx`.

**Derived numbers:** gate pass `GP-###`, packing list `PL-###`, invoice `INV-###`, where `###` comes from the order number digits. Inline PDFs use `Content-Disposition: inline`, downloads use `attachment`.

---

## 7. Frontend Deep Dive

### 7.1 `App.jsx` — application controller

**API base:** hardcoded `const API_BASE = 'http://localhost:5000/api'`.

**State:**

| State | Kaam |
|---|---|
| `activeTab` | `dashboard` / `orders` / `create-order` / `documents` / `ledger` / `labels` / `exports` |
| `company`, `stats`, `orders`, `payments`, `labels`, `todayDate`, `database` | Server data |
| `editingOrder` | Edit mode ke liye order |
| `selectedOrderDetails` | Details modal |
| `gatePassOrder`, `packingListOrder`, `invoiceOrder` | Document editor modals (live preview + PDF) |
| `documentCreateOrder` | "Create Order Documents" modal; naye order save par khud khulta hai |
| `isPaymentModalOpen` | Wasool modal |
| `toast` | Bottom-right notification |
| `cleaningStoredUrdu` | Maintenance cleanup busy state |

**`loadData(silent)`:** 4 parallel fetches (`/dashboard`, `/orders`, `/payments`, `/labels`). `silent=true` par spinner nahi (optimistic updates ke baad background refresh). Dashboard fail = poora error screen + retry.

**Handlers:** `handleSaveOrder` (POST/PUT + advance payment entry), `handleDeleteOrder`, `handleUpdateOrderStatus`, `handleSavePayment`, `handleDeletePayment`, `handleSaveLabel`, `handleCleanStoredUrdu`, plus document saves `handleSaveGatePass`, `handleSavePackingList`, `handleSaveInvoice`. Sab optimistic updates + silent reload use karte hain; document saves partial fields `PUT /orders/:id` se bhejte hain aur modal state merge karte hain. `handleOpenDocument(type, order)` dedicated documents tab se already-created document seedha editor mein kholta hai.

**Create Documents flow:** naya order save hone par `handleSaveOrder` `setDocumentCreateOrder(savedOrder)` karta hai, jisse `CreateDocumentsModal` khulta hai (Gate Pass / Packing List / Invoice). `handleCreateDocument(type, order)` pehle default number + date + terms `PUT /orders/:id` se save karta hai (taake document "created" ban jaye), phir wahi document editor khol deta hai. Entry points: Navbar ka **Gate Pass / Invoice / Packing** tab (`OrderDocumentsTab`), Dashboard banner ka amber shortcut, Orders table ke **Create Docs** button, Order Details ke **Create Documents** button, aur Exports Hub ka order selector.

**Standalone documents flow:** `OrderDocumentsTab` ke top section se party/reference/date dekar seedha `POST /standalone-documents` hota hai (koi order select karne ki zaroorat nahi), phir wahi document editor khulta hai. Date woh din hoti hai jis din gate pass/document use hoga. Standalone docs `standaloneDocs` state mein aate hain aur usi section se Open/Delete hote hain; orders/dashboard/Excel se bahar rehte hain. Order-linked documents ki date bhi editor ke date field se badli ja sakti hai — save hone par PDF/Word dono update ho jate hain.

Yeh bhi karta hai: saved records mein `findArabicIssues(orders/payments/labels)` scan karke top par cleanup banner dikhana.

### 7.2 Components

| Component | Type | Highlights |
|---|---|---|
| `Navbar` | Layout | 7 tabs (incl. **Gate Pass / Invoice / Packing**), Mongo/local DB badge, today date, Billed/Balance ticker, +New Order highlight |
| `DashboardTab` | Tab | KPI cards (orders, shipped, in progress, late/urgent), GBP financial cards (Billed/Wasool/Bakaya), amber **Gate Pass / Invoice / Packing** shortcut, urgent orders list, recent orders table |
| `OrdersTab` | Tab | Search (order #, customer, notes, style), status filters `All/In Progress/Shipped/Urgent/Late`, inline status `<select>`, **Create Docs** button per row, Gate Pass / Packing List / Invoice editors, Work Order/PDF/Excel viewer, PDF/Word/Edit/Delete actions |
| `CreateOrderPage` | Full page | 5 sections: order/customer meta, items + size matrix, advance payment, notes, document header/footer/status. Add/duplicate/remove items, auto amount, auto qty from sizes, live preview, sticky totals bar. Save par documents-create modal auto khulta hai |
| `OrderDetailsModal` | Modal | Meta badges, items table, size matrix, ledger summary, notes, status toggle, Create Documents, Gate Pass / Packing List / Invoice shortcuts, in-app View (Work Order/PDF), Word/PDF export, Edit |
| `PaymentLedgerTab` | Tab | 3 summary cards, search, payments table, delete. **Edit nahi hai** |
| `PaymentModal` | Modal | Optional order select (auto-fill customer/notes), amount, date, method, reference, notes, Urdu guard |
| `CartonLabelTab` | Tab | 4 template cards, label customizer (buyer/style/carton#, color-size rows), live preview, print, PDF export, save label, ALOO7/ALOO9 presets |
| `OrderDocumentsTab` | Tab | Do hisse: **Alag Document** (bina order ke — party/reference/date inputs + 3 Create buttons + saved standalone docs Open/Delete) aur **order-linked** section (order selector + summary, three large cards with Created/Not created status, number/date, **Create** ya **Open** button) |
| `ExportsTab` | Tab | 3 cards: Excel tracker, Word order (order select), PDF label/order + View buttons; top par **Create / Manage Order Documents** order selector; Gate Pass / Packing List / Invoice blocks with View, PDF and Word |
| `CreateDocumentsModal` | Modal | Teen document cards (number + date + Created/New status), Create/Open buttons; create karte hi editor + PDF/Word khul jata hai |
| `DocumentEditorModal` | Modal shell | Shared left editor + right Document/PDF tabs, dirty-state pill, optional `pdfQuery` + layout toggle, save + **Print (full settings)** + PDF/Word/new-tab actions |
| `PrintCenterModal` | Modal | Saved document ya computer file choose karke print: doc type, layout (1/2 per page), copies; browser print dialog paper/orientation/margins/scale ke liye |
| `DocumentItemsEditor` | Shared editor | Standalone packing list / invoice ke liye items rows (style, GSM, color, qty, cartons/rate, computed amount) add/remove |
| `GatePassModal` / `PackingListModal` / `InvoiceModal` | Modal wrappers | Field definitions + defaults + paper preview wired into `DocumentEditorModal`; Gate Pass additionally has grouped header/details/signature sections and a full dispatch-items editor (add/remove/reset rows); Gate Pass aur Invoice dono mein **Print Layout** toggle (1 per page / 2 per landscape page), invoice ka 2-up preview bhi do copies dikhata hai; Packing List aur Invoice mein **Document Format** toggle (Our / Buyer / Bank) jo preview aur PDF dono badalta hai |
| `GatePassDocument` / `PackingListDocument` / `InvoiceDocument` | Shared | A4 paper markup mirroring the PDF output with the factory address; gate pass matches the factory's pre-printed stationery form (GATE PASS box, underlined transport fields, 12-row table, 3 signatures) and uses all editable overrides |
| `WorkOrderDocument` | Shared | A4 work-order paper markup (docTitle/docStatus/footer/financials) — form preview + viewer dono use karte hain |
| `WorkOrderPreview` | Modal | Live form preview overlay |
| `DocumentViewerModal` | Modal | Tabs: Work Order / PDF (inline iframe) / Excel (HTML sheet preview), plus download shortcuts |
| `ExcelWorkbookPreview` | Shared | Order Tracker / Order Details / Payment Ledger sheets HTML tables mein, bina `.xlsx` download |
| `ScriptWarning` | Shared | Red banner, max 4 issues list, "Remove Urdu text" action |
| `OrderModal` | ⚠️ Legacy | Kahin import nahi hota; CreateOrderPage iski jagah le chuka hai |

### 7.3 Size matrix ↔ Qty logic (`CreateOrderPage`)

- Size inputs (`xs,s,m,l,xl`) mein value daalte hi: `qty = xs+s+m+l+xl`, aur `amount = qty × rate`
- Qty ya Rate manually change karein to `amount = qty × rate`
- Size-breakdown edit qty ko overwrite karta hai (agar total sizes > 0)
- `orderNumber` field `onBlur` par `formatOrderNumber()` se auto-format hota hai
- Validation: order number, customer required; Arabic script ho to save block
- Save payload mein `totalPieces`, `totalAmount`, `amountReceived = advancePaid`, `balance = totalAmount - advancePaid` jata hai

### 7.4 Carton label logic (`CartonLabelTab`)

- Template preview React/Tailwind se render hota hai (print CSS: `.no-print` hide)
- Row size edit par `row.total = xs+s+m+l+xl`
- Uske baad `setsPerCarton = totalSets = Σ row.total` (manual override bhi possible)
- Style title ke saath `SET` auto-append hota hai (e.g. `ALOO7` → `ALOO7 SET`)
- Export PDF URL: `/api/export/pdf/label/:id?template=<activeTemplate>`

### 7.5 Printing (Print Center + modal Print)

- `utils/printPdf.js` PDF ko pdf.js se (lazy-loaded chunk, `intent: 'print'` — background tab mein bhi atakta nahi) images mein render karta hai, phir ek hidden iframe (210×297mm, off-screen) mein print-ready HTML likh kar `iframe.contentWindow.print()` chalata hai. Print dialog mein user paper size, orientation, margins, scale aur printer copies set karta hai; in-app `copies` PDF pages ko repeat karta hai.
- Computer ki file: PDF → same pipeline; image → direct print; Word support nahi (pehle PDF mein save karein).
- `OrderDocumentsTab` ka **Print Center** saved order/standalone document ya computer file print karta hai; har document modal ka **Print (full settings)** button current layout ke saath seedha print dialog kholta hai.
- **A4 Paper Check** (Print Center + document modal): `getPdfPrintStats()` PDF ki aakhri page ko halka render karke batata hai kitne A4 pages hain, orientation kya hai, aur aakhri page kitna % bhara / khali hai. Patli lines (frame, 2-up cut guide) aur page ke bilkul neeche wala isolated footer ignore hote hain, is liye estimate asli content tak ginta hai. Copies ke saath total sheets bhi dikhti hain (`pages × copies`).
- Koi popup/window nahi khulta (pehle naya print window render se pehle focus le leta tha jis se pdf.js rendering ruk jati thi — ab render foreground tab mein hota hai, phir iframe print karta hai).

### 7.6 Frontend API calls — sab `localhost:5000` par

`App.jsx`, `OrdersTab.jsx`, `OrderDetailsModal.jsx`, `DashboardTab.jsx`, `ExportsTab.jsx`, `CartonLabelTab.jsx` mein direct `http://localhost:5000/...` URLs hain. `vite.config.js` mein `/api` → `:5000` proxy bhi configured hai, lekin code mostly use nahi karta. Deploy karne ke liye in URLs ko env-based banana padega.

---

## 8. Data Model

### 8.1 Shapes (JSON / Mongo common)

**Order**
```js
{
  id,                    // JSON: "ord-*" ; Mongo: _id se mapped
  orderNumber: "ORDER #001",
  customer, manufacturer: "Butt Collection", dispatchCity: "Faisalabad",
  orderDate, deadline, shippedOn,       // "YYYY-MM-DD" strings
  status: "In Progress" | "Shipped",    // enum — Late/Urgent sirf computed alerts
  totalPieces, totalAmount, amountReceived, balance,
  notes,
  docTitle: "MERCHANDISER WORK ORDER",   // blank string = heading hidden
  docStatus: "",                          // optional badge, e.g. APPROVED
  footerLeft: "Prepared by Merchandiser",
  footerRight: "Authorized Signature / Factory",
  items: [{
    id?, style, gsm, color,
    sizeBreakdown: { xs, s, m, l, xl },
    cartons, setsPerCarton, qty, rate, amount
  }]
}
```

**Payment**
```js
{ id, orderId, orderNumber, customer, date, amount,
  method: "Bank Transfer" | ..., reference, notes }
```

**CartonLabel**
```js
{ id, buyer, style, description,
  cartonNo, totalCartons, masterCartons, setsPerCarton, totalSets,
  countryOfOrigin: "MADE IN PAKISTAN",
  manufacturer: "BUTT COLLECTION FAISALABAD",
  rows: [{ color, xs, s, m, l, xl, total }],
  notes }
```

**Company**
```js
{ name: "Butt Collection", city: "Faisalabad", country: "Pakistan",
  phone, currency: "£", currencyCode: "GBP", tagline,
  bank: { accountTitle: "FARHAN FAISAL", bankName: "Meezan Bank",
          accountNo: "04060106360449", iban: "PK20MEZN0004060106360449",
          branch: "Dijkot Road", city: "Faisalabad", swift: "" } }
```
> `company.bank` ko Payment Ledger ka "Bank Payment Details" card aur `/api/export/pdf/bank-details` one-pager use karte hain. Values blank/placeholder phone ho to PDF mein phone nahi chhapta.`swift` blank ho to SWIFT row skip ho jati hai.

### 8.2 Seed vs live data

- **Seed (`db.js` → `INITIAL_DATA`):** 5 orders (Order #001–#005), 5 payments, 2 labels (ALOO7, ALOO9), cumulative diary-style balances (3168 → 6329.50 → 11341.50 → 9869.50 → 21013.50).
- **Live `server/data.json` (current repo state):** **6 orders** — 5 seed + `ORDER #010` (In Progress, £7,672.50), balances per-order (`totalAmount - amountReceived`) style mein, e.g. ORDER #002 balance `3161.50`, ORDER #004 balance `-1472.00` (over-received).
- **`data.json.urdu-backup`:** cleanup se pehle ka backup — notes/styles Urdu mein, order numbers `"Order 1"` format. App isse read nahi karta.

### 8.3 Key business formulas

```text
item.amount      = qty × rate
order.totalPieces = Σ item.qty
order.totalAmount = Σ item.amount
order.balance     = order.totalAmount - order.amountReceived   (per-order, live data)

dashboard.balanceDue = Σ order.totalAmount - Σ payment.amount  (global ledger)
label.setsPerCarton  = Σ label.rows[].total
label.rows[].total   = xs + s + m + l + xl
```

> Note: seed data ke cumulative balances ka total aur global ledger formula dono ka result same tha (£21,013.50), lekin UI edits ke baad per-order balances store hote hain. Dashboard global calculation (billed − payments) hi use karta hai.

---

## 9. Known Quirks / Limitations (code padhne par mile)

1. **`OrderModal.jsx` dead code hai** — koi import nahi; edit/new order ab `CreateOrderPage.jsx` se hota hai.
2. **`recentPayments = payments.slice(-5)`** — descending sort ki wajah se oldest 5 deta hai.
3. **Hardcoded `http://localhost:5000`** frontend ke kai components mein — deployment ke waqt badalna padega; CORS bhi open hai.
4. **No authentication / no tests** — purely local/internal tool.
5. **Order delete se payments delete nahi hote** — ledger mein orphan entries reh sakti hain.
6. **Edit se ledger drift** — order ka `amountReceived` direct set hota hai, payment entries adjust nahi hoti.
7. **Labels ka DELETE endpoint nahi** — sirf create/update.
8. **Mongo seeding sirf empty DB par** — adhoora seed self-heal nahi karta.
9. **Status enum sirf 2 values** — "Late"/"Urgent" computed alert hain, real status nahi.
10. **`data.json.urdu-backup`** app ke liye irrelevant hai — sirf historical backup.
11. **README purana hai** — JSON-only store, 5 orders, order dates (e.g. Order 4 = 15 Nov) mention karta hai; current code/data alag hai. Is guide ko follow karein.
12. **Server frontend build serve nahi karta** — `client/dist` alag se host karna padega ya `express.static` add karna hoga.

---

## 10. Common Change Guide

| Karna ho | Kahan edit karein |
|---|---|
| Naya order field add | `server/models/Order.js` → `CreateOrderPage.jsx` form → `server.js` POST/PUT normalize → exports (excel/pdf/docx) |
| Naya carton label template | `pdfService.js` (PDF) + `CartonLabelTab.jsx` (preview card + JSX) + `ExportsTab.jsx` dropdown |
| Naya export format/route | `server.js` export section + naya service file + `ExportsTab.jsx` card |
| Gate pass / packing / invoice field add | `Order.js` + `server.js` POST + server & client utils + PDF/DOCX generator + Document JSX + modal field list |
| Factory address change | `server/utils/companyInfo.js` + `client/src/utils/company.js` + `Company` model/data |
| Currency/company info change | `server/db.js` INITIAL_DATA + Mongo `Company` doc + hardcoded `£` strings |
| Urdu guard rules change | `server/utils/arabicScript.js` + `client/src/utils/arabicScript.js` (dono mirror) |
| API base configurable | `App.jsx` + direct links (`OrdersTab`, `ExportsTab`, `OrderDetailsModal`, `CartonLabelTab`, `DashboardTab`) |
| Dashboard KPI change | `server.js` `/api/dashboard` + `DashboardTab.jsx` cards |

---

## 11. Quick Verification Commands

```bash
# Backend health + DB mode
curl http://localhost:5000/api/health

# Dashboard JSON
curl http://localhost:5000/api/dashboard

# Arabic-script scan (stored records)
curl http://localhost:5000/api/maintenance/arabic-scan

# Excel download (browser)
http://localhost:5000/api/export/excel

# Order documents (PDF inline / Word download)
http://localhost:5000/api/export/pdf/gate-pass/ord-1?inline=1
http://localhost:5000/api/export/docx/packing-list/ord-1
http://localhost:5000/api/export/pdf/invoice/ord-1?inline=1

# Bank / payment details one-pager (client ko bhejne ke liye)
http://localhost:5000/api/export/pdf/bank-details
http://localhost:5000/api/export/pdf/bank-details?ref=ORDER%20%23005&amount=21013.50

# Frontend production build
cd client && npm run build
```

---

**Summary:** Yeh ek single-company garment merchandising portal hai — React (Vite + Tailwind) frontend, Express backend, MongoDB optional with JSON file fallback, aur ExcelJS/PDFKit/docx se document generation. Business core: orders + size matrix, wasool/bakaya ledger, carton label studio, aur Urdu-free data entry taake exports clean rahein. Har order ke saath Gate Pass, Packing List aur Commercial Invoice auto-derived documents bhi edit, view aur PDF/Word export ke liye tayyar hain.
