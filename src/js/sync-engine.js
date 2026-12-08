// StateSync Core Client Engine:
// - Captures all 8 operational state dimensions continuously
// - Persists locally in IndexedDB + localStorage (offline-first & crash-resilient)
// - Authenticates with JWT + RBAC session tokens
// - Syncs in real time over WebSocket + REST
// - Queues offline deltas and performs 3-way conflict detection on reconnect
window.StateSyncEngine = (() => {
  const IDB = window.StateSyncIDB;

  function detectDeviceIdentity() {
    const params = new URLSearchParams(location.search);
    const paramDevice = params.get('device');

    if (paramDevice) {
      const cleanName = paramDevice.trim();
      const id = 'dev-' + cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      sessionStorage.setItem('ss_device_id', id);
      sessionStorage.setItem('ss_device_name', cleanName);
      return { id, name: cleanName, platform: inferPlatform(cleanName) };
    }

    if (sessionStorage.getItem('ss_device_id')) {
      const name = sessionStorage.getItem('ss_device_name');
      return {
        id: sessionStorage.getItem('ss_device_id'),
        name,
        platform: inferPlatform(name)
      };
    }

    let id = localStorage.getItem('ss_device_id');
    let name = localStorage.getItem('ss_device_name');
    if (!id) {
      const ua = navigator.userAgent;
      const isMob = /Android|iPhone|iPad|Mobile/i.test(ua);
      name = isMob ? 'Mobile Device' : 'Laptop A';
      id = isMob ? 'dev-mobile-' + Math.random().toString(36).slice(2, 6) : 'dev-laptop-a';
      localStorage.setItem('ss_device_id', id);
      localStorage.setItem('ss_device_name', name);
    }
    return { id, name, platform: inferPlatform(name) };
  }

  function inferPlatform(name) {
    const n = (name || '').toLowerCase();
    if (n.includes('tablet') || n.includes('ipad')) return 'Tablet · Safari/Chrome';
    if (n.includes('phone') || n.includes('mobile') || n.includes('pixel')) return 'Mobile · Chrome';
    return navigator.platform ? `${navigator.platform} · Browser` : 'Desktop · Browser';
  }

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

  const engine = {
    device: detectDeviceIdentity(),
    authToken: null,
    ws: null,
    wsConnected: false,
    manualOffline: false,
    networkOnline: navigator.onLine,
    baseRev: 14,
    outboxCount: 0,
    lastCapturedAt: null,
    capturingPulse: false,
    crashDetected: false,
    crashContext: null,
    pendingConflict: null,
    listeners: new Set(),
    _pushTimer: null,
    _autoSnapTimer: null,
    _heartbeatTimer: null,

    isOffline() {
      return this.manualOffline || !this.networkOnline;
    },

    authHeaders() {
      const h = { 'Content-Type': 'application/json' };
      if (this.authToken) h.Authorization = `Bearer ${this.authToken}`;
      return h;
    },

    on(fn) {
      this.listeners.add(fn);
      return () => this.listeners.delete(fn);
    },

    emit(event, payload) {
      for (const fn of this.listeners) {
        try { fn(event, payload); } catch (e) { console.error(e); }
      }
    },

    async init(appStore) {
      this.appStore = appStore;
      this.registerServiceWorker();
      this.bindLifecycleEvents();

      const hb = await IDB.get('sessionHeartbeat_' + this.device.id);
      const localSnap = await IDB.get('liveState_' + this.device.id);
      const outbox = await IDB.getOutbox(this.device.id);
      this.outboxCount = outbox.length;

      if (hb && hb.active && !hb.cleanExit) {
        this.crashDetected = true;
        this.crashContext = {
          detectedAt: new Date().toLocaleTimeString(),
          previousRoute: hb.route || '#session',
          lastSeen: hb.lastSeen,
          deviceName: hb.deviceName || this.device.name,
          localState: localSnap?.state || null
        };
      }

      if (localSnap && typeof localSnap.baseRev === 'number') {
        this.baseRev = localSnap.baseRev;
      }

      let bootstrapped = false;
      if (!this.isOffline()) {
        try {
          const res = await fetch('/api/bootstrap', { cache: 'no-store' });
          if (res.ok) {
            const data = await res.json();
            this.applyBootstrap(data, localSnap);
            await IDB.set('dbCache', data);
            bootstrapped = true;
          }
          await this.ensureAuthSession(this.appStore.db.operationalState?.permissions?.role);
        } catch {}
      }

      if (!bootstrapped) {
        const cached = await IDB.get('dbCache');
        if (cached) {
          this.applyBootstrap(cached, localSnap);
        }
      }

      await this.writeHeartbeat(false);
      this._heartbeatTimer = setInterval(() => this.writeHeartbeat(false), 2500);

      this._autoSnapTimer = setInterval(() => {
        if (this.appStore?.db?.settings?.auto && !this.isOffline() && location.hash === '#session') {
          this.captureSnapshot('auto', 'Periodic auto-capture');
        }
      }, 30000);

      if (!this.isOffline()) {
        this.connectWs();
      }
    },

    async ensureAuthSession(role) {
      if (this.isOffline()) return;
      try {
        const res = await fetch('/api/auth/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            deviceId: this.device.id,
            deviceName: this.device.name,
            role
          })
        });
        if (res.ok) {
          const data = await res.json();
          this.authToken = data.token;
        }
      } catch {}
    },

    async switchRole(role) {
      const op = this.appStore.db.operationalState;
      const permsMap = {
        Admin: { canEdit: true, canPublish: true, canResolveConflicts: true, canManageDevices: true },
        Editor: { canEdit: true, canPublish: true, canResolveConflicts: true, canManageDevices: true },
        Reviewer: { canEdit: true, canPublish: false, canResolveConflicts: true, canManageDevices: false },
        Viewer: { canEdit: false, canPublish: false, canResolveConflicts: false, canManageDevices: false }
      };
      op.permissions = { role, ...(permsMap[role] || permsMap.Editor) };
      await this.persistLocalOnly();
      if (!this.isOffline()) {
        try {
          const res = await fetch('/api/auth/role', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              deviceId: this.device.id,
              deviceName: this.device.name,
              role
            })
          });
          if (res.ok) {
            const data = await res.json();
            this.authToken = data.token;
          }
        } catch {}
      }
    },

    applyBootstrap(data, localSnap) {
      const db = this.appStore.db;
      db.meta = data.meta;
      db.workspaces = data.workspaces;
      db.snapshots = data.snapshots;
      db.devices = data.devices;
      db.versions = data.versions;
      db.recoveryHistory = data.recoveryHistory;
      db.activityLog = data.activityLog;
      db.analytics = data.analytics;
      db.settings = data.settings;
      db.serverInfo = data.serverInfo;

      if (this.crashDetected && localSnap?.state) {
        db.operationalState = localSnap.state;
      } else if (this.outboxCount > 0 && localSnap?.state) {
        db.operationalState = localSnap.state;
        this.baseRev = localSnap.baseRev ?? data.meta.rev;
      } else {
        db.operationalState = data.operationalState;
        this.baseRev = data.meta.rev;
      }
    },

    async registerServiceWorker() {
      if ('serviceWorker' in navigator) {
        try {
          await navigator.serviceWorker.register('/sw.js');
        } catch {}
      }
    },

    bindLifecycleEvents() {
      window.addEventListener('online', () => {
        this.networkOnline = true;
        this.emit('network', { offline: this.isOffline() });
        if (!this.manualOffline) this.reconnectAndFlush();
      });

      window.addEventListener('offline', () => {
        this.networkOnline = false;
        this.wsConnected = false;
        if (this.ws) { try { this.ws.close(); } catch {} }
        this.emit('network', { offline: true });
      });

      const sendUnloadBeacon = () => {
        if (!this.appStore?.db?.operationalState) return;
        const state = this.appStore.db.operationalState;
        state.uiPosition.scrollY = window.scrollY;
        state.uiPosition.scrollX = window.scrollX;
        state.uiPosition.activeRoute = location.hash || '#home';

        this.writeHeartbeat(true);

        if (!this.isOffline() && navigator.sendBeacon) {
          const payload = JSON.stringify({
            state,
            baseRev: this.baseRev,
            deviceId: this.device.id,
            deviceName: this.device.name,
            reason: 'unload'
          });
          navigator.sendBeacon('/api/state/beacon', payload);
        }
      };

      window.addEventListener('pagehide', sendUnloadBeacon);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') {
          this.persistLocalOnly();
          if (!this.isOffline() && navigator.sendBeacon && this.appStore?.db?.operationalState) {
            navigator.sendBeacon('/api/state/beacon', JSON.stringify({
              state: this.appStore.db.operationalState,
              baseRev: this.baseRev,
              deviceId: this.device.id,
              deviceName: this.device.name,
              reason: 'visibility'
            }));
          }
        }
      });
    },

    async writeHeartbeat(cleanExit) {
      await IDB.set('sessionHeartbeat_' + this.device.id, {
        active: !cleanExit,
        cleanExit: !!cleanExit,
        lastSeen: Date.now(),
        route: location.hash || '#home',
        deviceName: this.device.name
      });
    },

    connectWs() {
      if (this.isOffline()) return;
      if (this.ws && (this.ws.readyState === 0 || this.ws.readyState === 1)) return;

      const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${location.host}/ws`);
      this.ws = ws;

      ws.onopen = () => {
        this.wsConnected = true;
        ws.send(JSON.stringify({
          type: 'hello',
          payload: {
            deviceId: this.device.id,
            deviceName: this.device.name,
            platform: this.device.platform
          }
        }));
        this.emit('ws', { connected: true });
      };

      ws.onmessage = async e => {
        let msg;
        try { msg = JSON.parse(e.data); } catch { return; }

        if (msg.type === 'hello:ack') {
          if (msg.payload.devices) {
            this.appStore.db.devices = msg.payload.devices;
          }
          if (this.outboxCount > 0) {
            await this.flushOutbox();
          } else if (msg.payload.meta && msg.payload.meta.rev > this.baseRev && !this.crashDetected) {
            this.appStore.db.operationalState = msg.payload.operationalState;
            this.appStore.db.meta = msg.payload.meta;
            this.baseRev = msg.payload.meta.rev;
            await this.persistLocalOnly();
          }
          this.emit('sync', { fromRemote: true });
        }

        if (msg.type === 'state:ack') {
          this.baseRev = msg.payload.rev;
          this.appStore.db.meta = msg.payload.meta;
          await this.persistLocalOnly();
          this.emit('ack', msg.payload);
        }

        if (msg.type === 'state:updated') {
          if (this.isOffline()) return;
          this.appStore.db.operationalState = msg.payload.state;
          this.appStore.db.meta = msg.payload.meta;
          this.baseRev = msg.payload.rev;
          await this.persistLocalOnly();
          this.emit('remoteState', msg.payload);
        }

        if (msg.type === 'state:conflict') {
          this.pendingConflict = msg.payload;
          this.emit('conflict', msg.payload);
        }

        if (msg.type === 'devices:updated') {
          this.appStore.db.devices = msg.payload;
          this.emit('devices', msg.payload);
        }

        if (msg.type === 'db:updated') {
          if (this.isOffline()) return;
          const cur = this.appStore.db;
          Object.assign(cur, msg.payload);
          this.baseRev = msg.payload.meta?.rev ?? this.baseRev;
          await IDB.set('dbCache', cur);
          this.emit('dbUpdated', msg.payload);
        }
      };

      ws.onclose = () => {
        this.wsConnected = false;
        this.emit('ws', { connected: false });
        if (!this.isOffline()) {
          setTimeout(() => this.connectWs(), 2000);
        }
      };
    },

    async persistLocalOnly() {
      if (!this.appStore?.db?.operationalState) return;
      await IDB.set('liveState_' + this.device.id, {
        baseRev: this.baseRev,
        deviceId: this.device.id,
        deviceName: this.device.name,
        savedAt: Date.now(),
        state: this.appStore.db.operationalState
      });
    },

    async captureChange(summary = 'State updated', immediate = false) {
      const state = this.appStore.db.operationalState;
      if (state.temporaryCalculations) {
        state.temporaryCalculations.result = safeEvalCalc(state.temporaryCalculations.expression);
      }
      this.lastCapturedAt = Date.now();
      this.capturingPulse = true;
      await this.persistLocalOnly();

      if (this.isOffline()) {
        await IDB.addOutbox({
          baseRev: this.baseRev,
          deviceId: this.device.id,
          deviceName: this.device.name,
          summary,
          at: Date.now(),
          state: JSON.parse(JSON.stringify(state))
        });
        const outbox = await IDB.getOutbox(this.device.id);
        this.outboxCount = outbox.length;
        this.emit('captured', { offline: true, outboxCount: this.outboxCount, summary });
        return;
      }

      this.emit('captured', { offline: false, outboxCount: this.outboxCount, summary });

      if (this._pushTimer) clearTimeout(this._pushTimer);
      this._pushTimer = setTimeout(() => this.pushStateNow(), immediate ? 10 : 180);
    },

    async pushStateNow(forceOverwrite = false) {
      if (this.isOffline()) return;
      const state = this.appStore.db.operationalState;
      try {
        const res = await fetch('/api/state/sync', {
          method: 'POST',
          headers: this.authHeaders(),
          body: JSON.stringify({
            state,
            baseRev: this.baseRev,
            deviceId: this.device.id,
            deviceName: this.device.name,
            forceOverwrite
          })
        });
        const data = await res.json();
        if (res.status === 409 || data.status === 'conflict') {
          this.pendingConflict = data;
          this.emit('conflict', data);
          return data;
        }
        if (res.ok) {
          this.baseRev = data.rev;
          this.appStore.db.meta = data.meta;
          this.appStore.db.operationalState = data.state;
          await this.persistLocalOnly();
          this.emit('ack', data);
          return data;
        }
      } catch {
        await IDB.addOutbox({
          baseRev: this.baseRev,
          deviceId: this.device.id,
          deviceName: this.device.name,
          summary: 'Queued after network drop',
          at: Date.now(),
          state: JSON.parse(JSON.stringify(state))
        });
        this.outboxCount = (await IDB.getOutbox(this.device.id)).length;
        this.emit('captured', { offline: true, outboxCount: this.outboxCount });
      }
    },

    async toggleManualOffline() {
      if (!this.manualOffline) {
        this.manualOffline = true;
        this.wsConnected = false;
        if (this.ws) {
          try {
            if (this.ws.readyState === 1) {
              this.ws.send(JSON.stringify({ type: 'device:offline' }));
            }
            this.ws.close();
          } catch {}
        }
        this.emit('network', { offline: true });
        return { offline: true };
      } else {
        this.manualOffline = false;
        return await this.reconnectAndFlush();
      }
    },

    async reconnectAndFlush() {
      this.emit('network', { offline: this.isOffline() });
      if (this.isOffline()) return { offline: true };
      const flushResult = await this.flushOutbox();
      this.connectWs();
      return flushResult;
    },

    async flushOutbox() {
      const outbox = await IDB.getOutbox(this.device.id);
      if (outbox.length === 0) {
        this.outboxCount = 0;
        try {
          const res = await fetch('/api/bootstrap', { cache: 'no-store' });
          if (res.ok) {
            const data = await res.json();
            this.applyBootstrap(data, null);
            this.emit('sync', { fromRemote: true });
          }
        } catch {}
        return { status: 'synced', flushed: 0 };
      }

      const latest = outbox[outbox.length - 1];
      try {
        const res = await fetch('/api/state/sync', {
          method: 'POST',
          headers: this.authHeaders(),
          body: JSON.stringify({
            state: latest.state,
            baseRev: latest.baseRev,
            deviceId: this.device.id,
            deviceName: this.device.name
          })
        });
        const data = await res.json();
        if (res.status === 409 || data.status === 'conflict') {
          this.pendingConflict = data;
          this.emit('conflict', data);
          return data;
        }
        if (res.ok) {
          await IDB.clearOutbox(this.device.id);
          this.outboxCount = 0;
          this.baseRev = data.rev;
          this.appStore.db.meta = data.meta;
          this.appStore.db.operationalState = data.state;
          await this.persistLocalOnly();
          this.emit('flushed', { flushed: outbox.length, autoMergedFields: data.autoMergedFields || [] });
          return { status: 'synced', flushed: outbox.length, autoMergedFields: data.autoMergedFields || [] };
        }
      } catch {
        return { status: 'error' };
      }
    },

    async resolveConflict(resolvedState) {
      this.appStore.db.operationalState = resolvedState;
      await IDB.clearOutbox(this.device.id);
      this.outboxCount = 0;
      this.pendingConflict = null;
      const result = await this.pushStateNow(true);
      this.emit('conflictResolved', result);
      return result;
    },

    async captureSnapshot(type = 'manual', description) {
      const state = this.appStore.db.operationalState;
      if (this.isOffline()) return null;
      const res = await fetch('/api/snapshots', {
        method: 'POST',
        headers: this.authHeaders(),
        body: JSON.stringify({
          workspaceIdx: state.navigationState?.activeWorkspaceIdx || 0,
          type,
          description,
          deviceName: this.device.name,
          state
        })
      });
      if (res.ok) {
        const data = await res.json();
        return data.snapshot;
      }
      return null;
    },

    async triggerSimulatedCrash() {
      const state = JSON.parse(JSON.stringify(this.appStore.db.operationalState));
      await this.persistLocalOnly();
      await this.writeHeartbeat(false);

      if (!this.isOffline()) {
        try {
          await fetch('/api/crash', {
            method: 'POST',
            headers: this.authHeaders(),
            body: JSON.stringify({
              state,
              deviceId: this.device.id,
              deviceName: this.device.name,
              workspaceIdx: state.navigationState?.activeWorkspaceIdx || 0
            })
          });
        } catch {}
      }

      this.crashDetected = true;
      this.crashContext = {
        detectedAt: new Date().toLocaleTimeString(),
        previousRoute: location.hash || '#session',
        lastSeen: Date.now(),
        deviceName: this.device.name,
        localState: state
      };

      return state;
    },

    async completeRecovery(restoredState, durationMs, snapshotId = null) {
      this.crashDetected = false;
      this.crashContext = null;
      if (restoredState) {
        this.appStore.db.operationalState = restoredState;
      }
      await this.persistLocalOnly();
      if (!this.isOffline()) {
        try {
          await fetch('/api/recover', {
            method: 'POST',
            headers: this.authHeaders(),
            body: JSON.stringify({
              type: 'Crash / Interruption',
              workspaceIdx: this.appStore.db.operationalState.navigationState?.activeWorkspaceIdx || 0,
              durationMs,
              deviceId: this.device.id,
              deviceName: this.device.name,
              snapshotId,
              details: `Stage: ${this.appStore.db.operationalState.workflowStage?.name}, ${this.appStore.db.operationalState.unsavedWork?.draftText?.length || 0} unsaved chars`
            })
          });
        } catch {}
      }
    },

    setDeviceName(newName) {
      const clean = (newName || '').trim();
      if (!clean) return;
      this.device.name = clean;
      if (new URLSearchParams(location.search).get('device')) {
        sessionStorage.setItem('ss_device_name', clean);
      } else {
        localStorage.setItem('ss_device_name', clean);
      }
      if (this.ws && this.ws.readyState === 1) {
        this.ws.send(JSON.stringify({
          type: 'hello',
          payload: {
            deviceId: this.device.id,
            deviceName: this.device.name,
            platform: this.device.platform
          }
        }));
      }
    },

    safeEvalCalc
  };

  return engine;
})();
