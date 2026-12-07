const http = require('http');
const os = require('os');
const path = require('path');
const express = require('express');
const { WebSocketServer } = require('ws');
const { Store } = require('./store');
const { signToken, attachAuth, requirePermission, getPermissionsForRole } = require('./auth');

const ROOT_DIR = path.join(__dirname, '..');
const PORT = Number(process.env.PORT || 4173);
const app = express();
const store = new Store();

app.use(express.json({ limit: '2mb' }));
app.use(express.text({ type: 'text/plain', limit: '2mb' }));
app.use(attachAuth);

// Root HTML and Service Worker
app.get(['/', '/index.html'], (_req, res) => {
  res.sendFile('index.html', { root: ROOT_DIR });
});

app.get('/sw.js', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('Service-Worker-Allowed', '/');
  res.sendFile('sw.js', { root: path.join(ROOT_DIR, 'src') });
});

// Serve modular frontend assets (CSS, JS, views)
app.use('/src', express.static(path.join(ROOT_DIR, 'src')));

function getLanUrls(port) {
  const urls = [`http://localhost:${port}`];
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        urls.push(`http://${net.address}:${port}`);
      }
    }
  }
  return urls;
}

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });
const wsClients = new Map();

function broadcast(type, payload, excludeWs = null) {
  const msg = JSON.stringify({ type, payload, ts: Date.now() });
  for (const client of wss.clients) {
    if (client !== excludeWs && client.readyState === 1) {
      client.send(msg);
    }
  }
}

function broadcastDbSync(excludeWs = null) {
  const db = store.getFullState();
  broadcast('db:updated', {
    meta: db.meta,
    operationalState: db.operationalState,
    workspaces: db.workspaces,
    snapshots: db.snapshots,
    devices: db.devices,
    versions: db.versions,
    recoveryHistory: db.recoveryHistory,
    activityLog: db.activityLog,
    analytics: db.analytics,
    settings: db.settings
  }, excludeWs);
}

function recomputeWorkspaceProgress(ws) {
  if (!ws || !Array.isArray(ws.tasks) || ws.tasks.length === 0) return;
  const done = ws.tasks.filter(t => t[1] === 1).length;
  ws.pr = Math.round((done / ws.tasks.length) * 100);
}

wss.on('connection', ws => {
  wsClients.set(ws, { deviceId: null, deviceName: null, platform: 'Browser' });

  ws.on('message', raw => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }

    if (msg.type === 'hello') {
      const { deviceId, deviceName, platform } = msg.payload || {};
      wsClients.set(ws, { deviceId, deviceName, platform: platform || 'Browser' });
      store.touchDevice({ id: deviceId, name: deviceName, platform, status: 'ok' });
      broadcast('devices:updated', store.getFullState().devices);
      ws.send(JSON.stringify({
        type: 'hello:ack',
        payload: {
          meta: store.getFullState().meta,
          operationalState: store.getFullState().operationalState,
          devices: store.getFullState().devices
        }
      }));
    }

    if (msg.type === 'state:push') {
      const { state, baseRev, deviceId, deviceName, forceOverwrite } = msg.payload || {};
      const result = store.reconcileOperationalState({
        incomingState: state,
        baseRev,
        deviceId,
        deviceName,
        forceOverwrite
      });

      if (result.status === 'conflict') {
        ws.send(JSON.stringify({ type: 'state:conflict', payload: result }));
        return;
      }

      store.touchDevice({ id: deviceId, name: deviceName, status: 'ok' });
      ws.send(JSON.stringify({ type: 'state:ack', payload: result }));
      broadcast('state:updated', {
        rev: result.rev,
        state: result.state,
        meta: result.meta,
        autoMergedFields: result.autoMergedFields || []
      }, ws);
      broadcast('devices:updated', store.getFullState().devices);
    }

    if (msg.type === 'device:offline') {
      const info = wsClients.get(ws);
      if (info?.deviceId) {
        store.touchDevice({ id: info.deviceId, name: info.deviceName, status: 'off' });
        broadcast('devices:updated', store.getFullState().devices);
      }
    }
  });

  ws.on('close', () => {
    const info = wsClients.get(ws);
    wsClients.delete(ws);
    if (info?.deviceId) {
      const stillConnected = Array.from(wsClients.values()).some(c => c.deviceId === info.deviceId);
      if (!stillConnected) {
        store.touchDevice({ id: info.deviceId, name: info.deviceName, status: 'off' });
        broadcast('devices:updated', store.getFullState().devices);
      }
    }
  });
});

// Auth & RBAC endpoints
app.post('/api/auth/session', (req, res) => {
  const { deviceId = 'dev-laptop-a', deviceName = 'Laptop A', role } = req.body || {};
  const activeRole = role || store.getFullState().operationalState?.permissions?.role || 'Editor';
  const permissions = getPermissionsForRole(activeRole);
  const token = signToken({ deviceId, deviceName, role: activeRole });
  res.json({ ok: true, token, role: activeRole, permissions });
});

app.post('/api/auth/role', (req, res) => {
  const { deviceId = 'dev-laptop-a', deviceName = 'Laptop A', role = 'Editor' } = req.body || {};
  const permissions = getPermissionsForRole(role);
  const db = store.getFullState();
  db.operationalState.permissions = { role, ...permissions };
  store.addActivity('Role updated', `${role} on ${deviceName}`);
  store.save();
  const token = signToken({ deviceId, deviceName, role });
  broadcastDbSync();
  res.json({ ok: true, token, role, permissions, operationalState: db.operationalState });
});

// Health & Bootstrap
app.get('/api/health', (_req, res) => {
  const db = store.getFullState();
  res.json({
    ok: true,
    rev: db.meta.rev,
    connectedSockets: wss.clients.size,
    lanUrls: getLanUrls(PORT),
    serverTime: new Date().toISOString()
  });
});

app.get('/api/bootstrap', (_req, res) => {
  const db = store.getFullState();
  res.json({
    ...db,
    serverInfo: {
      port: PORT,
      lanUrls: getLanUrls(PORT),
      connectedSockets: wss.clients.size
    }
  });
});

// Operational State Sync & Conflict Resolution
app.post('/api/state/sync', requirePermission('canEdit'), (req, res) => {
  const { state, baseRev, deviceId, deviceName, forceOverwrite } = req.body || {};
  if (!state) return res.status(400).json({ error: 'Missing state payload' });
  const result = store.reconcileOperationalState({
    incomingState: state,
    baseRev,
    deviceId,
    deviceName,
    forceOverwrite
  });
  store.touchDevice({ id: deviceId, name: deviceName, status: 'ok' });

  if (result.status === 'conflict') {
    return res.status(409).json(result);
  }

  broadcast('state:updated', {
    rev: result.rev,
    state: result.state,
    meta: result.meta,
    autoMergedFields: result.autoMergedFields || []
  });
  broadcast('devices:updated', store.getFullState().devices);
  res.json(result);
});

app.post('/api/state/beacon', (req, res) => {
  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { return res.status(400).end(); }
  }
  const { state, baseRev, deviceId, deviceName, reason } = body || {};
  if (state) {
    const result = store.reconcileOperationalState({
      incomingState: state,
      baseRev,
      deviceId,
      deviceName,
      forceOverwrite: true
    });
    if (reason === 'unload') {
      store.createSnapshot({
        workspaceIdx: state.navigationState?.activeWorkspaceIdx || 0,
        type: 'auto',
        description: `Tab unload capture · Stage: ${state.workflowStage?.name || 'Draft'}`,
        deviceName: deviceName || 'Browser',
        stateOverride: result.state
      });
    }
    broadcastDbSync();
  }
  res.status(204).end();
});

// Crash & Recovery
app.post('/api/crash', (req, res) => {
  const { state, deviceName, workspaceIdx = 0 } = req.body || {};
  if (state) {
    store.reconcileOperationalState({
      incomingState: state,
      deviceId: req.body.deviceId,
      deviceName,
      forceOverwrite: true
    });
  }
  const snap = store.createSnapshot({
    workspaceIdx,
    type: 'crash',
    description: `Crash-captured · Stage: ${(state?.workflowStage?.name) || store.getFullState().operationalState.workflowStage.name} · ${(state?.unsavedWork?.draftText?.length ?? 0)} chars`,
    deviceName: deviceName || 'Laptop A',
    stateOverride: state || store.getFullState().operationalState
  });
  broadcastDbSync();
  res.json({ ok: true, snapshot: snap });
});

app.post('/api/recover', (req, res) => {
  const { type, workspaceIdx = 0, durationMs = 1050, deviceName = 'Laptop A', details, snapshotId } = req.body || {};
  const db = store.getFullState();
  let restoredState = db.operationalState;

  if (snapshotId) {
    const snap = db.snapshots.find(s => String(s.id) === String(snapshotId));
    if (snap && snap.state) {
      const result = store.reconcileOperationalState({
        incomingState: snap.state,
        deviceId: req.body.deviceId,
        deviceName,
        forceOverwrite: true
      });
      restoredState = result.state;
    }
  }

  const entry = store.recordRecovery({ type, workspaceIdx, durationMs, deviceName, details });
  broadcastDbSync();
  res.json({ ok: true, recovery: entry, operationalState: restoredState, meta: store.getFullState().meta });
});

// Workspaces CRUD
app.post('/api/workspaces', requirePermission('canEdit'), (req, res) => {
  const { n, d, tag = 'Custom' } = req.body || {};
  if (!n || !String(n).trim()) return res.status(400).json({ error: 'Workspace name required' });
  const db = store.getFullState();
  const ws = {
    id: 'ws-' + Date.now(),
    n: String(n).trim(),
    d: d || 'New workspace',
    p: 0,
    tag,
    pr: 0,
    m: 'Just now',
    updatedAt: Date.now(),
    tabs: [],
    tasks: [],
    note: ''
  };
  db.workspaces.unshift(ws);
  store.addActivity('Workspace created', ws.n);
  store.save();
  broadcastDbSync();
  res.json({ ok: true, workspace: ws, workspaces: db.workspaces });
});

app.put('/api/workspaces/:idx', requirePermission('canEdit'), (req, res) => {
  const idx = Number(req.params.idx);
  const db = store.getFullState();
  const ws = db.workspaces[idx];
  if (!ws) return res.status(404).json({ error: 'Workspace not found' });

  const { n, d, p, tag, tabs, tasks, note, toggleTaskIdx, addTask, addLink } = req.body || {};
  if (n !== undefined) ws.n = n;
  if (d !== undefined) ws.d = d;
  if (p !== undefined) ws.p = p ? 1 : 0;
  if (tag !== undefined) ws.tag = tag;
  if (Array.isArray(tabs)) ws.tabs = tabs;
  if (Array.isArray(tasks)) ws.tasks = tasks;
  if (note !== undefined) ws.note = note;
  if (toggleTaskIdx !== undefined && ws.tasks[toggleTaskIdx]) {
    ws.tasks[toggleTaskIdx][1] ^= 1;
    store.addActivity(ws.tasks[toggleTaskIdx][1] ? 'Task completed' : 'Task reopened', ws.tasks[toggleTaskIdx][0]);
  }
  if (addTask && String(addTask).trim()) {
    ws.tasks.push([String(addTask).trim(), 0]);
    store.addActivity('Task added', `${String(addTask).trim()} · ${ws.n}`);
  }
  if (addLink && String(addLink).trim()) {
    const raw = String(addLink).trim();
    const url = raw.startsWith('http') ? raw : `https://${raw}`;
    ws.tabs.push([raw, url]);
    store.addActivity('Link saved', `${raw} · ${ws.n}`);
  }
  ws.m = 'Just now';
  ws.updatedAt = Date.now();
  recomputeWorkspaceProgress(ws);
  store.save();
  broadcastDbSync();
  res.json({ ok: true, workspace: ws, workspaces: db.workspaces });
});

app.delete('/api/workspaces/:idx', requirePermission('canEdit'), (req, res) => {
  const idx = Number(req.params.idx);
  const db = store.getFullState();
  const removed = db.workspaces.splice(idx, 1);
  if (!removed.length) return res.status(404).json({ error: 'Workspace not found' });
  db.snapshots = db.snapshots.filter(s => db.workspaces[s.w]);
  store.addActivity('Workspace deleted', removed[0].n);
  store.save();
  broadcastDbSync();
  res.json({ ok: true, workspaces: db.workspaces });
});

// Snapshots
app.post('/api/snapshots', requirePermission('canEdit'), (req, res) => {
  const { workspaceIdx = 0, type = 'manual', description, deviceName = 'Laptop A', state } = req.body || {};
  const snap = store.createSnapshot({ workspaceIdx, type, description, deviceName, stateOverride: state });
  if (type === 'manual') {
    const db = store.getFullState();
    const nextNum = db.versions.length ? Number(db.versions[0].id.replace(/\D/g, '')) + 1 : 15;
    db.versions.unshift({
      id: 'v' + nextNum,
      title: description || `Manual snapshot · ${snap.state?.workflowStage?.name || 'Draft'}`,
      time: 'Just now',
      summary: `${snap.tabs} tabs · ${snap.state?.unsavedWork?.draftText?.length || 0} draft chars`,
      rev: db.meta.rev,
      state: JSON.parse(JSON.stringify(snap.state))
    });
    store.save();
  }
  broadcastDbSync();
  res.json({ ok: true, snapshot: snap });
});

app.post('/api/snapshots/:id/restore', (req, res) => {
  const id = req.params.id;
  const db = store.getFullState();
  const snap = db.snapshots.find(s => String(s.id) === String(id));
  if (!snap) return res.status(404).json({ error: 'Snapshot not found' });
  const t0 = Date.now();
  let state = db.operationalState;
  if (snap.state) {
    const resSync = store.reconcileOperationalState({
      incomingState: snap.state,
      deviceId: req.body?.deviceId,
      deviceName: req.body?.deviceName || 'Laptop A',
      forceOverwrite: true
    });
    state = resSync.state;
  }
  const entry = store.recordRecovery({
    type: 'Snapshot restore',
    workspaceIdx: snap.w,
    durationMs: Math.max(480, Date.now() - t0 + 620),
    deviceName: req.body?.deviceName || 'Laptop A',
    details: `Restored "${snap.d}"`
  });
  broadcastDbSync();
  res.json({ ok: true, snapshot: snap, operationalState: state, meta: db.meta, recovery: entry });
});

app.delete('/api/snapshots/:id', requirePermission('canEdit'), (req, res) => {
  const id = req.params.id;
  const db = store.getFullState();
  db.snapshots = db.snapshots.filter(s => String(s.id) !== String(id));
  store.save();
  broadcastDbSync();
  res.json({ ok: true, snapshots: db.snapshots });
});

// Versions
app.post('/api/versions/:id/restore', (req, res) => {
  const id = req.params.id;
  const db = store.getFullState();
  const ver = db.versions.find(v => v.id === id);
  if (!ver) return res.status(404).json({ error: 'Version not found' });
  if (ver.state) {
    store.reconcileOperationalState({
      incomingState: ver.state,
      deviceId: req.body?.deviceId,
      deviceName: req.body?.deviceName || 'Laptop A',
      forceOverwrite: true
    });
  }
  store.addActivity('Version restored', `${ver.id} · ${ver.title}`);
  store.save();
  broadcastDbSync();
  res.json({ ok: true, version: ver, operationalState: db.operationalState, meta: db.meta });
});

// Devices
app.post('/api/devices/register', (req, res) => {
  const { id, name, platform, status = 'ok' } = req.body || {};
  const dev = store.touchDevice({ id, name, platform, status });
  broadcast('devices:updated', store.getFullState().devices);
  res.json({ ok: true, device: dev, devices: store.getFullState().devices });
});

app.post('/api/devices/sync-all', (_req, res) => {
  const db = store.getFullState();
  db.devices.forEach(d => {
    if (d.status !== 'off') {
      d.status = 'ok';
      d.lastActive = 'Just now';
    }
  });
  store.addActivity('Synced all online devices', `${db.devices.filter(d => d.status === 'ok').length} devices`);
  store.save();
  broadcastDbSync();
  res.json({ ok: true, devices: db.devices });
});

app.delete('/api/devices/:id', requirePermission('canManageDevices'), (req, res) => {
  const id = req.params.id;
  const db = store.getFullState();
  db.devices = db.devices.filter(d => d.id !== id);
  store.save();
  broadcast('devices:updated', db.devices);
  res.json({ ok: true, devices: db.devices });
});

// Settings
app.put('/api/settings', (req, res) => {
  const db = store.getFullState();
  db.settings = { ...db.settings, ...(req.body || {}) };
  store.save();
  broadcastDbSync();
  res.json({ ok: true, settings: db.settings });
});

process.on('SIGINT', () => {
  store.flush();
  process.exit(0);
});

process.on('SIGTERM', () => {
  store.flush();
  process.exit(0);
});

if (require.main === module) {
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`StateSync Web running on:`);
    for (const url of getLanUrls(PORT)) {
      console.log(`  -> ${url}`);
    }
  });
}

module.exports = { app, server, store };
