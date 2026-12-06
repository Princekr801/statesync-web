# StateSync Web (SNH-WD-01) – Websites That Resume Themselves

A full-stack, offline-first, cross-device web platform capable of capturing and reconstructing a user's **exact working state** across devices, browser restarts, connectivity drops, and unexpected crashes.

## Quick Start

```bash
npm install
npm start
```

Then open `http://localhost:4173` in your browser.

## Challenge Requirements Fulfilled

### 1. Complete 8-Dimension Operational State Capture
StateSync continuously captures and synchronizes:
1. **UI position**: `scrollX`, `scrollY`, active route, cursor selection offsets (`selectionStart`/`selectionEnd`).
2. **Unsaved work**: Dashboard title, unsaved draft text, notes, and dirty flags before any save action.
3. **Workflow stage**: Multi-stage pipeline (`Draft → Review → Approval → Publish`).
4. **Selected components**: Active dashboard widget (`Revenue chart`, `Pipeline table`, `KPI header`).
5. **Temporary calculations**: Live expression evaluator (`1280*12 = 15360`) and scenario variables.
6. **Navigation state**: Active hash route, active workspace, sub-tab (`links`/`tasks`/`notes`), search & filter.
7. **Permissions**: Active role (`Editor`, `Reviewer`, `Viewer`) dynamically controlling edit capabilities.
8. **Partially completed actions**: Multi-step wizard (`Export Q4 Board Pack`, Step 2 of 4) that pauses and resumes mid-action.

### 2. Real Cross-Device Synchronization (`Laptop A ⇄ Tablet B`)
- Powered by Node.js + Express + WebSockets (`/ws`) + REST (`/api/state/sync`).
- Click **Open Tablet B ↗** in the app (or open the printed LAN URL on a real phone/tablet on the same Wi-Fi) to watch edits sync live across devices.

### 3. Offline/Online Transition & 3-Way Conflict Resolution
- **Service Worker** (`public/sw.js`) caches the app shell for true offline reloads.
- **IndexedDB Outbox** (`public/js/idb.js`) queues state mutations locally when offline.
- **3-Way Merge Engine** (`src/store.js`):
  - Non-overlapping offline edits across devices **auto-merge** cleanly.
  - Overlapping edits to the same operational field return HTTP `409` / WebSocket `state:conflict` and launch a visual **3-Way Conflict Resolver** (`Keep Local`, `Keep Remote`, `Smart Merge Both`).

### 4. Crash & Tab-Close Survival + Contextual Reconstruction
- Heartbeat lock in IndexedDB detects unclean browser shutdowns, and `pagehide` / `visibilitychange` fires `navigator.sendBeacon('/api/state/beacon')` on abrupt tab closes.
- Recovery Center reconstructs exact operational context with:
  > *"You were editing [Dashboard], at workflow stage [Stage], with [N] unsaved characters..."*

## Running Automated Tests

```bash
npm test
```
