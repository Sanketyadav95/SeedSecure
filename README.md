# 🌱 SeedSecure

### Blockchain-verified seed authenticity for the agricultural supply chain

[![License: ISC](https://img.shields.io/badge/License-ISC-blue.svg)](#license)
[![Solidity](https://img.shields.io/badge/Solidity-0.8.28-363636.svg)](https://soliditylang.org/)
[![Network](https://img.shields.io/badge/Network-Polygon%20Amoy-8247E5.svg)](https://amoy.polygonscan.com/)
[![React](https://img.shields.io/badge/React-18%20%2F%2019-61DAFB.svg)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-7-646CFF.svg)](https://vitejs.dev/)

SeedSecure fights counterfeit seeds — a multi-billion-dollar problem for farmers — by pairing an
**AI, two-tier seed-quality gate** with an **immutable on-chain ledger**. Manufacturers certify a
batch, the ledger issues tamper-proof child-packet seals, and farmers verify — and permanently
burn — each seal at the point of sale. A single packet can only ever be sold once.

> **One-line flow:** *Manufacture → AI verify → mint on-chain → print QRs → transit → retailer → farmer scans → burn → duplicate-proof.*

---

## Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Repository Structure](#repository-structure)
- [Tech Stack](#tech-stack)
- [Smart Contract](#smart-contract)
- [Data Model (Firestore)](#data-model-firestore)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Deployment](#deployment)
- [Security](#security)
- [Roadmap](#roadmap)
- [License](#license)

---

## Overview

**The problem.** Counterfeit and mislabeled seeds cost farmers billions every season in lost
yields, and there is no trustworthy way for a farmer to prove that a sealed packet is authentic
or that it hasn't been re-used.

**The solution.** SeedSecure binds every physical packet to a cryptographic identity:

1. **Certify** — the manufacturer uploads a seed sample; a two-tier AI pipeline scores its quality.
2. **Anchor** — an approved batch is minted onto **Polygon Amoy** and mirrored to Firestore for real-time UX.
3. **Seal** — the ledger issues QR seals for the parent carton and every child packet.
4. **Verify** — a farmer scans a packet; the app checks Firestore for previous sales and the chain for the burned seal.
5. **Burn** — the first successful scan permanently burns the seal; every later scan raises a **DUPLICATE ALERT**.

---

## Architecture

```
              ┌───────────────────────────────┐
              │       manufacturer-portal     │   React + Vite dApp (factory / ops)
              │  · upload seed image          │
              │  · Tier 1 + Tier 2 AI gate    │
              │  · mint batch on-chain        │
              │  · print parent + child QRs   │
              └───────────────┬───────────────┘
                              │  ethers v6
             ┌────────────────┼─────────────────┐
             ▼                ▼                 ▼
    ┌────────────────┐  ┌──────────────┐  ┌──────────────────┐
    │ SeedSecure.sol │  │  Firestore   │  │  QR / label PDF  │
    │ Polygon Amoy   │  │  real-time   │  │  (parent+child)  │
    │   (80002)      │  │   mirror     │  └──────────────────┘
    └───────┬────────┘  └──────┬───────┘
            │                  │
            ▼                  ▼
              ┌───────────────────────────────┐
              │          farmer-pwa           │   React + Vite mobile-first app
              │  · scan child QR / manual ID  │
              │  · verify on-chain + Firestore│
              │  · UNSOLD → SOLD burn         │
              │  · DUPLICATE ALERT            │
              │  · Logistics transit mode     │
              └───────────────────────────────┘
```

### Two-tier AI quality analysis

The quality gate is deliberately cheap-first: a fast local pass handles clear cases, and only
ambiguous batches pay for a cloud vision call.

| Tier | Engine | Decision rule |
| --- | --- | --- |
| **Tier 1** | In-browser heuristic (OpenCV-style) | `< 90%` **Reject** · `90–96%` **Escalate** · `> 96%` **Approve** |
| **Tier 2** | Gemini Vision (escalated only) | `> 93%` **Approve** · `<= 93%` **Reject** |

Scores are **calibrated per seed type / texture** (sunflower, pumpkin, paddy, wheat, peas, corn)
and normalized to a bounded **85–100** range so the gate stays fair across crops.

---

## Repository Structure

```
SeedSecure/
├── blockchain-core/                  # Hardhat workspace — the on-chain source of truth
│   ├── contracts/SeedSecure.sol      # Batch registry + packet burn ledger
│   ├── scripts/deploy.js             # Deploys to Polygon Amoy
│   └── hardhat.config.cjs            # Reads PRIVATE_KEY from env (never hardcoded)
│
├── manufacturer-portal/              # React + Vite dApp (factory / operations)
│   ├── index.html
│   └── src/
│       ├── App.jsx                   # Two-tier pipeline UI + mint orchestration
│       ├── BlockchainContext.jsx     # Wallet gate (requireUnlockedWallet) + createBatch
│       ├── geminiService.js          # Tier 1 + Tier 2 analysis & thresholds
│       ├── firebase.js               # Firestore init (force long-polling)
│       ├── components/               # QRModal, Dashboard, BatchDetailsModal, Sidebar…
│       └── services/                 # qrService, firebaseService, blockchainService…
│
├── farmer-pwa/                       # React + Vite mobile-first app (farmer / driver)
│   ├── relayer.js                    # Express gas relayer for packet burns
│   ├── vercel.json                   # Static build + serverless relayer
│   └── src/
│       ├── App.jsx                   # Farmer scan flow + Logistics transit mode
│       ├── components/               # Scanner, VerificationSuccess/Error, SeedSense…
│       └── services/                 # verificationService, transitService, firebaseService…
│
├── Seed_Analysis_Dataset/            # Sample seed images for AI quality analysis
└── .gitignore                        # Ignores .env, node_modules, dist, build artifacts
```

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Smart contract | Solidity `0.8.28`, Hardhat, Polygon Amoy (chainId `80002`) |
| Web3 | ethers v6 (`JsonRpcProvider` + static network, explicit nonce) |
| Frontends | React 18 / 19, Vite 7, Tailwind CSS, Framer Motion, Recharts |
| AI | Google Gemini Vision + in-browser heuristic Tier 1 |
| Data / sync | Firebase Firestore (real-time, forced long-polling) |
| QR / labels | `qrcode.react`, `html5-qrcode`, jsPDF + html2canvas |
| Relayer | Node.js + Express (`farmer-pwa/relayer.js`) |

---

## Smart Contract

`blockchain-core/contracts/SeedSecure.sol`

| Item | Description |
| --- | --- |
| `manufacturer` | The single authorized address; transferable via `transferManufacturer`. |
| `createBatch(batchID, seedType, purityScore)` | Registers a certified batch with status `Manufactured`. |
| `verifyAndSell(batchID, childHash)` | Burns a child-packet seal on first sale; reverts on any later scan. |
| `burnedChildPackets[childHash]` | The duplicate-proof ledger of burned seals. |
| `packetLocations[childHash]` | Immutable, one-time geo-lock recorded per packet. |
| `batches(batchID)` | Views a batch: id, seed type, purity score, manufacturer, existence, status. |

**Status lifecycle:** `Manufactured → InTransit → AtRetailer`

**Events:** `BatchCreated`, `BatchStatusUpdated`, `SeedSold`, `LocationLocked`

> **Deployed (Polygon Amoy):** [`0x46c1553053EC6026932BFd48C61A5893BE33d024`](https://amoy.polygonscan.com/address/0x46c1553053EC6026932BFd48C61A5893BE33d024)

---

## Data Model (Firestore)

Firestore acts as the real-time read/write mirror that keeps both apps in sync without a full-page
reload. Two collections back the app:

**`batches/`** — one document per parent carton (document ID = `parentCartonID`)

| Field | Type | Notes |
| --- | --- | --- |
| `batchID` | number | On-chain batch identifier |
| `parentCartonID` | string | Carton / QR identifier |
| `childPacketIDs` | string[] | All child packet IDs in the batch |
| `purityScore` | number | AI quality score (85–100) |
| `seedType` | string | Crop / seed variety |
| `blockchainTxHash` | string | Mint transaction hash |
| `status` | string | `Ready for Dispatch` → `In Transit` → `At Retailer` → … |
| `lastLocation` | string | Most recent scan location |
| `transitHistory` | array | Ordered list of `{ status, timestamp, handlerName, latitude, longitude }` |
| `soldChildPackets` | string[] | Packets already verified/sold (drives duplicate alerts) |

**`logistics_users/`** — partner accounts for the logistics/transit scanner (`username`, `createdAt`, …).

---

## Getting Started

### Prerequisites

- **Node.js 18+** and npm
- **MetaMask** (for the manufacturer portal's one-time session gate)
- Testnet **MATIC on Polygon Amoy** for the deploying manufacturer account
- A **Firebase** project (Firestore enabled) and a **Google Gemini** API key

### 1. Smart contract (`blockchain-core`)

```bash
cd blockchain-core
npm install
# create .env with PRIVATE_KEY=<deployer private key>
npx hardhat run scripts/deploy.js --network amoy
```

Copy the printed address into `VITE_SEED_SECURE_ADDRESS` for both frontends.

### 2. Manufacturer portal (`manufacturer-portal`)

```bash
cd manufacturer-portal
npm install
# create .env from the list below
npm run dev      # http://localhost:5174
npm run build    # production bundle → dist/
npm run preview  # serve the production build locally
```

### 3. Farmer app (`farmer-pwa`)

```bash
cd farmer-pwa
npm install
# create .env from the list below
npm run dev        # http://localhost:5175
npm run relayer    # optional gas relayer → http://localhost:3001
npm run start      # runs Vite + relayer together (concurrently)
npm run build
```

> In development the app can fall back to direct signing, so the relayer is optional.
> Run it when you want production-style relayed packet burns.

---

## Environment Variables

Copy each block into the matching `.env` file. **Never commit `.env` files** — they are git-ignored.

<details>
<summary><b>manufacturer-portal/.env</b></summary>

```dotenv
VITE_GEMINI_API_KEY=            # Google Gemini API key
VITE_SEED_SECURE_ADDRESS=      # Deployed SeedSecure.sol address
VITE_AUTO_SIGNER_KEY=          # Session auto-signer (popup-free minting)
VITE_ALCHEMY_RPC_URL=          # Polygon Amoy RPC endpoint
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_FIREBASE_MEASUREMENT_ID=
VITE_LOGISTICS_PORTAL_URL=     # Base URL used to build logistics QR links
VITE_FARMER_PORTAL_URL=        # Base URL used to build farmer QR links
VITE_PINATA_JWT=               # Optional — IPFS metadata pinning
```
</details>

<details>
<summary><b>farmer-pwa/.env</b></summary>

```dotenv
VITE_GEMINI_API_KEY=
VITE_SEED_SECURE_ADDRESS=
VITE_ALCHEMY_RPC_URL=
VITE_POLYGON_RPC_URL=          # Fallback RPC alias
VITE_RELAYER_URL=              # Optional — gas relayer endpoint
VITE_MANUFACTURER_PRIVATE_KEY= # Relayer / fallback signing only
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_FIREBASE_MEASUREMENT_ID=
VITE_FARMER_PORTAL_URL=
VITE_LOGISTICS_PORTAL_URL=
```
</details>

<details>
<summary><b>blockchain-core/.env</b></summary>

```dotenv
PRIVATE_KEY=                   # Deploying manufacturer account private key
```
</details>

---

## Deployment

Both frontends are designed to deploy to **Vercel** as separate projects.

| App | Vercel project | Build | Output |
| --- | --- | --- | --- |
| Manufacturer portal | `manufacturer-portal` | `npm run build` | `dist/` |
| Farmer app | `seedsecure-farmer` | `npm run build` | `dist/` (+ serverless `relayer.js`) |

```bash
# from the app directory (already linked via .vercel/project.json)
vercel --prod
```

Add every variable from the [Environment Variables](#environment-variables) section in the Vercel
project settings before the first production deploy. The farmer project also routes `/api/*` to the
bundled relayer (`vercel.json`).

---

## Security

- **No secrets in source.** All keys are read at runtime from `process.env` / `import.meta.env`; `.env` files are git-ignored and never committed.
- **Wallet lock gate.** Batch minting is blocked unless MetaMask is unlocked, connected, and on Polygon Amoy.
- **Server-side signing is optional.** The relayer signs gasless burns with a manufacturer key held only in environment variables — never in the client bundle.
- **Rotate credentials** periodically, and treat any key that has ever been committed as compromised and rotate it immediately.

---

## Roadmap

- [ ] Wire `vite-plugin-pwa` (service worker + manifest) for full offline install.
- [ ] Polygon mainnet deployment + contract verification.
- [ ] Batch analytics dashboard and exportable compliance reports.

---

## License

Released under the **ISC License**.
