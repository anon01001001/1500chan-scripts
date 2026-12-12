// ==UserScript==
// @name         1500chan [3/7] Ajustar Midias Expandidas (Fit-to-Screen)
// @namespace    1500chan-custom-suite
// @version      1.0
// @description  Enquadra fotos e videos expandidos no clique dentro da tela (estilo 4chan X) + Shift+clique para tamanho real 1:1
// @match        *://1500chan.org/*
// @match        *://*.1500chan.org/*
// @run-at       document-end
// @grant        none
// ==/UserScript==

(function () {
    'use strict';
    if (window.__c1500FitMediaLoaded) return;
    window.__c1500FitMediaLoaded = true;

    const FIT_MEDIA_KEY = '1500chan_fit_media_screen_v1';
    const SCROLL_TOP_MARGIN = 6;

    function isCatalogPage() {
        return /catalog/i.test(window.location.pathname) ||
            (document.body && document.body.classList.contains('theme-catalog')) ||
            Boolean(document.getElementById('Grid'));
    }

    if (isCatalogPage()) return;

    let cachedVw = 0;
    let cachedVh = 0;
    let cachedTopbarOffset = 42;
    let resizeVarsTimer = null;

    function isFitMediaEnabled() {
        try { return localStorage.getItem(FIT_MEDIA_KEY) !== '0'; } catch (e) { return true; }
    }

    function isCloneOrPreview(el) {
        if (!el || el.nodeType !== 1) return false;
        return (
            el.classList.contains('post-hover') ||
            el.classList.contains('custom-quote-preview') ||
            el.classList.contains('inline') ||
            el.id === 'custom-media-hover-box' ||
            (el.id && (el.id.startsWith('posthover') || el.id.startsWith('post-hover')))
        );
    }

    function isInsideCloneOrPreview(el) {
        if (!el || el.nodeType !== 1) return false;
        return isCloneOrPreview(el) || Boolean(
            el.closest && el.closest('.post-hover, [id^="posthover"], [id^="post-hover"], .inline, .custom-quote-preview, #custom-media-hover-box')
        );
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

    function updateViewportVars(force) {
        try {
            const vw = document.documentElement.clientWidth || window.innerWidth;
            const vh = window.innerHeight || document.documentElement.clientHeight;
            const topbar = getTopBarOffset();
            if (!force && vw === cachedVw && vh === cachedVh && topbar === cachedTopbarOffset) return;
            cachedVw = vw;
            cachedVh = vh;
            cachedTopbarOffset = topbar;
            const rootStyle = document.documentElement.style;
            rootStyle.setProperty('--cw-topbar-offset', `${topbar}px`);
            rootStyle.setProperty('--cw-vw', `${vw}px`);
            rootStyle.setProperty('--cw-vh', `${vh}px`);
        } catch (e) {}
    }

    function injectStyle() {
        if (document.getElementById('custom-fit-media-style')) return;
        const style = document.createElement('style');
        style.id = 'custom-fit-media-style';
        style.textContent = `
            body.custom-fit-media div.file.custom-file-expanded:not(.custom-media-native-wrap) {
                float: none !important;
                display: block !important;
                width: auto !important;
                max-width: 100% !important;
            }
            body.custom-fit-media div.post.reply.custom-reply-expanded:not(.custom-media-native-wrap) {
                max-width: calc(var(--cw-vw, 100vw) - 32px) !important;
                box-sizing: border-box !important;
            }
            body.custom-fit-media div.thread > div.files div.file img.full-image:not(.custom-media-native),
            body.custom-fit-media div.thread > div.file img.full-image:not(.custom-media-native),
            body.custom-fit-media div.thread > div.files div.file a[data-expanded="true"] img.post-image:not(.custom-media-native),
            body.custom-fit-media div.thread > div.file a[data-expanded="true"] img.post-image:not(.custom-media-native) {
                max-width: calc(var(--cw-vw, 100vw) - 32px) !important;
                max-height: calc(var(--cw-vh, 100vh) - var(--cw-topbar-offset, 48px) - 20px) !important;
                width: auto !important;
                height: auto !important;
                object-fit: contain !important;
            }
            body.custom-fit-media div.post:not(.post-hover):not([id^="posthover"]):not([id^="post-hover"]):not(.inline):not(.custom-quote-preview) div.file img.full-image:not(.custom-media-native),
            body.custom-fit-media div.post:not(.post-hover):not([id^="posthover"]):not([id^="post-hover"]):not(.inline):not(.custom-quote-preview) div.file a[data-expanded="true"] img.post-image:not(.custom-media-native) {
                max-width: calc(var(--cw-vw, 100vw) - 64px) !important;
                max-height: calc(var(--cw-vh, 100vh) - var(--cw-topbar-offset, 48px) - 20px) !important;
                width: auto !important;
                height: auto !important;
                object-fit: contain !important;
            }
            body.custom-fit-media div.thread > .video-container:not(.custom-media-native-wrap),
            body.custom-fit-media div.thread > div.files .video-container:not(.custom-media-native-wrap),
            body.custom-fit-media div.thread > div.file .video-container:not(.custom-media-native-wrap) {
                float: none !important;
                max-width: calc(var(--cw-vw, 100vw) - 32px) !important;
                max-height: none !important;
                width: auto !important;
                height: auto !important;
            }
            body.custom-fit-media div.post:not(.post-hover):not([id^="posthover"]):not([id^="post-hover"]):not(.inline):not(.custom-quote-preview) .video-container:not(.custom-media-native-wrap) {
                float: none !important;
                max-width: calc(var(--cw-vw, 100vw) - 64px) !important;
                max-height: none !important;
                width: auto !important;
                height: auto !important;
            }
            body.custom-fit-media div.thread > video:not(.custom-media-native),
            body.custom-fit-media div.thread > .video-container video:not(.custom-media-native),
            body.custom-fit-media div.thread > div.files video:not(.custom-media-native),
            body.custom-fit-media div.thread > div.file video:not(.custom-media-native) {
                max-width: calc(var(--cw-vw, 100vw) - 32px) !important;
                max-height: calc(var(--cw-vh, 100vh) - var(--cw-topbar-offset, 48px) - 44px) !important;
                width: auto !important;
                height: auto !important;
                object-fit: contain !important;
            }
            body.custom-fit-media div.post:not(.post-hover):not([id^="posthover"]):not([id^="post-hover"]):not(.inline):not(.custom-quote-preview) video:not(.custom-media-native) {
                max-width: calc(var(--cw-vw, 100vw) - 64px) !important;
                max-height: calc(var(--cw-vh, 100vh) - var(--cw-topbar-offset, 48px) - 44px) !important;
                width: auto !important;
                height: auto !important;
                object-fit: contain !important;
            }
            /* Shift + clique: alterna para tamanho real 1:1 (otimo para prints longos) */
            body.custom-fit-media .custom-media-native-wrap {
                float: none !important;
                max-width: none !important;
                max-height: none !important;
                width: auto !important;
                height: auto !important;
            }
            body.custom-fit-media div.file img.full-image.custom-media-native,
            body.custom-fit-media div.file a[data-expanded="true"] img.post-image.custom-media-native,
            body.custom-fit-media div.file video.custom-media-native,
            body.custom-fit-media .video-container video.custom-media-native,
            body.custom-fit-media div.thread > video.custom-media-native {
                max-width: none !important;
                max-height: none !important;
                width: auto !important;
                height: auto !important;
                cursor: zoom-out !important;
            }
        `;
        (document.head || document.documentElement).appendChild(style);
    }

    function applyFitMediaState(enabled) {
        if (document.body) document.body.classList.toggle('custom-fit-media', enabled);
        document.querySelectorAll('.custom-fit-media-cb').forEach(cb => { cb.checked = enabled; });
        if (enabled) updateViewportVars(false);
    }

    function setFitMediaEnabled(enabled) {
        try { localStorage.setItem(FIT_MEDIA_KEY, enabled ? '1' : '0'); } catch (e) {}
        applyFitMediaState(enabled);
    }

    function isVideoTriggerLink(link) {
        if (!link) return false;
        const txt = (link.textContent || '').trim();
        return /^\[?(ver uma vez|vez repetidamente|play once|loop|watch|assistir|expandir)\]?$/i.test(txt);
    }

    function isElVisiblyExpanded(el) {
        if (!el || el.hidden) return false;
        const inlineDisplay = el.style && el.style.display;
        if (inlineDisplay === 'none') return false;
        return el.offsetParent !== null;
    }

    function syncExpandedClassesForFile(fileEl) {
        if (!fileEl || isInsideCloneOrPreview(fileEl)) return;
        const fullImg = fileEl.querySelector('img.full-image');
        const vid = fileEl.querySelector('video');
        const vidBox = fileEl.querySelector('.video-container');
        const expandedLink = fileEl.querySelector('a[data-expanded="true"]');

        const isExpanded = Boolean(
            expandedLink ||
            isElVisiblyExpanded(fullImg) ||
            isElVisiblyExpanded(vid) ||
            isElVisiblyExpanded(vidBox)
        );
        const hasNative = Boolean(fileEl.querySelector('.custom-media-native'));

        fileEl.classList.toggle('custom-file-expanded', isExpanded);
        fileEl.classList.toggle('custom-media-native-wrap', hasNative);
        if (vidBox) vidBox.classList.toggle('custom-media-native-wrap', Boolean(vidBox.querySelector('.custom-media-native')));

        const replyEl = fileEl.closest('div.post.reply');
        if (replyEl && !isInsideCloneOrPreview(replyEl)) {
            const replyExpanded = Boolean(replyEl.querySelector('div.file.custom-file-expanded, .video-container'));
            const replyNative = Boolean(replyEl.querySelector('.custom-media-native'));
            replyEl.classList.toggle('custom-reply-expanded', replyExpanded);
            replyEl.classList.toggle('custom-media-native-wrap', replyNative);
        }
    }

    function syncAllExpandedFiles() {
        document.querySelectorAll('div.file').forEach(syncExpandedClassesForFile);
    }

    function scrollMediaIntoView(mediaEl) {
        try {
            if (!isFitMediaEnabled() || !mediaEl || !document.body.contains(mediaEl)) return;
            if (!isElVisiblyExpanded(mediaEl)) return;
            requestAnimationFrame(() => {
                if (!document.body.contains(mediaEl) || !isElVisiblyExpanded(mediaEl)) return;
                const rect = mediaEl.getBoundingClientRect();
                if (rect.height <= 0 || rect.width <= 0) return;

                const topLimit = cachedTopbarOffset || 42;
                const bottomLimit = (cachedVh || window.innerHeight) - 10;

                if (rect.top < topLimit) {
                    window.scrollTo({
                        top: Math.max(0, window.scrollY + rect.top - topLimit),
                        behavior: 'smooth'
                    });
                } else if (rect.bottom > bottomLimit) {
                    const deltaDown = Math.min(rect.bottom - bottomLimit, Math.max(0, rect.top - topLimit));
                    if (deltaDown > 4) {
                        window.scrollTo({
                            top: window.scrollY + deltaDown,
                            behavior: 'smooth'
                        });
                    }
                }
            });
        } catch (e) {}
    }

    function getRecentManualExpandTs(media) {
        const scopes = [
            media.closest('div.file'),
            media.closest('div.files'),
            media.closest('div.thread')
        ];
        for (const el of scopes) {
            if (!el) continue;
            const ts = parseInt(el.dataset.customUserExpandTs || '0', 10);
            if (ts > 0 && Date.now() - ts < 4000) return ts;
        }
        return 0;
    }

    function attachOptionsCheckbox() {
        try {
            if (document.getElementById('custom-opt-fit-media')) return true;
            const optionsDiv = document.getElementById('options_div');
            if (!optionsDiv) return false;
            const generalTab = optionsDiv.querySelector('.options_tab');
            if (!generalTab) return false;

            const label = document.createElement('label');
            label.style.display = 'block';
            label.style.marginTop = '4px';

            const cb = document.createElement('input');
            cb.type = 'checkbox';
            cb.id = 'custom-opt-fit-media';
            cb.className = 'custom-fit-media-cb';
            cb.checked = isFitMediaEnabled();
            cb.style.marginRight = '5px';
            cb.addEventListener('change', () => setFitMediaEnabled(cb.checked));

            label.appendChild(cb);
            label.appendChild(document.createTextNode('Ajustar midias expandidas a tela (estilo 4chan X)'));
            generalTab.appendChild(label);
            return true;
        } catch (e) {
            return false;
        }
    }

    function init() {
        injectStyle();
        updateViewportVars(true);
        applyFitMediaState(isFitMediaEnabled());
        attachOptionsCheckbox();

        let attempts = 0;
        const waitTimer = setInterval(() => {
            attempts++;
            if (attachOptionsCheckbox() || attempts >= 20) {
                clearInterval(waitTimer);
            }
        }, 300);

        document.addEventListener('click', function (e) {
            if (document.getElementById('custom-opt-fit-media')) return;
            const el = e.target && e.target.closest ? e.target.closest('#options_handler, a') : null;
            if (!el) return;
            if (el.id === 'options_handler' || /^\[?(op[cç][oõ]es|options)\]?$/i.test((el.textContent || '').trim())) {
                setTimeout(attachOptionsCheckbox, 50);
                setTimeout(attachOptionsCheckbox, 250);
            }
        }, false);

        window.addEventListener('resize', () => {
            if (resizeVarsTimer) clearTimeout(resizeVarsTimer);
            resizeVarsTimer = setTimeout(() => {
                resizeVarsTimer = null;
                updateViewportVars(false);
            }, 120);
        }, { passive: true });

        // Captura load de img.full-image sem precisar de MutationObserver
        document.addEventListener('load', function (e) {
            if (!isFitMediaEnabled()) return;
            const media = e.target;
            if (!media || media.nodeType !== 1 || media.tagName !== 'IMG' || !media.classList.contains('full-image')) return;
            if (isInsideCloneOrPreview(media)) return;
            const fileEl = media.closest('div.file');
            if (fileEl) syncExpandedClassesForFile(fileEl);
            if (getRecentManualExpandTs(media)) scrollMediaIntoView(media);
        }, true);

        // Captura loadedmetadata de video expandido sem precisar de MutationObserver
        document.addEventListener('loadedmetadata', function (e) {
            if (!isFitMediaEnabled()) return;
            const media = e.target;
            if (!media || media.nodeType !== 1 || media.tagName !== 'VIDEO') return;
            if (isInsideCloneOrPreview(media)) return;
            const fileEl = media.closest('div.file');
            if (fileEl) syncExpandedClassesForFile(fileEl);
            if (getRecentManualExpandTs(media)) scrollMediaIntoView(media);
        }, true);

        // Cliques manuais em miniaturas, gatilhos de video, fechar video ou Expandir/Contrair todas as imagens
        document.addEventListener('click', function (e) {
            if (!isFitMediaEnabled() || e.button !== 0 || e.shiftKey) return;
            const target = e.target;
            if (!target || !target.closest) return;

            const clickedLink = target.closest('a');
            if (clickedLink) {
                const txt = (clickedLink.textContent || '').trim();
                if (
                    clickedLink.id === 'expand-all-images' ||
                    clickedLink.closest('#expand-all-images') ||
                    /^(expandir|contrair|recolher)\s+todas\s+as\s+imagens$/i.test(txt) ||
                    /^(expand|shrink)\s+all\s+images$/i.test(txt)
                ) {
                    setTimeout(syncAllExpandedFiles, 80);
                    setTimeout(syncAllExpandedFiles, 350);
                    return;
                }
            }

            const fileEl = target.closest('div.file');
            if (!fileEl) {
                const closeVid = target.closest('.video-container a.close-video, a.close-video');
                if (closeVid) {
                    const replyEl = closeVid.closest('div.post.reply');
                    if (replyEl) {
                        setTimeout(() => {
                            replyEl.querySelectorAll('div.file').forEach(syncExpandedClassesForFile);
                        }, 40);
                    }
                }
                return;
            }
            if (isInsideCloneOrPreview(fileEl)) return;

            const clickedExpanded = target.closest('img.full-image, a[data-expanded="true"] img.post-image');
            if (clickedExpanded) {
                clickedExpanded.classList.remove('custom-media-native');
                setTimeout(() => syncExpandedClassesForFile(fileEl), 40);
                return;
            }

            if (clickedLink && (clickedLink.classList.contains('close-video') || /^\[?(fechar|close)\]?$/i.test((clickedLink.textContent || '').trim()))) {
                setTimeout(() => syncExpandedClassesForFile(fileEl), 40);
                return;
            }

            const clickedThumb = Boolean(target.closest('img.post-image'));
            const isVideoTrigger = isVideoTriggerLink(clickedLink);
            const insideFileInfo = Boolean(target.closest('p.fileinfo'));

            if (!isVideoTrigger) {
                if (insideFileInfo) return;
                if (!clickedThumb && !(clickedLink && clickedLink.querySelector('img.post-image'))) return;
            }

            const nowStr = String(Date.now());
            fileEl.dataset.customUserExpandTs = nowStr;
            const filesWrap = fileEl.closest('div.files');
            if (filesWrap) filesWrap.dataset.customUserExpandTs = nowStr;
            const threadEl = fileEl.closest('div.thread');
            if (threadEl && isVideoTrigger) threadEl.dataset.customUserExpandTs = nowStr;

            const existingFull = fileEl.querySelector('img.full-image');
            if (existingFull) existingFull.classList.remove('custom-media-native');

            setTimeout(() => {
                syncExpandedClassesForFile(fileEl);
                const visibleFull = fileEl.querySelector('img.full-image');
                if (visibleFull && isElVisiblyExpanded(visibleFull)) {
                    scrollMediaIntoView(visibleFull);
                }
            }, 50);
            setTimeout(() => syncExpandedClassesForFile(fileEl), 260);
        }, true);

        // Shift + clique na midia expandida alterna entre caber na tela e tamanho real 1:1
        document.addEventListener('click', function (e) {
            if (!isFitMediaEnabled() || !e.shiftKey || e.button !== 0) return;
            const media = e.target && e.target.closest
                ? e.target.closest('div.file img.full-image, div.file a[data-expanded="true"] img.post-image, div.file video, .video-container video, div.thread > video')
                : null;
            if (!media || isInsideCloneOrPreview(media)) return;
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            media.classList.toggle('custom-media-native');

            const fileEl = media.closest('div.file');
            if (fileEl) {
                syncExpandedClassesForFile(fileEl);
            } else {
                const vidBox = media.closest('.video-container');
                if (vidBox) vidBox.classList.toggle('custom-media-native-wrap', media.classList.contains('custom-media-native'));
                const replyEl = media.closest('div.post.reply');
                if (replyEl && !isInsideCloneOrPreview(replyEl)) {
                    replyEl.classList.toggle('custom-media-native-wrap', Boolean(replyEl.querySelector('.custom-media-native')));
                }
            }
        }, true);

        window.addEventListener('storage', function (e) {
            if (e.key === FIT_MEDIA_KEY) {
                applyFitMediaState(isFitMediaEnabled());
            }
        });
    }

    init();
})();