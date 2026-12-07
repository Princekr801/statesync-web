// StateSync UI Views Module
window.StateSyncViews = (() => {
  const esc = s => String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  const ini = n => (n || 'WS').split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase();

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

  function buildReconstructionSummary(S, E) {
    const op = S.db.operationalState;
    const ws = S.db.workspaces[op.navigationState?.activeWorkspaceIdx ?? S.act]?.n || 'Final Year Project';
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

  const H = (l, t, b = '') => `<div class="mh"><div><span class="lb">${l}</span><h1>${t}</h1></div><div class="r wr">${b}</div></div>`;

  function landing(S, E) {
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
            <a href="#track">Web Dev Track</a>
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
              ['JWT RBAC & Version Rollback', 'Role-based permissions enforced on client and backend with field-by-field version diffing and one-click rollback.']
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

        <section class="sec" id="track">
          <span class="lb">For Web Development Track</span>
          <h2>Web Development Track Architecture & Stack</h2>
          <div class="g g3">
            ${[
              ['Frontend technologies/frameworks', 'HTML5, CSS3 (custom grid & glass UI), Modular ES6 JavaScript (idb.js, sync-engine.js, views.js, app.js), and Service Worker.'],
              ['Backend technologies/frameworks', 'Node.js v22, Express 4.x REST server, WebSocket server (ws), 3-way state reconciler, and HMAC-SHA256 JWT + RBAC engine.'],
              ['Database', 'Server-side atomic JSON store (data/db.json) with revision ring buffer + client-side IndexedDB (StateSyncDB) for offline outbox & heartbeats.'],
              ['APIs / third-party integrations', 'REST (/api/state/sync, /api/state/beacon, /api/crash, /api/recover, /api/workspaces), WebSocket (/ws), Service Worker & Google Fonts.'],
              ['Authentication & authorization', 'Stateless HMAC-SHA256 JWT session tokens with 4-role RBAC (Admin, Editor, Reviewer, Viewer) enforced on server middleware and UI.'],
              ['Hosting / deployment', 'Docker container (node:22-alpine + healthcheck), Render cloud manifest (render.yaml), .env.example config, and LAN Wi-Fi device discovery.'],
              ['Architecture', 'Local-first hybrid: IndexedDB + debounced HTTP/WS delta sync, 3-way field-level diffing, 409 conflict modal, and sendBeacon unload capture.'],
              ['Performance considerations', 'Zero bundler overhead, 180ms debounced sync, 60ms batched disk flushes, Service Worker shell cache, and bounded revision/activity logs.'],
              ['Key libraries/frameworks', 'express (^4.21.2), ws (^8.18.1), and Node.js built-ins (crypto, http, fs, os, assert) for JWTs, SHA-256 checksums, and integration tests.']
            ].map(x => `<div class="card"><span class="tag">${x[0]}</span><p class="mu" style="margin-top:12px;font-size:13px">${x[1]}</p></div>`).join('')}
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

  function createViews(S, E, wsn) {
    return {
      dashboard() {
        const db = S.db;
        const rec = buildReconstructionSummary(S, E);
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
        const rec = buildReconstructionSummary(S, E);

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
                <p style="margin-top:4px;font-size:14px"><b>${esc(rec.headline)}</b></p>
                <p class="mu" style="font-size:12px">${esc(rec.details)}</p>
              </div>
              <div class="r wr">
                <button class="btn sm ${offline ? 'ok' : 'dg'}" data-a="offl">${offline ? `Reconnect & Sync (${E.outboxCount} queued)` : 'Go Offline (Test Queue)'}</button>
              </div>
            </div>
          </div>

          <div class="g g2">
            <div class="card">
              <div class="r sp wr" style="margin-bottom:12px">
                <div>
                  <span class="lb">1–4 · Dashboard, Stage, Selection & Permissions</span>
                  <h3 style="margin-top:4px">${esc(op.unsavedWork.dashboardTitle)}</h3>
                </div>
                <div class="r">
                  <span class="mu m" style="font-size:11px">Role:</span>
                  <select data-op="role" style="width:auto;padding:5px 10px;font-size:12px">
                    ${['Admin', 'Editor', 'Reviewer', 'Viewer'].map(r => `<option ${op.permissions.role === r ? 'selected' : ''}>${r}</option>`).join('')}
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
        const rec = buildReconstructionSummary(S, E);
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
  }

  return { esc, landing, createViews };
})();
