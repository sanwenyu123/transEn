class API {
    constructor() {
        this.baseUrl = CONFIG.API_BASE_URL;
        this.token = null;
        // Initialize token from storage
        this.init();
    }

    async init() {
        this.token = await this.getToken();
    }

    async getToken() {
        return new Promise((resolve) => {
            chrome.storage.local.get(['token'], (result) => {
                resolve(result.token);
            });
        });
    }

    async setToken(token) {
        this.token = token;
        return new Promise((resolve) => {
            chrome.storage.local.set({ token }, resolve);
        });
    }

    async getUsername() {
        return new Promise((resolve) => {
            chrome.storage.local.get(['username'], (result) => {
                resolve(result.username);
            });
        });
    }

    async setUsername(username) {
        return new Promise((resolve) => {
            chrome.storage.local.set({ username }, resolve);
        });
    }

    // Helper for making requests
    async request(endpoint, method = 'GET', body = null) {
        const headers = {
            'Content-Type': 'application/json'
        };

        // Ensure we have the latest token
        const token = await this.getToken();
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }

        const config = {
            method,
            headers,
        };

        if (body) {
            config.body = JSON.stringify(body);
        }

        try {
            const response = await fetch(`${this.baseUrl}${endpoint}`, config);
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Request failed');
            }

            return data;
        } catch (error) {
            console.error('API Request Error:', error);
            throw error;
        }
    }

    // Auth
    async register(username, password) {
        return this.request('/register', 'POST', { username, password });
    }

    async login(username, password) {
        const data = await this.request('/login', 'POST', { username, password });
        if (data.token) {
            await this.setToken(data.token);
            await this.setUsername(username);
        }
        return data;
    }

    async logout() {
        this.token = null;
        return new Promise((resolve) => {
            chrome.storage.local.remove(['token', 'username'], resolve);
        });
    }

    async isLoggedIn() {
        const token = await this.getToken();
        return !!token;
    }

    // Collections
    async addWord(wordData) {
        return this.request('/api/words', 'POST', wordData);
    }

    async getWords(page = 1, limit = 10) {
        return this.request(`/api/words?page=${page}&limit=${limit}`, 'GET');
    }

    async checkWord(original) {
        return this.request(`/api/words/check?original=${encodeURIComponent(original)}`, 'GET');
    }

    async deleteWord(id) {
        return this.request(`/api/words/${id}`, 'DELETE');
    }

    async addSentence(sentenceData) {
        return this.request('/api/sentences', 'POST', sentenceData);
    }

    async getSentences() {
        return this.request('/api/sentences', 'GET');
    }

    async deleteSentence(id) {
        return this.request(`/api/sentences/${id}`, 'DELETE');
    }

    // Translation
    async translate(text, from = 'auto', to = 'zh') {
        return this.request('/api/translate', 'POST', { text, from, to });
    }

    async lookupWord(text) {
        return this.request('/api/lookup', 'POST', { text });
    }

    async getNotifications() {
        return this.request('/api/notifications', 'GET');
    }
}

// Export instance
const api = new API();
