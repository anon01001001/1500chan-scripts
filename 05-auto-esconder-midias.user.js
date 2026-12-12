// ==UserScript==
// @name         1500chan [5/7] Auto-esconder Midias
// @namespace    1500chan-custom-suite
// @version      3.0
// @description  Esconde miniaturas em caixas cinzas clicaveis e hoveraveis (desativado por padrao), restaurando corretamente apos abrir e fechar imagens ou webm/mp4
// @match        *://1500chan.org/*
// @match        *://*.1500chan.org/*
// @run-at       document-end
// @grant        none
// ==/UserScript==

(function () {
    'use strict';
    if (window.__c1500AutoHideMediaLoaded) return;
    window.__c1500AutoHideMediaLoaded = true;

    const AUTO_HIDE_KEY = '1500chan_auto_hide_media_v1';
    const MEDIA_EXT_RE = /\.(jpe?g|png|gif|webp|bmp|svg|avif|mp4|webm|mov|ogv|m4v)$/i;
    const HIDE_TOGGLE_TEXT_RE = /^\(?(esconder|mostrar|hide|show)\)?$/i;

    function isCatalogPage() {
        return /catalog/i.test(window.location.pathname) ||
            Boolean(document.body && document.body.classList.contains('theme-catalog')) ||
            Boolean(document.getElementById('Grid'));
    }

    if (isCatalogPage()) return;

    function isThreadPage() {
        return /\/res\/\d+/i.test(window.location.pathname) ||
            Boolean(document.body && document.body.classList.contains('active-thread'));
    }

    // Desativado por padrao
    function loadAutoHidePref() {
        try {
            return localStorage.getItem(AUTO_HIDE_KEY) === '1';
        } catch (e) {
            return false;
        }
    }

    let autoHideEnabled = loadAutoHidePref();

    function saveAutoHidePref(val) {
        autoHideEnabled = Boolean(val);
        try {
            localStorage.setItem(AUTO_HIDE_KEY, autoHideEnabled ? '1' : '0');
        } catch (e) {}
    }

    // ==========================================
    // 1. ESTILOS (CAIXA CINZA COM OPACITY:0 NA THUMB)
    // ==========================================

    function injectStyle() {
        if (document.getElementById('custom-auto-hide-v3-style')) return;
        const style = document.createElement('style');
        style.id = 'custom-auto-hide-v3-style';
        style.textContent = `
            .custom-autohide-ctrl {
                margin-left: 8px;
                display: inline-flex;
                align-items: center;
                gap: 4px;
                cursor: pointer;
                user-select: none;
                white-space: nowrap;
                font-size: 12px;
            }
            .custom-autohide-ctrl input[type="checkbox"] {
                cursor: pointer;
                margin: 0;
            }
            #custom-thread-controls-fallback {
                margin: 4px 0 6px 4px;
                font-size: 12px;
            }
            /* Caixa cinza escura quando Auto-esconder esta ativo e a midia NAO esta expandida */
            body.custom-auto-hide-on div.file:not(.custom-media-open) a.custom-hidden-thumb-link,
            body.custom-auto-hide-on div.file:not(.custom-media-open) span.custom-hidden-thumb-link {
                display: inline-block !important;
                background: #121212 !important;
                border: 1px solid #2e2e2e !important;
                line-height: 0 !important;
                vertical-align: top !important;
                position: relative !important;
                box-sizing: border-box !important;
                pointer-events: auto !important;
                cursor: pointer !important;
            }
            body.custom-auto-hide-on div.file:not(.custom-media-open) a.custom-hidden-thumb-link:hover,
            body.custom-auto-hide-on div.file:not(.custom-media-open) span.custom-hidden-thumb-link:hover {
                border-color: #555555 !important;
                background: #171717 !important;
            }
            /* Usa opacity: 0 (nunca visibility: hidden) para manter o hover e o clique 100% funcionais */
            body.custom-auto-hide-on div.file:not(.custom-media-open) img.post-image:not(.full-image) {
                opacity: 0 !important;
                visibility: visible !important;
                pointer-events: auto !important;
            }
            /* Fallback caso o vichan remova o <a> ao fechar video e deixe a <img> solta */
            body.custom-auto-hide-on div.file:not(.custom-media-open) img.custom-hidden-thumb-direct {
                opacity: 1 !important;
                filter: brightness(0) !important;
                background: #121212 !important;
                border: 1px solid #2e2e2e !important;
                pointer-events: auto !important;
            }
            /* Quando a midia (imagem grande ou video) esta aberta, garante exibicao normal */
            body.custom-auto-hide-on div.file.custom-media-open img.full-image,
            body.custom-auto-hide-on div.file.custom-media-open video {
                opacity: 1 !important;
                visibility: visible !important;
            }
        `;
        (document.head || document.documentElement).appendChild(style);
    }

    // ==========================================
    // 2. DETECCAO SEGURA DE ESTADO (VIDEO / FULL-IMG / NATIVO)
    // ==========================================

    function cacheMediaUrlOnFile(fileEl) {
        if (!fileEl || fileEl.dataset.c1500MediaUrl) return;
        const links = fileEl.querySelectorAll('p.fileinfo a[href], a[href]');
        for (const a of links) {
            const txt = (a.textContent || '').trim();
            if (HIDE_TOGGLE_TEXT_RE.test(txt)) continue;
            const rawHref = a.getAttribute('href') || '';
            if (!rawHref || /^javascript:/i.test(rawHref.trim())) continue;
            try {
                const u = new URL(rawHref, window.location.origin);
                if (u.origin === window.location.origin && MEDIA_EXT_RE.test(u.pathname)) {
                    fileEl.dataset.c1500MediaUrl = u.href;
                    return;
                }
            } catch (e) {}
        }
    }

    function isElementActuallyVisible(el) {
        if (!el || !el.isConnected) return false;
        if (el.offsetParent === null) {
            const cs = window.getComputedStyle(el);
            if (cs.position !== 'fixed') return false;
        }
        const cs = window.getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') return false;
        const r = el.getBoundingClientRect();
        return r.width > 8 && r.height > 8;
    }

    function hasVisibleActiveVideo(fileEl) {
        const videos = fileEl.querySelectorAll('video');
        for (const v of videos) {
            if (isElementActuallyVisible(v)) return true;
        }
        return false;
    }

    function hasVisibleFullImage(fileEl) {
        const fulls = fileEl.querySelectorAll('img.full-image');
        for (const img of fulls) {
            if (isElementActuallyVisible(img)) return true;
        }
        // Alguns scripts do vichan trocam o src da propria post-image para /src/ e adicionam style/classe
        const imgs = fileEl.querySelectorAll('img.post-image');
        for (const img of imgs) {
            if (!isElementActuallyVisible(img)) continue;
            const src = img.getAttribute('src') || '';
            if (/\/src\//i.test(src) && !/\/thumb\//i.test(src)) return true;
        }
        return false;
    }

    function isNativelyHiddenByVichan(fileEl) {
        const hideLink = fileEl.querySelector('p.fileinfo a.hide-image-link');
        if (!hideLink) return false;
        const txt = (hideLink.textContent || '').trim();
        return /^\(?(mostrar|show)\)?$/i.test(txt);
    }

    function findThumbImage(fileEl) {
        const imgs = fileEl.querySelectorAll('img.post-image');
        for (const img of imgs) {
            if (!img.classList.contains('full-image')) return img;
        }
        const anyImgs = fileEl.querySelectorAll('img');
        for (const img of anyImgs) {
            if (!img.classList.contains('full-image') && !img.closest('p.fileinfo')) return img;
        }
        return null;
    }

    function syncFileState(fileEl) {
        if (!fileEl || fileEl.nodeType !== 1) return;
        cacheMediaUrlOnFile(fileEl);

        const isOpen = hasVisibleActiveVideo(fileEl) || hasVisibleFullImage(fileEl);
        fileEl.classList.toggle('custom-media-open', isOpen);

        const thumbImg = findThumbImage(fileEl);

        // Limpa marcacoes antigas em links que nao seguram mais a thumb
        fileEl.querySelectorAll('.custom-hidden-thumb-link').forEach(el => {
            if (!thumbImg || !el.contains(thumbImg)) {
                el.classList.remove('custom-hidden-thumb-link');
            }
        });
        fileEl.querySelectorAll('.custom-hidden-thumb-direct').forEach(el => {
            if (el !== thumbImg) el.classList.remove('custom-hidden-thumb-direct');
        });

        if (!thumbImg) return;

        // Se o video ou imagem foi fechado e o post NAO foi ocultado pelo "(esconder)" nativo,
        // garante que a thumb volte a ocupar espaco e a exibir a caixa cinza hoveravel.
        if (!isOpen && !isNativelyHiddenByVichan(fileEl)) {
            if (thumbImg.style.display === 'none') {
                thumbImg.style.display = '';
            }
            if (thumbImg.style.visibility === 'hidden') {
                thumbImg.style.visibility = '';
            }
            const parentLink = thumbImg.closest('a');
            if (parentLink && fileEl.contains(parentLink) && !parentLink.closest('p.fileinfo')) {
                if (parentLink.style.display === 'none') {
                    parentLink.style.display = '';
                }
                parentLink.classList.add('custom-hidden-thumb-link');
                thumbImg.classList.remove('custom-hidden-thumb-direct');
            } else if (
                thumbImg.parentElement &&
                thumbImg.parentElement !== fileEl &&
                thumbImg.parentElement.tagName === 'SPAN'
            ) {
                if (thumbImg.parentElement.style.display === 'none') {
                    thumbImg.parentElement.style.display = '';
                }
                thumbImg.parentElement.classList.add('custom-hidden-thumb-link');
                thumbImg.classList.remove('custom-hidden-thumb-direct');
            } else {
                thumbImg.classList.add('custom-hidden-thumb-direct');
            }
        }
    }

    function syncAllFiles(root) {
        const scope = root || document;
        if (!scope || !scope.querySelectorAll) return;
        scope.querySelectorAll('div.file').forEach(syncFileState);
    }

    function applyAutoHideBodyClass() {
        if (document.body) {
            document.body.classList.toggle('custom-auto-hide-on', autoHideEnabled);
        }
        const cb = document.getElementById('custom-auto-hide-cb');
        if (cb) cb.checked = autoHideEnabled;
    }

    // ==========================================
    // 3. VIGILANCIA LEVE POR ARQUIVO (SO QUANDO CLICA EM MIDIA)
    // ==========================================

    const activeFileWatchers = new WeakMap();

    function watchFileUntilClosed(fileEl) {
        if (!fileEl) return;
        if (activeFileWatchers.has(fileEl)) {
            const existing = activeFileWatchers.get(fileEl);
            clearTimeout(existing.ttlTimer);
            existing.ttlTimer = setTimeout(() => stopWatchingFile(fileEl), 900000);
            return;
        }

        let rafScheduled = false;
        const mo = new MutationObserver(() => {
            if (rafScheduled) return;
            rafScheduled = true;
            requestAnimationFrame(() => {
                rafScheduled = false;
                if (!fileEl.isConnected) {
                    stopWatchingFile(fileEl);
                    return;
                }
                syncFileState(fileEl);
                // Se ja fechou e nao ha mais video nem imagem expandida, encerra o observer
                if (!hasVisibleActiveVideo(fileEl) && !hasVisibleFullImage(fileEl)) {
                    setTimeout(() => {
                        if (!fileEl.isConnected) return;
                        syncFileState(fileEl);
                        if (!hasVisibleActiveVideo(fileEl) && !hasVisibleFullImage(fileEl)) {
                            stopWatchingFile(fileEl);
                        }
                    }, 180);
                }
            });
        });

        mo.observe(fileEl, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['style', 'class']
        });

        const ttlTimer = setTimeout(() => stopWatchingFile(fileEl), 900000);
        activeFileWatchers.set(fileEl, { mo, ttlTimer });
    }

    function stopWatchingFile(fileEl) {
        const entry = activeFileWatchers.get(fileEl);
        if (!entry) return;
        try { entry.mo.disconnect(); } catch (e) {}
        clearTimeout(entry.ttlTimer);
        activeFileWatchers.delete(fileEl);
    }

    function scheduleFileSync(fileEl) {
        if (!fileEl) return;
        watchFileUntilClosed(fileEl);
        requestAnimationFrame(() => syncFileState(fileEl));
        setTimeout(() => syncFileState(fileEl), 60);
        setTimeout(() => syncFileState(fileEl), 240);
    }

    function handleDocumentClick(e) {
        const target = e.target;
        if (!target || !target.closest) return;
        const fileEl = target.closest('div.file');
        if (fileEl) {
            scheduleFileSync(fileEl);
            return;
        }
        // Caso o botao [Fechar] do video esteja fora de div.file (mas no mesmo post)
        const postEl = target.closest('div.post');
        if (postEl) {
            postEl.querySelectorAll('div.file.custom-media-open').forEach(scheduleFileSync);
        }
    }

    // ==========================================
    // 4. CHECKBOX "AUTO-ESCONDER" NA BARRA DO FIO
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

    function attachAutoHideCheckbox(allowFallback) {
        if (!isThreadPage()) return false;
        if (document.getElementById('custom-auto-hide-cb')) return true;

        const bar = getOrCreateControlsBar(allowFallback);
        if (!bar) return false;

        const label = document.createElement('label');
        label.className = 'custom-autohide-ctrl';
        label.title = 'Esconde miniaturas em caixas cinzas discretas (funciona junto com o Hover)';

        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.id = 'custom-auto-hide-cb';
        cb.checked = autoHideEnabled;
        cb.addEventListener('change', () => {
            saveAutoHidePref(cb.checked);
            applyAutoHideBodyClass();
            syncAllFiles(document);
        });

        label.appendChild(cb);
        label.appendChild(document.createTextNode('Auto-esconder'));

        insertOrderedControl(bar, label, 2);
        return true;
    }

    // ==========================================
    // 5. INICIALIZACAO
    // ==========================================

    function init() {
        injectStyle();
        applyAutoHideBodyClass();
        syncAllFiles(document);
        attachAutoHideCheckbox(false);

        // Espera scripts nativos (expand-all-images, expand-video) terminarem de montar
        let attempts = 0;
        const waitTimer = setInterval(() => {
            attempts++;
            const attached = !isThreadPage() || attachAutoHideCheckbox(attempts >= 12);
            if (attempts === 3 || attempts === 8) syncAllFiles(document);
            if (attached || attempts >= 18) {
                clearInterval(waitTimer);
            }
        }, 250);

        document.addEventListener('click', handleDocumentClick, true);

        // Observa apenas novos posts adicionados no fio (ex: auto-update), sem pesar na pagina
        const threadEl = document.querySelector('div.thread');
        if (threadEl) {
            const newPostObserver = new MutationObserver((mutations) => {
                for (const m of mutations) {
                    for (const node of m.addedNodes) {
                        if (node.nodeType !== 1) continue;
                        if (node.matches && node.matches('div.file')) {
                            syncFileState(node);
                        } else if (node.querySelectorAll) {
                            syncAllFiles(node);
                        }
                    }
                }
            });
            newPostObserver.observe(threadEl, { childList: true });
        }

        // Sincroniza se o usuario clicar no "Expandir todas as imagens"
        document.addEventListener('click', (e) => {
            const a = e.target && e.target.closest ? e.target.closest('#expand-all-images, a') : null;
            if (!a) return;
            const txt = (a.textContent || '').trim();
            if (/^(expandir|contrair|recolher|expand|shrink)\s+(todas\s+as\s+|all\s+)imagens|images$/i.test(txt)) {
                setTimeout(() => syncAllFiles(document), 120);
                setTimeout(() => syncAllFiles(document), 500);
            }
        }, false);

        window.addEventListener('storage', (e) => {
            if (e.key === AUTO_HIDE_KEY) {
                autoHideEnabled = loadAutoHidePref();
                applyAutoHideBodyClass();
                syncAllFiles(document);
            }
        });
    }

    init();
})();