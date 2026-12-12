// ==UserScript==
// @name         1500chan [4/7] Ocultar Posts + Leitura 1x1 + Auto-Scroll + Quotes
// @namespace    1500chan-custom-suite
// @version      3.1
// @description  Minimizar respostas ([-]/[+]), modo Leitura 1x1 com escolha entre Manual (clique-clique-clique) e Auto, brilho verde acumulado, Desocultar tudo / Limpar lidos do fio, auto-scroll e preview/pulo em >>quotes minimizados
// @match        *://1500chan.org/*
// @match        *://*.1500chan.org/*
// @run-at       document-end
// @grant        none
// ==/UserScript==

(function () {
    'use strict';
    if (window.__c1500HidePostsLoaded) return;
    window.__c1500HidePostsLoaded = true;

    const HIDE_STORAGE_KEY = '1500chan_hidden_posts_v1';
    const AUTO_SCROLL_KEY = '1500chan_auto_scroll_next_v1';
    const STEP_READ_MODE_KEY = '1500chan_step_read_mode_v1';
    const STEP_READ_AUTO_KEY = '1500chan_step_read_auto_v1';
    const READ_STORAGE_KEY = '1500chan_read_posts_v1';

    const MAX_STORED = 5000;
    const SCROLL_TOP_MARGIN = 6;

    function isCatalogPage() {
        return /catalog/i.test(window.location.pathname) ||
            (document.body && document.body.classList.contains('theme-catalog')) ||
            Boolean(document.getElementById('Grid'));
    }

    if (isCatalogPage()) return;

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
            (document.body && document.body.classList.contains('active-thread'));
    }

    // ==========================================
    // 1. ESTILOS (OCULTAR + BRILHO VERDE LEITURA 1X1)
    // ==========================================

    function injectStyle() {
        if (document.getElementById('custom-post-hide-style')) return;
        const style = document.createElement('style');
        style.id = 'custom-post-hide-style';
        style.textContent = `
            div.post.reply.custom-post-hidden:not(.post-hover):not([id^="posthover"]):not([id^="post-hover"]):not(.inline):not(.custom-quote-preview) > :not(p.intro):not(.mentioned):not(.post_anchor) {
                display: none !important;
            }
            div.post.reply.custom-post-hidden:not(.post-hover):not([id^="posthover"]):not([id^="post-hover"]):not(.inline):not(.custom-quote-preview) {
                opacity: 0.55;
                padding-bottom: 2px !important;
            }
            div.post.reply.custom-post-hidden:not(.post-hover):not([id^="posthover"]):not([id^="post-hover"]):not(.inline):not(.custom-quote-preview) p.intro {
                margin-bottom: 0 !important;
            }
            p.intro span.custom-hide-post-btn {
                cursor: pointer;
                text-decoration: none !important;
                margin-right: 5px;
                font-family: monospace;
                user-select: none;
                display: inline-block;
                color: var(--accent-main, #ff6a00) !important;
            }
            p.intro span.custom-hide-post-btn::before { content: "["; }
            p.intro span.custom-hide-post-btn::after { content: "]"; }
            p.intro span.custom-hide-post-btn:hover,
            p.intro a.hide-thread-link:hover {
                color: var(--accent-main, #ff6a00) !important;
                text-decoration: none !important;
            }
            div.post-hover .custom-hide-post-btn,
            [id^="posthover"] .custom-hide-post-btn,
            [id^="post-hover"] .custom-hide-post-btn,
            .inline .custom-hide-post-btn,
            .custom-quote-preview .custom-hide-post-btn,
            div.post-hover .custom-read-badge,
            [id^="posthover"] .custom-read-badge,
            [id^="post-hover"] .custom-read-badge,
            .inline .custom-read-badge,
            .custom-quote-preview .custom-read-badge {
                display: none !important;
            }
            /* Selo check verde (so aparece em posts lidos no modo Leitura 1x1) */
            p.intro span.custom-read-badge {
                display: none;
                margin-right: 5px;
                font-family: monospace;
                font-size: 11px;
                font-weight: bold;
                color: #4ade80 !important;
                text-shadow: 0 0 7px rgba(74, 222, 128, 0.9);
                user-select: none;
                pointer-events: none;
            }
            body.custom-step-read-on div.post.reply.custom-post-read:not(.post-hover):not([id^="posthover"]):not([id^="post-hover"]):not(.inline):not(.custom-quote-preview) > p.intro > span.custom-read-badge {
                display: inline-block;
            }
            /* Espaco extra no fim da pagina no modo 1x1 para os ultimos posts alinharem no topo */
            body.custom-step-read-on {
                padding-bottom: 36vh !important;
            }
            /* Brilho verde acumulado nos posts ja lidos (minimizados) */
            @keyframes customReadGlowFlash {
                0% {
                    border-left-color: #bbf7d0;
                    box-shadow: inset 8px 0 26px rgba(74, 222, 128, 0.55), 0 0 20px rgba(34, 197, 94, 0.65);
                    background: linear-gradient(90deg, rgba(74, 222, 128, 0.30) 0%, rgba(34, 197, 94, 0.14) 55%, rgba(0, 0, 0, 0) 100%);
                }
                100% {
                    border-left-color: #22c55e;
                    box-shadow: inset 4px 0 14px rgba(34, 197, 94, 0.24), 0 0 10px rgba(34, 197, 94, 0.14);
                    background: linear-gradient(90deg, rgba(34, 197, 94, 0.16) 0%, rgba(16, 185, 129, 0.06) 50%, rgba(0, 0, 0, 0) 100%);
                }
            }
            body.custom-step-read-on div.post.reply.custom-post-hidden.custom-post-read:not(.post-hover):not([id^="posthover"]):not([id^="post-hover"]):not(.inline):not(.custom-quote-preview):not(.custom-jump-pulse) {
                opacity: 0.88 !important;
                border-color: rgba(34, 197, 94, 0.32) !important;
                border-left: 3px solid #22c55e !important;
                background: linear-gradient(90deg, rgba(34, 197, 94, 0.16) 0%, rgba(16, 185, 129, 0.06) 50%, rgba(0, 0, 0, 0) 100%) !important;
                box-shadow: inset 4px 0 14px rgba(34, 197, 94, 0.24), 0 0 10px rgba(34, 197, 94, 0.14) !important;
                transition: box-shadow 0.2s ease, border-color 0.2s ease, opacity 0.2s ease;
            }
            body.custom-step-read-on div.post.reply.custom-post-hidden.custom-post-read:not(.post-hover):not([id^="posthover"]):not([id^="post-hover"]):not(.inline):not(.custom-quote-preview):not(.custom-jump-pulse):hover {
                opacity: 1 !important;
                border-color: rgba(74, 222, 128, 0.55) !important;
                border-left-color: #4ade80 !important;
                box-shadow: inset 5px 0 18px rgba(74, 222, 128, 0.32), 0 0 14px rgba(34, 197, 94, 0.24) !important;
            }
            body.custom-step-read-on div.post.reply.custom-post-hidden.custom-post-read.custom-read-flash:not(.custom-jump-pulse) {
                animation: customReadGlowFlash 0.55s ease-out !important;
            }
            /* Post atualmente aberto no modo 1x1 (borda esmeralda discreta para nao atrapalhar leitura) */
            body.custom-step-read-on div.post.reply.custom-post-read:not(.custom-post-hidden):not(.post-hover):not([id^="posthover"]):not([id^="post-hover"]):not(.inline):not(.custom-quote-preview):not(.custom-jump-pulse) {
                border-left: 3px solid #4ade80 !important;
                box-shadow: inset 3px 0 12px rgba(74, 222, 128, 0.14) !important;
            }
            body.custom-step-read-on div.post.reply.custom-post-read:not(.post-hover):not([id^="posthover"]):not([id^="post-hover"]):not(.inline):not(.custom-quote-preview) > p.intro > span.custom-hide-post-btn {
                color: #4ade80 !important;
                text-shadow: 0 0 6px rgba(74, 222, 128, 0.65);
            }
            /* Checkbox Leitura 1x1, botao Manual/Auto e botao Desocultar tudo / Limpar lidos */
            .custom-stepread-ctrl {
                margin-left: 8px;
                display: inline-flex;
                align-items: center;
                gap: 4px;
                cursor: pointer;
                user-select: none;
                white-space: nowrap;
                font-size: 12px;
                vertical-align: middle;
            }
            .custom-stepread-ctrl input[type="checkbox"] {
                cursor: pointer;
                margin: 0;
            }
            .custom-stepread-ctrl.is-active {
                color: #4ade80 !important;
                text-shadow: 0 0 6px rgba(74, 222, 128, 0.45);
            }
            .custom-stepread-mode-btn {
                margin-left: 5px;
                cursor: pointer;
                user-select: none;
                white-space: nowrap;
                display: inline-block;
                padding: 1px 6px;
                border: 1px solid #3f3f3f;
                background: #000000;
                color: #a3a3a3 !important;
                font-size: 11px;
                font-family: monospace;
                vertical-align: middle;
                opacity: 0.72;
            }
            .custom-stepread-mode-btn:hover {
                opacity: 1;
                border-color: #4ade80;
                color: #ffffff !important;
                background: #052e16;
            }
            body.custom-step-read-on .custom-stepread-mode-btn {
                opacity: 1;
                border-color: #166534;
                color: #4ade80 !important;
            }
            body.custom-step-read-on .custom-stepread-mode-btn.is-auto {
                background: #052e16;
                border-color: #4ade80;
                color: #bbf7d0 !important;
                box-shadow: 0 0 8px rgba(74, 222, 128, 0.35);
            }
            .custom-unhide-all-btn {
                margin-left: 8px;
                cursor: pointer;
                user-select: none;
                white-space: nowrap;
                display: inline-block;
                padding: 1px 6px;
                border: 1px solid #7a3000;
                background: #000000;
                color: #ff8c2e !important;
                font-size: 11px;
                font-family: monospace;
                vertical-align: middle;
            }
            .custom-unhide-all-btn:hover {
                background: #2b1100;
                border-color: #ff6a00;
                color: #ffffff !important;
            }
            body.custom-step-read-on .custom-unhide-all-btn {
                border-color: #166534;
                color: #4ade80 !important;
            }
            body.custom-step-read-on .custom-unhide-all-btn:hover {
                background: #052e16;
                border-color: #4ade80;
                color: #ffffff !important;
            }
            .custom-unhide-all-btn.is-empty {
                display: none !important;
            }
            .custom-unhide-all-btn.is-bottom {
                margin-left: 6px;
                margin-right: 4px;
            }
            #custom-thread-controls-fallback {
                margin: 4px 0 6px 4px;
                font-size: 12px;
            }
            div.custom-quote-preview {
                position: fixed !important;
                z-index: 99999 !important;
                pointer-events: none !important;
                margin: 0 !important;
                opacity: 1 !important;
                max-width: min(75vw, 760px) !important;
                max-height: 82vh !important;
                overflow: hidden !important;
                background: #000000 !important;
                border: 1px solid #e65c00 !important;
                border-left: 3px solid #ff6a00 !important;
                box-shadow: 0 6px 24px rgba(0, 0, 0, 0.95) !important;
                padding: 6px 10px !important;
            }
            div.custom-quote-preview img.post-image,
            div.custom-quote-preview img.full-image,
            div.custom-quote-preview video {
                max-width: 100% !important;
                max-height: 55vh !important;
                width: auto !important;
                height: auto !important;
            }
            @keyframes customJumpOutlinePulse {
                0%, 55% { outline: 2px solid #ff8c2e; outline-offset: 2px; filter: brightness(1.35); }
                28%, 100% { outline: 1px solid #b34700; outline-offset: 0px; filter: brightness(1); }
            }
            :root body div.post.reply.custom-jump-pulse,
            :root body div.post.op.custom-jump-pulse {
                opacity: 1 !important;
                background: #1f0c00 !important;
                border: 1px solid #ff6a00 !important;
                border-left: 3px solid #ff8c2e !important;
                box-shadow: 0 0 18px rgba(255, 106, 0, 0.65) !important;
                animation: customJumpOutlinePulse 1.4s ease-in-out 2;
            }
            :root body div.post.custom-jump-pulse p.intro a.post_no {
                background: #ff6a00 !important;
                color: #000000 !important;
                padding: 1px 4px !important;
                border-radius: 2px !important;
                font-weight: bold !important;
                text-decoration: none !important;
            }
            #custom-return-scroll-wrap {
                position: fixed;
                left: 14px;
                bottom: 52px;
                z-index: 99990;
                display: inline-flex;
                align-items: center;
                background: #000000;
                border: 1px solid #e65c00;
                box-shadow: 0 4px 16px rgba(0, 0, 0, 0.95);
                font-family: sans-serif;
                font-size: 12px;
                user-select: none;
            }
            #custom-return-scroll-btn {
                padding: 5px 10px;
                color: #ff8c2e;
                cursor: pointer;
                font-weight: bold;
            }
            #custom-return-scroll-btn:hover { background: #2b1100; color: #ffffff; }
            #custom-return-scroll-close {
                padding: 5px 8px;
                color: #8a4312;
                border-left: 1px solid #4d2000;
                cursor: pointer;
                font-weight: bold;
            }
            #custom-return-scroll-close:hover { background: #2b1100; color: #ff8c2e; }
        `;
        (document.head || document.documentElement).appendChild(style);
    }

    // ==========================================
    // 2. PERSISTENCIA (HIDES NORMAIS + LEITURA 1X1)
    // ==========================================

    function loadArrayKey(storageKey) {
        try {
            const data = JSON.parse(localStorage.getItem(storageKey) || '[]');
            return Array.isArray(data) ? data : [];
        } catch (e) {
            return [];
        }
    }

    function saveArrayKey(storageKey, list) {
        const trimmed = list.slice(-MAX_STORED);
        try {
            localStorage.setItem(storageKey, JSON.stringify(trimmed));
        } catch (e) {}
        return trimmed;
    }

    // Leitura 1x1 vem DESATIVADA por padrao
    function loadStepReadPref() {
        try {
            return localStorage.getItem(STEP_READ_MODE_KEY) === '1';
        } catch (e) {
            return false;
        }
    }

    function saveStepReadPref(val) {
        stepReadMode = Boolean(val);
        try {
            localStorage.setItem(STEP_READ_MODE_KEY, stepReadMode ? '1' : '0');
        } catch (e) {}
    }

    // Avanco automatico da Leitura 1x1 vem DESATIVADO por padrao (padrao = Manual "clique-clique-clique")
    function loadStepReadAutoPref() {
        try {
            return localStorage.getItem(STEP_READ_AUTO_KEY) === '1';
        } catch (e) {
            return false;
        }
    }

    function saveStepReadAutoPref(val) {
        stepReadAuto = Boolean(val);
        try {
            localStorage.setItem(STEP_READ_AUTO_KEY, stepReadAuto ? '1' : '0');
        } catch (e) {}
    }

    let hiddenList = loadArrayKey(HIDE_STORAGE_KEY);
    let hiddenSet = new Set(hiddenList);

    let readList = loadArrayKey(READ_STORAGE_KEY);
    let readSet = new Set(readList);

    let stepReadMode = loadStepReadPref();
    let stepReadAuto = loadStepReadAutoPref();

    function isStepReadActive() {
        return stepReadMode && isThreadPage();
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

    function cleanHoverOrInlineClone(node) {
        if (!node || node.nodeType !== 1) return;
        const targets = [];
        if (isCloneOrPreview(node)) targets.push(node);
        if (node.querySelectorAll) {
            node.querySelectorAll('.post-hover, [id^="posthover"], [id^="post-hover"], .inline').forEach(el => targets.push(el));
        }
        targets.forEach(el => {
            el.classList.remove('custom-post-hidden', 'custom-jump-pulse', 'custom-post-read', 'custom-read-flash');
            el.querySelectorAll('.custom-post-hidden, .custom-post-read, .custom-read-flash').forEach(child => {
                child.classList.remove('custom-post-hidden', 'custom-post-read', 'custom-read-flash');
            });
            el.querySelectorAll('.custom-hide-post-btn, .custom-read-badge').forEach(btn => btn.remove());
        });
    }

    function getPostKey(post) {
        const board = post.getAttribute('data-board') || getBoard();
        const rawId = post.id ? post.id.replace(/^reply_/, '') : '';
        return rawId ? `${board}:${rawId}` : null;
    }

    function stripNativeHideTitles(root) {
        try {
            if (!root || !root.querySelectorAll) return;
            root.querySelectorAll('.hide-thread-link').forEach(el => el.removeAttribute('title'));
        } catch (e) {}
    }

    function getCurrentThreadRoot() {
        const tid = getCurrentThreadId();
        if (tid) {
            const byId = document.getElementById('thread_' + tid);
            if (byId) return byId;
        }
        return document.querySelector('div.thread') || document;
    }

    function getThreadReplies() {
        const root = getCurrentThreadRoot();
        return Array.from(root.querySelectorAll('div.post.reply')).filter(p => !isCloneOrPreview(p));
    }

    function findMinimizedOpLink() {
        if (!isThreadPage()) return null;
        const root = getCurrentThreadRoot();
        const opLinks = root.querySelectorAll('div.post.op p.intro a');
        for (const a of opLinks) {
            const txt = (a.textContent || '').trim();
            if (txt === '[+]') return a;
        }
        return null;
    }

    function countHiddenInCurrentThread() {
        if (!isThreadPage()) return 0;
        let count = 0;
        getThreadReplies().forEach(post => {
            if (post.classList.contains('custom-post-hidden')) count++;
        });
        if (findMinimizedOpLink()) count++;
        return count;
    }

    function countReadInCurrentThread() {
        if (!isThreadPage()) return 0;
        let count = 0;
        getThreadReplies().forEach(post => {
            const key = getPostKey(post);
            if (key && readSet.has(key)) count++;
        });
        return count;
    }

    function updateActionButtons() {
        if (!isThreadPage()) return;
        const stepActive = isStepReadActive();

        if (document.body) {
            document.body.classList.toggle('custom-step-read-on', stepActive);
        }

        const cb = document.getElementById('custom-step-read-cb');
        if (cb) cb.checked = stepReadMode;
        const lbl = document.getElementById('custom-step-read-label');
        if (lbl) lbl.classList.toggle('is-active', stepReadMode);

        const modeBtn = document.getElementById('custom-step-read-mode-btn');
        if (modeBtn) {
            modeBtn.textContent = stepReadAuto ? '1x1: Auto' : '1x1: Manual';
            modeBtn.classList.toggle('is-auto', stepReadAuto);
            modeBtn.title = stepReadAuto
                ? 'Modo Auto: fechar um post ja abre o proximo automaticamente. Clique para mudar para Manual (clique-clique-clique).'
                : 'Modo Manual (clique-clique-clique): fechar um post rola ate o proximo ainda minimizado para voce abrir clicando em [+]. Clique para mudar para Auto.';
        }

        const count = stepActive ? countReadInCurrentThread() : countHiddenInCurrentThread();
        const text = stepActive ? `Limpar lidos (${count})` : `Desocultar tudo (${count})`;
        const title = stepActive
            ? 'Limpa as marcacoes verdes de lido somente deste fio e recolhe as respostas'
            : 'Restaura todos os posts ocultos somente deste fio';

        document.querySelectorAll('.custom-unhide-all-btn').forEach(btn => {
            btn.textContent = text;
            btn.title = title;
            btn.classList.toggle('is-empty', count === 0);
        });
    }

    function markPostRead(post, withFlash) {
        if (!post) return;
        const key = getPostKey(post);
        post.classList.add('custom-post-read');
        if (key && !readSet.has(key)) {
            const latest = loadArrayKey(READ_STORAGE_KEY);
            if (!latest.includes(key)) {
                latest.push(key);
                readList = saveArrayKey(READ_STORAGE_KEY, latest);
            } else {
                readList = latest;
            }
            readSet = new Set(readList);
        }
        if (withFlash) {
            if (post._customReadFlashTimer) clearTimeout(post._customReadFlashTimer);
            post.classList.remove('custom-read-flash');
            void post.offsetWidth;
            post.classList.add('custom-read-flash');
            post._customReadFlashTimer = setTimeout(() => {
                post.classList.remove('custom-read-flash');
                post._customReadFlashTimer = null;
            }, 600);
        }
    }

    function clearReadInCurrentThread() {
        if (!isThreadPage()) return;
        const keysToRemove = new Set();

        getThreadReplies().forEach(post => {
            const key = getPostKey(post);
            const btn = post.querySelector(':scope > p.intro > span.custom-hide-post-btn');
            if (key && readSet.has(key)) keysToRemove.add(key);
            post.classList.remove('custom-post-read', 'custom-read-flash');
            // Em Leitura 1x1, recolhe todas as respostas de volta ao estado inicial limpo
            applyVisualHide(post, btn, true);
        });

        if (keysToRemove.size > 0) {
            const latest = loadArrayKey(READ_STORAGE_KEY);
            readList = saveArrayKey(READ_STORAGE_KEY, latest.filter(k => !keysToRemove.has(k)));
            readSet = new Set(readList);
        }

        updateActionButtons();
    }

    function unhideAllInCurrentThread() {
        if (!isThreadPage()) return;
        if (isStepReadActive()) {
            clearReadInCurrentThread();
            return;
        }

        const keysToRemove = new Set();
        getThreadReplies().forEach(post => {
            const key = getPostKey(post);
            if (post.classList.contains('custom-post-hidden') || (key && hiddenSet.has(key))) {
                const btn = post.querySelector(':scope > p.intro > span.custom-hide-post-btn');
                setPostHiddenNormal(post, btn, false, false);
                if (key) keysToRemove.add(key);
            }
        });

        if (keysToRemove.size > 0) {
            const latest = loadArrayKey(HIDE_STORAGE_KEY);
            hiddenList = saveArrayKey(HIDE_STORAGE_KEY, latest.filter(k => !keysToRemove.has(k)));
            hiddenSet = new Set(hiddenList);
        }

        const opPlusLink = findMinimizedOpLink();
        if (opPlusLink) {
            try { opPlusLink.click(); } catch (e) {}
        }

        updateActionButtons();
        setTimeout(updateActionButtons, 80);
    }

    // ==========================================
    // 3. AUTO-SCROLL, LEITURA 1X1 E BOTAO VOLTAR
    // ==========================================

    const returnScrollStack = [];

    function removeReturnButton() {
        const existing = document.getElementById('custom-return-scroll-wrap');
        if (existing) existing.remove();
    }

    function renderReturnButton() {
        if (returnScrollStack.length === 0) {
            removeReturnButton();
            return;
        }
        let wrap = document.getElementById('custom-return-scroll-wrap');
        if (!wrap) {
            wrap = document.createElement('div');
            wrap.id = 'custom-return-scroll-wrap';

            const backBtn = document.createElement('span');
            backBtn.id = 'custom-return-scroll-btn';
            backBtn.textContent = '\u21A9 Voltar';
            backBtn.addEventListener('click', function () {
                const prevY = returnScrollStack.pop();
                if (typeof prevY === 'number') {
                    window.scrollTo({ top: Math.max(0, prevY), behavior: 'smooth' });
                }
                renderReturnButton();
            });

            const closeBtn = document.createElement('span');
            closeBtn.id = 'custom-return-scroll-close';
            closeBtn.textContent = '\u00D7';
            closeBtn.addEventListener('click', function () {
                returnScrollStack.length = 0;
                removeReturnButton();
            });

            wrap.appendChild(backBtn);
            wrap.appendChild(closeBtn);
            document.body.appendChild(wrap);
        }
    }

    function pulseTargetPost(postEl) {
        if (!postEl) return;
        if (postEl._customPulseTimer) clearTimeout(postEl._customPulseTimer);
        postEl.classList.remove('custom-jump-pulse');
        void postEl.offsetWidth;
        postEl.classList.add('custom-jump-pulse');
        postEl._customPulseTimer = setTimeout(() => {
            postEl.classList.remove('custom-jump-pulse');
            postEl._customPulseTimer = null;
        }, 2900);
    }

    function getTopBarOffset() {
        let barBottom = 0;
        const bars = document.querySelectorAll('div.boardlist');
        for (const bar of bars) {
            const style = window.getComputedStyle(bar);
            const rect = bar.getBoundingClientRect();
            if ((style.position === 'fixed' || style.position === 'sticky') && rect.top <= 10 && rect.bottom > barBottom && rect.bottom < 120) {
                barBottom = Math.ceil(rect.bottom);
            }
        }
        const optionsBtn = document.querySelector('#options_handler, div.boardlist .sub:last-child');
        if (optionsBtn) {
            const optRect = optionsBtn.getBoundingClientRect();
            if (optRect.top >= 0 && optRect.bottom > barBottom && optRect.bottom < 120) {
                barBottom = Math.ceil(optRect.bottom);
            }
        }
        return (barBottom || 36) + SCROLL_TOP_MARGIN;
    }

    function scrollPostToTop(postEl) {
        if (!postEl) return;
        requestAnimationFrame(() => {
            const rect = postEl.getBoundingClientRect();
            const targetY = window.scrollY + rect.top - getTopBarOffset();
            window.scrollTo({ top: Math.max(0, targetY), behavior: 'smooth' });
        });
    }

    function jumpToMinimizedPost(postEl) {
        if (!postEl) return;
        returnScrollStack.push(window.scrollY);
        renderReturnButton();

        const rect = postEl.getBoundingClientRect();
        const targetY = window.scrollY + rect.top - getTopBarOffset() - 40;
        window.scrollTo({ top: Math.max(0, targetY), behavior: 'smooth' });
        pulseTargetPost(postEl);
    }

    function isAutoScrollEnabled() {
        try { return localStorage.getItem(AUTO_SCROLL_KEY) !== '0'; } catch (e) { return true; }
    }

    function setAutoScrollEnabled(enabled) {
        try { localStorage.setItem(AUTO_SCROLL_KEY, enabled ? '1' : '0'); } catch (e) {}
        document.querySelectorAll('.custom-auto-scroll-cb').forEach(cb => { cb.checked = enabled; });
    }

    function findScrollAnchor(currentPost) {
        const allPosts = Array.from(document.querySelectorAll('div.post.op, div.post.reply'))
            .filter(p => !isCloneOrPreview(p));
        const idx = allPosts.indexOf(currentPost);
        if (idx === -1) return null;
        for (let i = idx + 1; i < allPosts.length; i++) {
            const candidate = allPosts[i];
            if (!candidate.classList.contains('custom-post-hidden') && candidate.offsetParent !== null) {
                return candidate;
            }
        }
        return null;
    }

    function scrollToNextPost(currentPost) {
        try {
            if (!isAutoScrollEnabled() || !isThreadPage()) return;
            requestAnimationFrame(() => {
                const anchorPost = findScrollAnchor(currentPost);
                if (!anchorPost) return;
                const rect = anchorPost.getBoundingClientRect();
                const targetY = window.scrollY + rect.top - getTopBarOffset();
                window.scrollTo({ top: Math.max(0, targetY), behavior: 'smooth' });
            });
        } catch (e) {}
    }

    function setupOpMinimizeScroll() {
        document.addEventListener('click', function (e) {
            if (!isThreadPage()) return;
            const link = e.target && e.target.closest ? e.target.closest('div.post.op p.intro a') : null;
            if (!link) return;
            const txt = (link.textContent || '').trim();
            if (txt !== '[-]' && txt !== '[+]') return;
            const opPost = link.closest('div.post.op');
            setTimeout(() => {
                if (txt === '[-]' && !isStepReadActive() && isAutoScrollEnabled() && opPost && (link.textContent || '').trim() === '[+]') {
                    scrollToNextPost(opPost);
                }
                updateActionButtons();
            }, 40);
        });
    }

    function applyVisualHide(post, btn, hide) {
        if (hide) {
            post.classList.add('custom-post-hidden');
            if (btn) {
                btn.classList.add('is-hidden');
                btn.textContent = '+';
            }
            post.querySelectorAll('video, audio').forEach(el => { try { el.pause(); } catch (e) {} });
        } else {
            post.classList.remove('custom-post-hidden', 'custom-jump-pulse');
            if (btn) {
                btn.classList.remove('is-hidden');
                btn.textContent = '\u2212';
            }
        }
    }

    function setPostHiddenNormal(post, btn, hide, persist) {
        const key = getPostKey(post);
        applyVisualHide(post, btn, hide);
        if (hide) {
            if (persist && key) {
                const latest = loadArrayKey(HIDE_STORAGE_KEY);
                if (!latest.includes(key)) {
                    latest.push(key);
                    hiddenList = saveArrayKey(HIDE_STORAGE_KEY, latest);
                } else {
                    hiddenList = latest;
                }
                hiddenSet = new Set(hiddenList);
            }
            if (persist) {
                scrollToNextPost(post);
                updateActionButtons();
            }
        } else {
            if (persist && key) {
                const latest = loadArrayKey(HIDE_STORAGE_KEY);
                if (latest.includes(key)) {
                    hiddenList = saveArrayKey(HIDE_STORAGE_KEY, latest.filter(k => k !== key));
                } else {
                    hiddenList = latest;
                }
                hiddenSet = new Set(hiddenList);
            }
            if (persist) {
                updateActionButtons();
            }
        }
    }

    function handleStepReadToggle(post, btn, keepOthersOpen) {
        const isCurrentlyHidden = post.classList.contains('custom-post-hidden');
        const allReplies = getThreadReplies();

        if (!stepReadAuto) {
            // MODO MANUAL (clique-clique-clique):
            // Abrir -> expande e alinha no topo; Fechar -> brilha verde, recolhe e rola ate o proximo ainda minimizado
            if (isCurrentlyHidden) {
                applyVisualHide(post, btn, false);
                markPostRead(post, false);
                scrollPostToTop(post);
            } else {
                markPostRead(post, true);
                applyVisualHide(post, btn, true);
                const idx = allReplies.indexOf(post);
                const nextPost = idx !== -1 && idx + 1 < allReplies.length ? allReplies[idx + 1] : null;
                if (nextPost) {
                    scrollPostToTop(nextPost);
                }
            }
            updateActionButtons();
            return;
        }

        // MODO AUTO:
        // Abrir -> fecha os outros abertos (exceto com Ctrl/Shift), abre e alinha no topo
        // Fechar -> brilha verde, recolhe e ja abre o proximo automaticamente
        if (isCurrentlyHidden) {
            if (!keepOthersOpen) {
                for (const other of allReplies) {
                    if (other === post || other.classList.contains('custom-post-hidden')) continue;
                    const otherBtn = other.querySelector(':scope > p.intro > span.custom-hide-post-btn');
                    markPostRead(other, true);
                    applyVisualHide(other, otherBtn, true);
                }
            }
            applyVisualHide(post, btn, false);
            markPostRead(post, false);
            scrollPostToTop(post);
            updateActionButtons();
        } else {
            markPostRead(post, true);
            applyVisualHide(post, btn, true);

            if (!keepOthersOpen) {
                const idx = allReplies.indexOf(post);
                const nextPost = idx !== -1 && idx + 1 < allReplies.length ? allReplies[idx + 1] : null;
                if (nextPost) {
                    const nextBtn = nextPost.querySelector(':scope > p.intro > span.custom-hide-post-btn');
                    applyVisualHide(nextPost, nextBtn, false);
                    markPostRead(nextPost, false);
                    scrollPostToTop(nextPost);
                }
            }
            updateActionButtons();
        }
    }

    function applyCurrentModeToAllReplies() {
        const stepActive = isStepReadActive();
        getThreadReplies().forEach(post => {
            const btn = post.querySelector(':scope > p.intro > span.custom-hide-post-btn');
            const key = getPostKey(post);
            if (stepActive) {
                post.classList.toggle('custom-post-read', Boolean(key && readSet.has(key)));
                applyVisualHide(post, btn, true);
            } else {
                post.classList.remove('custom-read-flash');
                const shouldHide = Boolean(key && hiddenSet.has(key));
                applyVisualHide(post, btn, shouldHide);
            }
        });
        updateActionButtons();
    }

    function processPost(post) {
        try {
            if (!post || isCloneOrPreview(post) || post.dataset.customHideInit === '1') return;
            const intro = post.querySelector(':scope > p.intro');
            if (!intro) return;
            post.dataset.customHideInit = '1';

            const btn = document.createElement('span');
            btn.setAttribute('role', 'button');
            btn.className = 'custom-hide-post-btn';
            btn.textContent = '\u2212';

            const badge = document.createElement('span');
            badge.className = 'custom-read-badge';
            badge.textContent = '\u2713';
            badge.title = 'Post lido';

            btn.addEventListener('click', function (e) {
                e.preventDefault();
                e.stopPropagation();
                if (isStepReadActive()) {
                    handleStepReadToggle(post, btn, e.ctrlKey || e.shiftKey);
                } else {
                    setPostHiddenNormal(post, btn, !post.classList.contains('custom-post-hidden'), true);
                }
            });

            intro.insertBefore(badge, intro.firstChild);
            intro.insertBefore(btn, intro.firstChild);

            const key = getPostKey(post);
            if (key && readSet.has(key)) {
                post.classList.add('custom-post-read');
            }

            if (isStepReadActive()) {
                applyVisualHide(post, btn, true);
            } else if (key && hiddenSet.has(key)) {
                setPostHiddenNormal(post, btn, true, false);
            }
        } catch (e) {}
    }

    function syncExistingPostsWithStorage() {
        const stepActive = isStepReadActive();
        getThreadReplies().forEach(post => {
            const key = getPostKey(post);
            if (!key) return;
            post.classList.toggle('custom-post-read', readSet.has(key));
            if (!stepActive) {
                const shouldHide = hiddenSet.has(key);
                const isHidden = post.classList.contains('custom-post-hidden');
                if (shouldHide !== isHidden) {
                    const btn = post.querySelector(':scope > p.intro > span.custom-hide-post-btn');
                    setPostHiddenNormal(post, btn, shouldHide, false);
                }
            }
        });
        updateActionButtons();
    }

    function scanPosts(root) {
        try {
            if (!root || !root.querySelectorAll) return;
            cleanHoverOrInlineClone(root);
            stripNativeHideTitles(root);
            if (root.matches && root.matches('div.post.reply')) processPost(root);
            root.querySelectorAll('div.post.reply').forEach(processPost);
            updateActionButtons();
        } catch (e) {}
    }

    // ==========================================
    // 4. PREVIEW E CLIQUE EM QUOTES MINIMIZADOS
    // ==========================================

    let activeHoverLink = null;
    let activePreviewEl = null;
    let lastMouseX = 0;
    let lastMouseY = 0;
    let previewPosRaf = 0;

    function removeCustomPreview() {
        if (previewPosRaf) {
            cancelAnimationFrame(previewPosRaf);
            previewPosRaf = 0;
        }
        if (activePreviewEl) {
            activePreviewEl.remove();
            activePreviewEl = null;
        }
    }

    function positionPreview(el, clientX, clientY) {
        if (!el) return;
        const margin = 12;
        const offset = 16;
        const rect = el.getBoundingClientRect();
        let left = clientX + offset;
        let top = clientY + offset;
        if (left + rect.width > window.innerWidth - margin) left = Math.max(margin, window.innerWidth - rect.width - margin);
        if (top + rect.height > window.innerHeight - margin) top = Math.max(margin, clientY - rect.height - offset);
        el.style.left = `${left}px`;
        el.style.top = `${top}px`;
    }

    function findMinimizedTarget(postId) {
        const reply = document.getElementById('reply_' + postId);
        if (reply && reply.classList.contains('custom-post-hidden')) return { type: 'reply', el: reply };
        const op = document.getElementById('op_' + postId) || document.querySelector(`#thread_${postId} > div.post.op`);
        if (op) {
            const body = op.querySelector('.body');
            const thread = op.closest('.thread');
            const files = thread ? thread.querySelector(':scope > .files') : null;
            const bodyHidden = body && window.getComputedStyle(body).display === 'none';
            const filesHidden = files && window.getComputedStyle(files).display === 'none';
            if (bodyHidden || filesHidden || op.classList.contains('hidden')) return { type: 'op', el: op, files: files };
        }
        return null;
    }

    function sanitizePreviewClone(clone) {
        clone.removeAttribute('id');
        clone.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
        clone.querySelectorAll('.custom-hide-post-btn, .custom-read-badge, .hide-thread-link').forEach(el => el.remove());
        clone.querySelectorAll('video, audio').forEach(media => {
            media.removeAttribute('autoplay');
            media.muted = true;
            try { media.pause(); } catch (e) {}
        });
    }

    function buildPreviewElement(target) {
        const wrapper = document.createElement('div');
        wrapper.className = 'post reply post-hover custom-quote-preview';
        if (target.type === 'reply') {
            const clone = target.el.cloneNode(true);
            clone.classList.remove('custom-post-hidden', 'highlighted', 'custom-jump-pulse', 'custom-post-read', 'custom-read-flash');
            sanitizePreviewClone(clone);
            while (clone.firstChild) wrapper.appendChild(clone.firstChild);
        } else {
            const opClone = target.el.cloneNode(true);
            opClone.classList.remove('hidden', 'custom-jump-pulse');
            sanitizePreviewClone(opClone);
            opClone.querySelectorAll('[style*="display: none"], [style*="display:none"]').forEach(el => { el.style.display = ''; });
            if (target.files) {
                const filesClone = target.files.cloneNode(true);
                filesClone.style.display = '';
                sanitizePreviewClone(filesClone);
                filesClone.querySelectorAll('img.full-image').forEach(el => el.remove());
                filesClone.querySelectorAll('[style*="display: none"], [style*="display:none"]').forEach(el => {
                    el.style.display = '';
                });
                wrapper.appendChild(filesClone);
            }
            while (opClone.firstChild) wrapper.appendChild(opClone.firstChild);
        }
        return wrapper;
    }

    function getQuoteLinkMatch(targetEl) {
        if (!targetEl || targetEl.nodeType !== 1) return null;
        const link = targetEl.tagName === 'A' ? targetEl : (targetEl.closest ? targetEl.closest('a') : null);
        if (!link || link.closest('#custom-watcher-panel')) return null;
        const txt = (link.textContent || '').trim();
        if (!txt.startsWith('>>')) return null;
        const match = txt.match(/^>>(\d+)/);
        return match ? { link, postId: match[1] } : null;
    }

    function setupMinimizedQuoteInteractions() {
        document.addEventListener('click', function (e) {
            if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
            const info = getQuoteLinkMatch(e.target);
            if (!info) return;
            const target = findMinimizedTarget(info.postId);
            if (!target || !target.el) return;
            e.preventDefault();
            e.stopPropagation();
            activeHoverLink = null;
            removeCustomPreview();
            jumpToMinimizedPost(target.el);
        }, true);

        document.addEventListener('mouseover', function (e) {
            const info = getQuoteLinkMatch(e.target);
            if (!info) return;
            const target = findMinimizedTarget(info.postId);
            if (!target) return;
            const { link, postId } = info;
            activeHoverLink = link;
            lastMouseX = e.clientX;
            lastMouseY = e.clientY;
            setTimeout(function () {
                if (activeHoverLink !== link) return;
                const nativeHover = document.querySelector(`#posthover${postId}, #post-hover-${postId}, .post-hover:not(.custom-quote-preview)`);
                if (nativeHover && window.getComputedStyle(nativeHover).display !== 'none') {
                    cleanHoverOrInlineClone(nativeHover);
                    removeCustomPreview();
                    return;
                }
                removeCustomPreview();
                activePreviewEl = buildPreviewElement(target);
                document.body.appendChild(activePreviewEl);
                positionPreview(activePreviewEl, lastMouseX, lastMouseY);
            }, 15);
        });

        document.addEventListener('mousemove', function (e) {
            if (!activeHoverLink) return;
            lastMouseX = e.clientX;
            lastMouseY = e.clientY;
            if (activePreviewEl && !previewPosRaf) {
                previewPosRaf = requestAnimationFrame(() => {
                    previewPosRaf = 0;
                    if (activePreviewEl) positionPreview(activePreviewEl, lastMouseX, lastMouseY);
                });
            }
        }, { passive: true });

        document.addEventListener('mouseout', function (e) {
            if (!activeHoverLink) return;
            const leftLink = e.target && e.target.closest ? e.target.closest('a') : null;
            if (leftLink === activeHoverLink && (!e.relatedTarget || !activeHoverLink.contains(e.relatedTarget))) {
                activeHoverLink = null;
                removeCustomPreview();
            }
        });

        window.addEventListener('scroll', function () {
            if (activePreviewEl) {
                activeHoverLink = null;
                removeCustomPreview();
            }
        }, { passive: true });
    }

    // ==========================================
    // 5. CONTROLES (LEITURA 1X1 + MANUAL/AUTO + DESOCULTAR/LIMPAR + OPCOES)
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

    function createUnhideAllButton(id, isBottom) {
        const btn = document.createElement('span');
        btn.id = id;
        btn.setAttribute('role', 'button');
        btn.className = 'custom-unhide-all-btn is-empty' + (isBottom ? ' is-bottom' : '');
        btn.addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            unhideAllInCurrentThread();
        });
        return btn;
    }

    function attachTopControls(allowFallback) {
        try {
            if (!isThreadPage()) return false;
            const bar = getOrCreateControlsBar(allowFallback);
            if (!bar) return false;

            if (!document.getElementById('custom-step-read-cb')) {
                const label = document.createElement('label');
                label.id = 'custom-step-read-label';
                label.className = 'custom-stepread-ctrl' + (stepReadMode ? ' is-active' : '');
                label.title = 'Minimiza todas as respostas (deixa o OP aberto) e marca os posts lidos com check e brilho verde acumulado';

                const cb = document.createElement('input');
                cb.type = 'checkbox';
                cb.id = 'custom-step-read-cb';
                cb.checked = stepReadMode;
                cb.addEventListener('change', () => {
                    saveStepReadPref(cb.checked);
                    applyCurrentModeToAllReplies();
                });

                label.appendChild(cb);
                label.appendChild(document.createTextNode('Leitura 1x1'));
                insertOrderedControl(bar, label, 4);
            }

            if (!document.getElementById('custom-step-read-mode-btn')) {
                const modeBtn = document.createElement('span');
                modeBtn.id = 'custom-step-read-mode-btn';
                modeBtn.setAttribute('role', 'button');
                modeBtn.className = 'custom-stepread-mode-btn' + (stepReadAuto ? ' is-auto' : '');
                modeBtn.addEventListener('click', function (e) {
                    e.preventDefault();
                    e.stopPropagation();
                    saveStepReadAutoPref(!stepReadAuto);
                    updateActionButtons();
                });
                insertOrderedControl(bar, modeBtn, 5);
            }

            if (!document.getElementById('custom-unhide-all-top')) {
                const btn = createUnhideAllButton('custom-unhide-all-top', false);
                insertOrderedControl(bar, btn, 6);
            }

            updateActionButtons();
            return true;
        } catch (e) {
            return false;
        }
    }

    function attachBottomUnhideButton() {
        try {
            if (!isThreadPage()) return false;
            if (document.getElementById('custom-unhide-all-bottom')) {
                updateActionButtons();
                return true;
            }

            let anchor = null;
            for (const a of document.querySelectorAll('a')) {
                const txt = (a.textContent || '').trim();
                if (/^\[?(go to top|ir ao topo|topo)\]?$/i.test(txt)) {
                    anchor = a;
                    break;
                }
            }
            if (!anchor) {
                anchor = document.getElementById('update_thread');
            }
            if (!anchor) return false;

            const btn = createUnhideAllButton('custom-unhide-all-bottom', true);
            anchor.insertAdjacentElement('afterend', btn);
            updateActionButtons();
            return true;
        } catch (e) {
            return false;
        }
    }

    function attachOptionsCheckbox() {
        try {
            if (document.getElementById('custom-opt-auto-scroll')) return true;
            const optionsDiv = document.getElementById('options_div');
            if (!optionsDiv) return false;
            const generalTab = optionsDiv.querySelector('.options_tab');
            if (!generalTab) return false;

            const label = document.createElement('label');
            label.style.display = 'block';
            label.style.marginTop = '4px';

            const cb = document.createElement('input');
            cb.type = 'checkbox';
            cb.id = 'custom-opt-auto-scroll';
            cb.className = 'custom-auto-scroll-cb';
            cb.checked = isAutoScrollEnabled();
            cb.style.marginRight = '5px';
            cb.addEventListener('change', () => setAutoScrollEnabled(cb.checked));

            label.appendChild(cb);
            label.appendChild(document.createTextNode('Rolar para o proximo post ao minimizar'));
            generalTab.appendChild(label);
            return true;
        } catch (e) {
            return false;
        }
    }

    function init() {
        injectStyle();
        if (document.body) {
            document.body.classList.toggle('custom-step-read-on', isStepReadActive());
        }
        scanPosts(document);
        setupOpMinimizeScroll();
        setupMinimizedQuoteInteractions();
        attachTopControls(false);
        attachBottomUnhideButton();
        attachOptionsCheckbox();

        let attempts = 0;
        const waitTimer = setInterval(() => {
            attempts++;
            const topReady = !isThreadPage() || attachTopControls(attempts >= 12);
            const bottomReady = !isThreadPage() || attachBottomUnhideButton();
            const optReady = attachOptionsCheckbox();
            updateActionButtons();
            if ((topReady && bottomReady && optReady) || attempts >= 20) {
                clearInterval(waitTimer);
            }
        }, 300);

        document.addEventListener('click', function (e) {
            if (document.getElementById('custom-opt-auto-scroll')) return;
            const el = e.target && e.target.closest ? e.target.closest('#options_handler, a') : null;
            if (!el) return;
            if (el.id === 'options_handler' || /^\[?(op[cç][oõ]es|options)\]?$/i.test((el.textContent || '').trim())) {
                setTimeout(attachOptionsCheckbox, 50);
                setTimeout(attachOptionsCheckbox, 250);
            }
        }, false);

        // Processa novos posts adicionados pelo auto-reload do fio
        try {
            if (window.jQuery) {
                window.jQuery(document).on('new_post', function (e, post) {
                    const postEl = (post && post.jquery) ? post[0] : post;
                    if (postEl && postEl.nodeType === 1) scanPosts(postEl);
                });
            }
        } catch (e) {}

        // Observador enxuto restrito ao container de threads (sem observar o body inteiro)
        const threadsContainer = document.querySelector('form[name="postcontrols"]') || document.querySelector('div.thread');
        if (threadsContainer) {
            const observer = new MutationObserver(function (mutations) {
                for (const m of mutations) {
                    for (const node of m.addedNodes) {
                        if (node.nodeType !== 1 || node.tagName !== 'DIV') continue;
                        if (node.classList.contains('custom-quote-preview')) continue;
                        if (isCloneOrPreview(node)) {
                            cleanHoverOrInlineClone(node);
                        } else if (node.classList.contains('reply') || node.querySelector('div.post.reply')) {
                            scanPosts(node);
                        }
                    }
                }
            });
            observer.observe(threadsContainer, { childList: true, subtree: true });
        }

        window.addEventListener('storage', function (e) {
            if (e.key === HIDE_STORAGE_KEY) {
                hiddenList = loadArrayKey(HIDE_STORAGE_KEY);
                hiddenSet = new Set(hiddenList);
                syncExistingPostsWithStorage();
            } else if (e.key === READ_STORAGE_KEY) {
                readList = loadArrayKey(READ_STORAGE_KEY);
                readSet = new Set(readList);
                syncExistingPostsWithStorage();
            } else if (e.key === STEP_READ_MODE_KEY) {
                stepReadMode = loadStepReadPref();
                applyCurrentModeToAllReplies();
            } else if (e.key === STEP_READ_AUTO_KEY) {
                stepReadAuto = loadStepReadAutoPref();
                updateActionButtons();
            } else if (e.key === AUTO_SCROLL_KEY) {
                const enabled = isAutoScrollEnabled();
                document.querySelectorAll('.custom-auto-scroll-cb').forEach(cb => { cb.checked = enabled; });
            }
        });
    }

    init();
})();