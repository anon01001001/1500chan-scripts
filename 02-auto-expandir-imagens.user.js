// ==UserScript==
// @name         1500chan [2/7] Auto-expandir Imagens
// @namespace    1500chan-custom-suite
// @version      1.0
// @description  Opcao (desativada por padrao) para expandir imagens automaticamente ao abrir fios e em novos posts
// @match        *://1500chan.org/*
// @match        *://*.1500chan.org/*
// @run-at       document-end
// @grant        none
// ==/UserScript==

(function () {
    'use strict';
    if (window.__c1500AutoExpandLoaded) return;
    window.__c1500AutoExpandLoaded = true;

    const AUTO_EXPAND_KEY = '1500chan_auto_expand_images_v1';
    const AUTO_HIDE_MEDIA_KEY = '1500chan_auto_hide_media_v1';

    let initialAutoExpandDone = false;

    function getCurrentThreadId() {
        const match = window.location.pathname.match(/\/res\/(\d+)/i);
        return match ? match[1] : null;
    }

    function isThreadPage() {
        return Boolean(getCurrentThreadId()) ||
            (document.body && document.body.classList.contains('active-thread'));
    }

    function isCatalogPage() {
        return /catalog/i.test(window.location.pathname) ||
            (document.body && document.body.classList.contains('theme-catalog')) ||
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

    // Desativado por padrao (so fica ativo se o usuario marcar = '1')
    function isAutoExpandEnabled() {
        try { return localStorage.getItem(AUTO_EXPAND_KEY) === '1'; } catch (e) { return false; }
    }

    function isAutoHideMediaEnabled() {
        try { return localStorage.getItem(AUTO_HIDE_MEDIA_KEY) === '1'; } catch (e) { return false; }
    }

    function injectStyle() {
        if (document.getElementById('custom-auto-expand-style')) return;
        const style = document.createElement('style');
        style.id = 'custom-auto-expand-style';
        style.textContent = `
            .custom-auto-expand-label {
                margin-left: 8px;
                cursor: pointer;
                user-select: none;
                white-space: nowrap;
            }
            .custom-auto-expand-label input {
                vertical-align: middle;
                margin-right: 3px;
                cursor: pointer;
            }
            #custom-thread-controls-fallback {
                margin: 4px 0 6px 4px;
                font-size: 12px;
            }
        `;
        (document.head || document.documentElement).appendChild(style);
    }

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

    function triggerNativeExpand(link) {
        try {
            if (isAutoHideMediaEnabled()) return;
            if (link && /expand/i.test((link.textContent || '').trim())) {
                link.click();
            }
        } catch (e) {}
    }

    function expandImagesInPost(post) {
        try {
            if (!isAutoExpandEnabled() || isAutoHideMediaEnabled() || !isThreadPage() || isCatalogPage()) return;
            if (!post || post.nodeType !== 1 || post.classList.contains('custom-post-hidden') || isCloneOrPreview(post)) return;
            post.querySelectorAll('div.file a img.post-image').forEach(img => {
                const link = img.closest('a');
                if (!link || !link.href) return;
                if (!/\.(jpe?g|png|gif|webp|bmp|svg)(\?.*)?$/i.test(link.href)) return;
                if (img.style.display === 'none' || link.querySelector('img.full-image') || link.dataset.expanded === 'true') return;
                if (window.jQuery) {
                    window.jQuery(img).trigger(window.jQuery.Event('click', { which: 1 }));
                } else {
                    img.click();
                }
            });
        } catch (e) {}
    }

    function syncCheckboxes(enabled) {
        document.querySelectorAll('.custom-auto-expand-cb').forEach(cb => {
            cb.checked = enabled;
        });
    }

    function setAutoExpandEnabled(enabled) {
        try { localStorage.setItem(AUTO_EXPAND_KEY, enabled ? '1' : '0'); } catch (e) {}
        syncCheckboxes(enabled);

        if (enabled) {
            const wasAutoHide = isAutoHideMediaEnabled();
            if (wasAutoHide) {
                try { localStorage.setItem(AUTO_HIDE_MEDIA_KEY, '0'); } catch (e) {}
                window.dispatchEvent(new CustomEvent('c1500:set-auto-hide-media', { detail: { enabled: false } }));
            }
            if (isThreadPage() && !isCatalogPage()) {
                setTimeout(() => triggerNativeExpand(findExpandAllLink()), wasAutoHide ? 100 : 0);
            }
        }
    }

    function attachThreadControl(allowFallback) {
        try {
            if (!isThreadPage() || isCatalogPage()) return false;
            if (document.getElementById('custom-thread-auto-expand')) return true;

            const bar = getOrCreateControlsBar(allowFallback);
            if (!bar) return false;

            const label = document.createElement('label');
            label.className = 'custom-auto-expand-label';

            const cb = document.createElement('input');
            cb.type = 'checkbox';
            cb.id = 'custom-thread-auto-expand';
            cb.className = 'custom-auto-expand-cb';
            cb.checked = isAutoExpandEnabled();
            cb.addEventListener('change', () => setAutoExpandEnabled(cb.checked));

            label.appendChild(cb);
            label.appendChild(document.createTextNode('Auto-expandir'));
            insertOrderedControl(bar, label, 1);

            const expandLink = findExpandAllLink();
            if (expandLink && isAutoExpandEnabled() && !isAutoHideMediaEnabled() && !initialAutoExpandDone) {
                initialAutoExpandDone = true;
                setTimeout(() => triggerNativeExpand(expandLink), 200);
            }
            return true;
        } catch (e) {
            return false;
        }
    }

    function attachOptionsCheckbox() {
        try {
            if (document.getElementById('custom-opt-auto-expand')) return true;
            const optionsDiv = document.getElementById('options_div');
            if (!optionsDiv) return false;
            const generalTab = optionsDiv.querySelector('.options_tab');
            if (!generalTab) return false;

            const label = document.createElement('label');
            label.style.display = 'block';
            label.style.marginTop = '4px';

            const cb = document.createElement('input');
            cb.type = 'checkbox';
            cb.id = 'custom-opt-auto-expand';
            cb.className = 'custom-auto-expand-cb';
            cb.checked = isAutoExpandEnabled();
            cb.style.marginRight = '5px';
            cb.addEventListener('change', () => setAutoExpandEnabled(cb.checked));

            label.appendChild(cb);
            label.appendChild(document.createTextNode('Expandir imagens por padrao (Auto-expandir)'));
            generalTab.appendChild(label);
            return true;
        } catch (e) {
            return false;
        }
    }

    function init() {
        injectStyle();
        attachThreadControl(false);
        attachOptionsCheckbox();

        // Tentativas limitadas apenas na carga inicial para aguardar scripts nativos do chan (sem MutationObserver no body)
        let attempts = 0;
        const waitTimer = setInterval(() => {
            attempts++;
            const threadReady = !isThreadPage() || isCatalogPage() || attachThreadControl(attempts >= 12);
            const optsReady = attachOptionsCheckbox();
            if ((threadReady && optsReady) || attempts >= 20) {
                clearInterval(waitTimer);
            }
        }, 300);

        // Caso [Opcoes] crie #options_div somente ao ser clicado
        document.addEventListener('click', function (e) {
            if (document.getElementById('custom-opt-auto-expand')) return;
            const el = e.target && e.target.closest ? e.target.closest('#options_handler, a') : null;
            if (!el) return;
            if (el.id === 'options_handler' || /^\[?(op[cç][oõ]es|options)\]?$/i.test((el.textContent || '').trim())) {
                setTimeout(attachOptionsCheckbox, 50);
                setTimeout(attachOptionsCheckbox, 250);
            }
        }, false);

        // Expande imagens em posts novos recebidos pelo auto-reload do fio
        try {
            if (window.jQuery && isThreadPage() && !isCatalogPage()) {
                window.jQuery(document).on('new_post', function (e, post) {
                    const postEl = (post && post.jquery) ? post[0] : post;
                    if (!postEl || postEl.nodeType !== 1) return;
                    if (isAutoExpandEnabled() && !isAutoHideMediaEnabled()) {
                        setTimeout(() => expandImagesInPost(postEl), 300);
                    }
                });
            }
        } catch (e) {}

        // Sincronizacao entre modulos (ex: quando Auto-esconder for ativado na mesma aba)
        window.addEventListener('c1500:set-auto-expand', function (e) {
            const enabled = Boolean(e && e.detail && e.detail.enabled);
            try { localStorage.setItem(AUTO_EXPAND_KEY, enabled ? '1' : '0'); } catch (err) {}
            syncCheckboxes(enabled);
        });

        // Sincronizacao entre abas
        window.addEventListener('storage', function (e) {
            if (e.key === AUTO_EXPAND_KEY) {
                syncCheckboxes(isAutoExpandEnabled());
            }
        });
    }

    init();
})();