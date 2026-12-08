// Lightweight IndexedDB wrapper for local-first operational state, offline outbox & crash survival
window.StateSyncIDB = (() => {
  const DB_NAME = 'StateSyncDB';
  const DB_VERSION = 1;
  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(resolve => {
      if (!('indexedDB' in window)) {
        resolve(null);
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = e => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
        if (!db.objectStoreNames.contains('outbox')) db.createObjectStore('outbox', { keyPath: 'id', autoIncrement: true });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });
    return dbPromise;
  }

  async function get(key) {
    const db = await open();
    if (!db) {
      try { return JSON.parse(localStorage.getItem('ss_kv_' + key) || 'null'); } catch { return null; }
    }
    return new Promise(resolve => {
      const tx = db.transaction('kv', 'readonly');
      const req = tx.objectStore('kv').get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => resolve(null);
    });
  }

  async function set(key, value) {
    try { localStorage.setItem('ss_kv_' + key, JSON.stringify(value)); } catch {}
    const db = await open();
    if (!db) return;
    return new Promise(resolve => {
      const tx = db.transaction('kv', 'readwrite');
      tx.objectStore('kv').put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  }

  async function addOutbox(entry) {
    const db = await open();
    if (!db) {
      const list = JSON.parse(localStorage.getItem('ss_outbox') || '[]');
      list.push({ ...entry, id: Date.now() });
      localStorage.setItem('ss_outbox', JSON.stringify(list));
      return;
    }
    return new Promise(resolve => {
      const tx = db.transaction('outbox', 'readwrite');
      tx.objectStore('outbox').add(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  }

  async function getOutbox(deviceId = null) {
    const db = await open();
    if (!db) {
      try {
        const list = JSON.parse(localStorage.getItem('ss_outbox') || '[]');
        return deviceId ? list.filter(x => x.deviceId === deviceId) : list;
      } catch { return []; }
    }
    return new Promise(resolve => {
      const tx = db.transaction('outbox', 'readonly');
      const req = tx.objectStore('outbox').getAll();
      req.onsuccess = () => {
        const all = req.result || [];
        resolve(deviceId ? all.filter(x => x.deviceId === deviceId) : all);
      };
      req.onerror = () => resolve([]);
    });
  }

  async function clearOutbox(deviceId = null) {
    if (!deviceId) {
      try { localStorage.removeItem('ss_outbox'); } catch {}
    } else {
      try {
        const list = JSON.parse(localStorage.getItem('ss_outbox') || '[]').filter(x => x.deviceId !== deviceId);
        localStorage.setItem('ss_outbox', JSON.stringify(list));
      } catch {}
    }
    const db = await open();
    if (!db) return;
    return new Promise(resolve => {
      const tx = db.transaction('outbox', 'readwrite');
      const store = tx.objectStore('outbox');
      if (!deviceId) {
        store.clear();
      } else {
        const req = store.getAll();
        req.onsuccess = () => {
          for (const item of req.result || []) {
            if (item.deviceId === deviceId) store.delete(item.id);
          }
        };
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  }

  return { get, set, addOutbox, getOutbox, clearOutbox };
})();
