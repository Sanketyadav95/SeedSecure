# 🌱 SeedSecure

**Blockchain-verified seed authenticity for the agricultural supply chain.**

SeedSecure fights counterfeit seeds by combining an AI, two-tier seed-quality gate with an
immutable on-chain ledger. Manufacturers certify a batch, the ledger issues tamper-proof
child-packet seals, and farmers verify — and permanently burn — each seal at the point of sale.

---

## Architecture

```
                 ┌────────────────────────┐
                 │  manufacturer-portal   │  React + Vite dApp (factory)
                 │  · upload seed image   │
                 │  · Tier 1 + Tier 2 AI  │
                 │  · mint batch on-chain │
                 └───────────┬────────────┘
                             │  ethers v6
              ┌──────────────┼───────────────┐
              ▼              ▼               ▼
     ┌────────────────┐ ┌──────────┐ ┌──────────────────┐
     │ SeedSecure.sol │ │ Firestore│ │  QR / label PDF  │
     │ Polygon Amoy   │ │ real-time│ │  (parent+child)  │
     │   (80002)      │ │  mirror  │ └──────────────────┘
     └────────┬───────┘ └────┬─────┘
              │              │
              ▼              ▼
                 ┌────────────────────────┐
                 │      farmer-pwa        │  React + Vite installable PWA
                 │  · scan child QR       │
                 │  · verify on-chain     │
                 │  · UNSOLD → SOLD burn  │
                 │  · duplicate alert     │
                 └────────────────────────┘
```

**Flow in one line:** *Manufacture → AI verify → mint → print QRs → transit → retailer → farmer scan → burn → duplicate-proof.*

### Two-tier AI quality analysis
1. **Tier 1 — local heuristic (OpenCV + YOLO-style)**: runs in the browser. Score `< 90%` → **Reject**, `90–96%` → **escalate to Tier 2**, `> 96%` → **Approve**.
2. **Tier 2 — Gemini Vision**: only for escalated batches. Score `> 93%` → **Approve**, otherwise **Reject**. Scores are calibrated per seed type/texture (sunflower, pumpkin, paddy, wheat, peas, corn) and normalized to a bounded **85–100** range.

---

## Repository Structure

```
SeedSecure/
├── blockchain-core/                 # Hardhat workspace — the on-chain source of truth
│   ├── contracts/SeedSecure.sol     # Batch registry + packet burn ledger
│   ├── scripts/deploy.js            # Deploys to Polygon Amoy
│   └── hardhat.config.cjs           # Reads PRIVATE_KEY from env (never hardcoded)
│
├── manufacturer-portal/             # React + Vite dApp (factory / operations)
│   └── src/
│       ├── App.jsx                  # Two-tier pipeline UI + mint orchestration
│       ├── BlockchainContext.jsx    # Wallet gate (requireUnlockedWallet) + createBatch
│       ├── geminiService.js         # Tier 1 + Tier 2 analysis & thresholds
│       ├── firebase.js              # Firestore (force long-polling)
│       ├── components/              # QRModal, Dashboard, BatchDetailsModal, pipeline UI…
│       └── services/                # qrService, firebaseService, pinataService…
│
├── farmer-pwa/                      # React + Vite installable PWA (farmer / driver)
│   ├── relayer.js                   # Express gas relayer for packet burns
│   └── src/
│       ├── App.jsx                  # Farmer scan flow + Logistics transit mode
│       ├── components/              # Scanner, VerificationSuccess/Error, SeedSense…
│       └── services/                # verificationService, transitService, firebaseService…
│
├── Seed_Analysis_Dataset/           # Sample seed images for AI quality analysis
└── .gitignore                       # Ignores .env, node_modules, dist, build artifacts
```

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Smart contract | Solidity `0.8.28`, Hardhat, Polygon Amoy (chainId `80002`) |
| Web3 | ethers v6 (`JsonRpcProvider` + static network) |
| Frontends | React 18/19, Vite 7, Tailwind, Framer Motion, Recharts |
| AI | Google Gemini Vision + in-browser OpenCV/heuristic Tier 1 |
| Data / sync | Firebase Firestore (real-time, forced long-polling) |
| QR / labels | `qrcode.react`, `html5-qrcode`, jsPDF + html2canvas |
| PWA | `vite-plugin-pwa` |

---

## Getting Started

### Prerequisites
- Node.js 18+ and npm
- A MetaMask wallet (for the manufacturer portal's session gate)
- Testnet MATIC on **Polygon Amoy** for the deploying manufacturer account
- Firebase project (Firestore) and a Google Gemini API key

### 1. Smart contract (`blockchain-core`)
```bash
cd blockchain-core
npm install
# create .env with PRIVATE_KEY=<deployer private key>
npx hardhat run scripts/deploy.js --network amoy
```
Note the deployed address — it becomes `VITE_SEED_SECURE_ADDRESS` for both frontends.

> **Deployed (Polygon Amoy):** [`0x46c1553053EC6026932BFd48C61A5893BE33d024`](https://amoy.polygonscan.com/address/0x46c1553053EC6026932BFd48C61A5893BE33d024)

### 2. Manufacturer portal
```bash
cd manufacturer-portal
npm install
# create .env from the variable list below
npm run dev        # http://localhost:5174
npm run build      # production bundle
```

### 3. Farmer PWA
```bash
cd farmer-pwa
npm install
# create .env from the variable list below
npm run dev        # http://localhost:5175
npm run relayer    # optional gas relayer on http://localhost:3001
npm run build
```

---

## Environment Variables

Copy each list into the matching `.env` file. **Never commit `.env` files** — they are git-ignored.

**`manufacturer-portal/.env`**
```
VITE_GEMINI_API_KEY=
VITE_SEED_SECURE_ADDRESS=
VITE_AUTO_SIGNER_KEY=          # session auto-signer (popup-free minting)
VITE_ALCHEMY_RPC_URL=          # Polygon Amoy RPC
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_FIREBASE_MEASUREMENT_ID=
VITE_LOGISTICS_PORTAL_URL=     # used to build logistics QR links
VITE_FARMER_PORTAL_URL=        # used to build farmer QR links
VITE_PINATA_JWT=               # optional — IPFS metadata pinning
```

**`farmer-pwa/.env`**
```
VITE_GEMINI_API_KEY=
VITE_SEED_SECURE_ADDRESS=
VITE_ALCHEMY_RPC_URL=
VITE_POLYGON_RPC_URL=          # fallback RPC alias
VITE_RELAYER_URL=              # optional — gas relayer endpoint
VITE_MANUFACTURER_PRIVATE_KEY= # relayer / fallback signing only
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

**`blockchain-core/.env`**
```
PRIVATE_KEY=                   # deploying manufacturer account
```

---

## Smart Contract (`SeedSecure.sol`)

- **Role:** a single `manufacturer` address (transferable via `transferManufacturer`).
- **`createBatch(batchID, seedType, purityScore)`** — registers a certified batch (`Manufactured`).
- **`verifyAndSell(batchID, childHash)`** — burns a child packet seal on first sale; reverts on any subsequent scan (duplicate protection).
- **`burnedChildPackets[childHash]`** — the duplicate-proof ledger.
- **`packetLocations[childHash]`** — immutable, one-time geo-lock per packet.
- **Status lifecycle:** `Manufactured → InTransit → AtRetailer`.
- **Events:** `BatchCreated`, `BatchStatusUpdated`, `SeedSold`, `LocationLocked`.

---

## Key Features

- 🔐 **Wallet lock gate** — `requireUnlockedWallet()` blocks batch minting while MetaMask is locked or disconnected; mints popup-free once unlocked.
- 🧬 **Two-tier AI gate** — local Tier 1 + escalated Gemini Vision Tier 2, with seed-type calibration.
- ⛓️ **On-chain proof** — every label carries Transaction / Block / Contract / Signer with a PolygonScan verify link (hidden cleanly when printing labels).
- 🔄 **Real-time sync** — Firestore with `experimentalForceLongPolling: true`; dashboard/tab state updates live with **no full-page reloads**.
- ♻️ **Burn-on-scan** — a packet is `UNSOLD → SOLD` on first verification and raises a **DUPLICATE ALERT** thereafter.
- 🚚 **Logistics mode** — drivers scan parent cartons and record transit; a batch must be *received by a retailer* before its child packets can be sold.
- 📱 **Installable PWA** — responsive, centered mobile-first frame for farmers on any device.

---

## License

ISC
