# Nitiyadhikar (नित्याधिकार) — Development Progress & Work Tracker

> **Last Updated:** October 18, 2026  
> **Repository:** `PatilTanishkaa/Nitiyadhikar`  
> **Branch:** `tanishka`  
> **Team:** The Legal Trio (Arya Dandnaik, Komal Mhaske, Tanishka Patil)

---

## 📌 Executive Summary

**Nitiyadhikar** is an AI-powered legal guidance and document simplification platform tailored for Indian citizens. It bridges the gap between complex legal jargon and everyday understanding by translating legal notices, agreements, court summons, and official correspondence into clear, accessible language in **English, Hindi (हिंदी), and Marathi (मराठी)**.

---

## 🏆 Completed Milestones & Work Done

### 1. Backend Core & Authentication System
- [x] **Express 5 API Architecture:** REST API with CORS, JSON body parser, and route modularization.
- [x] **User Management & MongoDB Atlas Integration:** Mongoose schemas for user credentials with encrypted passwords using `bcryptjs`.
- [x] **Resilient Database Layer with Automatic Local Fallback (`server.js`):**
  - Attempts primary `MONGO_URI` (MongoDB Atlas) with a fast 4-second timeout.
  - Automatically falls back to local MongoDB (`mongodb://127.0.0.1:27017/nityadhikar`) if Atlas connection times out or IP is not whitelisted.
  - Guarantees seamless local development without blocking signup/login flows.
- [x] **Auth Controller Guardrails (`authController.js`):**
  - Database readiness check (`readyState === 1`) before executing queries to prevent 10-second Mongoose buffering timeouts.
  - Descriptive 503 error handling if database is unreachable, replacing mystery "Server error" messages.
- [x] **JWT Security Layer:** 
  - Token signing and verification middleware (`authMiddleware.js`).
  - Protected endpoints: `/api/auth/profile` and `/api/documents/simplify`.
  - Expiration enforcement (`JWT_EXPIRES_IN=1d`).
- [x] **Resilient Server Startup (`server.js`):**
  - Express server starts listening on port `5000` immediately, decoupled from MongoDB connection delays.
  - Added system diagnostic endpoint: `GET /api/health` reporting server, DB, and AI provider status.

### 2. Legal Document Simplification Engine (Phase 1)
- [x] **Secure File Upload Pipeline (`documentRoutes.js`):**
  - Multer disk storage using isolated `backend/temp_uploads/` directory.
  - 10 MB strict upload ceiling (`FILE_TOO_LARGE` / 413 error handling).
  - MIME-type & extension validation (`.pdf`, `application/pdf`).
- [x] **Binary Magic Byte Verification (`pdfService.js`):**
  - Inspects initial buffer bytes for `%PDF-` signature.
  - Rejects spoofed text files masquerading with `.pdf` extensions (`INVALID_PDF_SIGNATURE` / 400).
- [x] **Digital Text Extraction (`pdfService.js`):**
  - Extracts raw text and detects page count using `pdf-parse`.
  - Enforces 60,000 character document safety limit (`TEXT_LIMIT_EXCEEDED` / 413).
  - Detects scanned/image-only PDFs lacking digital text layers (`NO_TEXT_FOUND` / 422).
- [x] **AI Provider Service Layer (`aiProviderService.js`):**
  - Pluggable adapter pattern supporting Google Gemini and OpenAI.
  - Upgraded to active model **`gemini-3.5-flash-lite`** with sub-second response times.
  - Strict JSON Schema output enforcement:
    - `documentType`: Identified legal instrument type
    - `languageDetected`: Original language detected
    - `plainLanguageSummary`: Layman explanation
    - `parties`: Extracted parties and their roles
    - `importantDates`: Explicit dates with context
    - `deadlines`: Explicit time windows with verbatim excerpts
    - `financialAmounts`: Amounts, claims, or penalties
    - `obligationsAndDemands`: Required actions of the recipient
    - `uncertainties`: Ambiguities, contradictory clauses, or missing info
    - `suggestedNextSteps`: Non-prescriptive informational steps
    - `disclaimer`: Mandatory legal warning
- [x] **Multilingual Legal Instructions:**
  - **English (`en`):** Plain, jargon-free explanations.
  - **Hindi (`hi`):** Clear Devanagari translation with English statutory terms in parentheses (e.g., `कानूनी नोटिस (Legal Notice)`).
  - **Marathi (`mr`):** Accessible Marathi translation with English statutory terms in parentheses (e.g., `जामीनपात्र गुन्हा (Bailable Offence)`).
- [x] **Indian Legal Guardrails:**
  - Strict prohibition against hallucinating unmentioned dates, sections, or penalties.
  - Mandatory disclaimer on every response stating output is educational and not formal counsel.
- [x] **Automatic Disk Cleanup:**
  - Temporary files cleaned up in `finally` block on both success and error paths.

### 3. Automated Test Suite & Verification (`test_simplifier.js`)
- [x] **25/25 Tests Passing (`npm test`):**
  - **Group 1:** PDF signature magic bytes validation and anti-spoofing rejection.
  - **Group 2:** Digital text extraction, page counting, zero-byte PDF handling (400), corrupt PDF handling (400/422), oversized document boundary (413).
  - **Group 3:** AI response normalization, array enforcement, and disclaimer injection.
  - **Group 4:** Multilingual system prompt generation for English, Hindi, and Marathi.
  - **Group 5:** Graceful offline AI handling and missing key errors (503).
  - **Group 6:** Authentication & JWT security boundaries (missing token 401, expired token 401, valid token acceptance).
  - **Group 7:** Temporary upload file cleanup verification.

### 4. Frontend Application (`frontend/`)
- [x] **Vite + React Single-Page Application (SPA):**
  - Fast HMR development setup.
  - Clean branding with curated color palette:
    - Gold / Mustard: `#F69B08`
    - Charcoal / Black: `#000000`
    - Warm Background: `#FFF8EA`
- [x] **Document Analysis UI Component (`DocumentAnalysis.jsx`):**
  - Drag-and-drop / click-to-upload PDF file picker with file size validation.
  - Language selection toggle: English, Hindi (हिंदी), Marathi (मराठी).
  - Real-time loading indicator with legal status stages.
  - Structured results layout:
    - Summary banner & document classification badge.
    - Tabbed view: Parties, Deadlines, Financial Amounts, Obligations, Uncertainties, Next Steps.
    - Verbatim deadline quote callouts with warning badges.
    - Prominent educational disclaimer banner.
    - Error callout with actionable user instructions.
- [x] **API Client Services:**
  - `documentApi.js`: Handles multipart PDF upload, Bearer token injection, and structured response parsing.
  - `authApi.js`: User signup and login fetch requests.
  - `userApi.js`: Authenticated user profile retrieval.

---

## 🗂️ Project File Structure

```
Nitiyadhikar/
├── backend/
│   ├── controllers/
│   │   ├── authController.js         # Signup & Login business logic
│   │   └── documentController.js     # PDF simplification pipeline controller
│   ├── middleware/
│   │   └── authMiddleware.js         # JWT Bearer token authentication middleware
│   ├── models/
│   │   └── userModel.js              # Mongoose User schema & password hashing
│   ├── routes/
│   │   ├── authRoutes.js             # /api/auth routes
│   │   └── documentRoutes.js         # /api/documents routes (Multer upload)
│   ├── services/
│   │   ├── aiProviderService.js      # Gemini/OpenAI adapter & prompt guardrails
│   │   └── pdfService.js             # PDF signature check & text extraction
│   ├── temp_uploads/                 # Transient upload buffer (auto-cleaned)
│   ├── .env.example                  # Environment variable template
│   ├── package.json                  # Express, Mongoose, Multer, pdf-parse
│   ├── server.js                     # Server entrypoint with /api/health
│   └── test_simplifier.js            # 25-test verification suite
│
├── frontend/
│   ├── public/                       # Static public assets
│   ├── src/
│   │   ├── components/
│   │   │   └── DocumentAnalysis.jsx  # Legal document upload & analysis UI
│   │   ├── pages/
│   │   │   └── Dashboard.jsx         # User dashboard layout
│   │   ├── services/
│   │   │   ├── authApi.js            # Auth network requests
│   │   │   ├── documentApi.js        # Document simplify network requests
│   │   │   └── userApi.js            # User profile network requests
│   │   ├── App.jsx                   # Router & application shell
│   │   └── index.css                 # Global styling & brand tokens
│   ├── .env.example                  # Frontend API URL configuration
│   └── package.json                  # React, React-DOM, React Router, Lucide
│
├── WORK_LOG.md                       # This progress tracker & work log
└── README.md                         # Project overview and specifications
```

---

## 📡 API Endpoint Reference

| Method | Endpoint | Auth Required | Description | Status |
| :--- | :--- | :---: | :--- | :---: |
| `GET` | `/` | No | Server connectivity check | ✅ Verified |
| `GET` | `/api/health` | No | Diagnostic status (server, DB, AI provider) | ✅ Verified |
| `POST` | `/api/auth/signup` | No | Register new user account | ⏳ Needs DB IP whitelist |
| `POST` | `/api/auth/login` | No | Authenticate user & receive JWT token | ⏳ Needs DB IP whitelist |
| `GET` | `/api/auth/profile` | Yes (Bearer) | Retrieve authenticated user profile | ✅ Verified |
| `POST` | `/api/documents/simplify` | Yes (Bearer) | Upload PDF & receive structured legal simplification | ✅ Verified |

---

## ⚙️ Environment Variables Reference

### Backend (`backend/.env`)
```ini
PORT=5000
CLIENT_URL=http://localhost:5173

# MongoDB Atlas Connection
MONGO_URI=mongodb+srv://<user>:<password>@cluster.mongodb.net/dbname

# Authentication
JWT_SECRET=your_super_secret_key_12345
JWT_EXPIRES_IN=1d

# AI Configuration
AI_PROVIDER=gemini
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
```

### Frontend (`frontend/.env`)
```ini
VITE_API_BASE_URL=http://localhost:5000/api
```

---

## 🚀 How to Run & Verify

### 1. Run Automated Test Suite
```bash
cd backend
npm test
```
*Expected: 25 Passed, 0 Failed.*

### 2. Start Backend Server
```bash
cd backend
npm run dev
```
*Server runs on `http://localhost:5000` with hot-reloading via nodemon.*

### 3. Check API Health
```bash
curl http://localhost:5000/api/health
```

### 4. Start Frontend
```bash
cd frontend
npm run dev
```
*Vite dev server starts on `http://localhost:5173`.*

---

## 📋 Next Priorities & Future Scope

1. **MongoDB Atlas IP Whitelist:**
   - Whitelist the current developer IP in MongoDB Atlas to enable new user signups and logins.
2. **Phase 2 — Legal Guidance Chat:**
   - Chatbot interface for conversational legal assistance categorized by legal domain (Consumer, Property, Cybercrime, Family).
3. **Phase 3 — OCR Pipeline for Scanned Documents:**
   - Integrate Tesseract / Google Cloud Vision OCR for image-based PDFs and smartphone photo uploads.
4. **Phase 4 — Document History & Persistence:**
   - Save simplified analyses to user profiles for subsequent viewing and export (PDF/Print).
