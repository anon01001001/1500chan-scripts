// ==UserScript==
// @name         1500chan [7/7] Thread Watcher + Caixa de (You) Anti-404
// @namespace    1500chan-custom-suite
// @version      3.0
// @description  Watcher no topo direito com Caixa de (You) Anti-404 completa (imagens/GIFs em resolucao real, videos pequenos, post citado inteiro e opcao de 2o plano)
// @match        *://1500chan.org/*
// @match        *://*.1500chan.org/*
// @run-at       document-end
// @grant        none
// ==/UserScript==

(function () {
    'use strict';
    if (window.__c1500ThreadWatcherLoaded) return;
    window.__c1500ThreadWatcherLoaded = true;

    const WATCHER_DATA_KEY = '1500chan_watcher_data_v1';
    const WATCHER_LOCK_KEY = '1500chan_watcher_lock_v1';
    const WATCHER_PREFS_KEY = '1500chan_watcher_ui_prefs_v1';

    const MAX_INBOX_ITEMS = 150;
    const POLL_INTERVAL_MS = 50000;
    const BG_POLL_INTERVAL_MS = 90000;

    // Limites seguros de tamanho por anexo para o arquivo Anti-404 no IndexedDB
    const MAX_FULL_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB (fotos e GIFs)
    const MAX_FULL_VIDEO_BYTES = 8 * 1024 * 1024; // 8 MB (webm/mp4)
    const MAX_FILES_PER_POST = 4;
    const MAX_MY_POST_FULL_CHARS = 2000;

    const MEDIA_IMG_EXT_RE = /\.(jpe?g|png|gif|webp|bmp|svg|avif)$/i;
    const MEDIA_VID_EXT_RE = /\.(mp4|webm|mov|ogv|m4v)$/i;
    const HIDE_TOGGLE_TEXT_RE = /^\(?(esconder|mostrar|hide|show)\)?$/i;

    function getBoard() {
        const match = window.location.pathname.match(/^\/([^/]+)\//);
        return match ? match[1] : 'global';
    }

    function getCurrentThreadId() {
        const match = window.location.pathname.match(/\/res\/(\d+)/i);
        return match ? match[1] : null;
    }

    function isThreadPage() {
        return Boolean(getCurrentThreadId()) ||
            Boolean(document.body && document.body.classList.contains('active-thread'));
    }

    function isCatalogPage() {
        return /catalog/i.test(window.location.pathname) ||
            Boolean(document.body && document.body.classList.contains('theme-catalog')) ||
            Boolean(document.getElementById('Grid'));
    }

    function isCloneOrPreview(el) {
        if (!el || el.nodeType !== 1) return false;
        return (
            el.classList.contains('post-hover') ||
            el.classList.contains('custom-quote-preview') ||
            el.classList.contains('inline') ||
            (el.id && (el.id.startsWith('posthover') || el.id.startsWith('post-hover')))
        );
    }

    function countRealReplies(root) {
        let count = 0;
        root.querySelectorAll('div.post.reply').forEach(p => {
            if (!isCloneOrPreview(p)) count++;
        });
        return count;
    }

    function formatBytes(bytes) {
        if (!bytes || bytes <= 0) return '';
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    }

    function parseAdvertisedSizeBytes(fileEl) {
        try {
            const info = fileEl.querySelector('p.fileinfo');
            if (!info) return null;
            const txt = info.textContent || '';
            const m = txt.match(/(\d+(?:[.,]\d+)?)\s*(B|KB|KiB|MB|MiB|GB|GiB)\b/i);
            if (!m) return null;
            const num = parseFloat(m[1].replace(',', '.'));
            if (!isFinite(num) || num <= 0) return null;
            const unit = m[2].toUpperCase();
            if (unit === 'B') return Math.round(num);
            if (unit === 'KB' || unit === 'KIB') return Math.round(num * 1024);
            if (unit === 'MB' || unit === 'MIB') return Math.round(num * 1024 * 1024);
            if (unit === 'GB' || unit === 'GIB') return Math.round(num * 1024 * 1024 * 1024);
            return null;
        } catch (e) {
            return null;
        }
    }

    function parseSameOriginMediaUrl(href) {
        if (!href || /^javascript:/i.test(href.trim())) return null;
        try {
            const urlObj = new URL(href, window.location.origin);
            if (urlObj.origin !== window.location.origin) return null;
            const path = urlObj.pathname || '';
            if (MEDIA_VID_EXT_RE.test(path)) return { url: urlObj.href, mediaType: 'video', ext: path.split('.').pop().toUpperCase() };
            if (MEDIA_IMG_EXT_RE.test(path)) return { url: urlObj.href, mediaType: 'image', ext: path.split('.').pop().toUpperCase() };
            return null;
        } catch (e) {
            return null;
        }
    }

    // ==========================================
    // 1. ESTILOS (TOPO DIREITO + MINI BINOCULOS ANTI-404)
    // ==========================================

    function injectStyle() {
        if (document.getElementById('custom-watcher-v3-style')) return;
        const style = document.createElement('style');
        style.id = 'custom-watcher-v3-style';
        style.textContent = `
            .custom-watch-thread-btn {
                margin-left: 8px;
                cursor: pointer;
                user-select: none;
                white-space: nowrap;
                display: inline-block;
                padding: 1px 6px;
                border: 1px solid #7a3000;
                background: #000000;
                color: #ff6a00 !important;
                font-size: 11px;
                font-family: monospace;
            }
            .custom-watch-thread-btn.is-watching {
                background: #2b1100;
                border-color: #ff6a00;
                color: #ffb057 !important;
            }
            #custom-thread-controls-fallback {
                margin: 4px 0 6px 4px;
                font-size: 12px;
            }
            /* Botao do Watcher fixo no topo direito (ao lado de [Opcoes]) */
            #custom-watcher-toggle {
                position: fixed !important;
                top: 22px;
                right: 84px;
                display: inline-flex !important;
                align-items: center !important;
                gap: 6px !important;
                background: #000000 !important;
                color: #d8d8d8 !important;
                border: 1px solid #7a3000 !important;
                padding: 2px 8px !important;
                font-family: monospace !important;
                font-size: 11px !important;
                line-height: 1.3 !important;
                cursor: pointer !important;
                user-select: none !important;
                white-space: nowrap !important;
                z-index: 99991 !important;
                box-shadow: 0 3px 12px rgba(0, 0, 0, 0.9) !important;
                visibility: visible !important;
                opacity: 1 !important;
            }
            #custom-watcher-toggle:hover,
            #custom-watcher-toggle.is-open {
                border-color: #ff6a00 !important;
                background: #1a0a00 !important;
            }
            #custom-watcher-toggle.has-you {
                border-color: #ff6a00 !important;
                box-shadow: 0 0 10px rgba(255, 106, 0, 0.55) !important;
            }
            #custom-watcher-toggle .cw-badge-you {
                background: #ff6a00;
                color: #000000;
                font-weight: bold;
                padding: 0 5px;
                border-radius: 2px;
            }
            #custom-watcher-toggle .cw-badge-zero {
                color: #7a7a7a;
            }
            /* Painel Dropdown ancorado no topo direito */
            #custom-watcher-panel {
                position: fixed;
                right: 14px;
                top: 52px;
                width: clamp(560px, 48vw, 780px);
                max-width: 95vw;
                max-height: 80vh;
                z-index: 99992;
                background: #000000;
                border: 1px solid #e65c00;
                box-shadow: 0 12px 38px rgba(0, 0, 0, 0.98);
                display: none;
                flex-direction: column;
                font-family: sans-serif;
                font-size: 12.5px;
                color: #d8d8d8;
                box-sizing: border-box;
            }
            #custom-watcher-panel.wide-mode {
                width: clamp(760px, 74vw, 1180px);
                max-height: 86vh;
            }
            #custom-watcher-panel.open {
                display: flex;
            }
            .cw-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 7px 10px;
                border-bottom: 1px solid #331400;
                background: #0a0400;
                gap: 8px;
                flex-wrap: wrap;
                flex-shrink: 0;
            }
            .cw-tabs {
                display: inline-flex;
                gap: 5px;
            }
            .cw-tab-btn,
            .cw-act-btn {
                background: #000000;
                color: #cc4e00;
                border: 1px solid #4d2000;
                padding: 3px 8px;
                cursor: pointer;
                font-size: 11px;
                font-family: monospace;
            }
            .cw-tab-btn.active {
                background: #2b1100;
                color: #ff8c2e;
                border-color: #ff6a00;
                font-weight: bold;
            }
            .cw-act-btn:hover {
                background: #2b1100;
                color: #ffffff;
                border-color: #ff6a00;
            }
            .cw-act-btn.active {
                background: #2b1100;
                color: #ffb057;
                border-color: #ff6a00;
            }
            .cw-controls {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                flex-wrap: wrap;
                font-size: 11px;
            }
            .cw-controls label {
                display: inline-flex;
                align-items: center;
                gap: 3px;
                cursor: pointer;
                color: #9e9e9e;
                user-select: none;
            }
            .cw-subbar {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 5px 10px;
                border-bottom: 1px solid #240d00;
                background: #050200;
                font-size: 11px;
                gap: 10px;
                flex-wrap: wrap;
                flex-shrink: 0;
            }
            .cw-subbar-left {
                display: inline-flex;
                align-items: center;
                gap: 12px;
                flex-wrap: wrap;
            }
            .cw-subbar label {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                color: #b0b0b0;
                cursor: pointer;
                user-select: none;
            }
            .cw-subbar-actions {
                display: inline-flex;
                gap: 5px;
            }
            .cw-body {
                overflow-y: auto;
                padding: 10px;
                display: flex;
                flex-direction: column;
                gap: 9px;
                min-height: 120px;
            }
            .cw-empty {
                color: #7a7a7a;
                text-align: center;
                padding: 26px 12px;
                font-family: monospace;
            }
            /* Cards de (You) */
            .cw-card {
                border: 1px solid #331400;
                border-left: 3px solid #7a3000;
                background: #050505;
                padding: 8px 10px;
            }
            .cw-card.unread {
                border-color: #7a3000;
                border-left: 3px solid #ff6a00;
                background: #0d0500;
            }
            .cw-card-head {
                display: flex;
                justify-content: space-between;
                align-items: flex-start;
                gap: 8px;
                flex-wrap: wrap;
                margin-bottom: 6px;
                font-size: 11px;
                color: #8a8a8a;
            }
            .cw-card-title-wrap {
                min-width: 0;
                flex: 1;
            }
            .cw-card-title-wrap a {
                color: #ff8c2e !important;
                font-weight: bold;
                text-decoration: none;
            }
            .cw-card-title-wrap a:hover {
                text-decoration: underline;
            }
            .cw-tag-404 {
                background: #3d0000;
                color: #ff6666;
                border: 1px solid #990000;
                padding: 0 4px;
                font-family: monospace;
                font-weight: bold;
            }
            .cw-tag-you {
                background: #ff6a00;
                color: #000000;
                padding: 0 4px;
                font-family: monospace;
                font-weight: bold;
            }
            /* Caixa do seu post citado (com expansao para ler inteiro) */
            .cw-my-post-box {
                font-size: 11px;
                color: #9a9a9a;
                border-left: 2px solid #4d2000;
                background: #090400;
                padding: 4px 7px;
                margin-bottom: 8px;
            }
            .cw-my-post-line {
                display: flex;
                align-items: baseline;
                justify-content: space-between;
                gap: 8px;
            }
            .cw-my-snippet-text {
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
                min-width: 0;
                flex: 1;
            }
            .cw-my-post-box.expanded .cw-my-snippet-text {
                white-space: pre-wrap;
                overflow: visible;
                text-overflow: clip;
                word-break: break-word;
                line-height: 1.38;
                color: #c2c2c2;
            }
            .cw-my-expand-btn {
                color: #ff8c2e;
                font-family: monospace;
                font-size: 10.5px;
                cursor: pointer;
                flex-shrink: 0;
                user-select: none;
            }
            .cw-my-expand-btn:hover {
                text-decoration: underline;
                color: #ffffff;
            }
            /* Conteudo + midias em resolucao real / video */
            .cw-content-row {
                display: flex;
                gap: 10px;
                align-items: flex-start;
            }
            .cw-content-row.has-zoomed {
                flex-direction: column;
            }
            .cw-media-col {
                display: flex;
                flex-wrap: wrap;
                gap: 8px;
                align-items: flex-start;
                flex-shrink: 0;
                max-width: 55%;
            }
            .cw-content-row.has-zoomed .cw-media-col {
                max-width: 100%;
                width: 100%;
            }
            .cw-media-item {
                display: flex;
                flex-direction: column;
                gap: 3px;
                max-width: 100%;
            }
            .cw-media-item.is-zoomed {
                width: 100%;
            }
            .cw-thumb {
                max-width: 170px;
                max-height: 170px;
                width: auto;
                height: auto;
                border: 1px solid #4d2000;
                cursor: zoom-in;
                display: block;
                background: #000000;
            }
            .cw-thumb.zoomed {
                max-width: 100%;
                max-height: 70vh;
                cursor: zoom-out;
                border-color: #ff6a00;
            }
            .cw-video {
                max-width: 300px;
                max-height: 220px;
                width: auto;
                height: auto;
                border: 1px solid #4d2000;
                background: #000000;
                display: block;
            }
            .cw-video.zoomed {
                max-width: 100%;
                max-height: 70vh;
                border-color: #ff6a00;
            }
            .cw-media-meta {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                flex-wrap: wrap;
                font-family: monospace;
                font-size: 10px;
                color: #8f8f8f;
            }
            .cw-media-badge {
                padding: 0 4px;
                border: 1px solid #4d2000;
                background: #140800;
                color: #ffb057;
            }
            .cw-media-badge.thumb-only {
                border-color: #555555;
                background: #141414;
                color: #aaaaaa;
            }
            .cw-media-zoom-link {
                color: #ff8c2e;
                cursor: pointer;
                user-select: none;
            }
            .cw-media-zoom-link:hover {
                text-decoration: underline;
                color: #ffffff;
            }
            .cw-reply-text {
                white-space: pre-wrap;
                word-break: break-word;
                line-height: 1.42;
                flex: 1;
                min-width: 0;
            }
            .cw-line-greentext { color: #78b33e; }
            .cw-line-quote { color: #ff6a00; font-weight: bold; }
            /* Lista compacta de fios (1 linha limpa) */
            .cw-thread-row {
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 10px;
                padding: 6px 9px;
                border: 1px solid #2b1100;
                border-left: 3px solid #7a3000;
                background: #050505;
            }
            .cw-thread-row.has-new {
                border-left-color: #ff6a00;
                background: #0c0400;
            }
            .cw-thread-row.dead {
                opacity: 0.6;
                border-left-color: #770000;
            }
            .cw-thread-main {
                display: flex;
                align-items: center;
                gap: 6px;
                min-width: 0;
                flex: 1;
            }
            .cw-thread-board {
                color: #9e9e9e;
                font-family: monospace;
                font-size: 11px;
                flex-shrink: 0;
            }
            .cw-thread-title {
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
                color: #ff8c2e !important;
                font-weight: bold;
                text-decoration: none;
                min-width: 0;
            }
            .cw-thread-title:hover {
                text-decoration: underline;
            }
            .cw-thread-right {
                display: inline-flex;
                align-items: center;
                gap: 8px;
                flex-shrink: 0;
                font-family: monospace;
                font-size: 11px;
                color: #8a8a8a;
            }
            .cw-unread-pill {
                background: #ff6a00;
                color: #000000;
                font-weight: bold;
                padding: 0 5px;
                border-radius: 2px;
            }
            .cw-op-pill {
                border: 1px solid #7a3000;
                color: #ffb057;
                padding: 0 4px;
                font-size: 10px;
            }
        `;
        (document.head || document.documentElement).appendChild(style);
    }

    // ==========================================
    // 2. INDEXEDDB PARA MIDIAS ANTI-404
    // ==========================================

    const ThumbDB = (function () {
        const DB_NAME = '1500chan_anti404_thumbs_v1';
        const STORE_NAME = 'thumbs';
        let dbPromise = null;

        function open() {
            if (dbPromise) return dbPromise;
            dbPromise = new Promise((resolve, reject) => {
                try {
                    if (!window.indexedDB) return reject(new Error('No IndexedDB'));
                    const req = indexedDB.open(DB_NAME, 1);
                    req.onupgradeneeded = () => {
                        const db = req.result;
                        if (!db.objectStoreNames.contains(STORE_NAME)) {
                            db.createObjectStore(STORE_NAME, { keyPath: 'key' });
                        }
                    };
                    req.onsuccess = () => resolve(req.result);
                    req.onerror = () => reject(req.error);
                } catch (e) {
                    reject(e);
                }
            });
            return dbPromise;
        }

        async function put(key, blob) {
            try {
                const db = await open();
                await new Promise((resolve, reject) => {
                    const tx = db.transaction(STORE_NAME, 'readwrite');
                    tx.objectStore(STORE_NAME).put({ key: key, blob: blob, ts: Date.now() });
                    tx.oncomplete = () => resolve();
                    tx.onerror = () => reject(tx.error);
                });
                return true;
            } catch (e) {
                return false;
            }
        }

        async function get(key) {
            try {
                const db = await open();
                return await new Promise((resolve, reject) => {
                    const tx = db.transaction(STORE_NAME, 'readonly');
                    const req = tx.objectStore(STORE_NAME).get(key);
                    req.onsuccess = () => resolve(req.result ? req.result.blob : null);
                    req.onerror = () => reject(req.error);
                });
            } catch (e) {
                return null;
            }
        }

        async function remove(key) {
            try {
                if (!key) return;
                const db = await open();
                await new Promise((resolve) => {
                    const tx = db.transaction(STORE_NAME, 'readwrite');
                    tx.objectStore(STORE_NAME).delete(key);
                    tx.oncomplete = () => resolve();
                    tx.onerror = () => resolve();
                });
            } catch (e) {}
        }

        return { put, get, remove };
    })();

    function removeItemMediaFromDB(item) {
        if (!item) return;
        const keys = new Set();
        if (item.hasThumb && item.key) keys.add(item.key);
        if (Array.isArray(item.files)) {
            for (const f of item.files) {
                if (f && f.id) keys.add(f.id);
                if (f && f.thumbId) keys.add(f.thumbId);
            }
        }
        keys.forEach(k => ThumbDB.remove(k));
    }

    // ==========================================
    // 3. ESTADO E PERSISTENCIA
    // ==========================================

    let watcherActiveTab = 'inbox';
    let watcherRenderSeq = 0;
    let activeBlobUrls = [];
    let isPollingNow = false;
    const threadHtmlSignatureCache = new Map();

    // bgPoll vem DESATIVADO por padrao
    function loadUiPrefs() {
        try {
            const raw = JSON.parse(localStorage.getItem(WATCHER_PREFS_KEY) || 'null');
            if (raw && typeof raw === 'object') {
                return {
                    wideMode: Boolean(raw.wideMode),
                    onlyUnread: Boolean(raw.onlyUnread),
                    bgPoll: raw.bgPoll === true
                };
            }
        } catch (e) {}
        return { wideMode: false, onlyUnread: false, bgPoll: false };
    }

    let uiPrefs = loadUiPrefs();

    function saveUiPrefs() {
        try { localStorage.setItem(WATCHER_PREFS_KEY, JSON.stringify(uiPrefs)); } catch (e) {}
    }

    function pausePanelVideos() {
        const body = document.getElementById('cw-panel-body');
        if (!body) return;
        body.querySelectorAll('video').forEach(v => {
            try {
                v.pause();
                v.removeAttribute('src');
            } catch (e) {}
        });
    }

    function revokeBlobUrls() {
        pausePanelVideos();
        activeBlobUrls.forEach(u => { try { URL.revokeObjectURL(u); } catch (e) {} });
        activeBlobUrls = [];
    }

    function loadWatcherData() {
        try {
            const raw = JSON.parse(localStorage.getItem(WATCHER_DATA_KEY) || 'null');
            if (raw && typeof raw === 'object') {
                return {
                    threads: raw.threads && typeof raw.threads === 'object' ? raw.threads : {},
                    inbox: Array.isArray(raw.inbox) ? raw.inbox : [],
                    desktopNotif: raw.desktopNotif !== false
                };
            }
        } catch (e) {}
        return { threads: {}, inbox: [], desktopNotif: true };
    }

    function saveWatcherData(data) {
        try {
            if (data.inbox.length > MAX_INBOX_ITEMS) {
                const evicted = data.inbox.slice(MAX_INBOX_ITEMS);
                data.inbox = data.inbox.slice(0, MAX_INBOX_ITEMS);
                evicted.forEach(removeItemMediaFromDB);
            }
            localStorage.setItem(WATCHER_DATA_KEY, JSON.stringify(data));
        } catch (e) {}
    }

    function readVichanOwnPosts(board) {
        const found = new Set();
        const keys = ['own_posts', 'my_posts'];
        for (const k of keys) {
            try {
                const raw = localStorage.getItem(k);
                if (!raw) continue;
                const parsed = JSON.parse(raw);
                const list = parsed && parsed[board];
                if (Array.isArray(list)) {
                    list.forEach(id => found.add(String(id)));
                } else if (list && typeof list === 'object') {
                    Object.keys(list).forEach(id => found.add(String(id)));
                }
            } catch (e) {}
        }
        return found;
    }

    function extractBodyText(bodyEl) {
        if (!bodyEl) return '';
        const clone = bodyEl.cloneNode(true);
        clone.querySelectorAll('br').forEach(br => br.replaceWith('\n'));
        clone.querySelectorAll('p').forEach(p => p.appendChild(document.createTextNode('\n')));
        return (clone.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
    }

    function extractThreadTitle(doc, board, threadId) {
        const op = doc.querySelector('div.post.op');
        if (op) {
            const subj = op.querySelector('p.intro span.subject');
            if (subj && subj.textContent.trim()) return subj.textContent.trim().slice(0, 75);
            const body = extractBodyText(op.querySelector('.body')).replace(/\s+/g, ' ');
            if (body) return body.slice(0, 75);
        }
        return `/${board}/ #${threadId}`;
    }

    function extractPostIdFromEl(postEl) {
        if (!postEl) return null;
        if (postEl.id) {
            const m = postEl.id.match(/(\d+)$/);
            if (m) return m[1];
        }
        const noLinks = postEl.querySelectorAll('p.intro a.post_no');
        for (let i = noLinks.length - 1; i >= 0; i--) {
            const m = (noLinks[i].textContent || '').trim().match(/^(\d+)$/);
            if (m) return m[1];
        }
        if (postEl.classList.contains('op')) {
            const threadEl = postEl.closest('[id^="thread_"]');
            if (threadEl) {
                const m = threadEl.id.match(/(\d+)$/);
                if (m) return m[1];
            }
        }
        return null;
    }

    function detectOwnPostsInCurrentThread() {
        const board = getBoard();
        const threadId = getCurrentThreadId();
        if (!threadId) return { ids: [], isOp: false };

        const known = readVichanOwnPosts(board);
        const ids = new Set();
        let isOp = false;

        document.querySelectorAll('div.post.op, div.post.reply').forEach(post => {
            if (isCloneOrPreview(post)) return;
            const pid = extractPostIdFromEl(post);
            if (!pid) return;
            const intro = post.querySelector(':scope > p.intro');
            let introHeaderText = '';
            if (intro) {
                const introClone = intro.cloneNode(true);
                introClone.querySelectorAll('span.subject, .mentioned').forEach(el => el.remove());
                introHeaderText = introClone.textContent || '';
            }
            const markedOwn =
                known.has(pid) ||
                post.classList.contains('own_post') ||
                post.classList.contains('you') ||
                Boolean(intro && intro.querySelector('.own_post, .you, .poster_you')) ||
                /\(You\)|\(Voc[eê]\)/i.test(introHeaderText);

            if (markedOwn) {
                ids.add(pid);
                if (post.classList.contains('op') || pid === threadId) isOp = true;
            }
        });

        return { ids: Array.from(ids), isOp };
    }

    function watchThread(board, threadId, extraMyPostId, markAsOp) {
        const data = loadWatcherData();
        const key = `${board}:${threadId}`;
        const existing = data.threads[key];
        const vichanOwn = readVichanOwnPosts(board);

        let title = existing ? existing.title : `/${board}/ #${threadId}`;
        let currentReplyCount = existing ? existing.lastReplyCount : 0;
        let domDetected = { ids: [], isOp: false };

        if (getBoard() === board && getCurrentThreadId() === String(threadId)) {
            title = extractThreadTitle(document, board, threadId);
            currentReplyCount = countRealReplies(document);
            domDetected = detectOwnPostsInCurrentThread();
        }

        const myPostsSet = new Set(existing && Array.isArray(existing.myPosts) ? existing.myPosts.map(String) : []);
        domDetected.ids.forEach(id => myPostsSet.add(String(id)));
        if (extraMyPostId) myPostsSet.add(String(extraMyPostId));
        if (vichanOwn.has(String(threadId))) myPostsSet.add(String(threadId));

        data.threads[key] = {
            board: board,
            threadId: String(threadId),
            title: title,
            url: `/${board}/res/${threadId}.html`,
            myPosts: Array.from(myPostsSet),
            isOp: Boolean((existing && existing.isOp) || domDetected.isOp || markAsOp || myPostsSet.has(String(threadId))),
            dead: false,
            lastReplyCount: currentReplyCount,
            unreadReplies: existing ? existing.unreadReplies : 0,
            seenQuoteIds: existing && Array.isArray(existing.seenQuoteIds) ? existing.seenQuoteIds : [],
            addedAt: existing ? existing.addedAt : Date.now()
        };

        saveWatcherData(data);
        updateWatcherUI(true);
        updateThreadWatchButtonState();
    }

    function unwatchThread(key) {
        const data = loadWatcherData();
        delete data.threads[key];
        threadHtmlSignatureCache.delete(key);
        saveWatcherData(data);
        updateWatcherUI(true);
        updateThreadWatchButtonState();
    }

    function syncCurrentThreadState() {
        if (!isThreadPage() || isCatalogPage()) return;
        const board = getBoard();
        const threadId = getCurrentThreadId();
        if (!threadId) return;

        const key = `${board}:${threadId}`;
        const data = loadWatcherData();
        const detected = detectOwnPostsInCurrentThread();

        if (detected.ids.length > 0 || data.threads[key]) {
            watchThread(board, threadId, null, detected.isOp);
            const updated = loadWatcherData();
            if (updated.threads[key]) {
                const realReplies = countRealReplies(document);
                if (updated.threads[key].unreadReplies !== 0 || updated.threads[key].lastReplyCount !== realReplies) {
                    updated.threads[key].unreadReplies = 0;
                    updated.threads[key].lastReplyCount = realReplies;
                    saveWatcherData(updated);
                }
                updateWatcherUI(false);
            }
        }
    }

    // ==========================================
    // 4. CAPTURA ANTI-404 (MIDIA REAL + FALLBACK MINIATURA)
    // ==========================================

    function notifyCapturedQuotes(items) {
        try {
            if (!items || items.length === 0) return;
            const data = loadWatcherData();
            if (!data.desktopNotif || !('Notification' in window)) return;
            if (Notification.permission !== 'granted') return;

            if (items.length === 1) {
                const item = items[0];
                const preview = (item.bodyText || '').replace(/\s+/g, ' ').slice(0, 120);
                const n = new Notification(`(You) em /${item.board}/ - No.${item.postId}`, {
                    body: preview || 'Nova resposta com midia.',
                    tag: item.key
                });
                n.onclick = function () {
                    window.focus();
                    if (!item.threadDead) {
                        window.open(`/${item.board}/res/${item.threadId}.html#${item.postId}`, '_blank');
                    }
                    n.close();
                };
            } else {
                const first = items[0];
                const n = new Notification(`${items.length} novos (You) em /${first.board}/`, {
                    body: `Fio: ${first.threadTitle}`,
                    tag: `group:${first.board}:${first.threadId}`
                });
                n.onclick = function () {
                    window.focus();
                    n.close();
                };
            }
        } catch (e) {}
    }

    async function fetchBlobWithLimit(url, maxBytes) {
        try {
            const resp = await fetch(url, { credentials: 'same-origin' });
            if (!resp.ok) return { ok: false, reason: 'http' };
            const cl = parseInt(resp.headers.get('content-length') || '0', 10);
            if (cl > 0 && cl > maxBytes) {
                try { if (resp.body && resp.body.cancel) resp.body.cancel(); } catch (e) {}
                return { ok: false, reason: 'too-large', sizeBytes: cl };
            }
            const blob = await resp.blob();
            if (!blob || blob.size === 0) return { ok: false, reason: 'empty' };
            if (blob.size > maxBytes) return { ok: false, reason: 'too-large', sizeBytes: blob.size };
            return { ok: true, blob };
        } catch (e) {
            return { ok: false, reason: 'error' };
        }
    }

    function extractMediaMetaFromFileEl(fileEl) {
        let parsed = null;
        for (const a of fileEl.querySelectorAll('a[href]')) {
            const txt = (a.textContent || '').trim();
            if (HIDE_TOGGLE_TEXT_RE.test(txt)) continue;
            const candidate = parseSameOriginMediaUrl(a.getAttribute('href') || a.href);
            if (candidate) {
                parsed = candidate;
                break;
            }
        }
        const img = fileEl.querySelector('img.post-image');
        let thumbUrl = null;
        if (img) {
            const rawSrc = img.getAttribute('src');
            if (rawSrc) {
                try { thumbUrl = new URL(rawSrc, window.location.origin).href; } catch (e) {}
            }
        }
        const fnEl = fileEl.querySelector('.postfilename');
        let filename = fnEl ? (fnEl.getAttribute('title') || fnEl.textContent || '').trim() : '';
        if (!filename && parsed) {
            try { filename = decodeURIComponent(parsed.url.split('/').pop() || ''); } catch (e) {}
        }
        const advertisedBytes = parseAdvertisedSizeBytes(fileEl);
        return { parsed, thumbUrl, filename: filename.slice(0, 80), advertisedBytes };
    }

    async function capturePostFilesToIndexedDB(itemKey, postEl) {
        const captured = [];
        try {
            const fileEls = Array.from(postEl.querySelectorAll('div.file')).slice(0, MAX_FILES_PER_POST);
            for (let idx = 0; idx < fileEls.length; idx++) {
                const fileEl = fileEls[idx];
                const { parsed, thumbUrl, filename, advertisedBytes } = extractMediaMetaFromFileEl(fileEl);
                if (!parsed && !thumbUrl) continue;

                const fileId = `${itemKey}:f${idx}`;
                const thumbId = `${itemKey}:t${idx}`;
                const mediaType = parsed ? parsed.mediaType : 'image';
                const ext = parsed ? parsed.ext : 'IMG';
                const limitBytes = mediaType === 'video' ? MAX_FULL_VIDEO_BYTES : MAX_FULL_IMAGE_BYTES;

                let fullSaved = false;
                let savedBytes = advertisedBytes || 0;
                let savedThumbId = null;
                let fallbackReason = '';

                if (parsed) {
                    if (advertisedBytes !== null && advertisedBytes > limitBytes) {
                        fallbackReason = `${formatBytes(advertisedBytes)} > ${formatBytes(limitBytes)}`;
                    } else {
                        const res = await fetchBlobWithLimit(parsed.url, limitBytes);
                        if (res.ok && res.blob) {
                            const stored = await ThumbDB.put(fileId, res.blob);
                            if (stored) {
                                fullSaved = true;
                                savedBytes = res.blob.size;
                            }
                        } else if (res.reason === 'too-large') {
                            savedBytes = res.sizeBytes || savedBytes;
                            fallbackReason = `${formatBytes(savedBytes)} > ${formatBytes(limitBytes)}`;
                        }
                    }
                }

                // Se for video salvo inteiro, guarda tambem a miniatura como poster;
                // se nao salvou o arquivo inteiro, salva a miniatura como fallback garantido.
                if (fullSaved && mediaType === 'video' && thumbUrl) {
                    const tRes = await fetchBlobWithLimit(thumbUrl, 1024 * 1024);
                    if (tRes.ok && tRes.blob) {
                        if (await ThumbDB.put(thumbId, tRes.blob)) {
                            savedThumbId = thumbId;
                        }
                    }
                } else if (!fullSaved && thumbUrl) {
                    const tRes = await fetchBlobWithLimit(thumbUrl, 2 * 1024 * 1024);
                    if (tRes.ok && tRes.blob) {
                        const storedThumb = await ThumbDB.put(fileId, tRes.blob);
                        if (storedThumb) {
                            captured.push({
                                id: fileId,
                                thumbId: null,
                                mediaType: mediaType,
                                ext: ext,
                                filename: filename,
                                sizeBytes: savedBytes,
                                fullSaved: false,
                                reason: fallbackReason
                            });
                            continue;
                        }
                    }
                }

                if (fullSaved) {
                    captured.push({
                        id: fileId,
                        thumbId: savedThumbId,
                        mediaType: mediaType,
                        ext: ext,
                        filename: filename,
                        sizeBytes: savedBytes,
                        fullSaved: true,
                        reason: ''
                    });
                }
            }
        } catch (e) {}
        return captured;
    }

    function computeHtmlReplySignature(html) {
        const matches = html.match(/id="reply_(\d+)"/g);
        const count = matches ? matches.length : 0;
        const lastId = matches && matches.length > 0 ? matches[matches.length - 1] : 'none';
        return `${count}:${lastId}:${html.length}`;
    }

    async function checkSingleThread(key, threadObj, forceParse) {
        try {
            const resp = await fetch(threadObj.url, { credentials: 'same-origin', cache: 'no-store' });
            if (resp.status === 404 || resp.status === 410) {
                const fresh = loadWatcherData();
                let changed = false;
                if (fresh.threads[key] && !fresh.threads[key].dead) {
                    fresh.threads[key].dead = true;
                    changed = true;
                }
                fresh.inbox.forEach(item => {
                    if (`${item.board}:${item.threadId}` === key && !item.threadDead) {
                        item.threadDead = true;
                        changed = true;
                    }
                });
                if (changed) saveWatcherData(fresh);
                return changed;
            }
            if (!resp.ok) return false;

            const html = await resp.text();

            // Atalho ultraleve: se nada mudou no fio desde a ultima checagem, pula DOMParser totalmente
            const sig = computeHtmlReplySignature(html);
            if (!forceParse && threadHtmlSignatureCache.get(key) === sig) {
                return false;
            }
            threadHtmlSignatureCache.set(key, sig);

            const doc = new DOMParser().parseFromString(html, 'text/html');
            const replies = Array.from(doc.querySelectorAll('div.post.reply'));

            const snapshot = loadWatcherData().threads[key];
            if (!snapshot) return false;

            const vichanOwn = readVichanOwnPosts(snapshot.board);
            const myPostSet = new Set((snapshot.myPosts || []).map(String));
            let detectedOp = Boolean(snapshot.isOp);

            const opEl = doc.querySelector('div.post.op');
            if (opEl) {
                const opId = extractPostIdFromEl(opEl) || snapshot.threadId;
                if (vichanOwn.has(opId)) {
                    myPostSet.add(opId);
                    detectedOp = true;
                }
            }

            // Apenas detecta IDs proprios (sem clonar texto de todas as respostas do fio)
            for (const rep of replies) {
                const pid = extractPostIdFromEl(rep);
                if (pid && vichanOwn.has(pid)) myPostSet.add(pid);
            }

            const parsedTitle = snapshot.title && !snapshot.title.startsWith(`/${snapshot.board}/ #`)
                ? snapshot.title
                : extractThreadTitle(doc, snapshot.board, snapshot.threadId);
            const seenBefore = new Set(snapshot.seenQuoteIds || []);
            const myPostCache = new Map();
            const pendingItems = [];

            function getMyPostTextInfo(myPostId) {
                if (myPostCache.has(myPostId)) return myPostCache.get(myPostId);
                let targetEl = doc.getElementById('reply_' + myPostId);
                if (!targetEl && (myPostId === snapshot.threadId || (opEl && extractPostIdFromEl(opEl) === myPostId))) {
                    targetEl = opEl;
                }
                const fullText = targetEl
                    ? extractBodyText(targetEl.querySelector('.body')).slice(0, MAX_MY_POST_FULL_CHARS)
                    : '';
                const snippet = fullText.replace(/\s+/g, ' ').slice(0, 110);
                const info = { snippet, fullText };
                myPostCache.set(myPostId, info);
                return info;
            }

            // Extrai texto e baixa midia SOMENTE das respostas novas que realmente citaram um post seu
            if (myPostSet.size > 0) {
                for (const rep of replies) {
                    const repId = extractPostIdFromEl(rep);
                    if (!repId || myPostSet.has(repId) || seenBefore.has(repId)) continue;

                    const bodyEl = rep.querySelector('.body');
                    if (!bodyEl) continue;

                    let matchedMyPostId = null;
                    for (const a of bodyEl.querySelectorAll('a')) {
                        const txt = (a.textContent || '').trim();
                        if (!txt.startsWith('>>')) continue;
                        const m = txt.match(/^>>(\d+)/);
                        if (m && myPostSet.has(m[1])) {
                            matchedMyPostId = m[1];
                            break;
                        }
                    }
                    if (!matchedMyPostId) continue;

                    const itemKey = `${snapshot.board}:${repId}`;
                    const files = await capturePostFilesToIndexedDB(itemKey, rep);
                    const myInfo = getMyPostTextInfo(matchedMyPostId);
                    const idEl = rep.querySelector('p.intro span.poster_id');
                    const timeEl = rep.querySelector('p.intro time');

                    pendingItems.push({
                        key: itemKey,
                        board: snapshot.board,
                        threadId: snapshot.threadId,
                        postId: repId,
                        threadTitle: parsedTitle,
                        quotedMyPostId: matchedMyPostId,
                        quotedMySnippet: myInfo.snippet,
                        quotedMyFullText: myInfo.fullText,
                        authorId: idEl ? idEl.textContent.trim() : '',
                        timeText: timeEl ? timeEl.textContent.trim() : '',
                        bodyText: extractBodyText(bodyEl),
                        files: files,
                        hasThumb: files.length > 0,
                        read: false,
                        threadDead: false,
                        capturedAt: Date.now()
                    });
                }
            }

            const freshData = loadWatcherData();
            const t = freshData.threads[key];
            if (!t) return false;

            let needsSave = false;
            const mergedMyPosts = new Set((t.myPosts || []).map(String));
            const prevMyPostsCount = mergedMyPosts.size;
            myPostSet.forEach(id => mergedMyPosts.add(id));
            if (mergedMyPosts.size !== prevMyPostsCount) {
                t.myPosts = Array.from(mergedMyPosts);
                needsSave = true;
            }
            if (!t.isOp && detectedOp) {
                t.isOp = true;
                needsSave = true;
            }
            if (t.title !== parsedTitle) {
                t.title = parsedTitle;
                needsSave = true;
            }

            const viewingThisThread = isThreadPage() && getBoard() === t.board && getCurrentThreadId() === t.threadId;
            if (replies.length > (t.lastReplyCount || 0) && !viewingThisThread) {
                t.unreadReplies = (t.unreadReplies || 0) + (replies.length - (t.lastReplyCount || 0));
                needsSave = true;
            }
            if (replies.length !== (t.lastReplyCount || 0)) {
                t.lastReplyCount = replies.length;
                needsSave = true;
            }

            const seenSet = new Set(t.seenQuoteIds || []);
            const existingKeys = new Set(freshData.inbox.map(i => i.key));
            const actuallyAdded = [];

            for (const item of pendingItems) {
                if (!seenSet.has(item.postId) && !existingKeys.has(item.key)) {
                    seenSet.add(item.postId);
                    existingKeys.add(item.key);
                    freshData.inbox.unshift(item);
                    actuallyAdded.push(item);
                    needsSave = true;
                }
            }

            if (actuallyAdded.length > 0) {
                t.seenQuoteIds = Array.from(seenSet).slice(-400);
            }

            if (needsSave) {
                saveWatcherData(freshData);
            }

            if (actuallyAdded.length > 0) {
                notifyCapturedQuotes(actuallyAdded);
            }

            return needsSave;
        } catch (e) {
            return false;
        }
    }

    async function pollWatchedThreads(force) {
        if (isPollingNow) return;
        if (!force && document.hidden && !uiPrefs.bgPoll) return;
        const data = loadWatcherData();
        const aliveKeys = Object.keys(data.threads).filter(k => data.threads[k] && !data.threads[k].dead);
        if (aliveKeys.length === 0) return;

        const effectiveInterval = document.hidden ? BG_POLL_INTERVAL_MS : POLL_INTERVAL_MS;
        if (!force) {
            try {
                const lastLock = parseInt(localStorage.getItem(WATCHER_LOCK_KEY) || '0', 10);
                if (Date.now() - lastLock < effectiveInterval - 3000) return;
            } catch (e) {}
        }

        try { localStorage.setItem(WATCHER_LOCK_KEY, String(Date.now())); } catch (e) {}

        isPollingNow = true;
        let anyChanged = false;
        try {
            for (const key of aliveKeys) {
                const currentThread = loadWatcherData().threads[key];
                if (!currentThread || currentThread.dead) continue;
                const changed = await checkSingleThread(key, currentThread, Boolean(force));
                if (changed) anyChanged = true;
                await new Promise(r => setTimeout(r, 1200));
            }
        } finally {
            isPollingNow = false;
            updateWatcherUI(anyChanged);
        }
    }

    // ==========================================
    // 5. POSICIONAMENTO NO TOPO DIREITO E INTERFACE
    // ==========================================

    function findVisibleOptionsButton() {
        const selectors = [
            'div.boardlist a#options_button',
            'div.boardlist .options_button',
            'div.boardlist a',
            'a#options_button',
            'a'
        ];
        const checked = new Set();
        for (const sel of selectors) {
            const list = document.querySelectorAll(sel);
            for (const el of list) {
                if (checked.has(el)) continue;
                checked.add(el);
                if (el.id === 'options_handler' || el.closest('#custom-watcher-panel, #options_div')) continue;
                const txt = (el.textContent || '').trim();
                if (!/^\[?(op[cç][oõ]es|options)\]?$/i.test(txt)) continue;
                const r = el.getBoundingClientRect();
                if (r.width > 12 && r.height > 6 && r.left > 100 && r.top >= 0 && r.bottom < 160) {
                    return el;
                }
            }
        }
        return null;
    }

    function positionToggleAndPanel() {
        const toggle = document.getElementById('custom-watcher-toggle');
        const panel = document.getElementById('custom-watcher-panel');
        if (!toggle) return;

        if (document.body && toggle.parentNode !== document.body) {
            document.body.appendChild(toggle);
        }

        const vw = document.documentElement.clientWidth || window.innerWidth || 1280;
        const optBtn = findVisibleOptionsButton();

        if (optBtn) {
            const r = optBtn.getBoundingClientRect();
            const topPx = Math.max(2, Math.min(120, Math.round(r.top - 1)));
            const rightPx = Math.max(14, Math.min(Math.max(14, vw - 220), Math.round(vw - r.left + 10)));
            toggle.style.top = `${topPx}px`;
            toggle.style.right = `${rightPx}px`;
        } else {
            let topPx = 22;
            const bar = document.querySelector('div.boardlist');
            if (bar) {
                const br = bar.getBoundingClientRect();
                if (br.bottom > 10 && br.bottom < 100) {
                    topPx = Math.max(2, Math.round(br.bottom - 18));
                }
            }
            toggle.style.top = `${topPx}px`;
            toggle.style.right = '84px';
        }

        if (panel) {
            const tRect = toggle.getBoundingClientRect();
            const panelTop = tRect.bottom > 10 && tRect.bottom < 150 ? Math.ceil(tRect.bottom) + 6 : 52;
            panel.style.top = `${panelTop}px`;
            panel.classList.toggle('wide-mode', uiPrefs.wideMode);
        }
    }

    function renderFormattedBody(container, text) {
        const lines = (text || '').split('\n');
        lines.forEach((line, idx) => {
            const span = document.createElement('span');
            if (/^>>\d+/.test(line.trim())) {
                span.className = 'cw-line-quote';
            } else if (/^>/.test(line.trim())) {
                span.className = 'cw-line-greentext';
            }
            span.textContent = line;
            container.appendChild(span);
            if (idx < lines.length - 1) container.appendChild(document.createElement('br'));
        });
    }

    function syncRowZoomClass(rowEl) {
        if (!rowEl) return;
        const anyZoomed = Boolean(rowEl.querySelector('.cw-media-item.is-zoomed'));
        rowEl.classList.toggle('has-zoomed', anyZoomed);
    }

    function closeWatcherPanel() {
        const panel = document.getElementById('custom-watcher-panel');
        const toggle = document.getElementById('custom-watcher-toggle');
        if (panel) panel.classList.remove('open');
        if (toggle) toggle.classList.remove('is-open');
        revokeBlobUrls();
    }

    function buildWatcherUI() {
        if (document.getElementById('custom-watcher-toggle')) return;

        const toggle = document.createElement('span');
        toggle.id = 'custom-watcher-toggle';
        toggle.setAttribute('role', 'button');
        toggle.title = 'Abrir Thread Watcher e caixa de (You) Anti-404';
        toggle.addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            const panel = document.getElementById('custom-watcher-panel');
            if (!panel) return;
            const willOpen = !panel.classList.contains('open');
            positionToggleAndPanel();
            panel.classList.toggle('open', willOpen);
            toggle.classList.toggle('is-open', willOpen);
            if (willOpen) renderWatcherPanelContent();
            else revokeBlobUrls();
        });

        const panel = document.createElement('div');
        panel.id = 'custom-watcher-panel';
        if (uiPrefs.wideMode) panel.classList.add('wide-mode');

        const header = document.createElement('div');
        header.className = 'cw-header';

        const tabs = document.createElement('div');
        tabs.className = 'cw-tabs';

        const tabInbox = document.createElement('button');
        tabInbox.type = 'button';
        tabInbox.className = 'cw-tab-btn active';
        tabInbox.id = 'cw-tab-inbox';
        tabInbox.addEventListener('click', () => {
            watcherActiveTab = 'inbox';
            renderWatcherPanelContent();
        });

        const tabThreads = document.createElement('button');
        tabThreads.type = 'button';
        tabThreads.className = 'cw-tab-btn';
        tabThreads.id = 'cw-tab-threads';
        tabThreads.addEventListener('click', () => {
            watcherActiveTab = 'threads';
            renderWatcherPanelContent();
        });

        tabs.appendChild(tabInbox);
        tabs.appendChild(tabThreads);

        const controls = document.createElement('div');
        controls.className = 'cw-controls';

        const notifLabel = document.createElement('label');
        const notifCb = document.createElement('input');
        notifCb.type = 'checkbox';
        notifCb.id = 'cw-notif-cb';
        notifCb.checked = loadWatcherData().desktopNotif;
        notifCb.addEventListener('change', () => {
            const data = loadWatcherData();
            data.desktopNotif = notifCb.checked;
            saveWatcherData(data);
            if (notifCb.checked && 'Notification' in window && Notification.permission === 'default') {
                Notification.requestPermission();
            }
        });
        notifLabel.appendChild(notifCb);
        notifLabel.appendChild(document.createTextNode('Notif.'));

        const btnCheck = document.createElement('button');
        btnCheck.type = 'button';
        btnCheck.className = 'cw-act-btn';
        btnCheck.textContent = 'Checar';
        btnCheck.addEventListener('click', () => {
            btnCheck.textContent = '...';
            pollWatchedThreads(true).then(() => { btnCheck.textContent = 'Checar'; });
        });

        const btnWide = document.createElement('button');
        btnWide.type = 'button';
        btnWide.id = 'cw-btn-wide';
        btnWide.className = 'cw-act-btn' + (uiPrefs.wideMode ? ' active' : '');
        btnWide.textContent = uiPrefs.wideMode ? 'Normal' : 'Ampliar';
        btnWide.title = 'Alternar tamanho do painel entre Medio (~50% da tela) e Amplo (~74% da tela)';
        btnWide.addEventListener('click', () => {
            uiPrefs.wideMode = !uiPrefs.wideMode;
            saveUiPrefs();
            panel.classList.toggle('wide-mode', uiPrefs.wideMode);
            btnWide.classList.toggle('active', uiPrefs.wideMode);
            btnWide.textContent = uiPrefs.wideMode ? 'Normal' : 'Ampliar';
        });

        const btnClose = document.createElement('button');
        btnClose.type = 'button';
        btnClose.className = 'cw-act-btn';
        btnClose.textContent = '\u00D7';
        btnClose.addEventListener('click', closeWatcherPanel);

        controls.appendChild(notifLabel);
        controls.appendChild(btnCheck);
        controls.appendChild(btnWide);
        controls.appendChild(btnClose);

        header.appendChild(tabs);
        header.appendChild(controls);

        // Barra secundaria: filtros + opcao de 2o plano (desativada por padrao) + acoes rapidas
        const subbar = document.createElement('div');
        subbar.className = 'cw-subbar';
        subbar.id = 'cw-subbar';

        const subbarLeft = document.createElement('div');
        subbarLeft.className = 'cw-subbar-left';

        const unreadFilterLabel = document.createElement('label');
        unreadFilterLabel.id = 'cw-only-unread-wrap';
        const unreadFilterCb = document.createElement('input');
        unreadFilterCb.type = 'checkbox';
        unreadFilterCb.id = 'cw-only-unread-cb';
        unreadFilterCb.checked = uiPrefs.onlyUnread;
        unreadFilterCb.addEventListener('change', () => {
            uiPrefs.onlyUnread = unreadFilterCb.checked;
            saveUiPrefs();
            renderWatcherPanelContent();
        });
        unreadFilterLabel.appendChild(unreadFilterCb);
        unreadFilterLabel.appendChild(document.createTextNode('So nao lidos'));

        const bgPollLabel = document.createElement('label');
        bgPollLabel.title = 'Continuar checando fios a cada 90s mesmo com a aba em segundo plano (desativado por padrao)';
        const bgPollCb = document.createElement('input');
        bgPollCb.type = 'checkbox';
        bgPollCb.id = 'cw-bg-poll-cb';
        bgPollCb.checked = uiPrefs.bgPoll;
        bgPollCb.addEventListener('change', () => {
            uiPrefs.bgPoll = bgPollCb.checked;
            saveUiPrefs();
        });
        bgPollLabel.appendChild(bgPollCb);
        bgPollLabel.appendChild(document.createTextNode('Checar em 2o plano'));

        subbarLeft.appendChild(unreadFilterLabel);
        subbarLeft.appendChild(bgPollLabel);

        const subbarActions = document.createElement('div');
        subbarActions.className = 'cw-subbar-actions';

        const btnMarkAll = document.createElement('button');
        btnMarkAll.type = 'button';
        btnMarkAll.id = 'cw-btn-mark-all';
        btnMarkAll.className = 'cw-act-btn';
        btnMarkAll.textContent = 'Ler tudo';
        btnMarkAll.addEventListener('click', () => {
            const data = loadWatcherData();
            let changed = false;
            data.inbox.forEach(i => {
                if (!i.read) {
                    i.read = true;
                    changed = true;
                }
            });
            if (changed) {
                saveWatcherData(data);
                updateWatcherUI(true);
            }
        });

        const btnClear = document.createElement('button');
        btnClear.type = 'button';
        btnClear.id = 'cw-btn-clear';
        btnClear.className = 'cw-act-btn';
        btnClear.textContent = 'Limpar lidos';
        btnClear.addEventListener('click', () => {
            const data = loadWatcherData();
            const removedItems = [];
            if (watcherActiveTab === 'inbox') {
                data.inbox.forEach(i => {
                    if (i.read) removedItems.push(i);
                });
                data.inbox = data.inbox.filter(i => !i.read);
            } else {
                Object.keys(data.threads).forEach(k => {
                    if (data.threads[k].dead) {
                        delete data.threads[k];
                        threadHtmlSignatureCache.delete(k);
                    }
                });
            }
            saveWatcherData(data);
            updateWatcherUI(true);
            removedItems.forEach(removeItemMediaFromDB);
        });

        subbarActions.appendChild(btnMarkAll);
        subbarActions.appendChild(btnClear);

        subbar.appendChild(subbarLeft);
        subbar.appendChild(subbarActions);

        const body = document.createElement('div');
        body.className = 'cw-body';
        body.id = 'cw-panel-body';

        panel.appendChild(header);
        panel.appendChild(subbar);
        panel.appendChild(body);

        document.body.appendChild(toggle);
        document.body.appendChild(panel);
        positionToggleAndPanel();
    }

    function updateWatcherUI(rerenderPanel) {
        buildWatcherUI();
        const data = loadWatcherData();
        const unreadYou = data.inbox.filter(i => !i.read).length;
        const watchedCount = Object.keys(data.threads).length;
        const unreadRepliesTotal = Object.values(data.threads).reduce((sum, t) => sum + (t.unreadReplies || 0), 0);

        const toggle = document.getElementById('custom-watcher-toggle');
        if (toggle) {
            toggle.classList.toggle('has-you', unreadYou > 0);
            toggle.textContent = '';

            const s1 = document.createElement('span');
            s1.textContent = `Watcher (${watchedCount}${unreadRepliesTotal > 0 ? ' +' + unreadRepliesTotal : ''})`;

            const s2 = document.createElement('span');
            s2.className = unreadYou > 0 ? 'cw-badge-you' : 'cw-badge-zero';
            s2.textContent = `(You) ${unreadYou}`;

            toggle.appendChild(s1);
            toggle.appendChild(s2);
        }

        const panel = document.getElementById('custom-watcher-panel');
        if (rerenderPanel && panel && panel.classList.contains('open')) {
            renderWatcherPanelContent();
        }
    }

    function renderMediaAttachments(row, item, mySeq) {
        const hasNewFiles = Array.isArray(item.files) && item.files.length > 0;
        if (!hasNewFiles && !item.hasThumb) return;

        const mediaCol = document.createElement('div');
        mediaCol.className = 'cw-media-col';

        if (hasNewFiles) {
            for (const f of item.files) {
                const wrap = document.createElement('div');
                wrap.className = 'cw-media-item';

                if (f.fullSaved && f.mediaType === 'video') {
                    const video = document.createElement('video');
                    video.className = 'cw-video';
                    video.controls = true;
                    video.playsInline = true;
                    video.preload = 'metadata';
                    wrap.appendChild(video);

                    const meta = document.createElement('div');
                    meta.className = 'cw-media-meta';

                    const badge = document.createElement('span');
                    badge.className = 'cw-media-badge';
                    badge.textContent = `${f.ext || 'VIDEO'}${f.sizeBytes ? ' ' + formatBytes(f.sizeBytes) : ''}`;
                    meta.appendChild(badge);

                    const zoomBtn = document.createElement('span');
                    zoomBtn.className = 'cw-media-zoom-link';
                    zoomBtn.textContent = '[Ampliar]';
                    zoomBtn.addEventListener('click', () => {
                        const zoomed = !video.classList.contains('zoomed');
                        video.classList.toggle('zoomed', zoomed);
                        wrap.classList.toggle('is-zoomed', zoomed);
                        zoomBtn.textContent = zoomed ? '[Reduzir]' : '[Ampliar]';
                        syncRowZoomClass(row);
                    });
                    meta.appendChild(zoomBtn);
                    wrap.appendChild(meta);

                    ThumbDB.get(f.id).then(blob => {
                        if (!blob || mySeq !== watcherRenderSeq) return;
                        const url = URL.createObjectURL(blob);
                        activeBlobUrls.push(url);
                        video.src = url;
                    });
                    if (f.thumbId) {
                        ThumbDB.get(f.thumbId).then(blob => {
                            if (!blob || mySeq !== watcherRenderSeq) return;
                            const url = URL.createObjectURL(blob);
                            activeBlobUrls.push(url);
                            video.poster = url;
                        });
                    }
                } else {
                    const img = document.createElement('img');
                    img.className = 'cw-thumb';
                    img.alt = f.filename || 'midia';
                    img.title = f.fullSaved ? 'Clique para ver em resolucao real' : 'Miniatura salva (arquivo original acima do limite)';
                    img.addEventListener('click', () => {
                        const zoomed = !img.classList.contains('zoomed');
                        img.classList.toggle('zoomed', zoomed);
                        wrap.classList.toggle('is-zoomed', zoomed);
                        syncRowZoomClass(row);
                    });
                    wrap.appendChild(img);

                    const meta = document.createElement('div');
                    meta.className = 'cw-media-meta';

                    const badge = document.createElement('span');
                    badge.className = 'cw-media-badge' + (f.fullSaved ? '' : ' thumb-only');
                    if (f.fullSaved) {
                        badge.textContent = `${f.ext || 'IMG'}${f.sizeBytes ? ' ' + formatBytes(f.sizeBytes) : ''}`;
                    } else {
                        badge.textContent = `Miniatura${f.reason ? ' (' + f.reason + ')' : ''}`;
                    }
                    meta.appendChild(badge);
                    wrap.appendChild(meta);

                    ThumbDB.get(f.id).then(blob => {
                        if (!blob || mySeq !== watcherRenderSeq) return;
                        const url = URL.createObjectURL(blob);
                        activeBlobUrls.push(url);
                        img.src = url;
                    });
                }

                mediaCol.appendChild(wrap);
            }
        } else if (item.hasThumb) {
            // Compatibilidade com itens antigos salvos na v1/v2
            const wrap = document.createElement('div');
            wrap.className = 'cw-media-item';

            const img = document.createElement('img');
            img.className = 'cw-thumb';
            img.alt = 'thumb';
            img.addEventListener('click', () => {
                const zoomed = !img.classList.contains('zoomed');
                img.classList.toggle('zoomed', zoomed);
                wrap.classList.toggle('is-zoomed', zoomed);
                syncRowZoomClass(row);
            });
            wrap.appendChild(img);

            ThumbDB.get(item.key).then(blob => {
                if (!blob || mySeq !== watcherRenderSeq) return;
                const url = URL.createObjectURL(blob);
                activeBlobUrls.push(url);
                img.src = url;
            });

            mediaCol.appendChild(wrap);
        }

        row.appendChild(mediaCol);
    }

    function renderWatcherPanelContent() {
        const mySeq = ++watcherRenderSeq;
        revokeBlobUrls();

        const data = loadWatcherData();
        const body = document.getElementById('cw-panel-body');
        const tabInbox = document.getElementById('cw-tab-inbox');
        const tabThreads = document.getElementById('cw-tab-threads');
        const btnClear = document.getElementById('cw-btn-clear');
        const btnMarkAll = document.getElementById('cw-btn-mark-all');
        const onlyUnreadWrap = document.getElementById('cw-only-unread-wrap');
        const onlyUnreadCb = document.getElementById('cw-only-unread-cb');
        const bgPollCb = document.getElementById('cw-bg-poll-cb');
        const notifCb = document.getElementById('cw-notif-cb');
        if (!body || !tabInbox || !tabThreads) return;

        const prevScrollTop = body.scrollTop;
        const unreadYou = data.inbox.filter(i => !i.read).length;
        const threadEntries = Object.entries(data.threads);

        tabInbox.textContent = `(You) ${unreadYou}/${data.inbox.length}`;
        tabThreads.textContent = `Fios (${threadEntries.length})`;
        tabInbox.classList.toggle('active', watcherActiveTab === 'inbox');
        tabThreads.classList.toggle('active', watcherActiveTab === 'threads');

        if (btnClear) btnClear.textContent = watcherActiveTab === 'inbox' ? 'Limpar lidos' : 'Limpar 404';
        if (btnMarkAll) btnMarkAll.style.display = watcherActiveTab === 'inbox' ? '' : 'none';
        if (onlyUnreadWrap) onlyUnreadWrap.style.display = watcherActiveTab === 'inbox' ? 'inline-flex' : 'none';
        if (onlyUnreadCb) onlyUnreadCb.checked = uiPrefs.onlyUnread;
        if (bgPollCb) bgPollCb.checked = uiPrefs.bgPoll;
        if (notifCb) notifCb.checked = data.desktopNotif;

        body.textContent = '';

        if (watcherActiveTab === 'inbox') {
            const visibleItems = uiPrefs.onlyUnread ? data.inbox.filter(i => !i.read) : data.inbox;

            if (visibleItems.length === 0) {
                const empty = document.createElement('div');
                empty.className = 'cw-empty';
                empty.textContent = data.inbox.length === 0
                    ? 'Nenhum quote (You) capturado ainda. Poste em um fio ou clique em "+ Vigiar fio".'
                    : 'Todos os quotes (You) ja foram lidos. Desmarque "So nao lidos" para ver o historico.';
                body.appendChild(empty);
                return;
            }

            for (const item of visibleItems) {
                const card = document.createElement('div');
                card.className = 'cw-card' + (item.read ? '' : ' unread');

                const head = document.createElement('div');
                head.className = 'cw-card-head';

                const leftInfo = document.createElement('div');
                leftInfo.className = 'cw-card-title-wrap';

                const tagYou = document.createElement('span');
                tagYou.className = 'cw-tag-you';
                tagYou.textContent = 'YOU';
                leftInfo.appendChild(tagYou);
                leftInfo.appendChild(document.createTextNode(' '));

                if (item.threadDead) {
                    const tag404 = document.createElement('span');
                    tag404.className = 'cw-tag-404';
                    tag404.textContent = '404';
                    leftInfo.appendChild(tag404);
                    leftInfo.appendChild(document.createTextNode(' '));
                }

                const titleEl = document.createElement(item.threadDead ? 'span' : 'a');
                if (!item.threadDead) {
                    titleEl.href = `/${item.board}/res/${item.threadId}.html#${item.postId}`;
                    titleEl.target = '_blank';
                    titleEl.addEventListener('click', () => {
                        if (item.read) return;
                        const fresh = loadWatcherData();
                        const target = fresh.inbox.find(i => i.key === item.key);
                        if (target) target.read = true;
                        saveWatcherData(fresh);
                        updateWatcherUI(true);
                    });
                }
                titleEl.textContent = `/${item.board}/ No.${item.postId} - ${item.threadTitle}`;
                leftInfo.appendChild(titleEl);

                const metaStr = [item.authorId, item.timeText].filter(Boolean).join(' | ');
                if (metaStr) {
                    const metaSpan = document.createElement('div');
                    metaSpan.textContent = metaStr;
                    leftInfo.appendChild(metaSpan);
                }

                const rightBtns = document.createElement('div');
                rightBtns.style.display = 'inline-flex';
                rightBtns.style.gap = '4px';

                if (!item.read) {
                    const btnRead = document.createElement('button');
                    btnRead.type = 'button';
                    btnRead.className = 'cw-act-btn';
                    btnRead.textContent = 'Lido';
                    btnRead.addEventListener('click', () => {
                        const fresh = loadWatcherData();
                        const target = fresh.inbox.find(i => i.key === item.key);
                        if (target) target.read = true;
                        saveWatcherData(fresh);
                        updateWatcherUI(true);
                    });
                    rightBtns.appendChild(btnRead);
                }

                const btnDel = document.createElement('button');
                btnDel.type = 'button';
                btnDel.className = 'cw-act-btn';
                btnDel.textContent = '\u00D7';
                btnDel.addEventListener('click', () => {
                    const fresh = loadWatcherData();
                    fresh.inbox = fresh.inbox.filter(i => i.key !== item.key);
                    saveWatcherData(fresh);
                    updateWatcherUI(true);
                    removeItemMediaFromDB(item);
                });
                rightBtns.appendChild(btnDel);

                head.appendChild(leftInfo);
                head.appendChild(rightBtns);
                card.appendChild(head);

                if (item.quotedMySnippet || item.quotedMyFullText) {
                    const myBox = document.createElement('div');
                    myBox.className = 'cw-my-post-box';

                    const line = document.createElement('div');
                    line.className = 'cw-my-post-line';

                    const snipText = document.createElement('div');
                    snipText.className = 'cw-my-snippet-text';
                    const shortStr = `Seu post >>${item.quotedMyPostId}: ${item.quotedMySnippet || ''}`;
                    snipText.textContent = shortStr;
                    line.appendChild(snipText);

                    const hasLongerFull = Boolean(
                        item.quotedMyFullText &&
                        (item.quotedMyFullText.length > 110 || item.quotedMyFullText.includes('\n'))
                    );

                    if (hasLongerFull) {
                        const expBtn = document.createElement('span');
                        expBtn.className = 'cw-my-expand-btn';
                        expBtn.textContent = '[+ ver inteiro]';
                        expBtn.addEventListener('click', () => {
                            const willExpand = !myBox.classList.contains('expanded');
                            myBox.classList.toggle('expanded', willExpand);
                            expBtn.textContent = willExpand ? '[- recolher]' : '[+ ver inteiro]';
                            snipText.textContent = '';
                            if (willExpand) {
                                const hdr = document.createElement('div');
                                hdr.style.color = '#ff8c2e';
                                hdr.style.marginBottom = '3px';
                                hdr.textContent = `Seu post >>${item.quotedMyPostId}:`;
                                snipText.appendChild(hdr);
                                renderFormattedBody(snipText, item.quotedMyFullText);
                            } else {
                                snipText.textContent = shortStr;
                            }
                        });
                        line.appendChild(expBtn);
                    }

                    myBox.appendChild(line);
                    card.appendChild(myBox);
                }

                const row = document.createElement('div');
                row.className = 'cw-content-row';

                renderMediaAttachments(row, item, mySeq);

                const textBox = document.createElement('div');
                textBox.className = 'cw-reply-text';
                renderFormattedBody(textBox, item.bodyText || '(somente midia)');
                row.appendChild(textBox);

                card.appendChild(row);
                body.appendChild(card);
            }
        } else {
            if (threadEntries.length === 0) {
                const empty = document.createElement('div');
                empty.className = 'cw-empty';
                empty.textContent = 'Nenhum fio vigiado. Poste em um fio ou clique em "+ Vigiar fio".';
                body.appendChild(empty);
                return;
            }

            threadEntries
                .sort((a, b) => (b[1].addedAt || 0) - (a[1].addedAt || 0))
                .forEach(([key, t]) => {
                    const hasNew = (t.unreadReplies || 0) > 0;
                    const row = document.createElement('div');
                    row.className = 'cw-thread-row' + (t.dead ? ' dead' : '') + (hasNew ? ' has-new' : '');

                    const main = document.createElement('div');
                    main.className = 'cw-thread-main';

                    if (t.dead) {
                        const tag404 = document.createElement('span');
                        tag404.className = 'cw-tag-404';
                        tag404.textContent = '404';
                        main.appendChild(tag404);
                    }

                    const boardSpan = document.createElement('span');
                    boardSpan.className = 'cw-thread-board';
                    boardSpan.textContent = `/${t.board}/`;
                    main.appendChild(boardSpan);

                    const link = document.createElement(t.dead ? 'span' : 'a');
                    link.className = 'cw-thread-title';
                    if (!t.dead) {
                        link.href = t.url;
                        link.target = '_blank';
                    }
                    link.textContent = t.title;
                    link.title = t.title;
                    main.appendChild(link);

                    const right = document.createElement('div');
                    right.className = 'cw-thread-right';

                    if (t.isOp) {
                        const opTag = document.createElement('span');
                        opTag.className = 'cw-op-pill';
                        opTag.textContent = 'OP';
                        right.appendChild(opTag);
                    }

                    const countSpan = document.createElement('span');
                    countSpan.textContent = `${t.lastReplyCount || 0}p`;
                    countSpan.title = `Total de respostas: ${t.lastReplyCount || 0}${t.myPosts && t.myPosts.length ? ' | Seus posts: ' + t.myPosts.length : ''}`;
                    right.appendChild(countSpan);

                    if (hasNew) {
                        const unreadPill = document.createElement('span');
                        unreadPill.className = 'cw-unread-pill';
                        unreadPill.textContent = `+${t.unreadReplies}`;
                        right.appendChild(unreadPill);
                    }

                    const delBtn = document.createElement('button');
                    delBtn.type = 'button';
                    delBtn.className = 'cw-act-btn';
                    delBtn.textContent = '\u00D7';
                    delBtn.title = 'Parar de vigiar este fio';
                    delBtn.addEventListener('click', () => unwatchThread(key));
                    right.appendChild(delBtn);

                    row.appendChild(main);
                    row.appendChild(right);
                    body.appendChild(row);
                });
        }

        body.scrollTop = prevScrollTop;
    }

    // ==========================================
    // 6. BOTAO "+ VIGIAR FIO" NO TOPO DA THREAD
    // ==========================================

    function findExpandAllLink() {
        const byId = document.querySelector('#expand-all-images a, a#expand-all-images');
        if (byId) return byId;
        for (const a of document.querySelectorAll('a')) {
            const txt = (a.textContent || '').trim();
            if (/^(expandir|contrair|recolher)\s+todas\s+as\s+imagens$/i.test(txt) || /^(expand|shrink)\s+all\s+images$/i.test(txt)) {
                return a;
            }
        }
        return null;
    }

    function getOrCreateControlsBar(allowFallback) {
        let bar = document.getElementById('custom-thread-controls-bar');
        if (bar) return bar;

        const expandLink = findExpandAllLink();
        if (expandLink) {
            bar = document.createElement('span');
            bar.id = 'custom-thread-controls-bar';
            expandLink.insertAdjacentElement('afterend', bar);
            return bar;
        }

        if (!allowFallback) return null;

        let fallbackWrap = document.getElementById('custom-thread-controls-fallback');
        if (!fallbackWrap) {
            const threadEl = document.querySelector('div.thread');
            if (!threadEl || !threadEl.parentNode) return null;
            fallbackWrap = document.createElement('div');
            fallbackWrap.id = 'custom-thread-controls-fallback';
            threadEl.parentNode.insertBefore(fallbackWrap, threadEl);
        }

        bar = document.createElement('span');
        bar.id = 'custom-thread-controls-bar';
        fallbackWrap.appendChild(bar);
        return bar;
    }

    function insertOrderedControl(bar, el, order) {
        el.dataset.customCtrlOrder = String(order);
        const children = Array.from(bar.children);
        const nextSibling = children.find(child => {
            const o = parseInt(child.dataset.customCtrlOrder || '99', 10);
            return o > order;
        });
        if (nextSibling) {
            bar.insertBefore(el, nextSibling);
        } else {
            bar.appendChild(el);
        }
    }

    function updateThreadWatchButtonState() {
        const btn = document.getElementById('custom-watch-thread-btn');
        if (!btn || !isThreadPage() || isCatalogPage()) return;
        const key = `${getBoard()}:${getCurrentThreadId()}`;
        const data = loadWatcherData();
        const watching = Boolean(data.threads[key]);
        btn.classList.toggle('is-watching', watching);
        btn.textContent = watching ? '\u2713 Vigiando fio' : '+ Vigiar fio';
    }

    function attachWatchThreadButton(allowFallback) {
        try {
            if (!isThreadPage() || isCatalogPage()) return false;
            if (document.getElementById('custom-watch-thread-btn')) {
                updateThreadWatchButtonState();
                return true;
            }

            const bar = getOrCreateControlsBar(allowFallback);
            if (!bar) return false;

            const watchBtn = document.createElement('span');
            watchBtn.id = 'custom-watch-thread-btn';
            watchBtn.className = 'custom-watch-thread-btn';
            watchBtn.addEventListener('click', () => {
                const board = getBoard();
                const tid = getCurrentThreadId();
                if (!tid) return;
                const key = `${board}:${tid}`;
                const data = loadWatcherData();
                if (data.threads[key]) unwatchThread(key);
                else watchThread(board, tid, null, false);
            });

            insertOrderedControl(bar, watchBtn, 3);
            updateThreadWatchButtonState();
            return true;
        } catch (e) {
            return false;
        }
    }

    // ==========================================
    // 7. INICIALIZACAO
    // ==========================================

    function init() {
        injectStyle();
        buildWatcherUI();
        syncCurrentThreadState();
        updateWatcherUI(false);
        attachWatchThreadButton(false);

        setTimeout(() => {
            positionToggleAndPanel();
            syncCurrentThreadState();
        }, 1200);

        let attempts = 0;
        const waitTimer = setInterval(() => {
            attempts++;
            positionToggleAndPanel();
            const readyThread = !isThreadPage() || isCatalogPage() || attachWatchThreadButton(attempts >= 12);
            const hasOpt = Boolean(findVisibleOptionsButton());
            if ((readyThread && hasOpt) || attempts >= 20) {
                clearInterval(waitTimer);
            }
        }, 300);

        setTimeout(() => pollWatchedThreads(false), 4000);
        setInterval(() => pollWatchedThreads(false), POLL_INTERVAL_MS);

        // Ao voltar para a aba, faz uma checagem leve se ja passou do intervalo
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden) {
                setTimeout(() => pollWatchedThreads(false), 1800);
            }
        });

        // Fecha o painel ao clicar fora ou apertar Esc
        document.addEventListener('click', function (e) {
            const panel = document.getElementById('custom-watcher-panel');
            if (!panel || !panel.classList.contains('open')) return;
            const target = e.target;
            if (target && target.closest && (target.closest('#custom-watcher-panel') || target.closest('#custom-watcher-toggle'))) {
                return;
            }
            closeWatcherPanel();
        }, false);

        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') {
                const panel = document.getElementById('custom-watcher-panel');
                if (panel && panel.classList.contains('open')) closeWatcherPanel();
            }
        });

        window.addEventListener('resize', positionToggleAndPanel, { passive: true });

        // Auto-vigia quando voce posta no fio
        try {
            if (window.jQuery) {
                window.jQuery(document).on('ajax_after_post', function (e, response) {
                    try {
                        const board = getBoard();
                        const newPostId = response && response.id ? String(response.id) : null;
                        const redirMatch = response && typeof response.redirect === 'string'
                            ? response.redirect.match(/\/res\/(\d+)/i)
                            : null;
                        const threadId = getCurrentThreadId() || (redirMatch ? redirMatch[1] : newPostId);
                        if (threadId) {
                            const isOp = !getCurrentThreadId() && (!redirMatch || redirMatch[1] === newPostId);
                            watchThread(board, threadId, newPostId, isOp);
                        }
                    } catch (err) {}
                });
            }
        } catch (e) {}

        // Sincronizacao entre abas
        window.addEventListener('storage', function (e) {
            if (e.key === WATCHER_DATA_KEY) {
                updateWatcherUI(true);
                updateThreadWatchButtonState();
            } else if (e.key === WATCHER_PREFS_KEY) {
                uiPrefs = loadUiPrefs();
                const panel = document.getElementById('custom-watcher-panel');
                const btnWide = document.getElementById('cw-btn-wide');
                const bgPollCb = document.getElementById('cw-bg-poll-cb');
                if (panel) panel.classList.toggle('wide-mode', uiPrefs.wideMode);
                if (btnWide) {
                    btnWide.classList.toggle('active', uiPrefs.wideMode);
                    btnWide.textContent = uiPrefs.wideMode ? 'Normal' : 'Ampliar';
                }
                if (bgPollCb) bgPollCb.checked = uiPrefs.bgPoll;
                if (panel && panel.classList.contains('open')) renderWatcherPanelContent();
            }
        });
    }

    init();
})();