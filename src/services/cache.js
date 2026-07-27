/**
 * Minimal in-memory cache with timestamp-based TTL, used for analytics
 * results. Swap for Redis in production by implementing the same
 * get/set interface (e.g. via ioredis) - callers don't need to change.
 */
class MemoryCache {
  constructor() {
    this.store = new Map();
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry) return null;

    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }

    return entry.value;
  }

  set(key, value, ttlSeconds) {
    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
  }

  delete(key) {
    this.store.delete(key);
  }
}

module.exports = new MemoryCache();
