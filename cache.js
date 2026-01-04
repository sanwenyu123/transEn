// Cache Manager for TransEn Extension
// Handles local caching with TTL support

class CacheManager {
    constructor() {
        this.prefix = 'cache_';
        this.defaultTTL = 24 * 60 * 60 * 1000; // 1 day in milliseconds
    }

    // Generate cache key
    _getCacheKey(type, key) {
        return `${this.prefix}${type}_${key.toLowerCase()}`;
    }

    // Set cache with TTL
    async setCache(type, key, value, ttl = this.defaultTTL) {
        const cacheKey = this._getCacheKey(type, key);
        const cacheData = {
            data: value,
            timestamp: Date.now(),
            ttl: ttl
        };

        return new Promise((resolve) => {
            chrome.storage.local.set({ [cacheKey]: cacheData }, () => {
                console.log(`Cache set: ${cacheKey}`);
                resolve();
            });
        });
    }

    // Get cache and check expiration
    async getCache(type, key) {
        const cacheKey = this._getCacheKey(type, key);

        return new Promise((resolve) => {
            chrome.storage.local.get([cacheKey], (result) => {
                const cacheData = result[cacheKey];

                if (!cacheData) {
                    console.log(`Cache miss: ${cacheKey}`);
                    resolve(null);
                    return;
                }

                // Check if expired
                const now = Date.now();
                const age = now - cacheData.timestamp;

                if (age > cacheData.ttl) {
                    console.log(`Cache expired: ${cacheKey}`);
                    // Remove expired cache
                    chrome.storage.local.remove([cacheKey]);
                    resolve(null);
                    return;
                }

                console.log(`Cache hit: ${cacheKey}`);
                resolve(cacheData.data);
            });
        });
    }

    // Remove specific cache
    async removeCache(type, key) {
        const cacheKey = this._getCacheKey(type, key);
        return new Promise((resolve) => {
            chrome.storage.local.remove([cacheKey], () => {
                console.log(`Cache removed: ${cacheKey}`);
                resolve();
            });
        });
    }

    // Clear all expired caches
    async clearExpiredCache() {
        return new Promise((resolve) => {
            chrome.storage.local.get(null, (items) => {
                const now = Date.now();
                const keysToRemove = [];

                for (const [key, value] of Object.entries(items)) {
                    if (key.startsWith(this.prefix) && value.timestamp && value.ttl) {
                        const age = now - value.timestamp;
                        if (age > value.ttl) {
                            keysToRemove.push(key);
                        }
                    }
                }

                if (keysToRemove.length > 0) {
                    chrome.storage.local.remove(keysToRemove, () => {
                        console.log(`Cleared ${keysToRemove.length} expired caches`);
                        resolve(keysToRemove.length);
                    });
                } else {
                    resolve(0);
                }
            });
        });
    }

    // Clear all caches of a specific type
    async clearCacheByType(type) {
        const prefix = `${this.prefix}${type}_`;
        return new Promise((resolve) => {
            chrome.storage.local.get(null, (items) => {
                const keysToRemove = Object.keys(items).filter(key => key.startsWith(prefix));

                if (keysToRemove.length > 0) {
                    chrome.storage.local.remove(keysToRemove, () => {
                        console.log(`Cleared ${keysToRemove.length} ${type} caches`);
                        resolve(keysToRemove.length);
                    });
                } else {
                    resolve(0);
                }
            });
        });
    }
}

// Export singleton instance
const cacheManager = new CacheManager();

// Auto-clear expired caches on startup
cacheManager.clearExpiredCache();

// Periodically clear expired caches (every 6 hours)
setInterval(() => {
    cacheManager.clearExpiredCache();
}, 6 * 60 * 60 * 1000);
