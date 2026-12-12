// ==UserScript==
// @name         1500chan [6/7] Hover 4chan X (Fotos e Videos)
// @namespace    1500chan-custom-suite
// @version      2.0
// @description  Hover instantaneo (0-50ms) estilo 4chan X com pre-carregamento leve na tela, thumb imediata com troca suave para HD e suporte a webm/mp4 mesmo apos fechar
// @match        *://1500chan.org/*
// @match        *://*.1500chan.org/*
// @run-at       document-end
// @grant        none
// ==/UserScript==

(function () {
    'use strict';
    if (window.__c1500Hover4chanXLoaded) return;
    window.__c1500Hover4chanXLoaded = true;

    const IMG_EXT_RE = /\.(jpe?g|png|gif|webp|bmp|svg|avif)$/i;
    const VID_EXT_RE = /\.(mp4|webm|mov|ogv|m4v)$/i;
    const IGNORE_LINK_TEXT_RE = /^\(?(esconder|mostrar|hide|show|imgops|iqdb|google|ver uma vez|vez repetidamente|play once|loop|fechar|close)\)?$/i;

    // Configuracao do pre-carregamento ultraleve (apenas fotos/GIFs visiveis na tela)
    const PRELOAD_MAX_BYTES = 2.5 * 1024 * 1024; // 2.5 MB
    const PRELOAD_CONCURRENCY = 2;
    const MAX_MEMORY_CACHE = 50;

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

    // ==========================================
    // 1. ESTILOS DO HOVER FLUTUANTE
    // ==========================================

    function injectStyle() {
        if (document.getElementById('custom-hover4chanx-v2-style')) return;
        const style = document.createElement('style');
        style.id = 'custom-hover4chanx-v2-style';
        style.textContent = `
            #custom-hover-preview {
                position: fixed !important;
                top: 0;
                left: 0;
                z-index: 99999 !important;
                pointer-events: none !important;
                display: none;
                background: #000000;
                border: 1px solid #e65c00;
                box-shadow: 0 10px 36px rgba(0, 0, 0, 0.96);
                overflow: hidden;
                box-sizing: border-box;
                max-width: 96vw;
                max-height: 96vh;
            }
            #custom-hover-preview.visible {
                display: block;
            }
            #custom-hover-preview .chp-stage {
                position: relative;
                display: block;
                line-height: 0;
                background: #000000;
            }
            #custom-hover-preview img,
            #custom-hover-preview video {
                display: block;
                max-width: 96vw;
                max-height: 96vh;
                width: auto;
                height: auto;
                object-fit: contain;
                background: #000000;
            }
            #custom-hover-preview .chp-status {
                position: absolute;
                right: 6px;
                bottom: 6px;
                background: rgba(0, 0, 0, 0.86);
                color: #ff8c2e;
                border: 1px solid #7a3000;
                padding: 2px 6px;
                font-family: monospace;
                font-size: 11px;
                line-height: 1.2;
                display: none;
            }
            #custom-hover-preview .chp-status.show {
                display: block;
            }
            #custom-hover-preview .chp-loading-only {
                padding: 8px 14px;
                color: #ff8c2e;
                font-family: monospace;
                font-size: 12px;
                line-height: 1.3;
                white-space: nowrap;
            }
        `;
        (document.head || document.documentElement).appendChild(style);
    }

    // ==========================================
    // 2. EXTRACAO DE METADADOS E CACHE EM RAM (LRU)
    // ==========================================

    function parseMediaUrl(rawHref) {
        if (!rawHref || /^javascript:/i.test(rawHref.trim())) return null;
        try {
            const u = new URL(rawHref, window.location.origin);
            if (u.origin !== window.location.origin) return null;
            if (/\/thumb\//i.test(u.pathname)) return null;
            if (VID_EXT_RE.test(u.pathname)) return { url: u.href, type: 'video' };
            if (IMG_EXT_RE.test(u.pathname)) return { url: u.href, type: 'image' };
            return null;
        } catch (e) {
            return null;
        }
    }

    function parseFileInfoMeta(fileEl) {
        const meta = { width: 0, height: 0, sizeBytes: null };
        if (!fileEl) return meta;
        const info = fileEl.querySelector('p.fileinfo');
        if (!info) return meta;
        const txt = info.textContent || '';

        const dimMatch = txt.match(/(\d{2,5})\s*[x\u00D7]\s*(\d{2,5})/i);
        if (dimMatch) {
            meta.width = parseInt(dimMatch[1], 10) || 0;
            meta.height = parseInt(dimMatch[2], 10) || 0;
        }

        const sizeMatch = txt.match(/(\d+(?:[.,]\d+)?)\s*(B|KB|KiB|MB|MiB|GB|GiB)\b/i);
        if (sizeMatch) {
            const num = parseFloat(sizeMatch[1].replace(',', '.'));
            const unit = sizeMatch[2].toUpperCase();
            if (isFinite(num) && num > 0) {
                if (unit === 'B') meta.sizeBytes = Math.round(num);
                else if (unit === 'KB' || unit === 'KIB') meta.sizeBytes = Math.round(num * 1024);
                else if (unit === 'MB' || unit === 'MIB') meta.sizeBytes = Math.round(num * 1024 * 1024);
                else if (unit === 'GB' || unit === 'GIB') meta.sizeBytes = Math.round(num * 1024 * 1024 * 1024);
            }
        }
        return meta;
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

    function isFileCurrentlyExpanded(fileEl) {
        if (!fileEl) return false;
        for (const v of fileEl.querySelectorAll('video')) {
            if (isElementActuallyVisible(v)) return true;
        }
        for (const img of fileEl.querySelectorAll('img.full-image')) {
            if (isElementActuallyVisible(img)) return true;
        }
        for (const img of fileEl.querySelectorAll('img.post-image')) {
            if (!isElementActuallyVisible(img)) continue;
            const src = img.getAttribute('src') || '';
            if (/\/src\//i.test(src) && !/\/thumb\//i.test(src)) return true;
        }
        return false;
    }

    function resolveMediaFromFileEl(fileEl, preferredLink) {
        if (preferredLink) {
            const txt = (preferredLink.textContent || '').trim();
            if (!IGNORE_LINK_TEXT_RE.test(txt)) {
                const parsed = parseMediaUrl(preferredLink.getAttribute('href') || preferredLink.href);
                if (parsed) {
                    if (fileEl && !fileEl.dataset.c1500MediaUrl) fileEl.dataset.c1500MediaUrl = parsed.url;
                    return parsed;
                }
            }
        }
        if (fileEl) {
            if (fileEl.dataset.c1500MediaUrl) {
                const parsed = parseMediaUrl(fileEl.dataset.c1500MediaUrl);
                if (parsed) return parsed;
            }
            const fileinfoLinks = fileEl.querySelectorAll('p.fileinfo a[href], a[href]');
            for (const a of fileinfoLinks) {
                const txt = (a.textContent || '').trim();
                if (IGNORE_LINK_TEXT_RE.test(txt)) continue;
                const parsed = parseMediaUrl(a.getAttribute('href') || a.href);
                if (parsed) {
                    fileEl.dataset.c1500MediaUrl = parsed.url;
                    return parsed;
                }
            }
        }
        return null;
    }

    function getThumbInfoFromFileEl(fileEl) {
        if (!fileEl) return null;
        const img = fileEl.querySelector('img.post-image:not(.full-image)');
        if (!img) return null;
        const src = img.currentSrc || img.getAttribute('src') || img.src;
        if (!src) return null;
        return {
            src: src,
            width: img.naturalWidth || img.width || 0,
            height: img.naturalHeight || img.height || 0
        };
    }

    // Cache LRU de imagens decodificadas em memoria (0-16ms no hover)
    const decodedImageCache = new Map(); // url -> { img, width, height }
    const inFlightLoads = new Map();     // url -> Promise<{ img, width, height } | null>

    function cacheSetDecoded(url, entry) {
        if (decodedImageCache.has(url)) decodedImageCache.delete(url);
        decodedImageCache.set(url, entry);
        while (decodedImageCache.size > MAX_MEMORY_CACHE) {
            const oldestKey = decodedImageCache.keys().next().value;
            decodedImageCache.delete(oldestKey);
        }
    }

    function cacheGetDecoded(url) {
        const entry = decodedImageCache.get(url);
        if (!entry) return null;
        decodedImageCache.delete(url);
        decodedImageCache.set(url, entry);
        return entry;
    }

    function loadAndDecodeImage(url) {
        const cached = cacheGetDecoded(url);
        if (cached) return Promise.resolve(cached);
        if (inFlightLoads.has(url)) return inFlightLoads.get(url);

        const p = new Promise((resolve) => {
            const img = new Image();
            img.decoding = 'async';
            img.onload = function () {
                const finish = () => {
                    const entry = {
                        img: img,
                        width: img.naturalWidth || 0,
                        height: img.naturalHeight || 0
                    };
                    cacheSetDecoded(url, entry);
                    inFlightLoads.delete(url);
                    resolve(entry);
                };
                if (typeof img.decode === 'function') {
                    img.decode().then(finish).catch(finish);
                } else {
                    finish();
                }
            };
            img.onerror = function () {
                inFlightLoads.delete(url);
                resolve(null);
            };
            img.src = url;
        });

        inFlightLoads.set(url, p);
        return p;
    }

    // ==========================================
    // 3. PRE-CARREGAMENTO LEVE POR VIEWPORT (SO FOTOS <= 2.5 MB)
    // ==========================================

    const preloadQueue = [];
    const preloadQueuedSet = new Set();
    let activePreloads = 0;

    function pumpPreloadQueue() {
        if (document.hidden) return;
        while (activePreloads < PRELOAD_CONCURRENCY && preloadQueue.length > 0) {
            const url = preloadQueue.shift();
            if (!url || decodedImageCache.has(url) || inFlightLoads.has(url)) continue;
            activePreloads++;
            loadAndDecodeImage(url).finally(() => {
                activePreloads--;
                setTimeout(pumpPreloadQueue, 40);
            });
        }
    }

    function enqueueFileForPreload(fileEl) {
        if (!fileEl || !fileEl.isConnected) return;
        const media = resolveMediaFromFileEl(fileEl, null);
        if (!media || media.type !== 'image') return;
        if (decodedImageCache.has(media.url) || preloadQueuedSet.has(media.url)) return;

        const meta = parseFileInfoMeta(fileEl);
        if (meta.sizeBytes !== null && meta.sizeBytes > PRELOAD_MAX_BYTES) return;

        preloadQueuedSet.add(media.url);
        preloadQueue.push(media.url);
        pumpPreloadQueue();
    }

    let viewportObserver = null;

    function observeFilesForPreload(root) {
        if (!isThreadPage() || !('IntersectionObserver' in window)) return;
        if (!viewportObserver) {
            viewportObserver = new IntersectionObserver((entries) => {
                for (const entry of entries) {
                    if (entry.isIntersecting) {
                        viewportObserver.unobserve(entry.target);
                        enqueueFileForPreload(entry.target);
                    }
                }
            }, {
                rootMargin: '450px 0px',
                threshold: 0.01
            });
        }
        const scope = root || document;
        if (!scope || !scope.querySelectorAll) return;
        scope.querySelectorAll('div.file').forEach(fileEl => {
            if (fileEl.dataset.c1500PreloadObserved === '1') return;
            fileEl.dataset.c1500PreloadObserved = '1';
            // Cacheia URL cedo para sobreviver a alteracoes do expand-video.js
            resolveMediaFromFileEl(fileEl, null);
            viewportObserver.observe(fileEl);
        });
    }

    // ==========================================
    // 4. CAIXA DE PREVIEW FLUTUANTE E POSICIONAMENTO
    // ==========================================

    let previewBox = null;
    let stageEl = null;
    let statusEl = null;
    let activeVideoEl = null;
    let activeTriggerEl = null;
    let activeUrl = null;
    let hoverToken = 0;
    let lastMouseX = 0;
    let lastMouseY = 0;
    let currentMediaW = 0;
    let currentMediaH = 0;
    let posRafPending = false;

    function ensurePreviewBox() {
        if (previewBox) return previewBox;
        previewBox = document.createElement('div');
        previewBox.id = 'custom-hover-preview';

        stageEl = document.createElement('div');
        stageEl.className = 'chp-stage';

        statusEl = document.createElement('div');
        statusEl.className = 'chp-status';

        previewBox.appendChild(stageEl);
        previewBox.appendChild(statusEl);
        (document.body || document.documentElement).appendChild(previewBox);
        return previewBox;
    }

    function setStatusBadge(text) {
        if (!statusEl) return;
        if (text) {
            statusEl.textContent = text;
            statusEl.classList.add('show');
        } else {
            statusEl.textContent = '';
            statusEl.classList.remove('show');
        }
    }

    function computeFittedSize(natW, natH, maxW, maxH) {
        if (!natW || !natH) return { w: 0, h: 0 };
        const scale = Math.min(1, maxW / natW, maxH / natH);
        return {
            w: Math.max(40, Math.round(natW * scale)),
            h: Math.max(40, Math.round(natH * scale))
        };
    }

    function positionPreviewNow() {
        posRafPending = false;
        if (!previewBox || !previewBox.classList.contains('visible')) return;

        const vw = document.documentElement.clientWidth || window.innerWidth;
        const vh = document.documentElement.clientHeight || window.innerHeight;
        const margin = 10;
        const offset = 18;

        const rightSpace = vw - lastMouseX - offset - margin;
        const leftSpace = lastMouseX - offset - margin;
        const availH = Math.max(120, vh - margin * 2);

        const mediaEl = stageEl.firstElementChild;
        let boxW = 0;
        let boxH = 0;

        if (mediaEl && (mediaEl.tagName === 'IMG' || mediaEl.tagName === 'VIDEO') && currentMediaW > 0 && currentMediaH > 0) {
            const bestSideSpace = Math.max(rightSpace, leftSpace);
            // Se o lado livre comporta confortavelmente a midia, ajusta a ele; senao usa a tela toda
            const targetMaxW = bestSideSpace >= Math.min(currentMediaW, vw * 0.42)
                ? bestSideSpace
                : Math.max(200, vw - margin * 2);
            const fitted = computeFittedSize(currentMediaW, currentMediaH, targetMaxW, availH);
            mediaEl.style.width = `${fitted.w}px`;
            mediaEl.style.height = `${fitted.h}px`;
            boxW = fitted.w + 2;
            boxH = fitted.h + 2;
        } else {
            const rect = previewBox.getBoundingClientRect();
            boxW = rect.width || 140;
            boxH = rect.height || 36;
        }

        let x;
        if (boxW <= rightSpace) {
            x = lastMouseX + offset;
        } else if (boxW <= leftSpace) {
            x = lastMouseX - offset - boxW;
        } else {
            x = Math.max(margin, Math.round((vw - boxW) / 2));
        }

        let y = Math.round(lastMouseY - boxH * 0.42);
        if (y + boxH > vh - margin) y = vh - margin - boxH;
        if (y < margin) y = margin;

        previewBox.style.left = `${Math.max(margin, Math.round(x))}px`;
        previewBox.style.top = `${Math.max(margin, Math.round(y))}px`;
    }

    function schedulePositionUpdate() {
        if (posRafPending) return;
        posRafPending = true;
        requestAnimationFrame(positionPreviewNow);
    }

    function stopActiveVideo() {
        if (!activeVideoEl) return;
        try {
            activeVideoEl.pause();
            activeVideoEl.removeAttribute('src');
            activeVideoEl.load();
        } catch (e) {}
        activeVideoEl = null;
    }

    function hidePreview() {
        hoverToken++;
        activeTriggerEl = null;
        activeUrl = null;
        currentMediaW = 0;
        currentMediaH = 0;
        stopActiveVideo();
        if (stageEl) stageEl.textContent = '';
        setStatusBadge('');
        if (previewBox) previewBox.classList.remove('visible');
    }

    function showImagePreview(mediaUrl, fileEl, token) {
        ensurePreviewBox();
        stopActiveVideo();
        stageEl.textContent = '';

        const meta = parseFileInfoMeta(fileEl);
        const cached = cacheGetDecoded(mediaUrl);

        if (cached) {
            // Ja esta decodificada na RAM -> exibicao instantanea (0-10ms)
            const displayImg = document.createElement('img');
            displayImg.src = mediaUrl;
            currentMediaW = cached.width || meta.width || 0;
            currentMediaH = cached.height || meta.height || 0;
            stageEl.appendChild(displayImg);
            setStatusBadge('');
            previewBox.classList.add('visible');
            positionPreviewNow();
            return;
        }

        // Ainda nao estava no cache -> mostra a miniatura em cache IMEDIATAMENTE (0ms)
        // no tamanho proporcional final, e troca para HD assim que decodificar!
        const thumb = getThumbInfoFromFileEl(fileEl);
        const displayImg = document.createElement('img');

        if (thumb) {
            currentMediaW = meta.width || thumb.width * 3 || 500;
            currentMediaH = meta.height || thumb.height * 3 || 500;
            displayImg.src = thumb.src;
            stageEl.appendChild(displayImg);
            setStatusBadge('HD...');
            previewBox.classList.add('visible');
            positionPreviewNow();
        } else {
            const loadingDiv = document.createElement('div');
            loadingDiv.className = 'chp-loading-only';
            loadingDiv.textContent = 'Carregando...';
            stageEl.appendChild(loadingDiv);
            setStatusBadge('');
            previewBox.classList.add('visible');
            positionPreviewNow();
        }

        // Baixa e decodifica a versao HD em alta prioridade (sem esperar fila do preloader)
        loadAndDecodeImage(mediaUrl).then(entry => {
            if (token !== hoverToken || activeUrl !== mediaUrl) return;
            if (!entry) {
                if (!thumb) {
                    stageEl.textContent = '';
                    const errDiv = document.createElement('div');
                    errDiv.className = 'chp-loading-only';
                    errDiv.textContent = 'Erro ao carregar imagem';
                    stageEl.appendChild(errDiv);
                    positionPreviewNow();
                } else {
                    setStatusBadge('Erro HD');
                }
                return;
            }
            currentMediaW = entry.width || meta.width || currentMediaW;
            currentMediaH = entry.height || meta.height || currentMediaH;

            if (stageEl.firstElementChild && stageEl.firstElementChild.tagName === 'IMG') {
                stageEl.firstElementChild.src = mediaUrl;
            } else {
                stageEl.textContent = '';
                const hdImg = document.createElement('img');
                hdImg.src = mediaUrl;
                stageEl.appendChild(hdImg);
            }
            setStatusBadge('');
            positionPreviewNow();
        });
    }

    function showVideoPreview(mediaUrl, fileEl, token) {
        ensurePreviewBox();
        stopActiveVideo();
        stageEl.textContent = '';

        const meta = parseFileInfoMeta(fileEl);
        const thumb = getThumbInfoFromFileEl(fileEl);

        if (thumb) {
            const posterImg = document.createElement('img');
            posterImg.src = thumb.src;
            currentMediaW = meta.width || thumb.width * 2 || 480;
            currentMediaH = meta.height || thumb.height * 2 || 360;
            stageEl.appendChild(posterImg);
            setStatusBadge('VIDEO...');
            previewBox.classList.add('visible');
            positionPreviewNow();
        } else {
            const loadingDiv = document.createElement('div');
            loadingDiv.className = 'chp-loading-only';
            loadingDiv.textContent = 'Carregando video...';
            stageEl.appendChild(loadingDiv);
            setStatusBadge('');
            previewBox.classList.add('visible');
            positionPreviewNow();
        }

        const video = document.createElement('video');
        video.autoplay = true;
        video.loop = true;
        video.playsInline = true;
        video.preload = 'auto';
        video.volume = 0.6;
        if (thumb) video.poster = thumb.src;
        activeVideoEl = video;

        let swapped = false;
        const showAndPlay = () => {
            if (swapped || token !== hoverToken || activeUrl !== mediaUrl) return;
            swapped = true;
            currentMediaW = video.videoWidth || meta.width || currentMediaW || 480;
            currentMediaH = video.videoHeight || meta.height || currentMediaH || 360;
            stageEl.textContent = '';
            stageEl.appendChild(video);
            setStatusBadge('');
            positionPreviewNow();

            const playPromise = video.play();
            if (playPromise && typeof playPromise.catch === 'function') {
                playPromise.catch(() => {
                    if (token !== hoverToken || activeUrl !== mediaUrl) return;
                    video.muted = true;
                    setStatusBadge('MUDO');
                    video.play().catch(() => {});
                });
            }
        };

        video.addEventListener('loadeddata', showAndPlay, { once: true });
        video.addEventListener('canplay', showAndPlay, { once: true });
        video.addEventListener('error', () => {
            if (token !== hoverToken || activeUrl !== mediaUrl) return;
            setStatusBadge('Erro video');
        }, { once: true });

        video.src = mediaUrl;
    }

    // ==========================================
    // 5. RESOLUCAO DO ALVO DO HOVER (A PROVA DE WEBM FECHADO)
    // ==========================================

    function findHoverTarget(el) {
        if (!el || !el.closest) return null;
        if (el.closest('#custom-hover-preview, #custom-watcher-panel, #custom-watcher-toggle, #custom-thread-controls-bar')) {
            return null;
        }

        const fileEl = el.closest('div.file');
        if (!fileEl) return null;

        // Nao dispara hover se o video ou a imagem ja estiverem expandidos na tela
        if (isFileCurrentlyExpanded(fileEl)) return null;

        // Ignora botoes de controle dentro do fileinfo (esconder, imgops, iqdb, ver uma vez, etc.)
        const link = el.closest('a');
        if (link) {
            const txt = (link.textContent || '').trim();
            if (IGNORE_LINK_TEXT_RE.test(txt)) return null;
            if (link.classList.contains('hide-image-link') || link.classList.contains('file-play-once') || link.classList.contains('file-play-loop')) {
                return null;
            }
            const media = resolveMediaFromFileEl(fileEl, link);
            if (media) {
                return { triggerEl: link, fileEl, media };
            }
        }

        // Caso o vichan tenha removido ou alterado o <a> da thumb ao fechar um webm,
        // ainda reconhece a propria img.post-image ou wrapper cinza da thumb!
        const thumbArea = el.closest('img.post-image:not(.full-image), .custom-hidden-thumb-link, div.file img:not(.full-image)');
        if (thumbArea && fileEl.contains(thumbArea)) {
            const media = resolveMediaFromFileEl(fileEl, null);
            if (media) {
                return { triggerEl: thumbArea, fileEl, media };
            }
        }

        return null;
    }

    function handleMouseOver(e) {
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;

        const hit = findHoverTarget(e.target);
        if (!hit) {
            if (activeTriggerEl && (!e.target || !activeTriggerEl.contains(e.target))) {
                hidePreview();
            }
            return;
        }

        if (activeTriggerEl === hit.triggerEl && activeUrl === hit.media.url) {
            schedulePositionUpdate();
            return;
        }

        const token = ++hoverToken;
        activeTriggerEl = hit.triggerEl;
        activeUrl = hit.media.url;

        if (hit.media.type === 'video') {
            showVideoPreview(hit.media.url, hit.fileEl, token);
        } else {
            showImagePreview(hit.media.url, hit.fileEl, token);
        }
    }

    function handleMouseMove(e) {
        if (!activeTriggerEl) return;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
        if (!activeTriggerEl.isConnected || (e.target && !activeTriggerEl.contains(e.target) && !findHoverTarget(e.target))) {
            hidePreview();
            return;
        }
        schedulePositionUpdate();
    }

    function handleMouseOut(e) {
        if (!activeTriggerEl) return;
        const related = e.relatedTarget;
        if (related && activeTriggerEl.contains(related)) return;
        const nextHit = related ? findHoverTarget(related) : null;
        if (nextHit && nextHit.triggerEl === activeTriggerEl) return;
        hidePreview();
    }

    // ==========================================
    // 6. INICIALIZACAO
    // ==========================================

    function init() {
        injectStyle();

        document.addEventListener('mouseover', handleMouseOver, true);
        document.addEventListener('mousemove', handleMouseMove, { passive: true });
        document.addEventListener('mouseout', handleMouseOut, true);

        // Fecha o preview na hora se clicar (ex: abrir webm/imagem inline) ou apertar Esc
        document.addEventListener('mousedown', () => {
            if (activeTriggerEl) hidePreview();
        }, true);

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && activeTriggerEl) hidePreview();
        });

        window.addEventListener('blur', hidePreview);
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) hidePreview();
            else pumpPreloadQueue();
        });

        // Inicia o pre-carregamento leve apos o carregamento inicial da pagina
        setTimeout(() => {
            observeFilesForPreload(document);
        }, 350);

        // Observa novos posts chegando no fio para incluir no pre-carregamento leve
        const threadEl = document.querySelector('div.thread');
        if (threadEl) {
            const mo = new MutationObserver((mutations) => {
                for (const m of mutations) {
                    for (const node of m.addedNodes) {
                        if (node.nodeType !== 1) continue;
                        if (node.matches && node.matches('div.file')) {
                            observeFilesForPreload(node.parentElement || document);
                        } else if (node.querySelectorAll) {
                            observeFilesForPreload(node);
                        }
                    }
                }
            });
            mo.observe(threadEl, { childList: true });
        }
    }

    init();
})();