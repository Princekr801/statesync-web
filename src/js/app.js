(() => {
  const $ = s => document.querySelector(s);
  const A = document.getElementById('app');
  const E = window.StateSyncEngine;
  const Views = window.StateSyncViews;
  const esc = Views.esc;

  const S = {
    q: '',
    f: 'all',
    act: 0,
    tab: 'links',
    rp: 0,
    vs: [],
    ph: 0,
    showRawState: false,
    db: {
      meta: { rev: 14, lastDeviceId: 'dev-laptop-a', lastDeviceName: 'Laptop A', lastUpdatedAt: new Date().toISOString(), checksum: 'init' },
      operationalState: {
        uiPosition: { scrollX: 0, scrollY: 0, activeRoute: '#session', cursorField: 'draftText', cursorStart: 0, cursorEnd: 0, openDrawer: null },
        unsavedWork: { dashboardTitle: 'Q4 Revenue Dashboard', draftText: 'Q4 revenue grew 18% – add the regional breakdown before sending to the board.', widgetNotes: '', dirty: true },
        workflowStage: { index: 1, name: 'Review', steps: ['Draft', 'Review', 'Approval', 'Publish'], completedSteps: [true, false, false, false] },
        selectedComponents: { primary: 'Revenue chart', inspectorTab: 'state' },
        temporaryCalculations: { expression: '1280*12', result: '15360', variables: {}, history: [] },
        navigationState: { hash: '#session', activeWorkspaceIdx: 0, activeTab: 'links', searchQuery: '', filter: 'all' },
        permissions: { role: 'Editor', canEdit: true, canPublish: true, canResolveConflicts: true, canManageDevices: true },
        partiallyCompletedAction: { active: true, title: 'Export Q4 Board Pack', currentStep: 2, totalSteps: 4, steps: ['Select Q4 dashboard metrics', 'Attach regional breakdown', 'Verify reviewer permissions', 'Dispatch to board members'], recipient: 'board@statesync.dev', format: 'Interactive Snapshot' },
        widgets: [
          { id: 'Revenue chart', metric: '$184.2K', delta: '+18% QoQ', note: 'Pending regional split' },
          { id: 'Pipeline table', metric: '42 deals', delta: '+6 active', note: 'Synced from CRM' },
          { id: 'KPI header', metric: '99.4% SLA', delta: 'Nominal', note: 'Verified' }
        ]
      },
      workspaces: [],
      snapshots: [],
      devices: [],
      versions: [],
      recoveryHistory: [],
      activityLog: [],
      analytics: { dailySnapshots: [5,8,6,12,9,4,11], dailyActivity: [40,65,55,90,70,35,85], syncSuccessPct: [96,99,100,94,100,100,99], totalRecoveries: 6, successfulRecoveries: 6 },
      settings: { name: 'Aarav Mohanty', email: 'aarav@statesync.dev', auto: 1, enc: 1, tele: 0, mail: 0, push: 1, accent: 'blue' },
      serverInfo: { port: 4173, lanUrls: [location.origin], connectedSockets: 1 }
    }
  };

  const IC = {
    session: '◐',
    dashboard: '▦',
    workspaces: '❖',
    active: '▶',
    recovery: '⟲',
    snapshots: '◍',
    versions: '⑂',
    devices: '▭',
    analytics: '▤',
    settings: '⚙'
  };

  function toast(m) {
    const d = document.createElement('div');
    d.textContent = m;
    $('#toast').append(d);
    setTimeout(() => d.remove(), 3400);
  }

  function modal(h) {
    $('#modal').innerHTML = h;
    $('#modal').classList.add('show');
  }

  function closeM() {
    $('#modal').classList.remove('show');
  }

  const wsn = i => S.db.workspaces[i]?.n || 'Final Year Project';
  const V = Views.createViews(S, E, wsn);

  function syncNavFromState() {
    const nav = S.db.operationalState?.navigationState;
    if (!nav) return;
    if (typeof nav.activeWorkspaceIdx === 'number' && S.db.workspaces[nav.activeWorkspaceIdx]) {
      S.act = nav.activeWorkspaceIdx;
    }
    if (nav.activeTab) S.tab = nav.activeTab;
    if (typeof nav.searchQuery === 'string') S.q = nav.searchQuery;
    if (nav.filter) S.f = nav.filter;
  }

  function applyAccent() {
    const acc = S.db.settings?.accent || 'blue';
    const map = { blue: '#3b82f6', orange: '#ff5a36', green: '#10b981' };
    document.documentElement.style.setProperty('--ac', map[acc] || '#3b82f6');
  }

  function captureFocusState() {
    const ae = document.activeElement;
    if (!ae) return null;
    const key = ae.dataset?.op || ae.id;
    if (!key) return null;
    return {
      key,
      isDataOp: Boolean(ae.dataset?.op),
      start: ae.selectionStart,
      end: ae.selectionEnd
    };
  }

  function restoreFocusState(info) {
    if (!info) return;
    const el = info.isDataOp
      ? document.querySelector(`[data-op="${info.key}"]`)
      : document.getElementById(info.key);
    if (el && typeof el.focus === 'function') {
      el.focus();
      if (typeof info.start === 'number' && typeof el.setSelectionRange === 'function') {
        try { el.setSelectionRange(info.start, info.end); } catch {}
      }
    }
  }

  function render(preserveScroll = false) {
    applyAccent();
    const h = (location.hash || '#home').slice(1);
    const focusInfo = captureFocusState();
    const prevScroll = window.scrollY;

    if (!V[h]) {
      A.className = '';
      A.innerHTML = Views.landing(S, E);
      return;
    }

    const offline = E.isOffline();
    A.className = 'shell';
    A.innerHTML = `
      <aside id="sb">
        <a class="logo" href="#home" style="padding:8px 12px 18px"><i>⟲</i>StateSync</a>
        ${Object.keys(V).map(k => `<a href="#${k}" class="${k === h ? 'on' : ''}"><span>${IC[k]}</span>${k[0].toUpperCase() + k.slice(1)}</a>`).join('')}
        <div style="margin-top:auto" class="card">
          <div class="r">
            <i class="dot ${offline ? 'off' : ''}"></i>
            <span style="font-size:13px">${offline ? `Offline · ${E.outboxCount} queued` : `Synced · ${esc(E.device.name)}`}</span>
          </div>
          <div class="mu m" style="font-size:11px;margin-top:4px">Rev #${S.db.meta.rev} · ${E.wsConnected ? 'WS Live' : offline ? 'Local IDB' : 'HTTP Sync'}</div>
        </div>
      </aside>
      <div>
        <div class="r sp wr" style="padding:12px 24px;border-bottom:1px solid var(--bd)">
          <div class="r">
            <button class="btn sm mb" data-a="menu">☰ Menu</button>
            <span class="mu m" style="font-size:12px">SNH-WD-01 · ${esc(E.device.name)}</span>
            ${E.crashDetected && h !== 'recovery' ? `<a href="#recovery" class="tag o">⚠ Crash recovery ready</a>` : ''}
          </div>
          <div class="r">
            <button class="btn sm ${offline ? 'ok' : ''}" data-a="offl">${offline ? `Reconnect (${E.outboxCount})` : '● Online'}</button>
            <button class="btn sm" data-a="snap">Save snapshot</button>
          </div>
        </div>
        <main ${preserveScroll ? 'style="animation:none"' : ''}>${V[h]()}</main>
      </div>
    `;

    restoreFocusState(focusInfo);
    if (preserveScroll) {
      window.scrollTo(0, prevScroll);
    } else if (h === 'session') {
      const ui = S.db.operationalState.uiPosition || {};
      const targetY = ui.scrollY || 0;
      setTimeout(() => {
        window.scrollTo(0, targetY);
        if (!focusInfo && ui.cursorField === 'draftText' && typeof ui.cursorStart === 'number') {
          const dt = document.querySelector('[data-op="draftText"]');
          if (dt && !dt.disabled) {
            try {
              dt.focus({ preventScroll: true });
              dt.setSelectionRange(ui.cursorStart, ui.cursorEnd ?? ui.cursorStart);
            } catch {}
          }
        }
      }, 45);
    } else {
      window.scrollTo(0, 0);
    }
  }

  function applyFieldPath(state, key, val) {
    if (key === 'unsavedWork.draftText') state.unsavedWork.draftText = val;
    if (key === 'unsavedWork.dashboardTitle') state.unsavedWork.dashboardTitle = val;
    if (key === 'unsavedWork.widgetNotes') state.unsavedWork.widgetNotes = val;
    if (key === 'workflowStage.index') {
      const idx = Number(val) || 0;
      state.workflowStage.index = idx;
      state.workflowStage.name = state.workflowStage.steps[idx] || 'Draft';
    }
    if (key === 'selectedComponents.primary') state.selectedComponents.primary = val;
    if (key === 'temporaryCalculations.expression') {
      state.temporaryCalculations.expression = String(val);
      state.temporaryCalculations.result = E.safeEvalCalc(String(val));
    }
    if (key === 'permissions.role') {
      state.permissions.role = val;
      state.permissions.canEdit = val !== 'Viewer';
      state.permissions.canPublish = val === 'Editor' || val === 'Admin';
    }
    if (key === 'partiallyCompletedAction.currentStep') {
      state.partiallyCompletedAction.currentStep = Number(val) || 1;
    }
  }

  function openConflictModal(conflictData) {
    if (!conflictData || !conflictData.conflicts?.length) return;
    const choices = {};
    conflictData.conflicts.forEach(c => { choices[c.key] = 'merge'; });

    const renderModal = () => {
      modal(`
        <div class="card">
          <div class="r sp wr">
            <span class="lb">3-Way Conflict Resolution</span>
            <span class="tag o">BASE REV ${conflictData.baseRev} → SERVER REV ${conflictData.currentRev}</span>
          </div>
          <h3 style="font-size:24px;margin:8px 0 6px">Concurrent edits detected while offline</h3>
          <p class="mu" style="font-size:13px;margin-bottom:14px">
            Both <b>${esc(E.device.name)}</b> (offline) and <b>${esc(conflictData.conflicts[0]?.remoteDevice || 'Another device')}</b> modified the same operational fields.
            ${conflictData.autoMergedFields?.length ? `<br><span style="color:var(--gr)">Auto-merged without conflict: ${esc(conflictData.autoMergedFields.join(', '))}</span>` : ''}
          </p>
          <div class="g" style="gap:12px">
            ${conflictData.conflicts.map(c => `
              <div class="card" style="padding:14px;background:#0d0d11">
                <div class="r sp wr" style="margin-bottom:8px">
                  <b>${esc(c.label)}</b>
                  <span class="tag y">CONFLICT</span>
                </div>
                <div class="mu m" style="font-size:11px;margin-bottom:8px">Base: ${esc(String(c.baseValue))}</div>
                <div class="g g2" style="gap:8px">
                  <div class="row ${choices[c.key] === 'local' ? 'sel' : ''}" style="align-items:flex-start" data-cf="${esc(c.key)}" data-cv="local">
                    <div>
                      <span class="tag">${esc(E.device.name)} (Local)</span>
                      <div style="margin-top:6px;font-size:13px">${esc(String(c.localValue))}</div>
                    </div>
                  </div>
                  <div class="row ${choices[c.key] === 'remote' ? 'sel' : ''}" style="align-items:flex-start" data-cf="${esc(c.key)}" data-cv="remote">
                    <div>
                      <span class="tag o">${esc(c.remoteDevice)} (Remote)</span>
                      <div style="margin-top:6px;font-size:13px">${esc(String(c.remoteValue))}</div>
                    </div>
                  </div>
                </div>
                <div class="r wr" style="margin-top:10px">
                  <button class="btn sm ${choices[c.key] === 'local' ? 'pr' : ''}" data-cf="${esc(c.key)}" data-cv="local">Keep Local</button>
                  <button class="btn sm ${choices[c.key] === 'remote' ? 'pr' : ''}" data-cf="${esc(c.key)}" data-cv="remote">Keep Remote</button>
                  ${typeof c.localValue === 'string' && typeof c.remoteValue === 'string' ? `
                    <button class="btn sm ${choices[c.key] === 'merge' ? 'pr' : ''}" data-cf="${esc(c.key)}" data-cv="merge">Smart Merge Both</button>
                  ` : ''}
                </div>
              </div>
            `).join('')}
          </div>
          <div class="r sp wr" style="margin-top:18px">
            <button class="btn" data-a="cm">Cancel</button>
            <button class="btn pr" id="applyConflictResolution">Apply Resolution & Sync</button>
          </div>
        </div>
      `);

      document.querySelectorAll('[data-cf]').forEach(el => {
        el.onclick = () => {
          choices[el.dataset.cf] = el.dataset.cv;
          renderModal();
        };
      });

      const applyBtn = document.getElementById('applyConflictResolution');
      if (applyBtn) {
        applyBtn.onclick = async () => {
          const resolved = JSON.parse(JSON.stringify(conflictData.autoMergedPreview || conflictData.currentState));
          for (const c of conflictData.conflicts) {
            const pick = choices[c.key];
            const val = pick === 'local'
              ? c.localValue
              : pick === 'remote'
                ? c.remoteValue
                : (typeof c.localValue === 'string' && typeof c.remoteValue === 'string'
                    ? (c.localValue === c.remoteValue ? c.localValue : `${c.localValue} | ${c.remoteValue}`)
                    : c.localValue);
            applyFieldPath(resolved, c.key, val);
          }
          closeM();
          await E.resolveConflict(resolved);
          toast('3-way conflict resolved & synced across all devices');
          render();
        };
      }
    };

    renderModal();
  }

  function form(i) {
    const w = i >= 0 ? S.db.workspaces[i] : { n: '', d: '', tag: 'Custom' };
    modal(`
      <div class="card">
        <h3 style="font-size:24px;margin-bottom:16px">${i >= 0 ? 'Edit' : 'New'} workspace</h3>
        <div class="g">
          <input id="fn" placeholder="Workspace name" value="${esc(w.n)}">
          <input id="fd" placeholder="Description" value="${esc(w.d)}">
          <input id="ftag" placeholder="Tag (College, Career, Research…)" value="${esc(w.tag || 'Custom')}">
          <div class="r">
            <button class="btn pr" data-a="sw" data-i="${i}">Save</button>
            <button class="btn" data-a="cm">Cancel</button>
          </div>
        </div>
      </div>
    `);
  }

  function prev(s) {
    if (!s) return;
    modal(`
      <div class="card">
        <span class="tag ${s.t === 'auto' ? '' : s.t === 'crash' ? 'o' : 'g'}">${esc(s.t.toUpperCase())}</span>
        <h3 style="font-size:24px;margin:12px 0 4px">${esc(wsn(s.w))}</h3>
        <p class="mu" style="margin-bottom:12px">${esc(s.tm)} · ${esc(s.d)} (${esc(s.deviceName || 'Laptop A')})</p>
        ${s.state ? `<div class="codebox" style="margin-bottom:12px">${esc(JSON.stringify(s.state, null, 2))}</div>` : ''}
        <div class="r">
          <button class="btn pr" data-a="rs" data-i="${s.id}">Restore this state</button>
          <button class="btn" data-a="cm">Close</button>
        </div>
      </div>
    `);
  }

  function runRecoveryAnimation(snapshotId = null) {
    const t0 = performance.now();
    S.ph = 2;
    render(true);
    const stages = [
      'Fetching latest operational snapshot',
      'Replaying navigation & scroll position',
      'Restoring workflow stage & selected component',
      'Rehydrating unsaved draft, calculations & partial action'
    ];
    let i = 0;
    const timer = setInterval(async () => {
      i++;
      if (i >= stages.length) {
        clearInterval(timer);
        const durationMs = Math.round(performance.now() - t0);
        let restoredState = E.crashContext?.localState || S.db.operationalState;
        if (snapshotId) {
          const snap = S.db.snapshots.find(s => String(s.id) === String(snapshotId));
          if (snap?.state) restoredState = JSON.parse(JSON.stringify(snap.state));
        }
        await E.completeRecovery(restoredState, durationMs, snapshotId);
        syncNavFromState();
        S.ph = 3;
        render(true);
        toast(`Exact working state reconstructed in ${(durationMs / 1000).toFixed(2)}s`);
        return;
      }
      const el = $('#rs');
      const bar = $('#rb');
      if (el) el.textContent = stages[i];
      if (bar) bar.style.width = `${(i + 1) * 25}%`;
    }, 320);
  }

  async function api(url, method = 'POST', body = {}) {
    if (E.isOffline()) {
      toast('You are offline — reconnect to sync workspace changes');
      return { ok: false, offline: true };
    }
    try {
      const res = await fetch(url, {
        method,
        headers: E.authHeaders(),
        body: method === 'GET' || method === 'DELETE' ? undefined : JSON.stringify(body)
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data?.error || 'Request failed');
      }
      return data;
    } catch {
      toast('Network unreachable — local state remains safe in IndexedDB');
      return { ok: false, error: 'Network error' };
    }
  }

  document.addEventListener('click', async e => {
    const t = e.target.closest('[data-a]');
    if (!t) return;
    const a = t.dataset.a;
    const i = t.dataset.i;
    const n = Number(i);

    if (a === 'menu') return $('#sb')?.classList.toggle('open');

    const op = S.db.operationalState;

    const actions = {
      cm: closeM,
      new: () => form(-1),
      edit: () => form(n),
      sw: async () => {
        const name = $('#fn').value.trim();
        if (!name) return toast('Name required');
        const desc = $('#fd').value;
        const tag = $('#ftag').value || 'Custom';
        if (n >= 0) {
          const res = await api(`/api/workspaces/${n}`, 'PUT', { n: name, d: desc, tag });
          if (res.workspaces) S.db.workspaces = res.workspaces;
          toast('Workspace updated');
        } else {
          const res = await api('/api/workspaces', 'POST', { n: name, d: desc, tag });
          if (res.workspaces) S.db.workspaces = res.workspaces;
          toast('Workspace created');
        }
        closeM();
        render(true);
      },
      del: async () => {
        const res = await api(`/api/workspaces/${n}`, 'DELETE');
        if (res.workspaces) S.db.workspaces = res.workspaces;
        toast('Workspace deleted');
        render(true);
      },
      pin: async () => {
        const w = S.db.workspaces[n];
        const res = await api(`/api/workspaces/${n}`, 'PUT', { p: w.p ? 0 : 1 });
        if (res.workspaces) S.db.workspaces = res.workspaces;
        render(true);
      },
      f: () => { S.f = i; op.navigationState.filter = i; E.captureChange('Filter changed'); render(true); },
      open: () => { S.act = n; op.navigationState.activeWorkspaceIdx = n; E.captureChange('Opened workspace'); location.hash = 'active'; },
      tab: () => { S.tab = i; op.navigationState.activeTab = i; E.captureChange('Switched workspace tab'); render(true); },
      task: async () => {
        const res = await api(`/api/workspaces/${S.act}`, 'PUT', { toggleTaskIdx: n });
        if (res.workspaces) S.db.workspaces = res.workspaces;
        render(true);
      },
      snap: async () => {
        const snap = await E.captureSnapshot('manual', `Manual snapshot · Stage: ${op.workflowStage.name}`);
        if (snap) {
          const boot = await api('/api/bootstrap', 'GET');
          if (boot.snapshots) S.db.snapshots = boot.snapshots;
          if (boot.versions) S.db.versions = boot.versions;
          toast('Snapshot saved for ' + wsn(S.act));
        } else {
          toast('Saved locally (offline)');
        }
        render(true);
      },
      cap: async () => {
        await E.captureSnapshot('manual', `Live session snapshot · Stage: ${op.workflowStage.name}`);
        const boot = await api('/api/bootstrap', 'GET');
        if (boot.snapshots) S.db.snapshots = boot.snapshots;
        if (boot.versions) S.db.versions = boot.versions;
        toast('Operational state snapshot saved');
        render(true);
      },
      restore: async () => {
        const latest = S.db.snapshots[0];
        if (!latest) return toast('No snapshots available');
        const res = await api(`/api/snapshots/${latest.id}/restore`, 'POST', { deviceId: E.device.id, deviceName: E.device.name });
        if (res.operationalState) S.db.operationalState = res.operationalState;
        syncNavFromState();
        toast('Restored latest snapshot');
        render(true);
      },
      snv: () => prev(S.db.snapshots.find(s => String(s.id) === String(i))),
      rs: async () => {
        closeM();
        const res = await api(`/api/snapshots/${i}/restore`, 'POST', { deviceId: E.device.id, deviceName: E.device.name });
        if (res.operationalState) {
          S.db.operationalState = res.operationalState;
          S.db.meta = res.meta;
          E.baseRev = res.meta.rev;
          syncNavFromState();
        }
        toast('Snapshot state reconstructed');
        location.hash = 'session';
        render();
      },
      ds: async () => {
        const res = await api(`/api/snapshots/${i}`, 'DELETE');
        if (res.snapshots) S.db.snapshots = res.snapshots;
        toast('Snapshot deleted');
        render(true);
      },
      crash: async () => {
        await E.triggerSimulatedCrash();
        S.ph = 1;
        modal(`
          <div class="card crash" style="text-align:center">
            <span class="lb">⚠ Aw, Snap!</span>
            <h2 style="font-size:30px;margin:10px 0">Browser tab crashed unexpectedly</h2>
            <p class="mu" style="margin:10px 0 18px">
              Volatile UI state was wiped, but StateSync captured your exact operational state in IndexedDB moments earlier.
            </p>
            <a class="btn pr" href="#recovery" data-a="cm">Open Recovery Center →</a>
          </div>
        `);
        render(true);
      },
      recover: () => runRecoveryAnimation(),
      reset: () => { S.ph = 0; E.crashDetected = false; render(true); },
      stg: () => {
        op.workflowStage.index = n;
        op.workflowStage.name = op.workflowStage.steps[n] || 'Draft';
        op.workflowStage.completedSteps = op.workflowStage.steps.map((_, idx) => idx < n);
        E.captureChange('Workflow stage changed');
        render(true);
      },
      selcomp: () => {
        op.selectedComponents.primary = i;
        E.captureChange('Selected component changed');
        render(true);
      },
      paNext: () => {
        if (op.partiallyCompletedAction.currentStep < op.partiallyCompletedAction.totalSteps) {
          op.partiallyCompletedAction.currentStep += 1;
          E.captureChange('Advanced partial action');
          render(true);
        }
      },
      paPrev: () => {
        if (op.partiallyCompletedAction.currentStep > 1) {
          op.partiallyCompletedAction.currentStep -= 1;
          E.captureChange('Reverted partial action step');
          render(true);
        }
      },
      paReset: () => {
        op.partiallyCompletedAction.currentStep = 1;
        E.captureChange('Reset partial action');
        render(true);
      },
      pinCalc: () => {
        const expr = (op.temporaryCalculations.expression || '').trim();
        const res = op.temporaryCalculations.result;
        if (!expr || res === '–') return toast('Enter a valid math expression');
        const entry = `${expr} = ${res}`;
        op.temporaryCalculations.history = [entry, ...(op.temporaryCalculations.history || []).filter(x => x !== entry)].slice(0, 6);
        E.captureChange('Pinned calculation');
        render(true);
      },
      offl: async () => {
        const res = await E.toggleManualOffline();
        if (res?.offline) {
          toast(`${E.device.name} is now OFFLINE — edits will queue in IndexedDB`);
        } else if (res?.status === 'conflict') {
          openConflictModal(res);
        } else if (res?.autoMergedFields?.length) {
          toast(`Back online! Auto-merged: ${res.autoMergedFields.join(', ')}`);
        } else {
          toast(`Back online — ${res?.flushed || 0} queued edits synced`);
        }
        render(true);
      },
      rp: () => { S.rp = n; render(true); },
      rrp: () => {
        const sp = S.db.snapshots[S.rp];
        if (sp) runRecoveryAnimation(sp.id);
      },
      vp: () => {
        const v = S.db.versions[n];
        modal(`
          <div class="card">
            <span class="tag">${esc(v.id)}</span>
            <h3 style="margin:8px 0">${esc(v.title)}</h3>
            <p class="mu" style="margin-bottom:10px">${esc(v.summary)} · ${esc(v.time)}</p>
            ${v.state ? `<div class="codebox" style="margin-bottom:12px">${esc(JSON.stringify(v.state, null, 2))}</div>` : ''}
            <button class="btn" data-a="cm">Close</button>
          </div>
        `);
      },
      vc: () => {
        S.vs = S.vs.includes(n) ? S.vs.filter(x => x !== n) : [...S.vs, n].slice(-2);
        if (S.vs.length === 2) {
          const [x, y] = S.vs;
          const vx = S.db.versions[x];
          const vy = S.db.versions[y];
          modal(`
            <div class="card">
              <h3>Compare ${esc(vx.id)} ↔ ${esc(vy.id)}</h3>
              <div class="g g2" style="margin:12px 0">
                <div class="card" style="padding:12px">
                  <span class="tag g">${esc(vx.id)}</span>
                  <div class="mu m" style="font-size:12px;margin-top:8px">
                    Stage: ${esc(vx.state?.workflowStage?.name)}<br>
                    Selected: ${esc(vx.state?.selectedComponents?.primary)}<br>
                    Calc: ${esc(vx.state?.temporaryCalculations?.expression)}<br>
                    Draft: ${esc(vx.state?.unsavedWork?.draftText)}
                  </div>
                </div>
                <div class="card" style="padding:12px">
                  <span class="tag o">${esc(vy.id)}</span>
                  <div class="mu m" style="font-size:12px;margin-top:8px">
                    Stage: ${esc(vy.state?.workflowStage?.name)}<br>
                    Selected: ${esc(vy.state?.selectedComponents?.primary)}<br>
                    Calc: ${esc(vy.state?.temporaryCalculations?.expression)}<br>
                    Draft: ${esc(vy.state?.unsavedWork?.draftText)}
                  </div>
                </div>
              </div>
              <button class="btn" data-a="cm">Close</button>
            </div>
          `);
        }
        render(true);
      },
      vr: async () => {
        const v = S.db.versions[n];
        const res = await api(`/api/versions/${v.id}/restore`, 'POST', { deviceId: E.device.id, deviceName: E.device.name });
        if (res.operationalState) {
          S.db.operationalState = res.operationalState;
          S.db.meta = res.meta;
          E.baseRev = res.meta.rev;
          syncNavFromState();
        }
        toast(`Restored version ${v.id}`);
        render(true);
      },
      sync: async () => {
        const res = await api('/api/devices/sync-all', 'POST', {});
        if (res.devices) S.db.devices = res.devices;
        toast('All online devices synchronised');
        render(true);
      },
      dd: async () => {
        const res = await api(`/api/devices/${encodeURIComponent(i)}`, 'DELETE');
        if (res.devices) S.db.devices = res.devices;
        toast('Device disconnected');
        render(true);
      },
      tog: async () => {
        S.db.settings[i] = S.db.settings[i] ? 0 : 1;
        await api('/api/settings', 'PUT', { [i]: S.db.settings[i] });
        render(true);
      },
      accent: async () => {
        S.db.settings.accent = i;
        await api('/api/settings', 'PUT', { accent: i });
        applyAccent();
        render(true);
      },
      saveProfile: async () => {
        const name = $('#setName').value.trim();
        const email = $('#setEmail').value.trim();
        const devName = $('#setDevName').value.trim();
        await api('/api/settings', 'PUT', { name, email });
        S.db.settings.name = name;
        S.db.settings.email = email;
        if (devName) E.setDeviceName(devName);
        toast('Profile & device alias saved');
        render(true);
      },
      toggleRaw: () => { S.showRawState = !S.showRawState; render(true); },
      openSecondDevice: () => {
        window.open(`${location.origin}/?device=Tablet+B#session`, 'StateSyncTabletB', 'width=980,height=780');
      },
      copyLan: async () => {
        const lan = (S.db.serverInfo?.lanUrls || [])[1] || location.origin;
        const url = `${lan}/?device=Tablet+B#session`;
        try {
          await navigator.clipboard.writeText(url);
          toast('Copied Tablet B URL: ' + url);
        } catch {
          toast('URL: ' + url);
        }
      }
    };

    if (actions[a]) actions[a]();
  });

  document.addEventListener('input', async e => {
    const t = e.target;
    if (t.id === 'q') {
      S.q = t.value;
      S.db.operationalState.navigationState.searchQuery = t.value;
      render(true);
      return;
    }
    if (t.id === 'nn') {
      S.db.workspaces[S.act].note = t.value;
      clearTimeout(S._noteTimer);
      S._noteTimer = setTimeout(() => api(`/api/workspaces/${S.act}`, 'PUT', { note: t.value }), 300);
      return;
    }
    const opKey = t.dataset?.op;
    if (!opKey) return;
    const op = S.db.operationalState;

    if (opKey === 'dashboardTitle') op.unsavedWork.dashboardTitle = t.value;
    if (opKey === 'widgetNotes') op.unsavedWork.widgetNotes = t.value;
    if (opKey === 'paRecipient') op.partiallyCompletedAction.recipient = t.value;
    if (opKey === 'draftText') {
      op.unsavedWork.draftText = t.value;
      op.uiPosition.cursorField = 'draftText';
      op.uiPosition.cursorStart = t.selectionStart || 0;
      op.uiPosition.cursorEnd = t.selectionEnd || 0;
    }
    if (opKey === 'calc') {
      op.temporaryCalculations.expression = t.value;
      op.temporaryCalculations.result = E.safeEvalCalc(t.value);
      const cr = $('#cr');
      if (cr) cr.textContent = '= ' + op.temporaryCalculations.result;
    }
    if (opKey === 'role') {
      await E.switchRole(t.value);
      render(true);
      return;
    }

    E.captureChange(`Updated ${opKey}`);
    const cp = $('#cp');
    if (cp && !E.isOffline()) {
      cp.textContent = '● CAPTURING…';
      setTimeout(() => {
        const el = $('#cp');
        if (el && !E.isOffline()) el.textContent = `● SYNCED · REV #${S.db.meta.rev}`;
      }, 600);
    } else if (cp && E.isOffline()) {
      cp.textContent = `● OFFLINE (${E.outboxCount} QUEUED)`;
    }
  });

  document.addEventListener('keydown', async e => {
    if (e.key !== 'Enter' || !e.target.value?.trim()) return;
    if (e.target.id === 'nt') {
      const res = await api(`/api/workspaces/${S.act}`, 'PUT', { addTask: e.target.value });
      if (res.workspaces) S.db.workspaces = res.workspaces;
      render(true);
    }
    if (e.target.id === 'nl') {
      const res = await api(`/api/workspaces/${S.act}`, 'PUT', { addLink: e.target.value });
      if (res.workspaces) S.db.workspaces = res.workspaces;
      toast('Link saved');
      render(true);
    }
  });

  let scrollTimer = null;
  window.addEventListener('scroll', () => {
    if (location.hash === '#session') {
      S.db.operationalState.uiPosition.scrollY = Math.round(window.scrollY);
      S.db.operationalState.uiPosition.scrollX = Math.round(window.scrollX);
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => E.captureChange('Scroll position'), 250);
    }
  });

  ['keyup', 'mouseup'].forEach(evt => {
    document.addEventListener(evt, e => {
      if (e.target?.dataset?.op === 'draftText') {
        const ui = S.db.operationalState.uiPosition;
        ui.cursorField = 'draftText';
        ui.cursorStart = e.target.selectionStart || 0;
        ui.cursorEnd = e.target.selectionEnd || 0;
        E.persistLocalOnly();
      }
    });
  });

  window.addEventListener('hashchange', () => {
    const h = location.hash || '#home';
    if (['#f', '#h', '#s', '#track'].includes(h)) {
      const el = document.getElementById(h.slice(1));
      if (!A.className && el) return;
    }
    S.db.operationalState.navigationState.hash = h;
    S.db.operationalState.uiPosition.activeRoute = h;
    E.captureChange('Navigation');
    render();
  });

  E.on(ev => {
    if (ev === 'remoteState') {
      syncNavFromState();
      if (S.db.meta.lastDeviceId !== E.device.id) {
        toast(`Synced update from ${S.db.meta.lastDeviceName || 'remote device'}`);
      }
      render(true);
    }
    if (ev === 'dbUpdated' || ev === 'devices' || ev === 'sync' || ev === 'network' || ev === 'ws' || ev === 'ack') {
      syncNavFromState();
      render(true);
    }
    if (ev === 'flushed') {
      syncNavFromState();
      toast('Offline edits synced automatically');
      render(true);
    }
    if (ev === 'conflict') {
      openConflictModal(E.pendingConflict);
    }
  });

  (async () => {
    await E.init(S);
    syncNavFromState();
    if (E.crashDetected && location.hash !== '#recovery') {
      toast('Previous session interruption detected — Recovery Center ready');
    }
    render();
  })();
})();
