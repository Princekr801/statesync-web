(() => {
  const $ = s => document.querySelector(s);
  const A = document.getElementById('app');
  const E = window.StateSyncEngine;

  const S = {
    q: '',
    f: 'all',
    act: 0,
    tab: 'links',
    rp: 0,
    vs: [],
    ph: 0, // 0=idle/protected, 1=crash detected, 2=reconstructing, 3=restored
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
        permissions: { role: 'Editor', canEdit: true, canPublish: true, canResolveConflicts: true },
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

  const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const ini = n => (n || 'WS').split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase();
  const wsn = i => S.db.workspaces[i]?.n || 'Final Year Project';

  function formatRelTime(isoOrMs) {
    if (!isoOrMs) return 'just now';
    const ms = typeof isoOrMs === 'number' ? isoOrMs : Date.parse(isoOrMs);
    if (!ms) return 'just now';
    const sec = Math.max(0, Math.round((Date.now() - ms) / 1000));
    if (sec < 5) return 'just now';
    if (sec < 60) return `${sec}s ago`;
    if (sec < 3600) return `${Math.floor(sec / 60)} min ago`;
    if (sec < 86400) return `${Math.floor(sec / 3600)} h ago`;
    return `${Math.floor(sec / 86400)} d ago`;
  }

  function buildReconstructionSummary() {
    const op = S.db.operationalState;
    const ws = wsn(op.navigationState?.activeWorkspaceIdx ?? S.act);
    const stage = op.workflowStage?.name || 'Draft';
    const comp = op.selectedComponents?.primary || 'Revenue chart';
    const calcExpr = op.temporaryCalculations?.expression || '–';
    const calcRes = op.temporaryCalculations?.result || '–';
    const draftLen = (op.unsavedWork?.draftText || '').length;
    const pa = op.partiallyCompletedAction;
    const dev = S.db.meta?.lastDeviceName || E.device.name;
    return {
      headline: `You were editing "${op.unsavedWork?.dashboardTitle || ws}", at workflow stage "${stage}", with ${draftLen} unsaved characters.`,
      details: `Selected: ${comp} · Calc: ${calcExpr} = ${calcRes} · Permission: ${op.permissions?.role || 'Editor'} · Scroll Y: ${Math.round(op.uiPosition?.scrollY || 0)}px${pa?.active ? ` · Pending action: ${pa.title} (Step ${pa.currentStep}/${pa.totalSteps})` : ''} · Last device: ${dev}`
    };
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

  function landing() {
    const op = S.db.operationalState;
    const lanUrl = (S.db.serverInfo?.lanUrls || [])[1] || location.origin;
    return `
      <nav class="top">
        <div class="pad">
          <a class="logo" href="#home"><i>⟲</i>StateSync</a>
          <div class="r mu wr">
            <a href="#f">Features</a>
            <a href="#h">How it works</a>
            <a href="#s">Security</a>
            <a class="btn pr sm" href="#dashboard">Launch app</a>
          </div>
        </div>
      </nav>
      <div class="pad">
        <section class="hero">
          <span class="tag">SNH-WD-01 · WEBSITES THAT RESUME THEMSELVES</span>
          <h1 style="margin-top:20px">Your Work Deserves a <em>Second Chance.</em></h1>
          <p>StateSync captures your exact operational state — UI scroll position, unsaved work, workflow stage, selected components, temporary calculations, navigation state, permissions, and partially completed actions — and reconstructs it seamlessly across devices.</p>
          <div class="r wr">
            <a class="btn pr" href="#session">Open Live State Engine</a>
            <a class="btn" href="#dashboard">Dashboard</a>
            <button class="btn" data-a="openSecondDevice">Open Tablet B Window ↗</button>
          </div>

          <div class="mock">
            <div class="bar"><b></b><b></b><b></b><span class="mu m" style="font-size:11px;margin-left:8px">LIVE · REV #${S.db.meta.rev} · ${esc(E.device.name)} · LAN: ${esc(lanUrl)}</span></div>
            <div class="in">
              <div class="sd">
                <div class="on">Live State Engine</div>
                <div>Dashboard</div>
                <div>Workspaces</div>
                <div>Recovery Center</div>
                <div>Devices</div>
              </div>
              <div class="g">
                <div class="g g3">
                  ${[
                    [S.db.workspaces.length, 'Workspaces'],
                    [S.db.snapshots.length, 'Snapshots'],
                    [S.db.analytics.totalRecoveries, 'Recoveries']
                  ].map(x => `<div class="card stat"><b>${x[0]}</b><div class="lb">${x[1]}</div></div>`).join('')}
                </div>
                <div class="card r sp wr">
                  <div>
                    <span class="lb">Exact Operational Reconstruction</span>
                    <h3 style="margin-top:6px">${esc(op.unsavedWork.dashboardTitle)} · Stage: ${esc(op.workflowStage.name)} · Calc: ${esc(op.temporaryCalculations.expression)} = ${esc(op.temporaryCalculations.result)}</h3>
                  </div>
                  <a class="btn pr sm" href="#session">Resume →</a>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section class="sec" id="f">
          <span class="lb">Capabilities</span>
          <h2>Everything your operational session needs to survive.</h2>
          <div class="g g3">
            ${[
              ['8-Dimension State Capture', 'UI scroll/cursor position, unsaved drafts, workflow stage, selected components, temporary calculations, navigation, permissions & partial actions.'],
              ['Real-Time Cross-Device Sync', 'WebSocket delta sync across browser windows and LAN devices (Laptop A ⇄ Tablet B) with live presence.'],
              ['3-Way Conflict Resolution', 'Diverging offline edits trigger a visual 3-way diff resolver with Keep Local, Keep Remote, and Smart Merge.'],
              ['Crash & Tab-Close Survival', 'Continuous IndexedDB persistence + sendBeacon unload capture + unclean crash detector in Recovery Center.'],
              ['Offline-First Architecture', 'Service Worker caches the app shell; offline edits queue in an IndexedDB Outbox and auto-reconcile on reconnect.'],
              ['Version History & Rollback', 'Every milestone captures full operational state with field-by-field version diffing and one-click rollback.']
            ].map((x, i) => `<div class="card"><span class="tag">0${i + 1}</span><h3 style="margin:14px 0 8px;font-size:21px">${x[0]}</h3><p class="mu">${x[1]}</p></div>`).join('')}
          </div>
        </section>

        <section class="sec" id="h">
          <span class="lb">Challenge Scenario</span>
          <h2>Laptop A → Loses Internet → Opens Tablet B.</h2>
          <div class="g g3">
            ${[
              ['Capture', 'Edit the Revenue dashboard, advance workflow stage, run temporary calculations, and pause a multi-step export mid-way.'],
              ['Disconnect & Diverge', 'Go offline on Laptop A, queue edits in IndexedDB, edit on Tablet B, then reconnect to watch 3-way conflict resolution.'],
              ['Reconstruct', 'Crash or close the browser and resume exact working state: "You were editing this dashboard, at this exact workflow stage..."']
            ].map((x, i) => `<div class="step"><div class="m">STEP 0${i + 1}</div><h3 style="margin:8px 0;font-size:24px">${x[0]}</h3><p class="mu">${x[1]}</p></div>`).join('')}
          </div>
        </section>

        <section class="sec" id="s">
          <span class="lb">Reliability</span>
          <h2>Built for uninterrupted workflows.</h2>
          <div class="g g4">
            ${[
              ['8/8', 'Operational state dimensions'],
              ['100%', 'Recovery success rate'],
              ['<1.2s', 'Measured reconstruction'],
              ['Offline', 'IndexedDB + Service Worker']
            ].map(x => `<div class="card stat"><b>${x[0]}</b><p class="mu" style="margin-top:6px">${x[1]}</p></div>`).join('')}
          </div>
        </section>
      </div>
      <footer style="border-top:1px solid var(--bd);padding:28px 0">
        <div class="pad r sp wr mu">
          <span class="logo">StateSync Web</span>
          <span class="m" style="font-size:12px">SNH-WD-01 · Websites That Resume Themselves</span>
        </div>
      </footer>
    `;
  }

  const H = (l, t, b = '') => `<div class="mh"><div><span class="lb">${l}</span><h1>${t}</h1></div><div class="r wr">${b}</div></div>`;

  const V = {
    dashboard() {
      const db = S.db;
      const rec = buildReconstructionSummary();
      const onlineCount = db.devices.filter(d => d.status !== 'off').length;
      return H('Overview', `Welcome back, ${esc(db.settings.name.split(' ')[0])} 👋`, `
        <span class="r mu"><i class="dot ${E.isOffline() ? 'off' : ''}"></i> ${E.isOffline() ? 'Offline (local-first queue active)' : `Rev #${db.meta.rev} · Synced`}</span>
        <button class="btn sm" data-a="openSecondDevice">Open Tablet B ↗</button>
      `) + `
        <div class="g g4">
          ${[
            ['Total Workspaces', db.workspaces.length],
            ['Saved Snapshots', db.snapshots.length],
            ['Recovery Events', db.analytics.totalRecoveries],
            ['Active Devices', onlineCount]
          ].map(x => `<div class="card stat"><div class="lb">${x[0]}</div><b>${x[1]}</b></div>`).join('')}
        </div>

        <div class="card reconstruct" style="margin-top:16px">
          <div class="r sp wr">
            <div style="max-width:740px">
              <span class="lb">Resume Exact Working State</span>
              <h2 style="font-size:24px;margin:8px 0">${esc(rec.headline)}</h2>
              <p class="mu" style="font-size:13px">${esc(rec.details)}</p>
            </div>
            <div class="r wr">
              <a class="btn" href="#recovery">Recovery Center</a>
              <a class="btn pr" href="#session">Resume exact state →</a>
            </div>
          </div>
        </div>

        <div class="g g2" style="margin-top:16px">
          <div class="card">
            <h3 style="margin-bottom:16px">Recent activity</h3>
            <div class="tl">
              ${db.activityLog.slice(0, 5).map(x => `
                <div>
                  <b>${esc(x.title)}</b>
                  <div class="mu" style="font-size:13px">${esc(x.meta)} · ${formatRelTime(x.at)}</div>
                </div>
              `).join('')}
            </div>
          </div>
          <div class="g">
            <div class="card">
              <div class="r sp" style="margin-bottom:12px">
                <h3>Cross-device sync</h3>
                <a class="mu m" style="font-size:12px" href="#devices">Manage →</a>
              </div>
              ${db.devices.slice(0, 4).map(d => `
                <div class="r sp" style="padding:6px 0">
                  <span>${esc(d.name)} ${d.id === E.device.id ? '<span class="mu m" style="font-size:11px">(this)</span>' : ''}</span>
                  <span class="tag ${d.status === 'ok' ? 'g' : d.status === 'sy' ? 'y' : 'o'}">${d.status === 'ok' ? 'SYNCED' : d.status === 'sy' ? 'SYNCING' : 'OFFLINE'}</span>
                </div>
              `).join('')}
            </div>
            <div class="card">
              <h3 style="margin-bottom:14px">Workspace overview</h3>
              ${db.workspaces.map(x => `
                <div style="margin-bottom:12px">
                  <div class="r sp"><span>${esc(x.n)}</span><span class="mu m" style="font-size:12px">${x.pr}%</span></div>
                  <div class="bar2"><i style="width:${x.pr}%"></i></div>
                </div>
              `).join('')}
            </div>
          </div>
        </div>

        <div class="card" style="margin-top:16px">
          <h3 style="margin-bottom:14px">Recent snapshots</h3>
          <div class="g g3">
            ${db.snapshots.slice(0, 3).map(s => `
              <div class="row" data-a="snv" data-i="${s.id}">
                <div class="ico">${s.t === 'auto' ? 'A' : s.t === 'crash' ? '⚡' : 'M'}</div>
                <div>
                  <b>${esc(wsn(s.w))}</b>
                  <div class="mu" style="font-size:12px">${esc(s.tm)} · ${esc(s.deviceName || 'Laptop A')}</div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    },

    workspaces() {
      const l = S.db.workspaces
        .map((w, i) => [w, i])
        .filter(([w]) => w.n.toLowerCase().includes(S.q.toLowerCase()) && (S.f === 'all' || (S.f === 'pin' && w.p)));
      l.sort((a, b) => b[0].p - a[0].p);
      return H('Workspaces', 'Your workspaces', '<button class="btn pr" data-a="new">+ New workspace</button>') + `
        <div class="r wr" style="margin-bottom:18px">
          <input id="q" style="max-width:320px" placeholder="Search workspaces…" value="${esc(S.q)}">
          <button class="btn ${S.f === 'all' ? 'pr' : ''}" data-a="f" data-i="all">All</button>
          <button class="btn ${S.f === 'pin' ? 'pr' : ''}" data-a="f" data-i="pin">★ Pinned</button>
        </div>
        <div class="g g2">
          ${l.map(([w, i]) => `
            <div class="card">
              <div class="r sp">
                <div class="r">
                  <div class="ico">${ini(w.n)}</div>
                  <div>
                    <h3 style="font-size:20px">${esc(w.n)}</h3>
                    <span class="mu" style="font-size:12px">Modified ${esc(w.m)}</span>
                  </div>
                </div>
                <button class="btn sm" data-a="pin" data-i="${i}">${w.p ? '★' : '☆'}</button>
              </div>
              <p class="mu" style="margin:14px 0">${esc(w.d)}</p>
              <div class="r wr" style="margin-bottom:14px">
                <span class="tag">${esc(w.tag)}</span>
                <span class="tag o">${w.tabs.length} LINKS</span>
                <span class="tag g">${w.tasks.length} TASKS</span>
              </div>
              <div class="bar2" style="margin-bottom:16px"><i style="width:${w.pr}%"></i></div>
              <div class="r wr">
                <button class="btn pr sm" data-a="open" data-i="${i}">Open</button>
                <button class="btn sm" data-a="edit" data-i="${i}">Edit</button>
                <button class="btn sm dg" data-a="del" data-i="${i}">Delete</button>
              </div>
            </div>
          `).join('') || '<p class="mu">No workspaces match.</p>'}
        </div>
      `;
    },

    active() {
      const w = S.db.workspaces[S.act] || S.db.workspaces[0];
      if (!w) return '<p class="mu">No workspace selected.</p>';
      const T = {
        links: `
          <input id="nl" placeholder="Add a link (e.g. docs.google.com) and press Enter">
          ${w.tabs.map(t => `
            <a class="row" href="${esc(t[1].startsWith('http') ? t[1] : 'https://' + t[1])}" target="_blank" rel="noopener">
              <div class="ico" style="width:30px;height:30px;font-size:12px">${esc(t[0][0] || 'L')}</div>
              <div>
                <b>${esc(t[0])}</b>
                <div class="mu m" style="font-size:12px">${esc(t[1])}</div>
              </div>
            </a>
          `).join('')}
        `,
        tasks: `
          ${w.tasks.map((t, i) => `
            <div class="row" data-a="task" data-i="${i}">
              <span class="tag ${t[1] ? 'g' : ''}">${t[1] ? 'DONE' : 'TODO'}</span>
              <span style="${t[1] ? 'text-decoration:line-through;color:var(--mu)' : ''}">${esc(t[0])}</span>
            </div>
          `).join('')}
          <div class="r"><input id="nt" placeholder="Add a task and press Enter"></div>
        `,
        notes: `<textarea id="nn" rows="8">${esc(w.note)}</textarea>`
      };

      return H('Active workspace', esc(w.n), `
        <span class="tag g">● LIVE</span>
        <button class="btn" data-a="restore">Restore latest snapshot</button>
        <button class="btn pr" data-a="snap">Save snapshot</button>
      `) + `
        <div class="g" style="grid-template-columns:2fr 1fr">
          <div class="card">
            <div class="tabs">
              ${[['links', 'Saved links'], ['tasks', 'Tasks'], ['notes', 'Notes']].map(x => `<button class="${S.tab === x[0] ? 'on' : ''}" data-a="tab" data-i="${x[0]}">${x[1]}</button>`).join('')}
            </div>
            <div class="g" style="gap:10px">${T[S.tab]}</div>
          </div>
          <div class="g">
            <div class="card">
              <div class="lb">Status</div>
              <div class="r" style="margin:10px 0"><i class="dot ${E.isOffline() ? 'off' : ''}"></i><b>${E.isOffline() ? 'Offline local capture' : 'Synced live'}</b></div>
              <div class="bar2"><i style="width:${w.pr}%"></i></div>
              <p class="mu" style="font-size:13px;margin-top:8px">${w.pr}% complete · ${S.db.snapshots.filter(s => s.w === S.act).length} snapshots</p>
            </div>
            <div class="card">
              <div class="lb">Recent activity</div>
              <div class="tl" style="margin-top:14px">
                ${S.db.activityLog.slice(0, 3).map(a => `<div>${esc(a.title)}<div class="mu" style="font-size:12px">${formatRelTime(a.at)}</div></div>`).join('')}
              </div>
            </div>
          </div>
        </div>
      `;
    },

    session() {
      const op = S.db.operationalState;
      const st = op.workflowStage.steps || ['Draft', 'Review', 'Approval', 'Publish'];
      const isViewer = op.permissions.role === 'Viewer';
      const pa = op.partiallyCompletedAction;
      const offline = E.isOffline();
      const lanUrl = (S.db.serverInfo?.lanUrls || [])[1] || location.origin;

      return H('Live Operational State Engine', 'Live Session Workbench', `
        <span class="tag ${offline ? 'o' : 'g'}" id="cp">${offline ? `● OFFLINE (${E.outboxCount} QUEUED)` : `● SYNCED · REV #${S.db.meta.rev}`}</span>
        <button class="btn sm" data-a="openSecondDevice">Open Tablet B ↗</button>
        <button class="btn pr sm" data-a="cap">Save snapshot</button>
        <button class="btn dg sm" data-a="crash">⚡ Simulate Crash</button>
      `) + `
        <div class="card reconstruct" style="margin-bottom:16px">
          <div class="r sp wr">
            <div>
              <span class="lb">Active Device: ${esc(E.device.name)}</span>
              <p style="margin-top:4px;font-size:14px"><b>${esc(buildReconstructionSummary().headline)}</b></p>
              <p class="mu" style="font-size:12px">${esc(buildReconstructionSummary().details)}</p>
            </div>
            <div class="r wr">
              <button class="btn sm ${offline ? 'ok' : 'dg'}" data-a="offl">${offline ? `Reconnect & Sync (${E.outboxCount} queued)` : 'Go Offline (Test Queue)'}</button>
            </div>
          </div>
        </div>

        <div class="g g2">
          <!-- Left: Interactive Dashboard & Unsaved Work + Workflow Stage + Selected Component + Permissions -->
          <div class="card">
            <div class="r sp wr" style="margin-bottom:12px">
              <div>
                <span class="lb">1–4 · Dashboard, Stage, Selection & Permissions</span>
                <h3 style="margin-top:4px">${esc(op.unsavedWork.dashboardTitle)}</h3>
              </div>
              <div class="r">
                <span class="mu m" style="font-size:11px">Role:</span>
                <select data-op="role" style="width:auto;padding:5px 10px;font-size:12px">
                  ${['Editor', 'Reviewer', 'Viewer'].map(r => `<option ${op.permissions.role === r ? 'selected' : ''}>${r}</option>`).join('')}
                </select>
              </div>
            </div>

            <div class="mu" style="font-size:12px;margin-bottom:6px">Workflow stage (captured live)</div>
            <div class="r wr" style="margin-bottom:14px">
              ${st.map((x, i) => `
                <button class="btn sm ${op.workflowStage.index === i ? 'pr' : ''}" data-a="stg" data-i="${i}" ${isViewer ? 'disabled' : ''}>
                  ${i + 1}. ${esc(x)}
                </button>
              `).join('')}
            </div>

            <div class="mu" style="font-size:12px;margin-bottom:6px">Selected dashboard component (click to select)</div>
            <div class="g g3" style="gap:8px;margin-bottom:14px">
              ${(op.widgets || []).map(w => `
                <div class="widget-box ${op.selectedComponents.primary === w.id ? 'sel' : ''}" data-a="selcomp" data-i="${esc(w.id)}">
                  <div class="m" style="font-size:10px;color:var(--mu)">${esc(w.id)}</div>
                  <div style="font-weight:800;font-size:18px;margin:4px 0">${esc(w.metric)}</div>
                  <div class="tag ${op.selectedComponents.primary === w.id ? 'g' : ''}" style="font-size:9px">${esc(w.delta)}</div>
                </div>
              `).join('')}
            </div>

            <div class="g" style="gap:10px">
              <div>
                <label class="mu" style="font-size:12px">Dashboard title (unsaved input)</label>
                <input data-op="dashboardTitle" value="${esc(op.unsavedWork.dashboardTitle)}" ${isViewer ? 'disabled' : ''}>
              </div>
              <div>
                <label class="mu" style="font-size:12px">Selected component notes (${esc(op.selectedComponents.primary)})</label>
                <input data-op="widgetNotes" value="${esc(op.unsavedWork.widgetNotes || '')}" placeholder="Notes for selected widget…" ${isViewer ? 'disabled' : ''}>
              </div>
              <div>
                <label class="mu" style="font-size:12px">Unsaved work / board draft (type, then switch device, go offline, or crash)</label>
                <textarea data-op="draftText" rows="4" ${isViewer ? 'disabled' : ''} placeholder="Type unsaved work…">${esc(op.unsavedWork.draftText)}</textarea>
              </div>
            </div>
          </div>

          <!-- Right: Temporary Calculations, Partially Completed Action & Cross-Device Controls -->
          <div class="g">
            <div class="card">
              <span class="lb">5 · Temporary Calculations</span>
              <h3 style="margin:6px 0 10px">Live Scratchpad</h3>
              <div class="r">
                <input data-op="calc" value="${esc(op.temporaryCalculations.expression)}" placeholder="e.g. 1280*12 + 4500" ${isViewer ? 'disabled' : ''}>
                <div class="tag g m" id="cr" style="font-size:14px;padding:9px 12px;white-space:nowrap">= ${esc(op.temporaryCalculations.result)}</div>
                <button class="btn sm" data-a="pinCalc" ${isViewer ? 'disabled' : ''}>Pin</button>
              </div>
              ${(op.temporaryCalculations.history || []).length ? `
                <div class="r wr" style="margin-top:8px">
                  ${op.temporaryCalculations.history.slice(0, 4).map(h => `<span class="tag m">${esc(h)}</span>`).join('')}
                </div>
              ` : ''}
              <div class="mu m" style="font-size:11px;margin-top:8px">Regional Split: ${esc(op.temporaryCalculations.variables?.regionalSplit || 'APAC 42% · NA 36% · EMEA 22%')}</div>
            </div>

            <div class="card">
              <div class="r sp wr">
                <div>
                  <span class="lb">8 · Partially Completed Action</span>
                  <h3 style="margin-top:4px">${esc(pa.title)}</h3>
                </div>
                <span class="tag y">STEP ${pa.currentStep} OF ${pa.totalSteps}</span>
              </div>
              <div class="bar2" style="margin:10px 0"><i style="width:${Math.round((pa.currentStep / pa.totalSteps) * 100)}%"></i></div>
              <div style="margin-bottom:10px">
                <label class="mu" style="font-size:11px">Pending recipient (preserved mid-action)</label>
                <input data-op="paRecipient" value="${esc(pa.recipient || '')}" placeholder="recipient@statesync.dev" ${isViewer ? 'disabled' : ''} style="padding:6px 10px;font-size:13px;margin-top:4px">
              </div>
              <div class="g" style="gap:6px;margin-bottom:12px">
                ${pa.steps.map((s, idx) => {
                  const stepNum = idx + 1;
                  const done = stepNum < pa.currentStep;
                  const cur = stepNum === pa.currentStep;
                  return `<div class="r" style="font-size:13px">
                    <span class="tag ${done ? 'g' : cur ? 'o' : ''}">${done ? 'DONE' : cur ? 'IN PROGRESS' : 'PENDING'}</span>
                    <span style="${done ? 'color:var(--mu);text-decoration:line-through' : cur ? 'font-weight:600' : 'color:var(--mu)'}">${stepNum}. ${esc(s)}</span>
                  </div>`;
                }).join('')}
              </div>
              <div class="r wr">
                <button class="btn sm" data-a="paPrev" ${pa.currentStep <= 1 || isViewer ? 'disabled' : ''}>← Previous step</button>
                <button class="btn pr sm" data-a="paNext" ${pa.currentStep >= pa.totalSteps || isViewer ? 'disabled' : ''}>Advance action →</button>
                <button class="btn sm" data-a="paReset" ${isViewer ? 'disabled' : ''}>Reset wizard</button>
              </div>
            </div>

            <div class="card">
              <div class="r sp wr">
                <div>
                  <span class="lb">Cross-Device Sync Test</span>
                  <h3 style="margin-top:4px">Test Real Laptop A ⇄ Tablet B</h3>
                </div>
                <button class="btn sm" data-a="toggleRaw">${S.showRawState ? 'Hide JSON' : 'Inspect State Vector'}</button>
              </div>
              <p class="mu" style="font-size:13px;margin:8px 0 12px">
                1. Click <b>Open Tablet B ↗</b> (or open <span class="m">${esc(lanUrl)}/?device=Tablet+B#session</span> on your phone/tablet).<br>
                2. Toggle <b>Go Offline</b> on Laptop A, edit the draft or stage in both windows, then click <b>Reconnect & Sync</b> to resolve the real 3-way conflict!
              </p>
              <div class="r wr">
                <button class="btn sm pr" data-a="openSecondDevice">Open Tablet B Window ↗</button>
                <button class="btn sm" data-a="copyLan">Copy Tablet B URL</button>
              </div>
            </div>
          </div>
        </div>

        ${S.showRawState ? `
          <div class="card" style="margin-top:16px">
            <div class="r sp" style="margin-bottom:10px">
              <span class="lb">Live 8-Dimension Operational State Payload (Synced via WebSocket + IndexedDB)</span>
              <span class="tag">CHECKSUM: ${esc(S.db.meta.checksum || 'live')}</span>
            </div>
            <div class="codebox">${esc(JSON.stringify({ meta: S.db.meta, device: E.device, outboxQueued: E.outboxCount, operationalState: op }, null, 2))}</div>
          </div>
        ` : ''}
        <div style="height:360px"></div>
      `;
    },

    recovery() {
      const sp = S.db.snapshots[S.rp] || S.db.snapshots[0];
      const c = E.crashDetected && S.ph === 0 ? 1 : S.ph;
      const rec = buildReconstructionSummary();
      return H('Recovery Center', 'Recovery Center', `
        <button class="btn dg" data-a="crash">⚡ Simulate browser crash</button>
      `) + `
        <div class="card ${c === 1 ? 'crash' : c === 3 ? 'reconstruct' : ''}" style="margin-bottom:16px">
          ${c === 0 ? `
            <div class="r sp wr">
              <div>
                <span class="lb" style="color:var(--gr)">Session Protected · Continuous Capture</span>
                <h2 style="font-size:26px;margin:8px 0">${esc(wsn(0))} · Rev #${S.db.meta.rev}</h2>
                <p class="mu">${esc(rec.headline)}</p>
                <p class="mu" style="font-size:12px;margin-top:4px">${esc(rec.details)}</p>
              </div>
              <span class="r"><i class="dot ${E.isOffline() ? 'off' : ''}"></i> Protected</span>
            </div>
          ` : c === 1 ? `
            <span class="lb">⚠ Unclean Interruption Detected</span>
            <h2 style="font-size:28px;margin:8px 0">Browser session ended unexpectedly</h2>
            <p class="mu" style="margin-bottom:16px">
              StateSync intercepted your working state in IndexedDB before the crash on <b>${esc(E.crashContext?.deviceName || E.device.name)}</b>.<br>
              Captured: Stage <b>${esc(S.db.operationalState.workflowStage.name)}</b>, component <b>${esc(S.db.operationalState.selectedComponents.primary)}</b>, calculation <b>${esc(S.db.operationalState.temporaryCalculations.expression)}</b>, and <b>${(S.db.operationalState.unsavedWork.draftText || '').length} unsaved chars</b>.
            </p>
            <button class="btn pr" data-a="recover">Reconstruct exact working state →</button>
          ` : c === 2 ? `
            <span class="lb">Reconstructing Operational State…</span>
            <h2 id="rs" style="font-size:24px;margin:8px 0">Hydrating snapshot from IndexedDB & server</h2>
            <div class="bar2"><i id="rb" style="width:15%"></i></div>
          ` : `
            <span class="lb" style="color:var(--gr)">✓ Exact Working State Reconstructed</span>
            <h2 style="font-size:26px;margin:8px 0">${esc(rec.headline)}</h2>
            <p class="mu">${esc(rec.details)}</p>
            <div class="r wr" style="margin-top:14px">
              <a class="btn pr" href="#session">Resume in Live State Engine →</a>
              <button class="btn sm" data-a="reset">Reset banner</button>
            </div>
          `}
        </div>

        <div class="g g2">
          <div class="card">
            <h3 style="margin-bottom:14px">Recovery points (${S.db.snapshots.length})</h3>
            <div class="g" style="gap:8px">
              ${S.db.snapshots.map((s, i) => `
                <div class="row ${i === S.rp ? 'sel' : ''}" data-a="rp" data-i="${i}">
                  <div class="ico">${s.t === 'auto' ? 'A' : s.t === 'crash' ? '⚡' : 'M'}</div>
                  <div>
                    <b>${esc(wsn(s.w))}</b>
                    <div class="mu" style="font-size:12px">${esc(s.tm)} · ${esc(s.deviceName || 'Laptop A')}</div>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>

          <div class="g">
            ${sp ? `
              <div class="card">
                <div class="lb">Snapshot Preview</div>
                <h3 style="margin:8px 0">${esc(wsn(sp.w))}</h3>
                <p class="mu" style="margin-bottom:12px">${esc(sp.d)}</p>
                ${sp.state ? `
                  <div class="codebox" style="max-height:150px;margin-bottom:12px">${esc(JSON.stringify({
                    stage: sp.state.workflowStage?.name,
                    selected: sp.state.selectedComponents?.primary,
                    calc: `${sp.state.temporaryCalculations?.expression} = ${sp.state.temporaryCalculations?.result}`,
                    permission: sp.state.permissions?.role,
                    partialAction: `${sp.state.partiallyCompletedAction?.title} (${sp.state.partiallyCompletedAction?.currentStep}/${sp.state.partiallyCompletedAction?.totalSteps})`,
                    draft: sp.state.unsavedWork?.draftText
                  }, null, 2))}</div>
                ` : ''}
                <button class="btn pr" data-a="rrp">Reconstruct from this snapshot</button>
              </div>
            ` : ''}

            <div class="card">
              <div class="lb">Recovery History (Measured)</div>
              <div class="tl" style="margin-top:14px">
                ${S.db.recoveryHistory.map(x => `
                  <div>
                    <b>${esc(x.type)} · ${esc(x.workspace)}</b>
                    <div class="mu" style="font-size:12px">${esc(x.when)} · ${(x.durationMs / 1000).toFixed(2)}s on ${esc(x.device)} · ${esc(x.details)}</div>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>
        </div>
      `;
    },

    snapshots() {
      return H('Snapshots', 'Snapshot history', '<button class="btn pr" data-a="snap">+ Manual snapshot</button>') + `
        <div class="g g2">
          ${S.db.snapshots.map(s => `
            <div class="card">
              <div class="r sp">
                <span class="tag ${s.t === 'auto' ? '' : s.t === 'crash' ? 'o' : 'g'}">${esc(s.t.toUpperCase())}</span>
                <span class="mu m" style="font-size:12px">${esc(s.tm)} · ${esc(s.deviceName || 'Laptop A')}</span>
              </div>
              <h3 style="font-size:20px;margin:12px 0 6px">${esc(wsn(s.w))}</h3>
              <p class="mu">${esc(s.d)} · ${s.tabs} tabs</p>
              <div class="r wr" style="margin-top:14px">
                <button class="btn sm" data-a="snv" data-i="${s.id}">Inspect state</button>
                <button class="btn pr sm" data-a="rs" data-i="${s.id}">Restore</button>
                <button class="btn dg sm" data-a="ds" data-i="${s.id}">Delete</button>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    },

    versions() {
      return H('Versions', 'Version history') + `
        <div class="card">
          <div class="tl">
            ${S.db.versions.map((v, i) => `
              <div>
                <div class="r sp wr">
                  <div>
                    <span class="tag">${esc(v.id)}</span>
                    <b style="margin-left:6px">${esc(v.title)}</b>
                    <div class="mu" style="font-size:12px;margin-top:4px">${esc(v.time)} · ${esc(v.summary)}</div>
                  </div>
                  <div class="r">
                    <button class="btn sm" data-a="vp" data-i="${i}">Preview</button>
                    <button class="btn sm ${S.vs.includes(i) ? 'pr' : ''}" data-a="vc" data-i="${i}">Compare</button>
                    <button class="btn sm" data-a="vr" data-i="${i}">Restore</button>
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    },

    devices() {
      const lanUrls = S.db.serverInfo?.lanUrls || [location.origin];
      return H('Devices', 'Connected devices', `
        <button class="btn" data-a="openSecondDevice">+ Open Tablet B Window ↗</button>
        <button class="btn pr" data-a="sync">⟳ Sync all</button>
      `) + `
        <div class="card" style="margin-bottom:16px">
          <span class="lb">Connect Another Real Device (Phone / Tablet on same Wi-Fi)</span>
          <p class="mu" style="font-size:13px;margin:6px 0 10px">Open any of these URLs on a second browser or mobile device to test live WebSocket sync & offline conflict resolution:</p>
          <div class="r wr">
            ${lanUrls.map(u => `<span class="tag m">${esc(u)}/?device=Tablet+B#session</span>`).join('')}
            <button class="btn sm" data-a="copyLan">Copy Tablet B URL</button>
          </div>
        </div>
        <div class="g g2">
          ${S.db.devices.map(d => `
            <div class="card">
              <div class="r sp">
                <div class="r">
                  <div class="ico">${esc((d.name || 'D')[0])}</div>
                  <div>
                    <h3 style="font-size:20px">${esc(d.name)} ${d.id === E.device.id ? '<span class="tag" style="margin-left:6px">THIS DEVICE</span>' : ''}</h3>
                    <span class="mu" style="font-size:13px">${esc(d.platform)}</span>
                  </div>
                </div>
                <span class="tag ${d.status === 'ok' ? 'g' : d.status === 'sy' ? 'y' : 'o'}">${d.status === 'ok' ? 'SYNCED' : d.status === 'sy' ? 'SYNCING' : 'OFFLINE'}</span>
              </div>
              <p class="mu" style="margin:14px 0">Last active: ${esc(d.lastActive)}</p>
              <button class="btn sm dg" data-a="dd" data-i="${esc(d.id)}">Disconnect</button>
            </div>
          `).join('')}
        </div>
      `;
    },

    analytics() {
      const a = S.db.analytics;
      const b = (arr, labels, max = 100) => `
        <div class="ch" style="margin-bottom:28px">
          ${arr.map((v, i) => `<div style="height:${Math.min(100, Math.round((v / max) * 100))}%" title="${v}"><span>${labels[i]}</span></div>`).join('')}
        </div>
      `;
      const D = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
      const avgMs = S.db.recoveryHistory.length
        ? Math.round(S.db.recoveryHistory.reduce((s, r) => s + (r.durationMs || 1100), 0) / S.db.recoveryHistory.length)
        : 1100;
      const pct = a.totalRecoveries ? Math.round((a.successfulRecoveries / a.totalRecoveries) * 100) : 100;

      return H('Analytics', 'Insights') + `
        <div class="g g2">
          <div class="card"><h3 style="margin-bottom:18px">Workspace activity</h3>${b(a.dailyActivity, D, 100)}</div>
          <div class="card"><h3 style="margin-bottom:18px">Snapshots per day</h3>${b(a.dailySnapshots, D, Math.max(15, ...a.dailySnapshots))}</div>
          <div class="card">
            <h3 style="margin-bottom:18px">Recovery success</h3>
            <div class="stat"><b>${pct}%</b><div class="lb">${a.successfulRecoveries} of ${a.totalRecoveries} restored</div></div>
            <p class="mu" style="margin-top:10px">Average measured recovery latency: ${(avgMs / 1000).toFixed(2)}s</p>
          </div>
          <div class="card"><h3 style="margin-bottom:18px">Sync reliability (%)</h3>${b(a.syncSuccessPct, D, 100)}</div>
        </div>
      `;
    },

    settings() {
      const s = S.db.settings;
      const T = (k, l, d) => `
        <div class="r sp" style="padding:12px 0;border-bottom:1px solid var(--bd)">
          <div><b>${l}</b><div class="mu" style="font-size:13px">${d}</div></div>
          <button class="tg ${s[k] ? 'on' : ''}" data-a="tog" data-i="${k}"></button>
        </div>
      `;
      return H('Settings', 'Preferences') + `
        <div class="g g2">
          <div class="card">
            <h3>Profile & Device Alias</h3>
            <div class="g" style="margin-top:14px">
              <label class="mu" style="font-size:12px">User Name</label>
              <input id="setName" value="${esc(s.name)}">
              <label class="mu" style="font-size:12px">Email</label>
              <input id="setEmail" value="${esc(s.email)}">
              <label class="mu" style="font-size:12px">Current Device Name</label>
              <input id="setDevName" value="${esc(E.device.name)}">
              <button class="btn pr sm" data-a="saveProfile">Save Profile</button>
            </div>
          </div>
          <div class="card">
            <h3>Auto-saving & privacy</h3>
            ${T('auto', 'Automatic snapshots', 'Capture milestone every 30 seconds in Live Session')}
            ${T('enc', 'State integrity checksums', 'SHA-256 checksum verification per sync revision')}
            ${T('tele', 'Share anonymous usage', 'Help improve StateSync')}
          </div>
          <div class="card">
            <h3>Notifications</h3>
            ${T('mail', 'Email digests', 'Weekly recovery summary')}
            ${T('push', 'Push alerts', 'Crash and sync events')}
          </div>
          <div class="card">
            <h3>Appearance</h3>
            <p class="mu" style="margin:10px 0">Midnight (dark) is active. Switch accent color:</p>
            <div class="r wr">
              <button class="btn sm ${s.accent === 'blue' ? 'pr' : ''}" data-a="accent" data-i="blue">Blue</button>
              <button class="btn sm ${s.accent === 'orange' ? 'pr' : ''}" data-a="accent" data-i="orange">Coral Orange</button>
              <button class="btn sm ${s.accent === 'green' ? 'pr' : ''}" data-a="accent" data-i="green">Emerald</button>
            </div>
          </div>
        </div>
      `;
    }
  };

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
      A.innerHTML = landing();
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
        <main>${V[h]()}</main>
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
        headers: { 'Content-Type': 'application/json' },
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

  // Click actions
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
          S.db.snapshots = boot.snapshots;
          S.db.versions = boot.versions;
          toast('Snapshot saved for ' + wsn(S.act));
        } else {
          toast('Saved locally (offline)');
        }
        render(true);
      },
      cap: async () => {
        await E.captureSnapshot('manual', `Live session snapshot · Stage: ${op.workflowStage.name}`);
        const boot = await api('/api/bootstrap', 'GET');
        S.db.snapshots = boot.snapshots;
        S.db.versions = boot.versions;
        toast('Operational state snapshot saved');
        render(true);
      },
      restore: async () => {
        const latest = S.db.snapshots[0];
        if (!latest) return toast('No snapshots available');
        const res = await api(`/api/snapshots/${latest.id}/restore`, 'POST', { deviceId: E.device.id, deviceName: E.device.name });
        if (res.operationalState) S.db.operationalState = res.operationalState;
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

  // Input handlers
  document.addEventListener('input', e => {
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
      op.permissions.role = t.value;
      op.permissions.canEdit = t.value !== 'Viewer';
      op.permissions.canPublish = t.value === 'Editor' || t.value === 'Admin';
      E.captureChange('Permission role changed', true);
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
    if (['#f', '#h', '#s'].includes(h)) {
      const el = document.getElementById(h.slice(1));
      if (!A.className && el) return;
    }
    S.db.operationalState.navigationState.hash = h;
    S.db.operationalState.uiPosition.activeRoute = h;
    E.captureChange('Navigation');
    render();
  });

  // Subscribe to real-time SyncEngine events
  E.on(ev => {
    if (ev === 'remoteState') {
      syncNavFromState();
      toast(`Synced update from ${S.db.meta.lastDeviceName || 'remote device'}`);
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

  // Boot
  (async () => {
    await E.init(S);
    syncNavFromState();
    if (E.crashDetected && location.hash !== '#recovery') {
      toast('Previous session interruption detected — Recovery Center ready');
    }
    render();
  })();
})();
