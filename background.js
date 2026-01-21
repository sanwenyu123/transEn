// Background script for TransEn
// Handles translation, dictionary lookups, and user collections

try {
    importScripts('config.js', 'api.js', 'cache.js');
} catch (e) {
    console.error('Failed to import dependencies:', e);
}

console.log('TransEn background script loaded');

// MD5 Implementation for Baidu API
function md5(string) {
    function md5_Cycle(x, k) {
        var a = x[0], b = x[1], c = x[2], d = x[3];
        a = ff(a, b, c, d, k[0], 7, -680876936);
        d = ff(d, a, b, c, k[1], 12, -389564586);
        c = ff(c, d, a, b, k[2], 17, 606105819);
        b = ff(b, c, d, a, k[3], 22, -1044525330);
        a = ff(a, b, c, d, k[4], 7, -176418897);
        d = ff(d, a, b, c, k[5], 12, 1200080426);
        c = ff(c, d, a, b, k[6], 17, -1473231341);
        b = ff(b, c, d, a, k[7], 22, -45705983);
        a = ff(a, b, c, d, k[8], 7, 1770035416);
        d = ff(d, a, b, c, k[9], 12, -1958414417);
        c = ff(c, d, a, b, k[10], 17, -42063);
        b = ff(b, c, d, a, k[11], 22, -1990404162);
        a = ff(a, b, c, d, k[12], 7, 1804603682);
        d = ff(d, a, b, c, k[13], 12, -40341101);
        c = ff(c, d, a, b, k[14], 17, -1502002290);
        b = ff(b, c, d, a, k[15], 22, 1236535329);
        a = gg(a, b, c, d, k[1], 5, -165796510);
        d = gg(d, a, b, c, k[6], 9, -1069501632);
        c = gg(c, d, a, b, k[11], 14, 643717713);
        b = gg(b, c, d, a, k[0], 20, -373897302);
        a = gg(a, b, c, d, k[5], 5, -701558691);
        d = gg(d, a, b, c, k[10], 9, 38016083);
        c = gg(c, d, a, b, k[15], 14, -660478335);
        b = gg(b, c, d, a, k[4], 20, -405537848);
        a = gg(a, b, c, d, k[9], 5, 568446438);
        d = gg(d, a, b, c, k[14], 9, -1019803690);
        c = gg(c, d, a, b, k[3], 14, -187363961);
        b = gg(b, c, d, a, k[8], 20, 1163531501);
        a = gg(a, b, c, d, k[13], 5, -1444681467);
        d = gg(d, a, b, c, k[2], 9, -51403784);
        c = gg(c, d, a, b, k[7], 14, 1735328473);
        b = gg(b, c, d, a, k[12], 20, -1926607734);
        a = hh(a, b, c, d, k[5], 4, -378558);
        d = hh(d, a, b, c, k[8], 11, -2022574463);
        c = hh(c, d, a, b, k[11], 16, 1839030562);
        b = hh(b, c, d, a, k[14], 23, -35309556);
        a = hh(a, b, c, d, k[1], 4, -1530992060);
        d = hh(d, a, b, c, k[4], 11, 1272893353);
        c = hh(c, d, a, b, k[7], 16, -155497632);
        b = hh(b, c, d, a, k[10], 23, -1094730640);
        a = hh(a, b, c, d, k[13], 4, 681279174);
        d = hh(d, a, b, c, k[0], 11, -358537222);
        c = hh(c, d, a, b, k[3], 16, -722521979);
        b = hh(b, c, d, a, k[6], 23, 76029189);
        a = hh(a, b, c, d, k[9], 4, -640364487);
        d = hh(d, a, b, c, k[12], 11, -421815835);
        c = hh(c, d, a, b, k[15], 16, 530742520);
        b = hh(b, c, d, a, k[2], 23, -995338651);
        a = ii(a, b, c, d, k[0], 6, -198630844);
        d = ii(d, a, b, c, k[7], 10, 1126891415);
        c = ii(c, d, a, b, k[14], 15, -1416354905);
        b = ii(b, c, d, a, k[5], 21, -57434055);
        a = ii(a, b, c, d, k[12], 6, 1700485571);
        d = ii(d, a, b, c, k[3], 10, -1894946606);
        c = ii(c, d, a, b, k[10], 15, -1051523);
        b = ii(b, c, d, a, k[1], 21, -2054922799);
        a = ii(a, b, c, d, k[8], 6, 1873313359);
        d = ii(d, a, b, c, k[15], 10, -30611744);
        c = ii(c, d, a, b, k[6], 15, -1560198380);
        b = ii(b, c, d, a, k[13], 21, 1309151649);
        a = ii(a, b, c, d, k[4], 6, -145523070);
        d = ii(d, a, b, c, k[11], 10, -1120210379);
        c = ii(c, d, a, b, k[2], 15, 718787280);
        b = ii(b, c, d, a, k[9], 21, -343485551);
        x[0] = add32(a, x[0]);
        x[1] = add32(b, x[1]);
        x[2] = add32(c, x[2]);
        x[3] = add32(d, x[3]);
    }
    function cmn(q, a, b, x, s, t) { a = add32(add32(a, q), add32(x, t)); return add32((a << s) | (a >>> (32 - s)), b); }
    function ff(a, b, c, d, x, s, t) { return cmn((b & c) | ((~b) & d), a, b, x, s, t); }
    function gg(a, b, c, d, x, s, t) { return cmn((b & d) | (c & (~d)), a, b, x, s, t); }
    function hh(a, b, c, d, x, s, t) { return cmn(b ^ c ^ d, a, b, x, s, t); }
    function ii(a, b, c, d, x, s, t) { return cmn(c ^ (b | (~d)), a, b, x, s, t); }
    function md5_1(s) {
        var txt = ''; var n = s.length, state = [1732584193, -271733879, -1732584194, 271733878], i;
        for (i = 64; i <= s.length; i += 64) { md5_Cycle(state, md5_Convert32(s.substring(i - 64, i))); }
        s = s.substring(i - 64); var tail = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
        for (i = 0; i < s.length; i++) tail[i >> 2] |= s.charCodeAt(i) << ((i % 4) << 3);
        tail[i >> 2] |= 0x80 << ((i % 4) << 3); if (i > 55) { md5_Cycle(state, tail); for (i = 0; i < 16; i++) tail[i] = 0; }
        tail[14] = n * 8; md5_Cycle(state, tail);
        for (i = 0; i < 4; i++) txt += md5_hex(state[i]);
        return txt;
    }
    function md5_Convert32(s) { var a = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], i; for (i = 0; i < 16; i++) a[i] = s.charCodeAt(i * 4) | s.charCodeAt(i * 4 + 1) << 8 | s.charCodeAt(i * 4 + 2) << 16 | s.charCodeAt(i * 4 + 3) << 24; return a; }
    var hex_chr = '0123456789abcdef'.split('');
    function md5_hex(v) { var str = '', i; for (i = 0; i < 4; i++) str += hex_chr[(v >> (i * 8 + 4)) & 0x0F] + hex_chr[(v >> (i * 8)) & 0x0F]; return str; }
    function add32(x, y) { var lsw = (x & 0xFFFF) + (y & 0xFFFF), msw = (x >> 16) + (y >> 16) + (lsw >> 16); return (msw << 16) | (lsw & 0xFFFF); }
    return md5_1(string);
}

// Baidu Translate API Helper
async function baiduTranslate(text, from = 'auto', to = 'zh') {
    if (!CONFIG.BAIDU_APP_ID || CONFIG.BAIDU_APP_ID === 'your-baidu-app-id') {
        throw new Error('Baidu API not configured');
    }

    const salt = Date.now();
    const sign = md5(CONFIG.BAIDU_APP_ID + text + salt + CONFIG.BAIDU_KEY);
    const url = `https://fanyi-api.baidu.com/api/trans/vip/translate?q=${encodeURIComponent(text)}&from=${from}&to=${to}&appid=${CONFIG.BAIDU_APP_ID}&salt=${salt}&sign=${sign}`;

    const response = await fetch(url);
    const data = await response.json();

    if (data.error_code) {
        throw new Error(`Baidu API Error: ${data.error_msg} (${data.error_code})`);
    }

    return data.trans_result.map(item => item.dst).join('\n');
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'translateBatch') {
        translateBatchParallel(request.texts)
            .then(translations => sendResponse({ translations }))
            .catch(error => {
                console.error('Batch translation failed:', error);
                sendResponse({ error: error.message });
            });
        return true;
    }

    if (request.action === 'lookupWord') {
        lookupWord(request.text)
            .then(data => sendResponse(data))
            .catch(error => sendResponse({ error: error.message }));
        return true;
    }

    if (request.action === 'getAudio') {
        getAudioDataUrl(request.url)
            .then(dataUrl => sendResponse({ dataUrl }))
            .catch(error => sendResponse({ error: error.message }));
        return true;
    }

    if (request.action === 'saveCollection') {
        api.addWord({
            original: request.original,
            translation: request.translation,
            pron_us: request.pron_us || '',
            pron_uk: request.pron_uk || '',
            audio_us_url: request.audio_us_url || '',
            audio_uk_url: request.audio_uk_url || '',
            definition: request.definition || '[]',
            source_url: request.url
        })
            .then((data) => sendResponse({ success: true, data: data }))
            .catch(error => sendResponse({ error: error.message }));
        return true;
    }

    if (request.action === 'removeCollection') {
        api.deleteWord(request.id)
            .then(() => sendResponse({ success: true }))
            .catch(error => sendResponse({ error: error.message }));
        return true;
    }

    if (request.action === 'checkCollection') {
        api.checkWord(request.original)
            .then((data) => sendResponse({ success: true, data: data }))
            .catch(error => sendResponse({ error: error.message }));
        return true;
    }

    if (request.action === 'openLogin') {
        const width = 380;
        const height = 600;
        // Default to center of screen if no coords provided
        let left = request.x ? Math.round(request.x - width / 2) : 100;
        let top = request.y ? Math.round(request.y - height / 2) : 100;

        chrome.windows.create({
            url: chrome.runtime.getURL('popup.html?view=login'),
            type: 'popup',
            width: width,
            height: height,
            left: left,
            top: top
        });
        return true;
    }
});

chrome.runtime.onConnect.addListener((port) => {
    if (port.name === 'stream_lookup') {
        port.onMessage.addListener(async (msg) => {
            const text = msg.text;

            // Check cache first
            const cached = await cacheManager.getCache('translation', text);
            if (cached) {
                console.log('Using cached translation for:', text);
                port.postMessage({ type: 'done', data: cached });
                return;
            }

            let result = {
                original: text,
                translation: '',
                pronUs: '',
                pronUk: '',
                definitions: [],
                audioUsUrl: `https://translate.google.com/translate_tts?ie=UTF-8&tl=en-US&client=tw-ob&q=${encodeURIComponent(text)}`,
                audioUkUrl: `https://translate.google.com/translate_tts?ie=UTF-8&tl=en-GB&client=tw-ob&q=${encodeURIComponent(text)}`
            };

            // Call backend API
            try {
                const data = await api.lookupWord(text);
                result = { ...result, ...data };

                // Send update
                port.postMessage({ type: 'update', data: result });

                // Cache the result
                await cacheManager.setCache('translation', text, result);
            } catch (error) {
                console.error('Backend lookup failed:', error);
                // Fallback to Google if backend fails
                try {
                    const gUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=zh-CN&dt=t&dt=bd&dt=rm&dt=md&q=${encodeURIComponent(text)}`;
                    const gRes = await fetch(gUrl);
                    if (gRes.ok) {
                        const gData = await gRes.json();
                        const gParsed = parseGoogleLookup(text, gData);
                        result.translation = gParsed.translation;
                        result.definitions = gParsed.definitions;
                        if (gParsed.pronunciation) {
                            result.pronUs = result.pronUk = gParsed.pronunciation;
                        }
                    }
                } catch (e) {
                    console.error('Google fallback failed:', e);
                }
            }

            // Final cleanup
            const clean = (p) => (p && typeof p === 'string') ? p.trim().replace(/^\/+|\/+$/g, '') : '';
            result.pronUs = clean(result.pronUs);
            result.pronUk = clean(result.pronUk);
            port.postMessage({ type: 'done', data: result });
        });
    }
});

async function translateBatchParallel(texts) {
    try {
        const promises = texts.map(text => translateSingleGoogle(text));
        return Promise.all(promises);
    } catch (error) {
        return texts;
    }
}

async function translateSingleGoogle(text) {
    try {
        // Check cache first
        const cached = await cacheManager.getCache('translation', text);
        if (cached && typeof cached === 'string') return cached;
        if (cached && cached.translation) return cached.translation;

        const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=en&dt=t&q=${encodeURIComponent(text)}`;
        const response = await fetch(url);
        if (!response.ok) return text;

        const data = await response.json();
        if (data && data[0]) {
            const translated = data[0].map(item => item[0]).filter(t => t).join('');
            // Save to cache
            if (translated && translated !== text) {
                await cacheManager.setCache('translation', text, translated);
            }
            return translated;
        }
        return text;
    } catch (error) {
        return text;
    }
}

async function lookupWord(text) {
    const isSingleWord = text.trim().split(/\s+/).length === 1;
    let result = {
        original: text,
        translation: '',
        pronUs: '',
        pronUk: '',
        definitions: [],
        audioUsUrl: `https://translate.google.com/translate_tts?ie=UTF-8&tl=en-US&client=tw-ob&q=${encodeURIComponent(text)}`,
        audioUkUrl: `https://translate.google.com/translate_tts?ie=UTF-8&tl=en-GB&client=tw-ob&q=${encodeURIComponent(text)}`
    };

    // 1. Get translation and definitions from Baidu (Primary Source)
    try {
        const salt = Date.now();
        const sign = md5(CONFIG.BAIDU_APP_ID + text + salt + CONFIG.BAIDU_KEY);
        const url = `https://fanyi-api.baidu.com/api/trans/vip/translate?q=${encodeURIComponent(text)}&from=auto&to=zh&appid=${CONFIG.BAIDU_APP_ID}&salt=${salt}&sign=${sign}&dict=1`;
        const response = await fetch(url);
        const data = await response.json();

        console.log("百度普通翻译结果：", data)

        if (data.trans_result) {
            result.translation = data.trans_result[0].dst;
        }

        if (data.dict) {
            try {
                const dict = typeof data.dict === 'string' ? JSON.parse(data.dict) : data.dict;
                const wr = dict.word_result || (dict.simple_dict && dict.simple_dict.word_result) || dict.ec || dict;

                if (wr) {
                    const symbol = (wr.symbols && wr.symbols[0]) || (wr.word && wr.word[0]);
                    if (symbol) {
                        if (symbol.ph_am || symbol.ph_am_mp3) {
                            result.pronUs = symbol.ph_am || '';
                            if (symbol.ph_am_mp3) result.audioUsUrl = symbol.ph_am_mp3;
                        }
                        if (symbol.ph_en || symbol.ph_en_mp3) {
                            result.pronUk = symbol.ph_en || '';
                            if (symbol.ph_en_mp3) result.audioUkUrl = symbol.ph_en_mp3;
                        }

                        const parts = symbol.parts || symbol.tr_group;
                        if (parts) {
                            result.definitions = [];
                            parts.forEach(p => {
                                const pos = p.part || p.p || '';
                                const means = p.means || (p.tr && p.tr.map(t => t.v || t).filter(t => typeof t === 'string'));
                                if (pos || means) {
                                    result.definitions.push({
                                        pos: pos,
                                        text: Array.isArray(means) ? means.join('; ') : (means || '')
                                    });
                                }
                            });
                        }
                    }

                    if (!result.pronUs) result.pronUs = wr.us_phonetic || '';
                    if (!result.pronUk) result.pronUk = wr.uk_phonetic || '';
                    if (result.definitions.length === 0 && wr.means) {
                        wr.means.forEach(m => {
                            result.definitions.push({
                                pos: m.part || '',
                                text: Array.isArray(m.means) ? m.means.join('; ') : (m.means || '')
                            });
                        });
                    }
                }
            } catch (e) {
                console.warn('Baidu dict parse failed:', e);
            }
        }
    } catch (e) {
        console.warn('Baidu lookup failed:', e);
    }

    // 2. Try Youdao (Very similar to Baidu, excellent fallback for Chinese users)
    if (isSingleWord && (result.definitions.length === 0 || !result.pronUs)) {
        try {
            const youdaoUrl = `https://dict.youdao.com/suggest?q=${encodeURIComponent(text)}&num=1&doctype=json`;
            const ydRes = await fetch(youdaoUrl);
            if (ydRes.ok) {
                const ydData = await ydRes.json();
                if (ydData.data && ydData.data.entries && ydData.data.entries[0]) {
                    const entry = ydData.data.entries[0];
                    if (result.definitions.length === 0) {
                        const parts = entry.explain.split(/\s+(?=[a-z]+\.)/);
                        parts.forEach(p => {
                            const match = p.match(/^([a-z]+\.)\s*(.*)/);
                            if (match) {
                                result.definitions.push({ pos: match[1], text: match[2] });
                            } else {
                                result.definitions.push({ pos: '', text: p });
                            }
                        });
                    }
                }
            }
        } catch (e) {
            console.warn('Youdao fallback failed:', e);
        }
    }

    // 3. Try Free Dictionary API if IPA is still missing
    if (isSingleWord && (!result.pronUs || !result.pronUk)) {
        try {
            const dictUrl = `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(text.toLowerCase())}`;
            const dictRes = await fetch(dictUrl);
            if (dictRes.ok) {
                const dictData = await dictRes.json();
                if (dictData && dictData[0]) {
                    const entry = dictData[0];
                    const phonetics = entry.phonetics || [];
                    const validPhonetics = phonetics.filter(p => p.text && p.text.length > 1);
                    if (validPhonetics.length > 0) {
                        const us = validPhonetics.find(p => (p.audio && p.audio.includes('-us')) || (p.text && p.text.toLowerCase().includes('us')));
                        const uk = validPhonetics.find(p => (p.audio && p.audio.includes('-uk')) || (p.text && p.text.toLowerCase().includes('uk')));
                        if (!result.pronUs) result.pronUs = (us && us.text) || validPhonetics[0].text;
                        if (!result.pronUk) result.pronUk = (uk && uk.text) || validPhonetics[0].text;
                    } else if (entry.phonetic && !result.pronUs) {
                        result.pronUs = result.pronUk = entry.phonetic;
                    }
                }
            }
        } catch (e) { }
    }

    // 4. Fallback to Google for missing info
    if (!result.translation || result.definitions.length === 0 || (!result.pronUs && !result.pronUk)) {
        try {
            const gUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=zh-CN&dt=t&dt=bd&dt=rm&dt=md&q=${encodeURIComponent(text)}`;
            const gRes = await fetch(gUrl);
            if (gRes.ok) {
                const gData = await gRes.json();
                const gParsed = parseGoogleLookup(text, gData);
                if (!result.translation) result.translation = gParsed.translation;

                const isRespelling = (p) => p && (p.includes(',') || /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ\u4e00-\u9fa5]/.test(p));
                if (!result.pronUs && !isRespelling(gParsed.pronunciation)) {
                    result.pronUs = result.pronUk = gParsed.pronunciation;
                }

                if (result.definitions.length === 0) result.definitions = gParsed.definitions;
            }
        } catch (e) { }
    }

    const clean = (p) => (p && typeof p === 'string') ? p.trim().replace(/^\/+|\/+$/g, '') : '';
    result.pronUs = clean(result.pronUs);
    result.pronUk = clean(result.pronUk);

    return result;
}

function parseGoogleLookup(text, data) {
    const result = {
        translation: '',
        pronunciation: '',
        definitions: []
    };

    if (data[0]) {
        result.translation = data[0].map(item => item[0]).filter(t => t).join('');
        try {
            pronSearch: for (let i = 0; i < data[0].length; i++) {
                const item = data[0][i];
                if (Array.isArray(item)) {
                    // Google often puts the source IPA in index 3 or 4, but sometimes puts target Pinyin there.
                    // We must validate that the string looks like IPA/English phonetics and NOT Pinyin.
                    for (let idx of [3, 2, 4]) {
                        const val = item[idx];
                        if (typeof val === 'string' && val.length > 0 &&
                            val !== text && val !== result.translation &&
                            !val.includes('http')) {

                            // Critical check: Exclude Pinyin tones and Chinese chars
                            // Pinyin tones: āáǎà ēéěè īíǐì ōóǒò ūúǔù ǖǘǚǜ
                            if (!/[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ\u4e00-\u9fa5]/.test(val)) {
                                result.pronunciation = val;
                                break pronSearch;
                            }
                        }
                    }
                }
            }
        } catch (e) { }
    }

    if (data[1]) {
        data[1].forEach(item => {
            const pos = item[0];
            const meanings = item[1];
            result.definitions.push({
                pos: pos,
                text: meanings.slice(0, 3).join(', ')
            });
        });
    }
    return result;
}

async function getAudioDataUrl(url) {
    try {
        const response = await fetch(url);
        const blob = await response.blob();
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
        });
    } catch (error) {
        console.error('TransEn: Audio fetch failed:', error);
        throw error;
    }
}
