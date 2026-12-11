import type { AnalysisRecord } from "../types";

export interface ColonyStorageAdapter {
  list(): Promise<AnalysisRecord[]>;
  get(id: string): Promise<AnalysisRecord | null>;
  save(record: AnalysisRecord): Promise<void>;
  remove(id: string): Promise<void>;
  clearAll(): Promise<void>;
}

const DB_NAME = "control_lab_epa_colony_counter_db";
const DB_VERSION = 1;
const STORE_NAME = "analyses";

class MemoryFallbackStore implements ColonyStorageAdapter {
  private map = new Map<string, AnalysisRecord>();

  async list(): Promise<AnalysisRecord[]> {
    return Array.from(this.map.values()).sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt)
    );
  }

  async get(id: string): Promise<AnalysisRecord | null> {
    return this.map.get(id) ?? null;
  }

  async save(record: AnalysisRecord): Promise<void> {
    this.map.set(record.id, record);
  }

  async remove(id: string): Promise<void> {
    this.map.delete(id);
  }

  async clearAll(): Promise<void> {
    this.map.clear();
  }
}

class IndexedDbColonyStore implements ColonyStorageAdapter {
  private fallback = new MemoryFallbackStore();

  private openDb(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === "undefined") {
        reject(new Error("IndexedDB unavailable"));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
          store.createIndex("updatedAt", "updatedAt", { unique: false });
          store.createIndex("analysisCode", "metadata.analysisCode", {
            unique: false,
          });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error("IndexedDB open error"));
    });
  }

  async list(): Promise<AnalysisRecord[]> {
    try {
      const db = await this.openDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const store = tx.objectStore(STORE_NAME);
        const req = store.getAll();
        req.onsuccess = () => {
          const items = (req.result as AnalysisRecord[]).sort((a, b) =>
            b.updatedAt.localeCompare(a.updatedAt)
          );
          resolve(items);
        };
        req.onerror = () => reject(req.error);
      });
    } catch {
      return this.fallback.list();
    }
  }

  async get(id: string): Promise<AnalysisRecord | null> {
    try {
      const db = await this.openDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(id);
        req.onsuccess = () => resolve((req.result as AnalysisRecord) ?? null);
        req.onerror = () => reject(req.error);
      });
    } catch {
      return this.fallback.get(id);
    }
  }

  async save(record: AnalysisRecord): Promise<void> {
    try {
      const db = await this.openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        const store = tx.objectStore(STORE_NAME);
        const req = store.put(record);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch {
      await this.fallback.save(record);
    }
  }

  async remove(id: string): Promise<void> {
    try {
      const db = await this.openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        const store = tx.objectStore(STORE_NAME);
        const req = store.delete(id);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch {
      await this.fallback.remove(id);
    }
  }

  async clearAll(): Promise<void> {
    try {
      const db = await this.openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        const store = tx.objectStore(STORE_NAME);
        const req = store.clear();
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch {
      await this.fallback.clearAll();
    }
  }
}

export const colonyStorage: ColonyStorageAdapter = new IndexedDbColonyStore();
