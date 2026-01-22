document.addEventListener('DOMContentLoaded', async () => {
    // Views
    const authView = document.getElementById('authView');
    const mainView = document.getElementById('mainView');
    const authPrompt = document.getElementById('authPrompt');
    const goToLoginBtn = document.getElementById('goToLogin');
    const backToMainBtn = document.getElementById('backToMain');

    // Auth Elements
    const authTitle = document.getElementById('authTitle');
    const emailInput = document.getElementById('emailInput');
    const passwordInput = document.getElementById('passwordInput');
    const authBtn = document.getElementById('authBtn');
    const switchToSignUp = document.getElementById('switchToSignUp');
    let isLoginMode = true;

    // Main Elements
    const userEmailEl = document.getElementById('userEmail');
    const userProfile = document.getElementById('userProfile');
    const logoutBtn = document.getElementById('logoutBtn');
    const translateToggle = document.getElementById('translateToggle');
    const includeToggle = document.getElementById('includeToggle');
    const statusMsg = document.getElementById('statusMsg');
    const statusBar = document.querySelector('.status-bar');
    const currentDomainEl = document.getElementById('currentDomain');
    const notificationBell = document.getElementById('notificationBell');
    const notificationBadge = document.getElementById('notificationBadge');
    const notificationTabBtn = document.getElementById('notificationTabBtn');
    const notificationList = document.getElementById('notificationList');

    // Tabs
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');
    const collectionList = document.getElementById('collectionList');

    // Pagination State
    let currentPage = 1;
    let isLoading = false;
    let hasMore = true;
    const limit = 10;

    // Initialize View
    showMainView();

    // Check for view parameter
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('view') === 'login') {
        mainView.classList.add('hidden');
        authView.classList.remove('hidden');
    }

    // Check Auth State
    checkAuthState();

    // Check Notifications
    checkNotifications();

    // Message Listener
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
        if (request.action === 'openCollection') {
            const collectionTabBtn = document.querySelector('[data-tab="collection"]');
            if (collectionTabBtn) collectionTabBtn.click();
        }
    });

    // Infinite Scroll
    collectionList.addEventListener('scroll', () => {
        if (collectionList.scrollTop + collectionList.clientHeight >= collectionList.scrollHeight - 50) {
            if (!isLoading && hasMore) {
                loadCollection(false);
            }
        }
    });

    // Auth Event Listeners
    goToLoginBtn.onclick = () => {
        mainView.classList.add('hidden');
        authView.classList.remove('hidden');
    };

    backToMainBtn.onclick = () => {
        authView.classList.add('hidden');
        mainView.classList.remove('hidden');
    };

    switchToSignUp.onclick = () => {
        isLoginMode = !isLoginMode;
        authTitle.textContent = isLoginMode ? '欢迎回来' : '创建账号';
        authBtn.textContent = isLoginMode ? '登录' : '注册';
        switchToSignUp.textContent = isLoginMode ? '立即注册' : '已有账号？登录';
    };

    authBtn.onclick = async () => {
        const username = emailInput.value.trim();
        const password = passwordInput.value.trim();
        if (!username || !password) return alert('请输入用户名和密码');

        authBtn.disabled = true;
        authBtn.textContent = '请稍候...';

        try {
            if (isLoginMode) {
                await api.login(username, password);
                await checkAuthState();
                authView.classList.add('hidden');
                mainView.classList.remove('hidden');
            } else {
                await api.register(username, password);
                await api.login(username, password);
                await checkAuthState();
                authView.classList.add('hidden');
                mainView.classList.remove('hidden');
            }
        } catch (err) {
            alert(err.message || '操作失败');
        } finally {
            authBtn.disabled = false;
            authBtn.textContent = isLoginMode ? '登录' : '注册';
        }
    };

    logoutBtn.onclick = async () => {
        await api.logout();
        await checkAuthState();
    };

    // Tab Switching
    tabBtns.forEach(btn => {
        btn.onclick = async () => {
            const tabId = btn.dataset.tab;
            tabBtns.forEach(b => b.classList.remove('active'));
            tabContents.forEach(c => c.classList.add('hidden'));

            btn.classList.add('active');
            document.getElementById(`${tabId}Tab`).classList.remove('hidden');

            if (tabId === 'collection') {
                authPrompt.classList.add('hidden');
                loadCollection(true);
            } else if (tabId === 'notification') {
                authPrompt.classList.add('hidden');
                loadNotifications();
            } else {
                const isLoggedIn = await api.isLoggedIn();
                if (!isLoggedIn) authPrompt.classList.remove('hidden');
            }
        };
    });

    notificationBell.onclick = () => {
        notificationTabBtn.classList.remove('hidden');
        notificationTabBtn.click();
    };

    async function checkAuthState() {
        const username = await api.getUsername();
        const isLoggedIn = await api.isLoggedIn();
        if (isLoggedIn && username) {
            userProfile.classList.remove('hidden');
            authPrompt.classList.add('hidden');
            userEmailEl.textContent = username;
        } else {
            userProfile.classList.add('hidden');
            const activeTab = document.querySelector('.tab-btn.active').dataset.tab;
            if (activeTab === 'settings') {
                authPrompt.classList.remove('hidden');
            }
            userEmailEl.textContent = '';
        }
    }

    async function showMainView() {
        authView.classList.add('hidden');
        mainView.classList.remove('hidden');
        initMainControls();
    }

    async function initMainControls() {
        try {
            const params = new URLSearchParams(window.location.search);
            let urlStr = params.get('url');
            let hostname = params.get('hostname');

            if (!urlStr || !hostname) {
                const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
                const tab = tabs[0];
                if (tab && tab.url) {
                    urlStr = tab.url;
                    hostname = new URL(tab.url).hostname;
                }
            }

            if (!urlStr) return;

            const baseDomain = getBaseDomain(hostname);
            currentDomainEl.textContent = baseDomain;

            chrome.storage.local.get(['includedDomains', 'translateEnabled'], (result) => {
                const includedDomains = result.includedDomains || [];
                const isIncluded = checkInclusion(baseDomain, includedDomains);

                translateToggle.checked = result.translateEnabled !== false;
                includeToggle.checked = isIncluded;

                updateStatus(translateToggle.checked, isIncluded);

                translateToggle.onchange = () => {
                    chrome.storage.local.set({ translateEnabled: translateToggle.checked }, () => {
                        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
                            if (tabs[0]) {
                                chrome.tabs.sendMessage(tabs[0].id, {
                                    action: 'toggleTranslation',
                                    enabled: translateToggle.checked
                                });
                            }
                        });
                    });
                    updateStatus(translateToggle.checked, includeToggle.checked);
                };


                includeToggle.onchange = () => {
                    chrome.storage.local.get(['includedDomains'], (res) => {
                        let list = res.includedDomains || [];
                        if (includeToggle.checked) {
                            if (!list.includes(baseDomain)) list.push(baseDomain);
                        } else {
                            list = list.filter(d => d !== baseDomain);
                        }
                        chrome.storage.local.set({ includedDomains: list }, () => {
                            // Notify content script
                            chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
                                if (tabs[0]) {
                                    chrome.tabs.sendMessage(tabs[0].id, {
                                        action: 'updateInclusion',
                                        isIncluded: includeToggle.checked
                                    });
                                }
                            });
                        });
                        updateStatus(translateToggle.checked, includeToggle.checked);
                    });
                };
            });
        } catch (e) {
            console.error('TransEn: initMainControls error:', e);
        }
    }

    async function loadCollection(reset = false) {
        if (isLoading) return;

        if (reset) {
            currentPage = 1;
            hasMore = true;
            collectionList.innerHTML = '';
        }

        if (!hasMore) return;

        if (!(await api.isLoggedIn())) {
            collectionList.innerHTML = `
                <div class="empty-msg">
                    <p>请先登录以查看收藏</p>
                    <button class="btn-text" id="loginFromCollection">立即登录</button>
                </div>
            `;
            document.getElementById('loginFromCollection').onclick = () => {
                mainView.classList.add('hidden');
                authView.classList.remove('hidden');
            };
            return;
        }

        isLoading = true;
        if (reset) {
            collectionList.innerHTML = '<p class="empty-msg">加载中...</p>';
        }

        try {
            const response = await api.getWords(currentPage, limit);
            const items = response.data || [];
            const total = response.total || 0;

            if (reset) collectionList.innerHTML = '';

            if (items.length === 0 && reset) {
                collectionList.innerHTML = '<p class="empty-msg">暂无收藏内容</p>';
                isLoading = false;
                hasMore = false;
                return;
            }

            const html = items.map(item => {
                let defsHtml = '';
                if (item.definition) {
                    try {
                        const defs = JSON.parse(item.definition);
                        if (Array.isArray(defs) && defs.length > 0) {
                            defsHtml = '<div class="coll-defs">' + defs.map(d => `
                                <div class="coll-def-item">
                                    <span class="coll-def-pos">${d.pos}</span>
                                    <span class="coll-def-text">${d.text}</span>
                                </div>
                            `).join('') + '</div>';
                        }
                    } catch (e) { }
                }
                if (!defsHtml) {
                    defsHtml = `<div class="coll-trans">${item.translation}</div>`;
                }

                return `
                <div class="collection-item" data-id="${item.ID || item.id}">
                    <div class="coll-header">
                        <div class="coll-original">${item.original}</div>
                        <span class="coll-delete" data-id="${item.ID || item.id}" title="取消收藏">🗑️</span>
                    </div>
                    <div class="coll-pron-row">
                        <div class="pron-group">
                            ${item.audio_us_url ? `<span class="coll-audio" data-url="${item.audio_us_url}" title="美式发音">🔊US</span>` : ''}
                            ${item.pron_us ? `<span class="pron-text">/${item.pron_us}/</span>` : ''}
                        </div>
                        <div class="pron-group">
                            ${item.audio_uk_url ? `<span class="coll-audio" data-url="${item.audio_uk_url}" title="英式发音">🔊UK</span>` : ''}
                            ${item.pron_uk ? `<span class="pron-text">/${item.pron_uk}/</span>` : ''}
                        </div>
                    </div>
                    ${defsHtml}
                </div>
            `}).join('');

            collectionList.insertAdjacentHTML('beforeend', html);
            currentPage++;
            const currentCount = collectionList.querySelectorAll('.collection-item').length;
            hasMore = currentCount < total;

        } catch (err) {
            console.error(err);
            if (reset) collectionList.innerHTML = '<p class="empty-msg">加载失败</p>';
        } finally {
            isLoading = false;
        }
    }

    // Event Delegation for Collection List
    collectionList.onclick = async (e) => {
        const audioBtn = e.target.closest('.coll-audio');
        if (audioBtn) {
            e.stopPropagation();
            const url = audioBtn.dataset.url;
            if (url) {
                const audio = new Audio(url);
                audio.play().catch(err => console.log('Audio play failed:', err));
            }
            return;
        }

        const deleteBtn = e.target.closest('.coll-delete');
        if (deleteBtn) {
            e.stopPropagation();
            const id = deleteBtn.dataset.id;
            if (confirm('确定要取消收藏这个单词吗？')) {
                try {
                    await api.deleteWord(id);
                    deleteBtn.closest('.collection-item').remove();
                    if (collectionList.querySelectorAll('.collection-item').length === 0) {
                        collectionList.innerHTML = '<p class="empty-msg">暂无收藏内容</p>';
                    }
                } catch (err) {
                    console.error('Delete failed:', err);
                    alert('删除失败，请重试');
                }
            }
            return;
        }
    };

    async function checkNotifications() {
        try {
            const response = await api.getNotifications();
            const notifications = response.data || [];
            if (notifications.length === 0) {
                notificationBell.classList.add('read');
                notificationBell.classList.remove('unread');
                notificationBadge.classList.add('hidden');
                return;
            }

            chrome.storage.local.get(['lastSeenNotificationId'], (result) => {
                const lastId = result.lastSeenNotificationId || 0;
                const hasNew = notifications.some(n => (n.ID || n.id) > lastId);
                if (hasNew) {
                    notificationBadge.classList.remove('hidden');
                    notificationBell.classList.add('unread');
                    notificationBell.classList.remove('read');
                } else {
                    notificationBadge.classList.add('hidden');
                    notificationBell.classList.add('read');
                    notificationBell.classList.remove('unread');
                }
            });
        } catch (e) {
            console.error('TransEn: checkNotifications error:', e);
        }
    }

    async function loadNotifications() {
        notificationList.innerHTML = '<p class="empty-msg">加载中...</p>';
        try {
            const response = await api.getNotifications();
            const allNotifications = response.data || [];

            chrome.storage.local.get(['lastSeenNotificationId'], (result) => {
                const lastId = result.lastSeenNotificationId || 0;
                // Only show unread notifications
                const unreadNotifications = allNotifications.filter(n => (n.ID || n.id) > lastId);

                if (unreadNotifications.length === 0) {
                    notificationList.innerHTML = '<p class="empty-msg">暂无新通知</p>';
                    return;
                }

                const html = unreadNotifications.map(n => `
                    <div class="notification-item">
                        <h3>${n.title}</h3>
                        <p>${n.content}</p>
                        <span class="notification-time">${new Date(n.CreatedAt || n.created_at).toLocaleString()}</span>
                    </div>
                `).join('');

                notificationList.innerHTML = html;

                // Mark as read
                const maxId = Math.max(...allNotifications.map(n => n.ID || n.id));
                chrome.storage.local.set({ lastSeenNotificationId: maxId });
                notificationBadge.classList.add('hidden');
                notificationBell.classList.add('read');
                notificationBell.classList.remove('unread');
            });

        } catch (err) {
            notificationList.innerHTML = '<p class="empty-msg">加载失败</p>';
        }
    }

    function updateStatus(enabled, included) {
        if (!enabled) {
            statusMsg.textContent = '翻译已关闭';
            statusBar.style.background = 'rgba(148, 163, 184, 0.1)';
            statusBar.style.borderColor = 'rgba(148, 163, 184, 0.2)';
            statusMsg.style.color = '#94a3b8';
        } else if (!included) {
            statusMsg.textContent = '当前网站未开启翻译';
            statusBar.style.background = 'rgba(244, 63, 94, 0.1)';
            statusBar.style.borderColor = 'rgba(244, 63, 94, 0.2)';
            statusMsg.style.color = '#f43f5e';
        } else {
            statusMsg.textContent = '当前网站已开启翻译';
            statusBar.style.background = 'rgba(16, 185, 129, 0.1)';
            statusBar.style.borderColor = 'rgba(16, 185, 129, 0.2)';
            statusMsg.style.color = '#10b981';
        }
    }

    function getBaseDomain(hostname) {
        const parts = hostname.split('.');
        if (parts.length <= 2) return hostname;
        const lastTwo = parts.slice(-2).join('.');
        const commonSuffixes = ['com.cn', 'net.cn', 'org.cn', 'gov.cn', 'edu.cn', 'co.uk', 'org.uk', 'ac.cn'];
        if (commonSuffixes.includes(lastTwo) && parts.length >= 3) {
            return parts.slice(-3).join('.');
        }
        return parts.slice(-2).join('.');
    }

    function checkInclusion(domain, list) {
        return list.some(d => domain === d || domain.endsWith('.' + d));
    }
});
