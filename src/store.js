const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');

function safeEvalCalc(expr) {
  if (typeof expr !== 'string' || !expr.trim()) return '–';
  if (!/^[\d+\-*/().%\s]+$/.test(expr)) return '–';
  try {
    const val = Function('"use strict";return (' + expr + ')')();
    if (typeof val === 'number' && Number.isFinite(val)) {
      return Number.isInteger(val) ? String(val) : String(Number(val.toFixed(4)));
    }
    return '–';
  } catch {
    return '–';
  }
}

function hashState(obj) {
  return crypto.createHash('sha256').update(JSON.stringify(obj)).digest('hex').slice(0, 12);
}

function createDefaultOperationalState() {
  return {
    uiPosition: {
      scrollX: 0,
      scrollY: 0,
      activeRoute: '#session',
      cursorField: 'draftText',
      cursorStart: 0,
      cursorEnd: 0,
      openDrawer: null
    },
    unsavedWork: {
      dashboardTitle: 'Q4 Revenue Dashboard',
      draftText: 'Q4 revenue grew 18% – add the regional breakdown before sending to the board.',
      widgetNotes: 'Highlight APAC +24% growth and EMEA pipeline expansion.',
      dirty: true
    },
    workflowStage: {
      index: 1,
      name: 'Review',
      steps: ['Draft', 'Review', 'Approval', 'Publish'],
      completedSteps: [true, false, false, false]
    },
    selectedComponents: {
      primary: 'Revenue chart',
      inspectorTab: 'state'
    },
    temporaryCalculations: {
      expression: '1280*12',
      result: '15360',
      variables: {
        q4GrowthPct: 18,
        regionalSplit: 'APAC 42% · NA 36% · EMEA 22%'
      },
      history: ['1280*12 = 15360', '184200*0.18 = 33156']
    },
    navigationState: {
      hash: '#session',
      activeWorkspaceIdx: 0,
      activeTab: 'links',
      searchQuery: '',
      filter: 'all'
    },
    permissions: {
      role: 'Editor',
      canEdit: true,
      canPublish: true,
      canResolveConflicts: true
    },
    partiallyCompletedAction: {
      active: true,
      title: 'Export Q4 Board Pack',
      currentStep: 2,
      totalSteps: 4,
      steps: [
        'Select Q4 dashboard metrics',
        'Attach regional breakdown',
        'Verify reviewer permissions',
        'Dispatch to board members'
      ],
      recipient: 'board@statesync.dev',
      format: 'Interactive Snapshot'
    },
    widgets: [
      { id: 'Revenue chart', metric: '$184.2K', delta: '+18% QoQ', note: 'Pending regional split' },
      { id: 'Pipeline table', metric: '42 deals', delta: '+6 active', note: 'Synced from CRM' },
      { id: 'KPI header', metric: '99.4% SLA', delta: 'Nominal', note: 'Verified' }
    ]
  };
}

function createInitialDb() {
  const now = Date.now();
  const opState = createDefaultOperationalState();
  const initialVersionState = JSON.parse(JSON.stringify(opState));
  return {
    meta: {
      rev: 14,
      lastDeviceId: 'dev-laptop-a',
      lastDeviceName: 'Laptop A',
      lastUpdatedAt: new Date(now - 12 * 60 * 1000).toISOString(),
      checksum: hashState(opState)
    },
    operationalState: opState,
    revisionLog: [
      { rev: 14, at: new Date(now - 12 * 60 * 1000).toISOString(), deviceName: 'Laptop A', state: initialVersionState }
    ],
    workspaces: [
      {
        id: 'ws-1',
        n: 'Final Year Project',
        d: 'StateSync prototype, report and viva deck',
        p: 1,
        tag: 'College',
        pr: 72,
        m: '12 min ago',
        updatedAt: now - 12 * 60 * 1000,
        tabs: [
          ['Figma – Dashboard v3', 'https://figma.com'],
          ['React Docs', 'https://react.dev'],
          ['Project Report.docx', 'https://docs.google.com'],
          ['IEEE – Offline sync', 'https://ieeexplore.ieee.org']
        ],
        tasks: [
          ['Finish recovery center UI', 1],
          ['Write test cases', 1],
          ['Prepare cross-device demo script', 0]
        ],
        note: 'Viva on Dec 18. Emphasise cross-device reconstruction of exact operational state.'
      },
      {
        id: 'ws-2',
        n: 'Placement Preparation',
        d: 'DSA sheet, system design, mock interviews',
        p: 1,
        tag: 'Career',
        pr: 48,
        m: '2 h ago',
        updatedAt: now - 2 * 3600 * 1000,
        tabs: [
          ['LeetCode – Graphs', 'https://leetcode.com'],
          ['System Design Primer', 'https://github.com/donnemartin/system-design-primer'],
          ['Resume v6', 'https://overleaf.com']
        ],
        tasks: [
          ['Solve 5 DP problems', 1],
          ['Mock interview – Sat', 0]
        ],
        note: 'Revise OS and DBMS before the technical round.'
      },
      {
        id: 'ws-3',
        n: 'Research Workspace',
        d: 'Papers on CRDTs and local-first software',
        p: 0,
        tag: 'Research',
        pr: 35,
        m: 'Yesterday',
        updatedAt: now - 24 * 3600 * 1000,
        tabs: [
          ['Local-first software', 'https://www.inkandswitch.com/local-first/'],
          ['CRDT survey', 'https://arxiv.org']
        ],
        tasks: [['Summarise 3 papers', 0]],
        note: 'Compare OT vs CRDT for conflict resolution.'
      },
      {
        id: 'ws-4',
        n: 'Daily Productivity',
        d: 'Planner, inbox triage and habit tracker',
        p: 0,
        tag: 'Personal',
        pr: 90,
        m: '3 days ago',
        updatedAt: now - 72 * 3600 * 1000,
        tabs: [
          ['Notion – Weekly plan', 'https://notion.so'],
          ['Calendar', 'https://calendar.google.com']
        ],
        tasks: [
          ['Plan tomorrow', 1],
          ['Inbox zero', 1]
        ],
        note: 'Deep work 9–11 AM.'
      }
    ],
    snapshots: [
      {
        id: 1001,
        w: 0,
        t: 'auto',
        tm: 'Today, 6:12 PM',
        createdAt: now - 12 * 60 * 1000,
        tabs: 4,
        deviceName: 'Laptop A',
        d: 'Editing Q4 Revenue Dashboard · Review stage · 2 unsaved changes',
        state: JSON.parse(JSON.stringify(opState))
      },
      {
        id: 1002,
        w: 0,
        t: 'manual',
        tm: 'Today, 4:40 PM',
        createdAt: now - 105 * 60 * 1000,
        tabs: 4,
        deviceName: 'Laptop A',
        d: 'Before refactoring state engine',
        state: {
          ...JSON.parse(JSON.stringify(opState)),
          workflowStage: { index: 0, name: 'Draft', steps: ['Draft', 'Review', 'Approval', 'Publish'], completedSteps: [false, false, false, false] },
          unsavedWork: {
            dashboardTitle: 'Q4 Revenue Dashboard (Draft)',
            draftText: 'Initial Q4 revenue numbers look strong across NA and APAC.',
            widgetNotes: 'Need to validate EMEA forecast.',
            dirty: true
          }
        }
      },
      {
        id: 1003,
        w: 1,
        t: 'auto',
        tm: 'Today, 1:05 PM',
        createdAt: now - 5 * 3600 * 1000,
        tabs: 3,
        deviceName: 'Tablet B',
        d: 'Graphs sheet · problem 214',
        state: JSON.parse(JSON.stringify(opState))
      },
      {
        id: 1004,
        w: 2,
        t: 'auto',
        tm: 'Yesterday, 9:30 PM',
        createdAt: now - 22 * 3600 * 1000,
        tabs: 2,
        deviceName: 'Laptop A',
        d: 'Reading CRDT survey, p.7',
        state: JSON.parse(JSON.stringify(opState))
      },
      {
        id: 1005,
        w: 0,
        t: 'manual',
        tm: 'Dec 3, 11:15 AM',
        createdAt: now - 48 * 3600 * 1000,
        tabs: 3,
        deviceName: 'Lab PC',
        d: 'Milestone: dashboard approved',
        state: JSON.parse(JSON.stringify(opState))
      }
    ],
    devices: [
      { id: 'dev-laptop-a', name: 'Laptop A', platform: 'Desktop · Browser', lastActive: 'Active now', lastSeenAt: now, status: 'ok' },
      { id: 'dev-tablet-b', name: 'Tablet B', platform: 'Tablet · Browser', lastActive: '12 min ago', lastSeenAt: now - 12 * 60 * 1000, status: 'ok' },
      { id: 'dev-phone', name: 'Phone', platform: 'Mobile · Chrome', lastActive: '35 min ago', lastSeenAt: now - 35 * 60 * 1000, status: 'off' },
      { id: 'dev-lab-pc', name: 'Lab PC', platform: 'Windows · Edge', lastActive: '3 days ago', lastSeenAt: now - 72 * 3600 * 1000, status: 'off' }
    ],
    versions: [
      { id: 'v14', title: 'Added recovery center layout & regional split note', time: '6:12 PM', summary: 'Stage: Review · +3 tabs · 2 notes', rev: 14, state: JSON.parse(JSON.stringify(opState)) },
      { id: 'v13', title: 'Updated task board & calculations', time: '4:40 PM', summary: 'Stage: Draft · +1 task · calc 1280*12', rev: 13, state: { ...JSON.parse(JSON.stringify(opState)), workflowStage: { index: 0, name: 'Draft', steps: ['Draft', 'Review', 'Approval', 'Publish'], completedSteps: [false, false, false, false] } } },
      { id: 'v12', title: 'Imported research links', time: 'Yesterday', summary: '+5 links · CRDT notes', rev: 12, state: JSON.parse(JSON.stringify(opState)) },
      { id: 'v11', title: 'Initial workspace structure', time: 'Dec 3', summary: 'Workspace created', rev: 11, state: JSON.parse(JSON.stringify(opState)) }
    ],
    recoveryHistory: [
      { id: 'rec-1', type: 'Crash', workspace: 'Research Workspace', when: 'Yesterday', durationMs: 1400, device: 'Laptop A', details: 'Restored scroll & 2 unsaved notes' },
      { id: 'rec-2', type: 'Offline → Online', workspace: 'Daily Productivity', when: 'Dec 2', durationMs: 920, device: 'Tablet B', details: 'Reconciled 3 queued offline edits' },
      { id: 'rec-3', type: 'Tab closed', workspace: 'Placement Preparation', when: 'Nov 29', durationMs: 1120, device: 'Laptop A', details: 'Recovered active tab & task list' }
    ],
    activityLog: [
      { id: 'act-1', title: 'Snapshot saved automatically', meta: 'Final Year Project · 12m ago', at: now - 12 * 60 * 1000 },
      { id: 'act-2', title: 'Synced to Tablet B', meta: '3 changes · 12m ago', at: now - 12 * 60 * 1000 },
      { id: 'act-3', title: 'Task completed', meta: 'Solve 5 DP problems · 1h ago', at: now - 60 * 60 * 1000 },
      { id: 'act-4', title: 'Recovered from interruption', meta: 'Research Workspace · Yesterday', at: now - 24 * 3600 * 1000 }
    ],
    settings: {
      name: 'Aarav Mohanty',
      email: 'aarav@statesync.dev',
      auto: 1,
      intervalSec: 5,
      dev: 1,
      mail: 0,
      push: 1,
      enc: 1,
      tele: 0,
      accent: 'blue'
    },
    analytics: {
      dailySnapshots: [5, 8, 6, 12, 9, 4, 11],
      dailyActivity: [40, 65, 55, 90, 70, 35, 85],
      syncSuccessPct: [96, 99, 100, 94, 100, 100, 99],
      totalRecoveries: 6,
      successfulRecoveries: 6
    }
  };
}

class Store {
  constructor() {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    if (!fs.existsSync(DB_PATH)) {
      this.db = createInitialDb();
      this._persistSync();
    } else {
      try {
        this.db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
      } catch {
        this.db = createInitialDb();
        this._persistSync();
      }
    }
    this._saveTimer = null;
  }

  _persistSync() {
    const tmp = DB_PATH + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.db, null, 2), 'utf8');
    fs.renameSync(tmp, DB_PATH);
  }

  save() {
    if (this._saveTimer) clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => {
      try {
        this._persistSync();
      } catch (err) {
        console.error('Failed to persist db:', err.message);
      }
    }, 60);
  }

  flush() {
    if (this._saveTimer) {
      clearTimeout(this._saveTimer);
      this._saveTimer = null;
    }
    this._persistSync();
  }

  getFullState() {
    return this.db;
  }

  addActivity(title, meta) {
    this.db.activityLog.unshift({
      id: 'act-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      title,
      meta,
      at: Date.now()
    });
    if (this.db.activityLog.length > 40) this.db.activityLog.length = 40;
  }

  /**
   * 3-way merge and conflict detection across key operational state fields.
   * Compares incomingState (offline/local client) vs currentState (server) relative to baseState (baseRev).
   */
  reconcileOperationalState({ incomingState, baseRev, deviceId, deviceName, forceOverwrite = false }) {
    const currentState = this.db.operationalState;
    const currentRev = this.db.meta.rev;

    if (incomingState?.temporaryCalculations?.expression !== undefined) {
      incomingState.temporaryCalculations.result = safeEvalCalc(incomingState.temporaryCalculations.expression);
    }

    // Fast path: client is up-to-date or force-resolving
    if (forceOverwrite || baseRev === undefined || baseRev >= currentRev) {
      const nextRev = currentRev + 1;
      const merged = this._mergeShape(currentState, incomingState);
      this._commitState(merged, nextRev, deviceId, deviceName);
      return { status: 'synced', rev: nextRev, state: merged, meta: this.db.meta, conflicts: [] };
    }

    // Look up base snapshot at baseRev
    const baseEntry = this.db.revisionLog.find(r => r.rev === baseRev);
    const baseState = baseEntry ? baseEntry.state : currentState;

    // Field descriptors for 3-way diff across all 8 operational dimensions
    const fields = [
      { key: 'unsavedWork.draftText', label: 'Unsaved Draft Text', get: s => s?.unsavedWork?.draftText ?? '', set: (s, v) => { s.unsavedWork.draftText = v; } },
      { key: 'unsavedWork.dashboardTitle', label: 'Dashboard Title', get: s => s?.unsavedWork?.dashboardTitle ?? '', set: (s, v) => { s.unsavedWork.dashboardTitle = v; } },
      { key: 'unsavedWork.widgetNotes', label: 'Widget Notes', get: s => s?.unsavedWork?.widgetNotes ?? '', set: (s, v) => { s.unsavedWork.widgetNotes = v; } },
      { key: 'workflowStage.index', label: 'Workflow Stage', get: s => s?.workflowStage?.index ?? 0, set: (s, v) => { s.workflowStage.index = v; s.workflowStage.name = s.workflowStage.steps[v] || 'Draft'; } },
      { key: 'selectedComponents.primary', label: 'Selected Component', get: s => s?.selectedComponents?.primary ?? '', set: (s, v) => { s.selectedComponents.primary = v; } },
      { key: 'temporaryCalculations.expression', label: 'Temporary Calculation', get: s => s?.temporaryCalculations?.expression ?? '', set: (s, v) => { s.temporaryCalculations.expression = v; s.temporaryCalculations.result = safeEvalCalc(v); } },
      { key: 'permissions.role', label: 'Permission Role', get: s => s?.permissions?.role ?? 'Editor', set: (s, v) => { s.permissions.role = v; s.permissions.canEdit = v !== 'Viewer'; s.permissions.canPublish = v === 'Editor' || v === 'Admin'; } },
      { key: 'partiallyCompletedAction.currentStep', label: 'Partially Completed Action Step', get: s => s?.partiallyCompletedAction?.currentStep ?? 1, set: (s, v) => { s.partiallyCompletedAction.currentStep = v; } }
    ];

    const merged = JSON.parse(JSON.stringify(currentState));
    const conflicts = [];
    const autoMergedFields = [];

    for (const f of fields) {
      const baseVal = f.get(baseState);
      const currVal = f.get(currentState);
      const incVal = f.get(incomingState);

      const incChanged = JSON.stringify(incVal) !== JSON.stringify(baseVal);
      const currChanged = JSON.stringify(currVal) !== JSON.stringify(baseVal);

      if (incChanged && !currChanged) {
        f.set(merged, incVal);
        autoMergedFields.push(f.label);
      } else if (incChanged && currChanged && JSON.stringify(incVal) !== JSON.stringify(currVal)) {
        conflicts.push({
          key: f.key,
          label: f.label,
          baseValue: baseVal,
          localValue: incVal,
          remoteValue: currVal,
          remoteDevice: this.db.meta.lastDeviceName || 'Other device'
        });
      }
    }

    // Non-conflicting UI position & navigation follow latest incoming if changed
    if (incomingState.uiPosition) {
      merged.uiPosition = { ...merged.uiPosition, ...incomingState.uiPosition };
    }
    if (incomingState.navigationState) {
      merged.navigationState = { ...merged.navigationState, ...incomingState.navigationState };
    }

    if (conflicts.length > 0) {
      return {
        status: 'conflict',
        baseRev,
        currentRev,
        conflicts,
        autoMergedFields,
        autoMergedPreview: merged,
        currentState,
        incomingState,
        meta: this.db.meta
      };
    }

    const nextRev = currentRev + 1;
    this._commitState(merged, nextRev, deviceId, deviceName);
    if (autoMergedFields.length > 0) {
      this.addActivity('Auto-merged offline edits', `${autoMergedFields.join(', ')} from ${deviceName || 'Device'}`);
    }
    return {
      status: 'synced',
      rev: nextRev,
      state: merged,
      meta: this.db.meta,
      conflicts: [],
      autoMergedFields
    };
  }

  _mergeShape(current, incoming) {
    const next = JSON.parse(JSON.stringify(current));
    if (!incoming) return next;
    for (const section of [
      'uiPosition',
      'unsavedWork',
      'workflowStage',
      'selectedComponents',
      'temporaryCalculations',
      'navigationState',
      'permissions',
      'partiallyCompletedAction'
    ]) {
      if (incoming[section] && typeof incoming[section] === 'object') {
        next[section] = { ...(next[section] || {}), ...incoming[section] };
      }
    }
    if (Array.isArray(incoming.widgets)) next.widgets = incoming.widgets;
    if (next.temporaryCalculations) {
      next.temporaryCalculations.result = safeEvalCalc(next.temporaryCalculations.expression);
    }
    if (next.workflowStage && Array.isArray(next.workflowStage.steps)) {
      next.workflowStage.name = next.workflowStage.steps[next.workflowStage.index] || next.workflowStage.name;
    }
    if (next.permissions) {
      next.permissions.canEdit = next.permissions.role !== 'Viewer';
      next.permissions.canPublish = next.permissions.role === 'Editor' || next.permissions.role === 'Admin';
    }
    return next;
  }

  _commitState(state, rev, deviceId, deviceName) {
    this.db.operationalState = state;
    this.db.meta = {
      rev,
      lastDeviceId: deviceId || 'unknown',
      lastDeviceName: deviceName || 'Browser Device',
      lastUpdatedAt: new Date().toISOString(),
      checksum: hashState(state)
    };
    this.db.revisionLog.push({
      rev,
      at: this.db.meta.lastUpdatedAt,
      deviceName: this.db.meta.lastDeviceName,
      state: JSON.parse(JSON.stringify(state))
    });
    if (this.db.revisionLog.length > 40) {
      this.db.revisionLog.shift();
    }
    this.save();
  }

  createSnapshot({ workspaceIdx = 0, type = 'manual', description, deviceName = 'Laptop A', stateOverride = null }) {
    const ws = this.db.workspaces[workspaceIdx] || this.db.workspaces[0];
    const snapState = stateOverride ? JSON.parse(JSON.stringify(stateOverride)) : JSON.parse(JSON.stringify(this.db.operationalState));
    const snap = {
      id: Date.now() + Math.floor(Math.random() * 100),
      w: workspaceIdx,
      t: type,
      tm: 'Just now',
      createdAt: Date.now(),
      tabs: ws ? ws.tabs.length : 0,
      deviceName,
      d: description || `${type === 'crash' ? 'Crash-captured' : type === 'auto' ? 'Auto-captured' : 'Manual snapshot'} · Stage: ${snapState.workflowStage?.name || 'Draft'}`,
      state: snapState
    };
    this.db.snapshots.unshift(snap);
    if (this.db.snapshots.length > 50) this.db.snapshots.length = 50;
    const todayIdx = 6;
    this.db.analytics.dailySnapshots[todayIdx] = (this.db.analytics.dailySnapshots[todayIdx] || 0) + 1;
    this.addActivity(`${type === 'manual' ? 'Manual' : type === 'crash' ? 'Crash' : 'Auto'} snapshot saved`, `${ws ? ws.n : 'Workspace'} · ${deviceName}`);
    this.save();
    return snap;
  }

  recordRecovery({ type, workspaceIdx = 0, durationMs = 1100, deviceName = 'Laptop A', details }) {
    const ws = this.db.workspaces[workspaceIdx] || this.db.workspaces[0];
    const entry = {
      id: 'rec-' + Date.now(),
      type: type || 'Interruption',
      workspace: ws ? ws.n : 'Final Year Project',
      when: 'Just now',
      durationMs,
      device: deviceName,
      details: details || 'Exact operational state reconstructed'
    };
    this.db.recoveryHistory.unshift(entry);
    if (this.db.recoveryHistory.length > 25) this.db.recoveryHistory.length = 25;
    this.db.analytics.totalRecoveries += 1;
    this.db.analytics.successfulRecoveries += 1;
    this.addActivity('Workspace reconstructed', `${entry.workspace} in ${(durationMs / 1000).toFixed(2)}s on ${deviceName}`);
    this.save();
    return entry;
  }

  touchDevice({ id, name, platform, status = 'ok' }) {
    const now = Date.now();
    let dev = this.db.devices.find(d => d.id === id || (name && d.name.toLowerCase() === name.toLowerCase()));
    if (!dev) {
      dev = {
        id: id || 'dev-' + Date.now(),
        name: name || 'New Device',
        platform: platform || 'Browser',
        lastActive: status === 'ok' ? 'Active now' : 'Offline',
        lastSeenAt: now,
        status
      };
      this.db.devices.unshift(dev);
    } else {
      if (name) dev.name = name;
      if (platform) dev.platform = platform;
      dev.lastSeenAt = now;
      dev.status = status;
      dev.lastActive = status === 'ok' ? 'Active now' : status === 'sy' ? 'Syncing…' : 'Offline';
    }
    this.save();
    return dev;
  }
}

module.exports = { Store, safeEvalCalc, hashState, createDefaultOperationalState };
