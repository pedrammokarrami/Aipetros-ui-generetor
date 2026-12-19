// Small TTL cache for normalised and raw API responses.
//
// Memory is the default. An optional storage object (for example
// sessionStorage) can be supplied by a caller; it is never required and
// failures fall back to memory so private browsing never breaks a request.

export class TtlCache {
  constructor({ ttlMs = 300000, storage = null, namespace = 'petros-gaming-api', now = () => Date.now() } = {}) {
    this.ttlMs = Math.max(0, Number(ttlMs) || 0);
    this.storage = storage;
    this.namespace = namespace;
    this.now = now;
    this.memory = new Map();
  }

  key(key) {
    return `${this.namespace}:${key}`;
  }

  readStorage(key) {
    if (!this.storage?.getItem) return null;
    try {
      const raw = this.storage.getItem(this.key(key));
      if (!raw) return null;
      const entry = JSON.parse(raw);
      if (!entry || typeof entry !== 'object') return null;
      if (this.isExpired(entry)) {
        this.storage.removeItem?.(this.key(key));
        return null;
      }
      return entry;
    } catch {
      return null;
    }
  }

  writeStorage(key, entry) {
    if (!this.storage?.setItem) return;
    try {
      this.storage.setItem(this.key(key), JSON.stringify(entry));
    } catch {
      // Quota or private mode: the memory cache still works.
    }
  }

  isExpired(entry) {
    return this.ttlMs <= 0 || !entry?.storedAt || this.now() - entry.storedAt > this.ttlMs;
  }

  get(key) {
    const local = this.memory.get(key);
    if (local) {
      if (this.isExpired(local)) this.memory.delete(key);
      else return { ...local.data };
    }
    const stored = this.readStorage(key);
    if (!stored) return null;
    this.memory.set(key, stored);
    return { ...stored.data };
  }

  set(key, data) {
    const entry = { storedAt: this.now(), data };
    this.memory.set(key, entry);
    this.writeStorage(key, entry);
    return data;
  }

  delete(key) {
    this.memory.delete(key);
    try { this.storage?.removeItem?.(this.key(key)); } catch { /* ignore */ }
  }

  clear() {
    for (const key of this.memory.keys()) {
      try { this.storage?.removeItem?.(this.key(key)); } catch { /* ignore */ }
    }
    this.memory.clear();
  }

  get size() {
    return this.memory.size;
  }
}
