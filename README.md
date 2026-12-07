# StateSync Web (SNH-WD-01) – Websites That Resume Themselves

A full-stack, offline-first, cross-device web platform capable of capturing and reconstructing a user's **exact working state** across devices, browser restarts, connectivity drops, and unexpected crashes.

## Project Structure

```text
├── scripts/          # DB seed & route smoke-check utilities
├── server/           # Express HTTP + WebSocket sync server, persistent DB & JWT RBAC
├── src/              # Modular frontend CSS, JS, views, IndexedDB & Service Worker
│   ├── css/
│   ├── js/
│   └── sw.js
├── tests/            # Automated integration tests (sync, RBAC, 3-way conflict, crash)
├── .env.example      # Environment configuration template
├── .gitignore
├── Dockerfile        # Container deployment config
├── index.html        # Application entry HTML
├── package.json
├── render.yaml       # Render cloud deployment config
└── README.md
```

## Quick Start

```bash
npm install
npm start
```

Open `http://localhost:4173` in your browser.

### Scripts

- `npm start` — Start Express + WebSocket StateSync server (`server/index.js`)
- `npm run dev` — Start with file watching (`node --watch`)
- `npm run seed` — Reset & seed demo database (`data/db.json`)
- `npm run smoke` — Verify all HTML, CSS, JS, SW, and API routes return `200`
- `npm test` — Run integration tests (`tests/sync.test.js`)

## Challenge Requirements Fulfilled

1. **Complete 8-Dimension Operational State Capture**:
   - **UI position** (`scrollX`, `scrollY`, active route, `draftText` caret `cursorStart`/`cursorEnd`)
   - **Unsaved work** (dashboard title, widget notes, unsaved draft text)
   - **Workflow stage** (`Draft → Review → Approval → Publish`)
   - **Selected components** (`Revenue chart`, `Pipeline table`, `KPI header`)
   - **Temporary calculations** (live scratchpad evaluator + pinnable history)
   - **Navigation state** (active route, workspace index, sub-tab, search, filter)
   - **Permissions** (JWT + RBAC roles: `Admin`, `Editor`, `Reviewer`, `Viewer`)
   - **Partially completed actions** (`Export Q4 Board Pack` wizard + pending recipient)
2. **Real-Time Cross-Device Sync (`Laptop A ⇄ Tablet B`)**: WebSocket `/ws` + REST `/api/state/sync`.
3. **Offline/Online Transition & 3-Way Conflict Resolution**: Service Worker shell cache + IndexedDB outbox + `409` visual 3-way diff resolver (`Keep Local`, `Keep Remote`, `Smart Merge Both`).
4. **Crash & Tab-Close Survival**: IndexedDB heartbeat detector + `navigator.sendBeacon('/api/state/beacon')` + Recovery Center reconstruction.
