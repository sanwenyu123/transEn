// Configuration for TransEn
// IMPORTANT: Keep your API keys secret!
const CONFIG = {
    // Backend API URL
    API_BASE_URL: 'https://api-toen.huage-ai.cn',

    // Google Translate Free API is used by default and doesn't require a key.

    // Lemon Squeezy Configuration
    LEMON_SQUEEZY_STORE_URL: 'https://your-store.lemonsqueezy.com'
};

// Export for use in background.js (Service Worker)
if (typeof self !== 'undefined') {
    self.CONFIG = CONFIG;
}
