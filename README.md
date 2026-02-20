# Lixus — Your Biological Skincare Firewall

> _Know your skin. Trust your products. Never buy something that conflicts with your biology again._

Lixus is an AI-powered mobile skincare intelligence platform. It uses **Perfect Corp's clinical skin analysis API** combined with Google Gemini to build a personalized **Biological Safe State** for each user — a real-time map of their skin vulnerabilities — and cross-references that map against the ingredient list of any product they're about to buy. The result is an instant, science-backed verdict: **SAFE**, **CAUTION**, or **DANGER**.

---

## Table of Contents

1. [The Problem](#the-problem)
2. [The Solution](#the-solution)
3. [Architecture Overview](#architecture-overview)
4. [Perfect Corp Integration](#perfect-corp-integration)
5. [Core Feature: Biological Analysis Pipeline](#core-feature-biological-analysis-pipeline)
6. [Features](#features)
7. [Screens & UX Flow](#screens--ux-flow)
8. [API Reference](#api-reference)
9. [Tech Stack](#tech-stack)
10. [Project Structure](#project-structure)
11. [Getting Started](#getting-started)

---

## The Problem

Every year, consumers waste billions of dollars on skincare products that don't work — or worse, actively damage their skin. The reasons:

- **Ingredient incompatibility**: A product's formula may contain ingredients that aggravate a user's specific skin vulnerabilities (e.g., fragrance for redness-prone skin, comedogenic oils for acne-prone skin).
- **Ghost shops & fraud**: E-commerce is flooded with counterfeit and misleading skincare listings with fake reviews, altered ingredient lists, and dubious sourcing.
- **Information asymmetry**: Decoding INCI ingredient names requires a chemistry degree most consumers don't have.

---

## The Solution

Lixus solves this in three steps:

```
① Scan your face → Perfect Corp AI builds your Biological Safe State
② Scan any product → Gemini AI extracts ingredients & audits for fraud
③ Cross-verify → Lixus maps conflicts between YOUR skin and THAT product
```

The output is not generic skincare advice. It is a **personalized biological conflict report** — specific to **your** pore size, **your** redness score, **your** moisture level — matched against the exact chemical composition of the product you are about to buy.

---

## Architecture Overview

```mermaid
graph TB
    subgraph Mobile["📱 React Native App (Expo)"]
        CAM[Camera / Gallery]
        UI[App UI Screens]
        API_CLIENT[API Client]
    end

    subgraph Backend["🖥  Node.js Backend (Express)"]
        AUTH[Google OAuth + JWT]
        ENGINE[Lixus Engine]
        DB[(SQLite)]

        subgraph PerfectCorp["Perfect Corp S2S API v2.0"]
            PC_FILE[File Registration]
            PC_UPLOAD[Image Upload]
            PC_TASK[Skin Analysis Task]
            PC_POLL[Result Polling]
        end

        subgraph GeminiAI["Google Gemini 2.5 Flash"]
            SENTRY[Sentry — Fraud + Ingredient Audit]
            VERIFIER[Cross-Verification Engine]
            ADVISOR[Skincare Advisor]
            VERDICT[Scientific Verdict]
            HUDHUD[Hudhud Dupe Finder]
            FALLBACK[Vision Fallback]
        end

        PROFILER[Skin Profiler]
        TRACKER[Tracker Store]
    end

    subgraph External["🌐 External Data"]
        GOOGLE[Google OAuth 2.0]
        OBF[Open Beauty Facts]
    end

    CAM --> API_CLIENT
    UI --> API_CLIENT
    API_CLIENT -->|JWT Bearer| AUTH
    AUTH --> GOOGLE
    AUTH --> DB

    ENGINE --> PC_FILE --> PC_UPLOAD --> PC_TASK --> PC_POLL
    PC_POLL -->|Raw skin scores| PROFILER
    PROFILER -->|Biological Safe State| VERIFIER

    ENGINE --> SENTRY
    SENTRY -->|Product audit| VERIFIER
    VERIFIER -->|Conflict report| ENGINE

    ENGINE --> ADVISOR
    ENGINE --> VERDICT
    ENGINE --> HUDHUD
    ENGINE --> FALLBACK

    OBF -->|Barcode ingredients| VERIFIER
    TRACKER --> DB
```

---

## Perfect Corp Integration

Lixus uses the **Perfect Corp YouCam Experience (YCE) S2S API v2.0** as the primary skin analysis engine. This is the backbone of the entire product — without an accurate, clinical-grade skin measurement, the downstream conflict detection would be meaningless.

### How It Works

```mermaid
sequenceDiagram
    participant App as 📱 Mobile App
    participant Backend as 🖥  Node.js Backend
    participant PerfectCorp as 🧬 Perfect Corp API
    participant Gemini as 🤖 Gemini AI

    App->>Backend: POST /api/scan-skin (selfie image)
    Backend->>Backend: Preprocess image (sharp)<br/>↳ Resize to ≥1080px<br/>↳ Crop to 3:4 portrait<br/>↳ Re-encode as JPEG 95%

    Backend->>PerfectCorp: POST /file/skin-analysis<br/>(register file + get upload URL)
    PerfectCorp-->>Backend: fileId + pre-signed S3 URL

    Backend->>PerfectCorp: PUT pre-signed URL<br/>(binary upload)
    Backend->>PerfectCorp: POST /task/skin-analysis<br/>(fileId + 11 concern types)
    PerfectCorp-->>Backend: taskId

    loop Poll every 2s (max 30 attempts)
        Backend->>PerfectCorp: GET /task/skin-analysis/{taskId}
        PerfectCorp-->>Backend: task_status + results
    end

    Backend->>Backend: buildSkinProfile()<br/>↳ Parse 11 concern UI scores<br/>↳ Classify severity<br/>↳ Build vulnerability map

    alt Perfect Corp fails (retryable error)
        Backend->>Gemini: Vision fallback analysis
        Gemini-->>Backend: Equivalent score structure
    end

    Backend-->>App: Biological Safe State JSON
```

### Skin Concerns Analyzed

Perfect Corp evaluates **11 dermatological concerns** per scan, each scored from 0–100:

| Concern              | Internal Key     | Vulnerability Triggers                          |
| -------------------- | ---------------- | ----------------------------------------------- |
| Pore Visibility      | `pore`           | Comedogenic oils, coconut oil, lanolin          |
| Hydration Level      | `moisture`       | Denatured alcohol, retinoids, benzoyl peroxide  |
| Redness / Irritation | `redness`        | Fragrance, essential oils, AHA/glycolic acid    |
| Oil Balance          | `oiliness`       | Heavy emollients, petrolatum, silicones         |
| Skin Texture         | `texture`        | SLS, SLES, harsh surfactants                    |
| Acne Susceptibility  | `acne`           | Isopropyl palmitate, algae extract, carrageenan |
| Skin Firmness        | `firmness`       | Alcohol denat, astringents, witch hazel         |
| Wrinkle Depth        | `wrinkle`        | Drying agents, high-pH cleansers                |
| Dark Circles         | `dark_circle_v2` | Vasoconstrictors, excess caffeine               |
| Skin Radiance        | `radiance`       | Heavy occlusives, excess dimethicone            |
| Overall Health       | `all`            | — (composite score)                             |

Additionally: estimated **Skin Age** (`skin_age`) is extracted.

### Severity Classification

```
Score 90–100 → healthy  (strength)
Score 75–89  → mild     (vulnerability)
Score 60–74  → moderate (vulnerability)
Score 0–59   → severe   (vulnerability)
```

### Image Preprocessing Pipeline

Before sending to Perfect Corp, every selfie is processed through a custom **Sharp.js pipeline** to maximize acceptance rate:

```mermaid
flowchart LR
    A[Raw selfie] --> B{Width < 1080px?}
    B -- Yes --> C[Upscale to 1080px]
    B -- No --> D{Landscape?}
    C --> D
    D -- Yes --> E[Center-crop to 3:4]
    D -- No --> F{Extremely tall 9:16?}
    E --> G[Resize to 1080×1440]
    F -- Yes --> H[Zoom top-center 55%]
    F -- No --> G
    H --> G
    G --> I[JPEG 95% 4:4:4]
    I --> J[Perfect Corp]
```

This preprocessing step ensures images that would otherwise fail (`error_src_face_too_small`, `IMAGE_TOO_SMALL`) are corrected automatically before submission.

---

## Core Feature: Biological Analysis Pipeline

The full analysis pipeline — from selfie to verdict — runs in three phases:

```mermaid
flowchart TD
    A[📸 User selfie + 🔗 Product URL] --> B

    subgraph Phase1["Phase 1 — Parallel Scrutiny"]
        B[Perfect Corp Skin Analysis] & C[Gemini Sentry: Product URL Audit]
    end

    B --> D[buildSkinProfile<br/>Biological Safe State]
    C --> E[Product Audit<br/>Ingredients + Fraud Risk]

    subgraph Phase2["Phase 2 — Biological Cross-Verification"]
        D & E --> F[Gemini Cross-Verifier<br/>11 concerns × N ingredients]
    end

    F --> G{Conflict Assessment}
    G --> H["🟢 SAFE<br/>No medium/high conflicts"]
    G --> I["🟡 CAUTION<br/>1–2 medium conflicts"]
    G --> J["🔴 DANGER<br/>High conflict or fraud"]

    H & I & J --> K[Compatibility Score 0–100]
    K --> L[Personalized Recommendation]
```

### Verdict Logic

| Verdict     | Condition                                                   |
| ----------- | ----------------------------------------------------------- |
| **SAFE**    | No Medium/High conflicts found                              |
| **CAUTION** | 1–2 Medium conflicts OR many Low conflicts                  |
| **DANGER**  | Any High conflict OR 3+ Medium conflicts OR High fraud risk |

If the Sentry detects **High fraud risk** on the listing, the verdict is automatically escalated to **DANGER**, regardless of ingredient analysis.

---

## Features

### 🧬 Biological ID (Skin Profile)

Your personalized skin fingerprint, built from Perfect Corp's clinical AI scan. Displayed as an interactive dashboard of all 11 concerns with arc gauges, severity badges, and a real-time skin age readout. Shareable as a card.

### 🔍 Product Scanner

Paste any e-commerce URL — Amazon, Sephora, ASOS, any retailer — and Lixus will:

1. Extract all INCI ingredients via Gemini (web-scale understanding)
2. Audit the listing for ghost shop indicators (fake reviews, pricing anomalies, suspicious domains)
3. Run cross-verification against your Biological Safe State
4. Return a conflict-by-conflict breakdown with exact ingredient names and mechanisms

### 📷 Barcode Scanner

Point your camera at any physical product barcode. Lixus queries **Open Beauty Facts** for the ingredient list and instantly cross-verifies it against your skin profile — no internet product page needed.

### ⚡ Live Sentry (Face Scan)

A real-time camera screen that uses **ML Kit Face Detection** to overlay a live face mesh, then dispatches the image to Perfect Corp's skin analysis API when the user taps Analyze. Used for initial onboarding and periodic re-scans.

### 📊 Skin Tracker

Re-scan your skin weekly and track your 11 concern scores over time with animated sparkline charts (Victory Native). See which concerns are improving or deteriorating and correlate with product changes.

### ⚖️ Product Comparator

Submit 2–5 product URLs simultaneously. Lixus runs all of them in parallel against your skin profile and returns a ranked comparison table ordered by compatibility score.

### 🤖 Skincare Advisor (AI Chat)

A Gemini-powered conversational dermatologist. Every answer is grounded in your specific skin profile data and, optionally, the currently viewed product's conflict report. Not generic — clinically personalized.

### 🔬 Scientific Verdict

A 3-point clinical deep dive generated by Gemini acting as a board-certified dermatologist + cosmetic chemist. Explains:

- The biological mechanism of the most critical conflict
- How the product interacts with your dominant skin concern
- Long-term impact on your skin age trajectory
- Personalized morning & evening routine recommendations

### 🦅 Hudhud (Smart Dupe Finder)

When a product scores high but is expensive, Hudhud finds a cheaper alternative that scores 90+ for your skin profile. Named after the Arabic word for hoopoe — a clever scout bird.

### 🛡️ Safe Shelf

A curated, locally-persisted list of products that passed your Biological Safe State check. Your personal "approved" list.

### 🗄️ Vault

Full history of every product you've ever scanned, with verdicts, scores, and timestamps — locally stored, always accessible.

---

## Screens & UX Flow

```mermaid
flowchart TD
    SPLASH[Animated Splash] --> LOGIN[Login Screen<br/>Google OAuth]
    LOGIN --> ONBOARDING[Onboarding<br/>First Selfie Scan]
    ONBOARDING --> HOME

    HOME[🏠 Home Dashboard<br/>Profile card · sparkline · daily tip · safe shelf]

    HOME --> SCAN[🔍 Scan Screen<br/>URL / Barcode]
    HOME --> TRACKER[📊 Tracker Screen<br/>Skin history charts]
    HOME --> BIO[🧬 Biological ID<br/>Full concern map + Advisor chat]

    SCAN --> RESULT[📋 Result Screen<br/>Verdict · conflicts · ingredients]
    RESULT --> COMPARE[⚖️ Compare Screen<br/>Side-by-side ranking]
    RESULT --> SCIENTIFIC[🔬 Scientific Verdict<br/>3-point + routines]

    HOME --> SENTRY[📷 Live Sentry<br/>Real-time face scan]
    SENTRY --> HOME

    HOME --> SHELF[🛡️ Safe Shelf]
    HOME --> VAULT[🗄️ Vault<br/>Scan history]
```

---

## API Reference

All endpoints (except auth and health) require a `Authorization: Bearer <jwt>` header.

| Method | Path                        | Description                                   |
| ------ | --------------------------- | --------------------------------------------- |
| `POST` | `/api/auth/google`          | iOS/Web Google sign-in (ID token)             |
| `POST` | `/api/auth/google/android`  | Android PKCE sign-in (auth code)              |
| `GET`  | `/api/auth/google/start`    | Server-side OAuth redirect flow               |
| `GET`  | `/api/auth/google/callback` | OAuth callback → deep link redirect           |
| `POST` | `/api/scan-skin`            | Selfie → Biological Safe State (Perfect Corp) |
| `POST` | `/api/analyze`              | Selfie + URL → Full conflict report           |
| `GET`  | `/api/profile`              | Get cached skin profile                       |
| `POST` | `/api/compare`              | Compare up to 5 product URLs                  |
| `POST` | `/api/tracker/record`       | Record a new skin tracker scan                |
| `GET`  | `/api/tracker`              | Get full tracker history                      |
| `POST` | `/api/advisor`              | Ask the AI skincare advisor                   |
| `POST` | `/api/scientific-verdict`   | Generate 3-point scientific verdict           |
| `POST` | `/api/analyze-barcode`      | Barcode → ingredient cross-verify             |
| `POST` | `/api/find-alternative`     | Find a biologically safe alternative          |
| `POST` | `/api/hudhud`               | Find a cheaper 90+ dupe                       |
| `GET`  | `/api/health`               | Server health check                           |

---

## Tech Stack

### Mobile (React Native / Expo)

| Layer            | Technology                               |
| ---------------- | ---------------------------------------- |
| Framework        | React Native 0.81 + Expo 54              |
| Navigation       | React Navigation 7 (Stack + Bottom Tabs) |
| Camera           | Expo Camera + ML Kit Face Detection      |
| Charts           | Victory Native                           |
| Graphics         | React Native Skia, React Native SVG      |
| Auth             | Expo Auth Session (Google OAuth + PKCE)  |
| Storage          | AsyncStorage (local vault, safe shelf)   |
| Image processing | Expo Image Manipulator                   |
| Haptics / UX     | Expo Haptics, Expo Blur                  |

### Backend (Node.js)

| Layer               | Technology                               |
| ------------------- | ---------------------------------------- |
| Runtime             | Node.js (ESM)                            |
| HTTP Server         | Express 5                                |
| AI — Skin Analysis  | **Perfect Corp YCE S2S API v2.0**        |
| AI — Language       | Google Gemini 2.5 Flash                  |
| Image Preprocessing | Sharp                                    |
| Database            | SQLite (better-sqlite3)                  |
| Auth                | Google Auth Library + JWT (jsonwebtoken) |
| File Upload         | Multer                                   |
| Barcode Data        | Open Beauty Facts (community DB)         |

---

## Project Structure

```
lixus-app/                      # React Native / Expo mobile app
├── App.js                      # Root navigator + auth gate
├── src/
│   ├── api.js                  # All backend API calls (typed, with auth)
│   ├── AuthContext.js          # User session state
│   ├── SkinVibeContext.js      # Dynamic theme color from skin score
│   ├── theme.js                # Design tokens
│   ├── components/
│   │   ├── AdvisorChat.js      # Gemini AI chat panel
│   │   ├── AnimatedSplash.js   # Logo splash animation
│   │   ├── ConflictCard.js     # Ingredient conflict display
│   │   ├── IdCard.js           # Skin ID card widget
│   │   ├── VerdictBadge.js     # SAFE/CAUTION/DANGER badge
│   │   └── ...
│   ├── screens/
│   │   ├── LoginScreen.js      # Google OAuth + onboarding gate
│   │   ├── OnboardingScreen.js # First-time face scan
│   │   ├── HomeScreen.js       # Main dashboard
│   │   ├── ScanScreen.js       # URL + barcode scanner
│   │   ├── ResultScreen.js     # Full analysis verdict
│   │   ├── CompareScreen.js    # Side-by-side product comparison
│   │   ├── TrackerScreen.js    # Skin health over time
│   │   ├── LiveSentryScreen.js # Real-time face scan camera
│   │   ├── BiologicalIdScreen.js # Full skin profile + advisor
│   │   ├── ShelfScreen.js      # Safe products shelf
│   │   └── VaultScreen.js      # Scan history
│   └── hooks/
│       └── useSafeShelf.js     # Safe shelf state hook

lixus-backend/                  # Node.js Express API server
├── src/
│   ├── index.js                # All routes + server bootstrap
│   ├── middleware/
│   │   └── auth.js             # JWT sign + verify middleware
│   └── services/
│       ├── perfectService.js   # ★ Perfect Corp S2S API client
│       ├── lixusEngine.js      # Pipeline orchestrator
│       ├── skinProfiler.js     # Perfect Corp → Biological Safe State
│       ├── geminiService.js    # Product auditor + Vision fallback
│       ├── crossVerifier.js    # Ingredient vs skin conflict engine
│       ├── alternativeFinder.js# Safe product alternatives
│       ├── hudhudFinder.js     # Budget dupe finder
│       ├── trackerStore.js     # Scan history persistence
│       ├── profileStore.js     # Skin profile persistence
│       └── db.js               # SQLite connection + schema
```

---

## Getting Started

### Prerequisites

- Node.js 20+
- Expo CLI (`npm install -g expo-cli`)
- Android device or emulator / iOS device (for full native features)
- API keys (see below)

### Environment Variables

Create `/Users/Ali/lixus-backend/.env`:

```env
# Perfect Corp YCE S2S API
PERFECT_CORP_API_KEY=your_perfect_corp_api_key

# Google Gemini
GEMINI_API_KEY=your_gemini_api_key

# Google OAuth
GOOGLE_CLIENT_ID=your_google_web_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_ANDROID_CLIENT_ID=your_google_android_client_id

# Server
PORT=3000
SERVER_URL=https://your-tunnel-or-server-url
```

### Run the Backend

```bash
cd lixus-backend
npm install
npm start
# Server listens on http://0.0.0.0:3000
```

### Run the Mobile App

```bash
cd lixus-app
npm install
npx expo start
# Scan QR code with Expo Go, or press 'a' for Android / 'i' for iOS
```

---

## How Lixus Creates Real Consumer Value

```mermaid
graph LR
    A["😫 Consumer buys product\nthat breaks them out"] -->|Lixus| B["🧬 Perfect Corp scans\ntheir actual skin"]
    B --> C["⚗️ Gemini reads\nproduct ingredients"]
    C --> D["🔬 Cross-verification\nfinds exact conflicts"]
    D --> E["🟢 Only buy what\nyour biology approves"]
    E --> F["💰 Save money\n🩹 Protect your skin\n🛡️ Avoid fraud"]
```

Lixus transforms the skincare shopping experience from **guesswork** into **precision biology**. It is the first app to combine clinical AI skin measurement (Perfect Corp) with real-time ingredient safety profiling (Gemini) — creating a system that genuinely knows whether a product is right for _this specific person's skin_, not just a generic skin type.

---

_Built with ❤️ using Perfect Corp YCE API · Google Gemini 2.5 Flash · React Native · Expo_
