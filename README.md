# StateSync Web

**Websites That Resume Themselves** · Challenge `SNH-WD-01`

[![Node.js](https://img.shields.io/badge/Node.js-22+-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-4.x-000000?style=flat-square&logo=express&logoColor=white)](https://expressjs.com/)
[![WebSockets](https://img.shields.io/badge/Sync-WebSocket%20%2B%20IndexedDB-3b82f6?style=flat-square)](https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API)
[![Offline First](https://img.shields.io/badge/Offline--First-Service%20Worker-ff5a36?style=flat-square)](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API)

### Local App Links (after running `npm start`)
- **Main App:** http://localhost:4173
- **Live State Engine:** http://localhost:4173/#session
- **Recovery Center:** http://localhost:4173/#recovery
- **Second Device (Tablet B):** http://localhost:4173/?device=Tablet+B#session

Most web apps only care about saved records. If your Wi-Fi drops mid-edit, your tab crashes, or you move from a laptop to a tablet, you lose where you were scrolled, what widget you had selected, your scratchpad math, and half-finished actions.

**StateSync Web** captures your live operational state continuously so your session reconstructs itself across devices, browser restarts, offline periods, and crashes:

> *"You were editing Q4 Revenue Dashboard, at workflow stage Review, with 74 unsaved characters."*

---

## What Gets Captured & Reconstructed

| State Dimension | What StateSync Tracks |
| :--- | :--- |
| **UI Position** | `scrollX`, `scrollY`, active view, and exact `selectionStart`/`selectionEnd` cursor position inside the draft editor |
| **Unsaved Work** | Dashboard title, selected widget notes, and unsaved draft text before hitting save |
| **Workflow Stage** | Current step in the multi-stage pipeline (`Draft → Review → Approval → Publish`) |
| **Selected Components** | Active dashboard widget (`Revenue chart`, `Pipeline table`, `KPI header`) |
| **Temporary Calculations** | Live math scratchpad (`1280*12 = 15360`) + pinned calculation chips |
| **Navigation State** | Active route hash, active workspace, sub-tab (`links` / `tasks` / `notes`), search query & filter |
| **Permissions (RBAC)** | Active role (`Admin`, `Editor`, `Reviewer`, `Viewer`) backed by JWT verification on write endpoints |
| **Partially Completed Actions** | Step progress and pending recipient inside the `Export Q4 Board Pack` wizard |

---

## Quick Start

```bash
git clone https://github.com/Princekr801/statesync-web.git
cd statesync-web
npm install
npm start
```

Open `http://localhost:4173` in your browser.  
The terminal also prints your local Wi-Fi URL (for example `http://192.168.x.x:4173`) so you can open a second session on a phone or tablet on the same network.

### Useful Commands

```bash
npm run dev     # Start server with auto-reload
npm run seed    # Reset data/db.json back to default demo data
npm test        # Run integration tests (RBAC, WebSocket sync, 3-way merge, crash recovery)
npm run smoke   # Check all frontend assets & API endpoints return 200 OK
```

---

## Try the Demo Scenarios

1. **Cross-Device Sync (`Laptop A ⇄ Tablet B`)**
   - Go to **Live Session** (`#session`) and click **Open Tablet B ↗**.
   - Change the workflow stage, click a widget card, or type in the draft box on Laptop A — watch Tablet B update in real time over WebSocket.

2. **Offline Queue + 3-Way Conflict Resolution**
   - Click **Go Offline (Test Queue)** on Laptop A.
   - Edit the draft text on Laptop A (edits queue locally in IndexedDB).
   - Edit the draft text to something different on Tablet B (online).
   - Click **Reconnect & Sync** on Laptop A — the server detects the diverging revision (`409`) and opens the **3-Way Conflict Resolver** (`Keep Local`, `Keep Remote`, or `Smart Merge Both`).
   - *(If both devices edit different fields while offline, StateSync auto-merges them without prompting.)*

3. **Crash & Recovery Center**
   - Make some unsaved edits, type a calculation, and advance the export wizard.
   - Click **⚡ Simulate Crash**, then open the **Recovery Center**.
   - Click **Reconstruct exact working state →** to hydrate the full session back to its exact stage, widget, draft, and scroll position.

---

## Tech Stack & Layout

- **Frontend:** Vanilla HTML5, CSS3, modular ES6 JavaScript, IndexedDB (`StateSyncDB`), Service Worker (`/sw.js`), `navigator.sendBeacon`
- **Backend:** Node.js, Express, `ws` (WebSockets), HMAC-SHA256 JWT + RBAC middleware, atomic JSON persistence (`data/db.json`)
- **Deploy:** `Dockerfile` and `render.yaml` included

```text
statesync-web/
├── index.html             # App entry shell
├── src/
│   ├── css/styles.css     # Dark-grid UI styles & responsive layout
│   ├── js/
│   │   ├── idb.js         # IndexedDB state store & offline outbox
│   │   ├── sync-engine.js # Capture engine, WS client, offline queue & beacons
│   │   ├── views.js       # Page templates (Landing, Session, Recovery, etc.)
│   │   └── app.js         # Router, conflict UI, recovery & event bindings
│   └── sw.js              # Offline shell caching Service Worker
├── server/
│   ├── index.js           # HTTP + WebSocket server & REST endpoints
│   ├── store.js           # Persistent state store & 3-way diff/merge engine
│   └── auth.js            # JWT signing & RBAC permission checks
├── scripts/
│   ├── seed.js            # Reset demo dataset
│   └── smoke-check.js     # Route & health verifier
├── tests/
│   └── sync.test.js       # End-to-end backend & sync test suite
├── .env.example
├── Dockerfile
└── render.yaml
```

---

## Deployment

Copy `.env.example` to `.env` and update `JWT_SECRET` for production:

```bash
docker build -t statesync-web .
docker run -p 4173:4173 -e JWT_SECRET=your-secret statesync-web
```

Or deploy directly to Render using the included `render.yaml`.

---

Built by [@Princekr801](https://github.com/Princekr801)
