const assert = require('assert');
const fs = require('fs');
const path = require('path');
const http = require('http');
const { WebSocket } = require('ws');

const dataFile = path.join(__dirname, '..', 'data', 'db.json');
if (fs.existsSync(dataFile)) fs.unlinkSync(dataFile);

const { server } = require('../server/index');

function request(port, method, urlPath, body, headers = {}) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const req = http.request({
      hostname: '127.0.0.1',
      port,
      path: urlPath,
      method,
      headers: data
        ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data), ...headers }
        : headers
    }, res => {
      let raw = '';
      res.on('data', chunk => { raw += chunk; });
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: raw ? JSON.parse(raw) : null });
        } catch {
          resolve({ status: res.statusCode, body: raw });
        }
      });
    });
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

async function runTests() {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  console.log(`Test server listening on port ${port}`);

  try {
    // 1. Health, Static HTML/CSS/JS & Bootstrap
    const health = await request(port, 'GET', '/api/health');
    assert.strictEqual(health.status, 200);
    assert.strictEqual(health.body.ok, true);

    const htmlRes = await request(port, 'GET', '/');
    assert.strictEqual(htmlRes.status, 200);
    const cssRes = await request(port, 'GET', '/src/css/styles.css');
    assert.strictEqual(cssRes.status, 200);

    const boot = await request(port, 'GET', '/api/bootstrap');
    assert.strictEqual(boot.status, 200);
    assert.strictEqual(boot.body.workspaces.length, 4);
    const baseRev = boot.body.meta.rev;
    const baseState = JSON.parse(JSON.stringify(boot.body.operationalState));

    // 2. JWT + RBAC Session Enforcement
    const viewerAuth = await request(port, 'POST', '/api/auth/session', {
      deviceId: 'dev-tablet-b',
      deviceName: 'Tablet B',
      role: 'Viewer'
    });
    assert.strictEqual(viewerAuth.status, 200);
    assert.ok(viewerAuth.body.token);

    const deniedSync = await request(port, 'POST', '/api/state/sync', {
      state: baseState,
      baseRev,
      deviceId: 'dev-tablet-b',
      deviceName: 'Tablet B'
    }, { Authorization: `Bearer ${viewerAuth.body.token}` });
    assert.strictEqual(deniedSync.status, 403);

    const editorAuth = await request(port, 'POST', '/api/auth/session', {
      deviceId: 'dev-laptop-a',
      deviceName: 'Laptop A',
      role: 'Editor'
    });
    assert.strictEqual(editorAuth.status, 200);
    console.log('✓ JWT RBAC session authentication & permission enforcement passed');

    // 3. WebSocket Cross-Device Live Sync (Laptop A -> Tablet B)
    const wsA = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    const wsB = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    await Promise.all([
      new Promise(r => wsA.on('open', r)),
      new Promise(r => wsB.on('open', r))
    ]);

    wsA.send(JSON.stringify({ type: 'hello', payload: { deviceId: 'dev-laptop-a', deviceName: 'Laptop A' } }));
    wsB.send(JSON.stringify({ type: 'hello', payload: { deviceId: 'dev-tablet-b', deviceName: 'Tablet B' } }));

    const receivedOnB = new Promise(resolve => {
      wsB.on('message', raw => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'state:updated') resolve(msg.payload);
      });
    });

    const laptopEdit = JSON.parse(JSON.stringify(baseState));
    laptopEdit.workflowStage.index = 2;
    laptopEdit.workflowStage.name = 'Approval';
    laptopEdit.temporaryCalculations.expression = '2500*4';
    laptopEdit.partiallyCompletedAction.currentStep = 3;

    const syncRes = await request(port, 'POST', '/api/state/sync', {
      state: laptopEdit,
      baseRev,
      deviceId: 'dev-laptop-a',
      deviceName: 'Laptop A'
    }, { Authorization: `Bearer ${editorAuth.body.token}` });
    assert.strictEqual(syncRes.status, 200);
    assert.strictEqual(syncRes.body.status, 'synced');
    assert.strictEqual(syncRes.body.state.temporaryCalculations.result, '10000');

    const bUpdate = await receivedOnB;
    assert.strictEqual(bUpdate.state.workflowStage.name, 'Approval');
    assert.strictEqual(bUpdate.state.partiallyCompletedAction.currentStep, 3);
    console.log('✓ Cross-device WebSocket real-time state sync passed');

    // 4. Offline Non-Conflicting Auto-Merge (3-way merge)
    const tabletOfflineNonConflict = JSON.parse(JSON.stringify(baseState));
    tabletOfflineNonConflict.selectedComponents.primary = 'Pipeline table';

    const autoMergeRes = await request(port, 'POST', '/api/state/sync', {
      state: tabletOfflineNonConflict,
      baseRev,
      deviceId: 'dev-tablet-b',
      deviceName: 'Tablet B'
    });
    assert.strictEqual(autoMergeRes.status, 200);
    assert.strictEqual(autoMergeRes.body.status, 'synced');
    assert.strictEqual(autoMergeRes.body.state.selectedComponents.primary, 'Pipeline table');
    assert.strictEqual(autoMergeRes.body.state.workflowStage.name, 'Approval');
    console.log('✓ 3-way auto-merge for non-overlapping offline edits passed');

    // 5. Offline Conflicting Edits -> 409 Conflict Detection + Resolution
    const revBeforeDivergence = autoMergeRes.body.rev;
    const sharedBase = JSON.parse(JSON.stringify(autoMergeRes.body.state));

    const tabletOnlineEdit = JSON.parse(JSON.stringify(sharedBase));
    tabletOnlineEdit.unsavedWork.draftText = 'Tablet B edited Q4 summary for APAC.';
    const onlineSync = await request(port, 'POST', '/api/state/sync', {
      state: tabletOnlineEdit,
      baseRev: revBeforeDivergence,
      deviceId: 'dev-tablet-b',
      deviceName: 'Tablet B'
    });
    assert.strictEqual(onlineSync.status, 200);

    const laptopOfflineEdit = JSON.parse(JSON.stringify(sharedBase));
    laptopOfflineEdit.unsavedWork.draftText = 'Laptop A edited Q4 summary for EMEA.';
    const conflictRes = await request(port, 'POST', '/api/state/sync', {
      state: laptopOfflineEdit,
      baseRev: revBeforeDivergence,
      deviceId: 'dev-laptop-a',
      deviceName: 'Laptop A'
    });
    assert.strictEqual(conflictRes.status, 409);
    assert.strictEqual(conflictRes.body.status, 'conflict');
    assert.strictEqual(conflictRes.body.conflicts.length, 1);
    assert.strictEqual(conflictRes.body.conflicts[0].key, 'unsavedWork.draftText');
    console.log('✓ 3-way conflict detection on concurrent offline edits passed');

    const resolvedState = JSON.parse(JSON.stringify(sharedBase));
    resolvedState.unsavedWork.draftText = 'Merged Q4 summary for APAC & EMEA.';
    const resolvedRes = await request(port, 'POST', '/api/state/sync', {
      state: resolvedState,
      baseRev: revBeforeDivergence,
      deviceId: 'dev-laptop-a',
      deviceName: 'Laptop A',
      forceOverwrite: true
    });
    assert.strictEqual(resolvedRes.status, 200);
    assert.strictEqual(resolvedRes.body.state.unsavedWork.draftText, 'Merged Q4 summary for APAC & EMEA.');
    console.log('✓ Conflict resolution & sync passed');

    // 6. Crash Capture & Recovery Reconstruction
    const crashRes = await request(port, 'POST', '/api/crash', {
      state: resolvedState,
      deviceId: 'dev-laptop-a',
      deviceName: 'Laptop A',
      workspaceIdx: 0
    });
    assert.strictEqual(crashRes.status, 200);
    assert.strictEqual(crashRes.body.snapshot.t, 'crash');

    const recoverRes = await request(port, 'POST', '/api/recover', {
      type: 'Crash / Interruption',
      workspaceIdx: 0,
      durationMs: 850,
      deviceId: 'dev-tablet-b',
      deviceName: 'Tablet B',
      snapshotId: crashRes.body.snapshot.id
    });
    assert.strictEqual(recoverRes.status, 200);
    assert.strictEqual(recoverRes.body.operationalState.unsavedWork.draftText, 'Merged Q4 summary for APAC & EMEA.');
    console.log('✓ Crash capture & cross-device recovery reconstruction passed');

    // 7. Workspace CRUD
    const wsCreate = await request(port, 'POST', '/api/workspaces', { n: 'Hackathon Demo', d: 'Live demo workspace', tag: 'Demo' });
    assert.strictEqual(wsCreate.status, 200);
    assert.strictEqual(wsCreate.body.workspaces[0].n, 'Hackathon Demo');
    const wsUpdate = await request(port, 'PUT', '/api/workspaces/0', { addTask: 'Verify offline outbox' });
    assert.strictEqual(wsUpdate.status, 200);
    assert.strictEqual(wsUpdate.body.workspace.tasks.length, 1);
    console.log('✓ Workspace CRUD & task persistence passed');

    wsA.close();
    wsB.close();
    console.log('\nALL STATESYNC BACKEND, RBAC & SYNC ENGINE TESTS PASSED!');
  } finally {
    server.close();
    if (fs.existsSync(dataFile)) fs.unlinkSync(dataFile);
  }
}

runTests().catch(err => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
