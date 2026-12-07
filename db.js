/**
 * IndexedDB wrapper for KidsHabitDB (Version 1)
 * Object Stores:
 *  - habits (keyPath: "id")
 *  - logs (keyPath: "id", indexes: "by_habitId", "by_date")
 *  - settings (keyPath: "key")
 */

const DB_NAME = 'KidsHabitDB';
const DB_VERSION = 1;

let dbInstance = null;

function openDB() {
  return new Promise((resolve, reject) => {
    if (dbInstance) return resolve(dbInstance);

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      if (!db.objectStoreNames.contains('habits')) {
        db.createObjectStore('habits', { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains('logs')) {
        const logStore = db.createObjectStore('logs', { keyPath: 'id' });
        logStore.createIndex('by_habitId', 'habitId', { unique: false });
        logStore.createIndex('by_date', 'dateString', { unique: false });
      }

      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'key' });
      }
    };

    request.onsuccess = (event) => {
      dbInstance = event.target.result;
      resolve(dbInstance);
    };

    request.onerror = (event) => {
      reject(event.target.error);
    };
  });
}

function txRequest(storeName, mode, operation) {
  return openDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        const req = operation(store);
        let result;

        req.onsuccess = () => {
          result = req.result;
          if (mode === 'readonly') resolve(result);
        };
        req.onerror = () => reject(req.error);

        if (mode !== 'readonly') {
          tx.oncomplete = () => resolve(result);
          tx.onerror = () => reject(tx.error || req.error);
          tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
        }
      })
  );
}

// --- Habits CRUD ---
const HabitDB = {
  async init() {
    await openDB();
    const initialized = await this.getSetting('initialized');
    if (!initialized) {
      await this.setSetting('pin', '1234');
      await this.setSetting('initialized', true);
    }

    // One-time cleanup of legacy sample seed data (keeps user-created habits/logs intact)
    const cleanedSeed = await this.getSetting('cleaned_seed_data_v1');
    if (!cleanedSeed) {
      const habits = await this.getAllHabits();
      for (const h of habits) {
        if (String(h.id || '').startsWith('habit_seed_')) {
          await this.deleteHabit(h.id);
        }
      }
      const logs = await this.getAllLogs();
      for (const l of logs) {
        if (
          String(l.id || '').startsWith('log_seed_') ||
          String(l.habitId || '').startsWith('habit_seed_')
        ) {
          await this.deleteLog(l.id);
        }
      }
      const claimed = (await this.getSetting('claimedRewards')) || [];
      const filteredClaimed = claimed.filter(
        (r) => !String(r.habitId || '').startsWith('habit_seed_')
      );
      if (filteredClaimed.length !== claimed.length) {
        await this.setSetting('claimedRewards', filteredClaimed);
      }
      await this.setSetting('cleaned_seed_data_v1', true);
    }
  },

  getAllHabits() {
    return txRequest('habits', 'readonly', (store) => store.getAll()).then((list) =>
      list.sort((a, b) => a.createdAt - b.createdAt)
    );
  },

  getHabit(id) {
    return txRequest('habits', 'readonly', (store) => store.get(id));
  },

  saveHabit(habit) {
    return txRequest('habits', 'readwrite', (store) => store.put(habit));
  },

  deleteHabit(id) {
    return txRequest('habits', 'readwrite', (store) => store.delete(id));
  },

  // --- Logs CRUD ---
  getAllLogs() {
    return txRequest('logs', 'readonly', (store) => store.getAll()).then((list) =>
      list.sort((a, b) => b.timestamp - a.timestamp)
    );
  },

  getLogsByHabit(habitId) {
    return openDB().then(
      (db) =>
        new Promise((resolve, reject) => {
          const tx = db.transaction('logs', 'readonly');
          const index = tx.objectStore('logs').index('by_habitId');
          const req = index.getAll(habitId);
          req.onsuccess = () => resolve(req.result.sort((a, b) => b.timestamp - a.timestamp));
          req.onerror = () => reject(req.error);
        })
    );
  },

  getLogsByDate(dateString) {
    return openDB().then(
      (db) =>
        new Promise((resolve, reject) => {
          const tx = db.transaction('logs', 'readonly');
          const index = tx.objectStore('logs').index('by_date');
          const req = index.getAll(dateString);
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        })
    );
  },

  saveLog(log) {
    return txRequest('logs', 'readwrite', (store) => store.put(log));
  },

  deleteLog(id) {
    return txRequest('logs', 'readwrite', (store) => store.delete(id));
  },

  async deleteOldPhotos(days = 30) {
    const cutoff = Date.now() - days * 86400000;
    const logs = await this.getAllLogs();
    let clearedCount = 0;
    for (const log of logs) {
      if (log.timestamp < cutoff && log.photoBlob) {
        log.photoBlob = null;
        await this.saveLog(log);
        clearedCount++;
      }
    }
    return clearedCount;
  },

  async getStorageStats() {
    const logs = await this.getAllLogs();
    let totalBytes = 0;
    let photoCount = 0;
    for (const log of logs) {
      if (log.photoBlob) {
        photoCount++;
        if (typeof log.photoBlob === 'string') {
          // Base64 string byte estimate
          totalBytes += Math.round((log.photoBlob.length * 3) / 4);
        } else if (log.photoBlob instanceof Blob) {
          totalBytes += log.photoBlob.size;
        }
      }
    }
    return { totalBytes, photoCount };
  },

  // --- Settings ---
  async getSetting(key) {
    const res = await txRequest('settings', 'readonly', (store) => store.get(key));
    return res ? res.value : null;
  },

  setSetting(key, value) {
    return txRequest('settings', 'readwrite', (store) => store.put({ key, value }));
  },
};

function getDateString(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

window.HabitDB = HabitDB;
window.getDateString = getDateString;
