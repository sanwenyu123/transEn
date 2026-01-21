// Global state
let translateEnabled = false;
let bilingualMode = false;
let isIncluded = false;
let currentDomain = window.location.hostname;
let observer = null;
let processingNodes = new Set();
let periodicTimer = null;

console.log('TransEn: Content script loaded for', currentDomain);

// Initialize
chrome.storage.local.get(['translateEnabled', 'bilingualEnabled', 'disabledDomains'], (result) => {
    translateEnabled = result.translateEnabled !== false;
    bilingualMode = result.bilingualEnabled === true;
    const disabledDomains = result.disabledDomains || [];

    isIncluded = !checkInclusion(currentDomain, disabledDomains);

    console.log('TransEn: Initial state:', { translateEnabled, bilingualMode, isIncluded, currentDomain });

    if (translateEnabled && isIncluded) {
        startTranslation();
        setupObserver();
        startPeriodicCheck();
        // Only inject UI if enabled and included
        createFloatingButton();
    }
});

function checkInclusion(domain, list) {
    return list.some(d => domain === d || domain.endsWith('.' + d));
}

// Listen for messages from popup or background
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    console.log('TransEn: Received message:', request.action);
    if (request.action === 'toggleTranslation') {
        translateEnabled = request.enabled;
        bilingualMode = request.bilingual;
        if (translateEnabled && isIncluded) {
            startTranslation();
            setupObserver();
            startPeriodicCheck();
            createFloatingButton();
        } else {
            stopTranslation();
            if (observer) observer.disconnect();
            if (periodicTimer) clearInterval(periodicTimer);
            hideFloatingButton();
        }
    } else if (request.action === 'updateBilingualMode') {
        bilingualMode = request.bilingual;
        const originals = document.querySelectorAll('.transen-original');
        originals.forEach(el => {
            el.style.display = bilingualMode ? 'inline' : 'none';
        });
    } else if (request.action === 'updateInclusion') {
        isIncluded = request.isIncluded;
        if (translateEnabled && isIncluded) {
            startTranslation();
            setupObserver();
            startPeriodicCheck();
            createFloatingButton();
        } else {
            stopTranslation();
            if (observer) observer.disconnect();
            if (periodicTimer) clearInterval(periodicTimer);
            hideFloatingButton();
        }
    }
});

function setupObserver() {
    if (observer) observer.disconnect();

    let timeout;
    observer = new MutationObserver((mutations) => {
        if (!translateEnabled || !isIncluded) return;

        clearTimeout(timeout);
        timeout = setTimeout(() => {
            const nodesToTranslate = [];
            mutations.forEach(mutation => {
                if (mutation.type === 'childList') {
                    mutation.addedNodes.forEach(node => {
                        if (node.nodeType === Node.ELEMENT_NODE) {
                            getTextNodes(node).forEach(n => nodesToTranslate.push(n));
                        } else if (node.nodeType === Node.TEXT_NODE) {
                            if (shouldTranslate(node)) nodesToTranslate.push(node);
                        }
                    });
                } else if (mutation.type === 'characterData') {
                    const node = mutation.target;
                    if (shouldTranslate(node)) nodesToTranslate.push(node);
                }
            });

            if (nodesToTranslate.length > 0) {
                translateNodes(nodesToTranslate);
            }
        }, 300);
    });

    observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true
    });
    console.log('TransEn: MutationObserver active');
}

function startPeriodicCheck() {
    if (periodicTimer) clearInterval(periodicTimer);
    periodicTimer = setInterval(() => {
        if (translateEnabled && isIncluded) {
            const nodes = getTextNodes(document.body);
            if (nodes.length > 0) {
                translateNodes(nodes);
            }
        }
    }, 5000); // Increased to 5s
}

async function startTranslation() {
    const textNodes = getTextNodes(document.body);
    if (textNodes.length > 0) {
        translateNodes(textNodes);
    }
}

async function translateNodes(nodes) {
    const validNodes = nodes.filter(node => {
        if (!node.isConnected) return false;
        if (processingNodes.has(node)) return false;
        return shouldTranslate(node);
    });

    if (validNodes.length === 0) {
        return;
    }

    validNodes.forEach(node => processingNodes.add(node));

    const batches = createBatches(validNodes, 100);
    const chunkSize = 10;

    for (let i = 0; i < batches.length; i += chunkSize) {
        if (!translateEnabled || !isIncluded) break;

        const currentChunks = batches.slice(i, i + chunkSize);

        for (const batch of currentChunks) {
            if (!translateEnabled || !isIncluded) break;

            const texts = batch.map(node => node.textContent.trim());
            try {
                const response = await chrome.runtime.sendMessage({ action: 'translateBatch', texts });
                if (response && response.translations) {
                    applyTranslations(batch, response.translations);
                }
            } catch (error) {
                // Silent error in production
            } finally {
                batch.forEach(node => processingNodes.delete(node));
            }

            await new Promise(resolve => setTimeout(resolve, 50));
        }
    }
}

function stopTranslation() {
    console.log('TransEn: Reverting translations');
    const wrappers = document.querySelectorAll('.transen-wrapper');
    wrappers.forEach(wrapper => {
        const original = wrapper.querySelector('.transen-original');
        if (original) {
            wrapper.replaceWith(original.textContent);
        }
    });
    processingNodes.clear();
}

function shouldTranslate(node) {
    const text = node.textContent.trim();
    if (text.length < 1) return false;

    // Skip if it's purely numbers, spaces, or basic punctuation (avoiding \W which includes Chinese)
    if (/^[0-9\s\.,!?;:"'()\[\]{}\-+=<>\\/|@#$%^&*~`]+$/.test(text)) return false;

    let parent = node.parentElement;
    while (parent) {
        if (parent.classList.contains('transen-wrapper') ||
            parent.classList.contains('transen-translation') ||
            parent.id === 'transen-lookup-popup' ||
            parent.tagName === 'NOSCRIPT' ||
            parent.tagName === 'SCRIPT' ||
            parent.tagName === 'STYLE') return false;
        parent = parent.parentElement;
    }

    // Detect Chinese characters or common Chinese punctuation
    const hasChinese = /[\u4e00-\u9fa5\u3000-\u303f\uff00-\uffef]/.test(text);
    return hasChinese;
}

function getTextNodes(root) {
    const nodes = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode: (node) => {
            const parent = node.parentElement;
            if (!parent) return NodeFilter.FILTER_REJECT;

            const tag = parent.tagName;
            const skipTags = ['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'CODE', 'PRE'];
            if (skipTags.includes(tag)) return NodeFilter.FILTER_REJECT;

            if (shouldTranslate(node)) {
                return NodeFilter.FILTER_ACCEPT;
            }
            return NodeFilter.FILTER_REJECT;
        }
    });

    while (walker.nextNode()) nodes.push(walker.currentNode);
    return nodes;
}

function createBatches(nodes, size = 10) {
    const batches = [];
    for (let i = 0; i < nodes.length; i += size) {
        batches.push(nodes.slice(i, i + size));
    }
    return batches;
}

function applyTranslations(nodes, translations) {
    nodes.forEach((node, i) => {
        if (translations[i] && translations[i] !== node.textContent.trim()) {
            const wrapper = document.createElement('span');
            wrapper.className = 'transen-wrapper';

            const original = document.createElement('span');
            original.className = 'transen-original';
            original.textContent = node.textContent;

            const translation = document.createElement('span');
            translation.className = 'transen-translation';
            translation.textContent = translations[i];

            wrapper.appendChild(original);
            if (bilingualMode) {
                wrapper.appendChild(translation);
            } else {
                original.style.display = 'none';
                wrapper.appendChild(translation);
            }

            if (node.isConnected) {
                node.replaceWith(wrapper);
            }
        }
    });
}

// Lookup logic
let lookupIcon = null;
let lookupPopup = null;

document.addEventListener('mouseup', (e) => {
    if (!translateEnabled || !isIncluded) return;
    const selection = window.getSelection().toString().trim();
    if (selection && selection.length > 0 && selection.length < 500) {
        showLookupIcon(e.pageX, e.pageY, selection);
    } else {
        hideLookupIcon();
    }
});

function showLookupIcon(x, y, text) {
    if (!lookupIcon) {
        lookupIcon = document.createElement('div');
        lookupIcon.id = 'transen-lookup-icon';
        lookupIcon.innerHTML = '<span>🌍</span>';
        document.body.appendChild(lookupIcon);
    }
    lookupIcon.style.left = `${x + 10}px`;
    lookupIcon.style.top = `${y + 10}px`;
    lookupIcon.style.display = 'flex';

    lookupIcon.onclick = (e) => {
        e.stopPropagation();
        performLookup(text, x, y);
        hideLookupIcon();
    };
}

function hideLookupIcon() {
    if (lookupIcon) lookupIcon.style.display = 'none';
}

async function performLookup(text, x, y) {
    showLoadingPopup(x, y, text);

    try {
        const port = chrome.runtime.connect({ name: 'stream_lookup' });
        port.postMessage({ text });

        port.onMessage.addListener((msg) => {
            if (msg.type === 'update' || msg.type === 'done') {
                showResultPopup(x, y, msg.data);
            }
        });

        // Auto-disconnect after 10s to prevent leaks if background hangs
        setTimeout(() => port.disconnect(), 10000);

    } catch (error) {
        showErrorPopup(x, y, '查询失败');
    }
}

function showLoadingPopup(x, y, text) {
    ensurePopup();
    lookupPopup.innerHTML = `<div class="transen-loading">正在查询 "${text}"...</div>`;
    positionPopup(x, y);
}

function showResultPopup(x, y, data) {
    ensurePopup();

    const formatPron = (p) => {
        if (!p) return '';
        p = p.trim().replace(/^\/+|\/+$/g, '');
        return `/${p}/`;
    };

    let pronHtml = '';
    if (data.pronUs || data.pronUk || data.audioUsUrl || data.audioUkUrl) {
        pronHtml = `
            <div class="transen-pron-container">
                <div class="transen-pron-item">
                    <span class="transen-pron-label">US</span>
                    <span class="transen-pron-text">${formatPron(data.pronUs)}</span>
                    <span class="transen-audio-btn" data-url="${data.audioUsUrl}">🔊</span>
                </div>
                <div class="transen-pron-item">
                    <span class="transen-pron-label">UK</span>
                    <span class="transen-pron-text">${formatPron(data.pronUk)}</span>
                    <span class="transen-audio-btn" data-url="${data.audioUkUrl}">🔊</span>
                </div>
            </div>
        `;
    }

    let defsHtml = '';
    if (data.definitions && data.definitions.length > 0) {
        const posMap = {
            '动词': 'v.',
            '名词': 'n.',
            '形容词': 'adj.',
            '副词': 'adv.',
            '代词': 'pron.',
            '介词': 'prep.',
            '连词': 'conj.',
            '感叹词': 'int.',
            '及物动词': 'vt.',
            '不及物动词': 'vi.'
        };

        defsHtml = `
            <div class="transen-popup-defs">
                ${data.definitions.map(def => {
            const pos = posMap[def.pos] || def.pos;
            return `
                        <div class="transen-def-item">
                            <span class="transen-def-pos">${pos}</span>
                            <span class="transen-def-text">${def.text}</span>
                        </div>
                    `;
        }).join('')}
            </div>
        `;
    }

    lookupPopup.innerHTML = `
        <div class="transen-popup-header">
            <div class="transen-popup-word">${data.original}</div>
            <div class="transen-popup-actions">
                <div class="transen-popup-btn" id="transen-btn-list" title="查看收藏列表">📑</div>
                <div class="transen-popup-collect" title="收藏单词" style="cursor: pointer; display: flex; align-items: center;">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
                    </svg>
                </div>
                <div class="transen-popup-close" style="cursor: pointer; margin-left: 8px;">✕</div>
            </div>
        </div>
        <div class="transen-popup-trans">${data.translation}</div>
        ${pronHtml}
        ${defsHtml}
    `;

    // Bind Collection List Button
    const listBtn = lookupPopup.querySelector('#transen-btn-list');
    if (listBtn) {
        listBtn.onclick = (e) => {
            e.stopPropagation();
            // Ensure floating panel is open
            if (!floatingPanel || floatingPanel.style.display === 'none') {
                if (!floatingBtn) createFloatingButton();
                toggleFloatingPanel();
            }
            // Send message to popup with a small delay to ensure it's loaded
            setTimeout(() => {
                chrome.runtime.sendMessage({ action: 'openCollection' });
            }, 300);
        };
    }

    const collectBtn = lookupPopup.querySelector('.transen-popup-collect');
    const starSvg = collectBtn.querySelector('svg');
    let isCollected = false;
    let currentWordId = null;

    // Helper to update star appearance
    const updateStar = (collected) => {
        if (collected) {
            collectBtn.style.color = '#fbbf24'; // Yellow
            starSvg.style.fill = '#fbbf24';     // Fill yellow
            collectBtn.title = '取消收藏';
        } else {
            collectBtn.style.color = '#9ca3af'; // Gray
            starSvg.style.fill = 'none';        // No fill (outline only)
            collectBtn.title = '收藏单词';
        }
    };

    // Cache helpers
    const getCachedCollectionStatus = (word) => {
        try {
            const key = `collection_status_${word.toLowerCase()}`;
            const cached = localStorage.getItem(key);
            if (cached) {
                const data = JSON.parse(cached);
                const now = Date.now();
                if (now - data.timestamp < 24 * 60 * 60 * 1000) { // 1 day
                    return data;
                }
                localStorage.removeItem(key);
            }
        } catch (e) {
            console.error('Cache read error:', e);
        }
        return null;
    };

    const setCachedCollectionStatus = (word, isCollected, wordId) => {
        try {
            const key = `collection_status_${word.toLowerCase()}`;
            const data = {
                isCollected,
                wordId,
                timestamp: Date.now()
            };
            localStorage.setItem(key, JSON.stringify(data));
        } catch (e) {
            console.error('Cache write error:', e);
        }
    };

    // Initialize as gray (uncollected)
    updateStar(false);

    // Check cache first
    const cachedStatus = getCachedCollectionStatus(data.original);
    if (cachedStatus) {
        isCollected = cachedStatus.isCollected;
        currentWordId = cachedStatus.wordId;
        updateStar(isCollected);
    } else {
        // Check from backend if not in cache
        chrome.runtime.sendMessage({
            action: 'checkCollection',
            original: data.original
        }, (response) => {
            if (response && response.success && response.data.exists) {
                isCollected = true;
                currentWordId = response.data.word.ID;
                updateStar(true);
                setCachedCollectionStatus(data.original, true, currentWordId);
            } else {
                setCachedCollectionStatus(data.original, false, null);
            }
        });
    }

    collectBtn.onclick = async (e) => {
        e.stopPropagation();
        const screenX = e.screenX;
        const screenY = e.screenY;

        collectBtn.style.transform = 'scale(1.2)';
        setTimeout(() => collectBtn.style.transform = 'scale(1)', 200);

        if (!isCollected) {
            // Collect
            chrome.runtime.sendMessage({
                action: 'saveCollection',
                original: data.original,
                translation: data.translation,
                pron_us: data.pronUs || '',
                pron_uk: data.pronUk || '',
                audio_us_url: data.audioUsUrl || '',
                audio_uk_url: data.audioUkUrl || '',
                definition: JSON.stringify(data.definitions || []),
                url: window.location.href
            }, (response) => {
                if (response.success) {
                    isCollected = true;
                    currentWordId = response.data.word.ID;
                    updateStar(true);
                    setCachedCollectionStatus(data.original, true, currentWordId);
                    showToast(lookupPopup, '收藏成功');
                } else {
                    handleAuthError(response, screenX, screenY);
                }
            });
        } else {
            // Uncollect
            if (currentWordId) {
                chrome.runtime.sendMessage({
                    action: 'removeCollection',
                    id: currentWordId
                }, (response) => {
                    if (response.success) {
                        isCollected = false;
                        currentWordId = null;
                        updateStar(false);
                        setCachedCollectionStatus(data.original, false, null);
                        showToast(lookupPopup, '取消收藏');
                    } else {
                        handleAuthError(response, screenX, screenY);
                    }
                });
            }
        }
    };

    function handleAuthError(response, x, y) {
        if (response.error && (response.error.includes('Authorization') || response.error.includes('token'))) {
            chrome.runtime.sendMessage({
                action: 'openLogin',
                x: x,
                y: y
            });
        } else {
            alert('操作失败: ' + (response.error || '未知错误'));
        }
    }

    function showToast(parent, msg) {
        let toast = parent.querySelector('.transen-toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.className = 'transen-toast';
            toast.style.cssText = `
                position: absolute;
                bottom: 10px;
                left: 50%;
                transform: translateX(-50%);
                background: rgba(0,0,0,0.8);
                color: white;
                padding: 4px 8px;
                border-radius: 4px;
                font-size: 12px;
                opacity: 0;
                transition: opacity 0.3s;
                pointer-events: none;
            `;
            parent.appendChild(toast);
        }
        toast.textContent = msg;
        toast.style.opacity = '1';
        setTimeout(() => toast.style.opacity = '0', 1500);
    }

    lookupPopup.querySelector('.transen-popup-close').onclick = () => lookupPopup.style.display = 'none';

    lookupPopup.querySelectorAll('.transen-audio-btn').forEach(btn => {
        btn.onclick = async () => {
            const url = btn.dataset.url;
            btn.style.opacity = '0.5';
            try {
                const response = await chrome.runtime.sendMessage({ action: 'getAudio', url });
                if (response.dataUrl) {
                    const audio = new Audio(response.dataUrl);
                    audio.play();
                }
            } catch (e) {
                console.error('Audio play failed:', e);
            } finally {
                btn.style.opacity = '1';
            }
        };
    });

    positionPopup(x, y);
}


function ensurePopup() {
    if (!lookupPopup) {
        lookupPopup = document.createElement('div');
        lookupPopup.id = 'transen-lookup-popup';
        document.body.appendChild(lookupPopup);
    }
    lookupPopup.style.display = 'block';
}

function positionPopup(x, y) {
    const rect = lookupPopup.getBoundingClientRect();
    let left = x + 10;
    let top = y + 10;

    if (left + rect.width > window.innerWidth) left = window.innerWidth - rect.width - 20;
    if (top + rect.height > window.innerHeight) top = y - rect.height - 10;

    lookupPopup.style.left = `${left}px`;
    lookupPopup.style.top = `${top}px`;
}

// ==================== Floating Button ====================
let floatingBtn = null;
let floatingPanel = null;
let isDragging = false;
let dragOffsetX = 0;
let dragOffsetY = 0;

function createFloatingButton() {
    if (floatingBtn) return;

    floatingBtn = document.createElement('div');
    floatingBtn.id = 'transen-floating-btn';
    floatingBtn.innerHTML = `
        <svg viewBox="0 0 24 24" width="24" height="24" fill="white">
            <path d="M12.87 15.07l-2.54-2.51.03-.03c1.74-1.94 2.98-4.17 3.71-6.53H17V4h-7V2H8v2H1v2h11.17C11.5 7.92 10.44 9.75 9 11.35 8.07 10.32 7.3 9.19 6.69 8h-2c.73 1.63 1.73 3.17 2.98 4.56l-5.09 5.02L4 19l5-5 3.11 3.11.76-2.04zM18.5 10h-2L12 22h2l1.12-3h4.75L21 22h2l-4.5-12zm-2.62 7l1.62-4.33L19.12 17h-3.24z"/>
        </svg>
    `;
    document.body.appendChild(floatingBtn);

    // Load saved position
    chrome.storage.local.get(['floatingBtnPos'], (result) => {
        if (result.floatingBtnPos) {
            floatingBtn.style.left = result.floatingBtnPos.left;
            floatingBtn.style.top = result.floatingBtnPos.top;
            floatingBtn.style.right = 'auto';
            floatingBtn.style.bottom = 'auto';
        }
    });

    // Drag functionality
    floatingBtn.addEventListener('mousedown', (e) => {
        isDragging = true;
        const rect = floatingBtn.getBoundingClientRect();
        dragOffsetX = e.clientX - rect.left;
        dragOffsetY = e.clientY - rect.top;
        floatingBtn.style.cursor = 'grabbing';
        e.preventDefault();
    });

    document.addEventListener('mousemove', (e) => {
        if (!isDragging) return;
        let newLeft = e.clientX - dragOffsetX;
        let newTop = e.clientY - dragOffsetY;

        // Keep within viewport
        newLeft = Math.max(0, Math.min(newLeft, window.innerWidth - 48));
        newTop = Math.max(0, Math.min(newTop, window.innerHeight - 48));

        floatingBtn.style.left = newLeft + 'px';
        floatingBtn.style.top = newTop + 'px';
        floatingBtn.style.right = 'auto';
        floatingBtn.style.bottom = 'auto';
    });

    document.addEventListener('mouseup', (e) => {
        if (isDragging) {
            isDragging = false;
            floatingBtn.style.cursor = 'pointer';
            // Save position globally
            chrome.storage.local.set({
                floatingBtnPos: {
                    left: floatingBtn.style.left,
                    top: floatingBtn.style.top
                }
            });
        }
    });

    // Click to toggle panel
    floatingBtn.addEventListener('click', (e) => {
        if (isDragging) return;
        toggleFloatingPanel();
    });
}

function hideFloatingButton() {
    if (floatingBtn) {
        floatingBtn.style.display = 'none';
    }
    if (floatingPanel) {
        floatingPanel.style.display = 'none';
    }
}

function toggleFloatingPanel() {
    if (floatingPanel) {
        if (floatingPanel.style.display !== 'none') {
            floatingPanel.style.display = 'none';
        } else {
            floatingPanel.style.display = 'block';
            // Check mode and position
            if (floatingPanel.classList.contains('transen-sidebar')) {
                // Sidebar mode: no positioning needed
            } else {
                positionPanel();
            }
        }
        return;
    }

    floatingPanel = document.createElement('div');
    floatingPanel.id = 'transen-floating-panel';

    // Default to sidebar mode as requested
    floatingPanel.classList.add('transen-sidebar');

    document.body.appendChild(floatingPanel);

    // Load popup content via iframe
    const currentUrl = encodeURIComponent(window.location.href);
    const currentHostname = encodeURIComponent(window.location.hostname);
    floatingPanel.innerHTML = `
        <div class="transen-panel-header">
            <span>TransEn</span>
            <span class="transen-panel-close">✕</span>
        </div>
        <iframe src="${chrome.runtime.getURL('popup.html')}?url=${currentUrl}&hostname=${currentHostname}" frameborder="0"></iframe>
    `;

    floatingPanel.querySelector('.transen-panel-close').onclick = () => {
        floatingPanel.style.display = 'none';
    };

    // No positioning needed for sidebar mode
    floatingPanel.style.display = 'block';
}

function positionPanel() {
    if (!floatingPanel || !floatingBtn || floatingPanel.classList.contains('transen-sidebar')) return;

    const btnRect = floatingBtn.getBoundingClientRect();
    const panelWidth = 360; // From CSS
    const panelHeight = 500; // From CSS

    // Default to left of button
    let left = btnRect.left - panelWidth - 10;
    let top = btnRect.top;

    // If not enough space on left, put on right
    if (left < 10) {
        left = btnRect.right + 10;
    }

    // Adjust vertical to fit
    if (top + panelHeight > window.innerHeight) {
        top = window.innerHeight - panelHeight - 10;
    }
    if (top < 10) top = 10;

    floatingPanel.style.left = left + 'px';
    floatingPanel.style.top = top + 'px';
}

// Initialize floating button when DOM is ready
// Removed automatic initialization to prevent injection on disabled sites
/*
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', createFloatingButton);
} else {
    createFloatingButton();
}
*/

// Close panel when clicking outside
document.addEventListener('click', (e) => {
    if (floatingPanel && floatingPanel.style.display !== 'none') {
        // Don't close if clicking inside panel or button
        if (floatingPanel.contains(e.target) || floatingBtn.contains(e.target)) return;

        // If in sidebar mode, maybe we don't want to close on outside click?
        // Or maybe we do. Let's keep it for now but ensure it works.
        floatingPanel.style.display = 'none';
    }
});
