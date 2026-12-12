// ==UserScript==
// @name         1500chan [1/7] Catalogo (Flash + 2o Plano + Esconder)
// @namespace    1500chan-custom-suite
// @version      2.0
// @description  Flash ao abrir fios no catalogo + opcoes (desativadas por padrao) para abrir em 2o plano no clique esquerdo e esconder fios ja abertos
// @match        *://1500chan.org/*
// @match        *://*.1500chan.org/*
// @run-at       document-end
// @grant        GM_openInTab
// ==/UserScript==

(function () {
    'use strict';
    if (document.documentElement.dataset.c1500CatalogV2Loaded === '1') return;
    document.documentElement.dataset.c1500CatalogV2Loaded = '1';

    const CATALOG_OPENED_KEY = '1500chan_catalog_opened_v2';
    const CATALOG_PREFS_KEY = '1500chan_catalog_prefs_v1';
    const MAX_CATALOG_STORED = 3000;

    // Velocidade do flash antes de esconder o fio (em milissegundos - facil de ajustar depois)
    const FLASH_HIDE_DELAY_MS = 50;
    const FLASH_NORMAL_MS = 420;

    function isCatalogPage() {
        return /catalog/i.test(window.location.pathname) ||
            (document.body && document.body.classList.contains('theme-catalog')) ||
            Boolean(document.getElementById('Grid'));
    }

    if (!isCatalogPage()) return;

    function getBoard() {
        const match = window.location.pathname.match(/^\/([^/]+)\//);
        return match ? match[1] : 'global';
    }

    // Ambas as opcoes de alteracao de comportamento vem DESATIVADAS por padrao
    function loadPrefs() {
        try {
            const raw = JSON.parse(localStorage.getItem(CATALOG_PREFS_KEY) || 'null');
            if (raw && typeof raw === 'object') {
                return {
                    bgLeftClick: raw.bgLeftClick === true,
                    hideOpened: raw.hideOpened === true
                };
            }
        } catch (e) {}
        return { bgLeftClick: false, hideOpened: false };
    }

    let prefs = loadPrefs();
    let showHiddenMode = false;
    let restoreConfirmTimer = null;
    let restoreConfirmArmed = false;
    const undoStack = [];

    function savePrefs() {
        try { localStorage.setItem(CATALOG_PREFS_KEY, JSON.stringify(prefs)); } catch (e) {}
    }

    function loadOpenedList() {
        try {
            const data = JSON.parse(localStorage.getItem(CATALOG_OPENED_KEY) || '[]');
            return Array.isArray(data) ? data : [];
        } catch (e) {
            return [];
        }
    }

    let openedList = loadOpenedList();
    let openedSet = new Set(openedList);

    function saveOpenedList() {
        try {
            if (openedList.length > MAX_CATALOG_STORED) {
                openedList = openedList.slice(-MAX_CATALOG_STORED);
                openedSet = new Set(openedList);
            }
            localStorage.setItem(CATALOG_OPENED_KEY, JSON.stringify(openedList));
        } catch (e) {}
    }

    function addOpenedKey(key) {
        if (!key) return false;
        const latest = loadOpenedList();
        const already = latest.includes(key);
        if (!already) {
            latest.push(key);
        }
        openedList = latest.slice(-MAX_CATALOG_STORED);
        openedSet = new Set(openedList);
        saveOpenedList();
        return !already;
    }

    function removeOpenedKeys(keysToRemove) {
        const removeSet = new Set(keysToRemove);
        const latest = loadOpenedList().filter(k => !removeSet.has(k));
        openedList = latest;
        openedSet = new Set(openedList);
        saveOpenedList();
    }

    function injectStyle() {
        if (document.getElementById('custom-catalog-v2-style')) return;
        const style = document.createElement('style');
        style.id = 'custom-catalog-v2-style';
        style.textContent = `
            @keyframes customCatalogCardFlash {
                0% { border-color: #ffffff !important; box-shadow: 0 0 0 2px #ffffff, 0 0 24px rgba(255, 106, 0, 0.95) !important; }
                40% { border-color: #ff8c2e !important; box-shadow: 0 0 0 2px #ff8c2e, 0 0 18px rgba(255, 106, 0, 0.75) !important; }
                100% { box-shadow: none !important; }
            }
            @keyframes customCatalogOverlayFlash {
                0% { opacity: 0.72; }
                100% { opacity: 0; }
            }
            #custom-catalog-toolbar {
                display: flex;
                align-items: center;
                justify-content: center;
                flex-wrap: wrap;
                gap: 10px;
                margin: 8px auto 10px auto;
                padding: 6px 12px;
                max-width: 96vw;
                width: fit-content;
                background: #000000;
                border: 1px solid #7a3000;
                font-family: monospace;
                font-size: 11.5px;
                color: #d8d8d8;
                user-select: none;
            }
            #custom-catalog-toolbar label {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                cursor: pointer;
                white-space: nowrap;
            }
            #custom-catalog-toolbar input[type="checkbox"] {
                cursor: pointer;
                margin: 0;
            }
            #custom-catalog-toolbar .cc-sep {
                color: #4d2000;
            }
            #custom-catalog-toolbar button {
                background: #000000;
                color: #ff8c2e;
                border: 1px solid #4d2000;
                padding: 2px 8px;
                font-family: monospace;
                font-size: 11px;
                cursor: pointer;
                white-space: nowrap;
            }
            #custom-catalog-toolbar button:hover:not(:disabled) {
                background: #2b1100;
                border-color: #ff6a00;
                color: #ffffff;
            }
            #custom-catalog-toolbar button.active {
                background: #2b1100;
                border-color: #ff6a00;
                color: #ffb057;
                font-weight: bold;
            }
            #custom-catalog-toolbar button.armed {
                background: #3d0000;
                border-color: #ff4444;
                color: #ff9999;
                font-weight: bold;
            }
            #custom-catalog-toolbar button:disabled {
                opacity: 0.38;
                cursor: default;
            }
            .custom-catalog-opened,
            .custom-catalog-flashing {
                position: relative !important;
            }
            .custom-catalog-flashing {
                animation: customCatalogCardFlash 0.42s ease-out !important;
                z-index: 6;
            }
            .custom-catalog-flashing::after {
                content: "";
                position: absolute;
                inset: 0;
                background: radial-gradient(circle, rgba(255, 210, 140, 0.85) 0%, rgba(255, 106, 0, 0.55) 100%);
                pointer-events: none;
                z-index: 10;
                animation: customCatalogOverlayFlash 0.35s ease-out forwards;
            }
            .custom-catalog-opened {
                border-top: 2px solid #ff6a00 !important;
            }
            .custom-catalog-opened::before {
                content: "\\2713";
                position: absolute;
                top: 4px;
                right: 4px;
                z-index: 11;
                background: #000000;
                color: #ff6a00;
                border: 1px solid #ff6a00;
                font-family: monospace;
                font-size: 11px;
                font-weight: bold;
                line-height: 1;
                padding: 2px 4px;
                pointer-events: none;
            }
            /* Esconder o card inteiro sem deixar buracos na grade */
            .custom-catalog-slot-hidden {
                display: none !important;
            }
            /* Quando o usuario clica em "Mostrar ocultos" */
            body.custom-catalog-show-hidden .custom-catalog-slot-hidden {
                display: inline-block !important;
                opacity: 0.42 !important;
            }
            body.custom-catalog-show-hidden .custom-catalog-slot-hidden:hover {
                opacity: 0.85 !important;
            }
            .custom-catalog-unhide-btn {
                display: none;
                position: absolute;
                top: 4px;
                left: 4px;
                z-index: 12;
                background: #000000;
                color: #ffb057;
                border: 1px solid #ff6a00;
                font-family: monospace;
                font-size: 11px;
                line-height: 1;
                padding: 2px 5px;
                cursor: pointer;
            }
            .custom-catalog-unhide-btn:hover {
                background: #ff6a00;
                color: #000000;
            }
            body.custom-catalog-show-hidden .custom-catalog-slot-hidden .custom-catalog-unhide-btn {
                display: inline-block;
            }
        `;
        (document.head || document.documentElement).appendChild(style);
    }

    function getCatalogThreadKey(href) {
        if (!href) return null;
        const match = href.match(/\/([^/]+)\/res\/(\d+)/i);
        if (match) return `${match[1]}:${match[2]}`;
        const idOnly = href.match(/\/res\/(\d+)/i);
        return idOnly ? `${getBoard()}:${idOnly[1]}` : null;
    }

    function findCatalogSlot(el) {
        if (!el || !el.closest) return null;
        return el.closest('#Grid > .mix, .mix, .grid-li, .theme-catalog div.thread, #Grid div.thread');
    }

    function getVisualCard(slot) {
        if (!slot) return null;
        if (slot.classList.contains('mix')) {
            return slot.querySelector('.grid-li, div.thread') || slot;
        }
        return slot;
    }

    function getSlotThreadKey(slot) {
        if (!slot) return null;
        if (slot.dataset.c1500ThreadKey) return slot.dataset.c1500ThreadKey;
        const link = slot.querySelector('a[href*="/res/"]');
        if (!link) return null;
        const key = getCatalogThreadKey(link.getAttribute('href') || link.href);
        if (key) slot.dataset.c1500ThreadKey = key;
        return key;
    }

    function getAllCatalogSlots(root) {
        const scope = root || document;
        const seen = new Set();
        const slots = [];
        scope.querySelectorAll('a[href*="/res/"]').forEach(link => {
            const slot = findCatalogSlot(link);
            if (!slot || seen.has(slot)) return;
            seen.add(slot);
            if (!slot.dataset.c1500ThreadKey) {
                const key = getCatalogThreadKey(link.getAttribute('href') || link.href);
                if (key) slot.dataset.c1500ThreadKey = key;
            }
            slots.push(slot);
        });
        return slots;
    }

    function ensureUnhideButton(slot, card, threadKey) {
        if (!card || card.querySelector('.custom-catalog-unhide-btn')) return;
        const btn = document.createElement('span');
        btn.className = 'custom-catalog-unhide-btn';
        btn.setAttribute('role', 'button');
        btn.title = 'Restaurar este fio no catalogo';
        btn.textContent = '\u21BA';
        btn.addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            unhideSingleThread(threadKey);
        });
        card.appendChild(btn);
    }

    function unhideSingleThread(threadKey) {
        if (!threadKey) return;
        removeOpenedKeys([threadKey]);
        const idx = undoStack.lastIndexOf(threadKey);
        if (idx !== -1) undoStack.splice(idx, 1);

        getAllCatalogSlots(document).forEach(slot => {
            if (getSlotThreadKey(slot) !== threadKey) return;
            if (slot._customHideTimer) {
                clearTimeout(slot._customHideTimer);
                slot._customHideTimer = null;
            }
            slot.classList.remove('custom-catalog-slot-hidden');
            const card = getVisualCard(slot);
            if (card) {
                card.classList.remove('custom-catalog-opened', 'custom-catalog-flashing');
            }
        });
        updateToolbarState();
    }

    function syncCatalogCards(root) {
        try {
            const slots = getAllCatalogSlots(root || document);
            for (const slot of slots) {
                const key = getSlotThreadKey(slot);
                const card = getVisualCard(slot);
                const isOpened = Boolean(key && openedSet.has(key));

                if (card) {
                    card.classList.toggle('custom-catalog-opened', isOpened);
                }

                if (isOpened && prefs.hideOpened) {
                    if (card) ensureUnhideButton(slot, card, key);
                    if (!slot._customHideTimer) {
                        slot.classList.add('custom-catalog-slot-hidden');
                    }
                } else {
                    if (slot._customHideTimer) {
                        clearTimeout(slot._customHideTimer);
                        slot._customHideTimer = null;
                    }
                    slot.classList.remove('custom-catalog-slot-hidden');
                }
            }
            updateToolbarState();
        } catch (e) {}
    }

    function flashAndProcessSlot(slot, threadKey) {
        if (!slot) return;
        const card = getVisualCard(slot) || slot;

        if (threadKey) {
            const isNew = addOpenedKey(threadKey);
            if (isNew || undoStack[undoStack.length - 1] !== threadKey) {
                undoStack.push(threadKey);
            }
        }

        card.classList.add('custom-catalog-opened');
        if (threadKey) ensureUnhideButton(slot, card, threadKey);

        if (card._customFlashTimer) clearTimeout(card._customFlashTimer);
        if (slot._customHideTimer) clearTimeout(slot._customHideTimer);

        card.classList.remove('custom-catalog-flashing');
        void card.offsetWidth;
        card.classList.add('custom-catalog-flashing');

        if (prefs.hideOpened) {
            slot._customHideTimer = setTimeout(() => {
                slot._customHideTimer = null;
                card.classList.remove('custom-catalog-flashing');
                if (prefs.hideOpened && (!threadKey || openedSet.has(threadKey))) {
                    slot.classList.add('custom-catalog-slot-hidden');
                    updateToolbarState();
                }
            }, FLASH_HIDE_DELAY_MS);
        } else {
            card._customFlashTimer = setTimeout(() => {
                card.classList.remove('custom-catalog-flashing');
                card._customFlashTimer = null;
            }, FLASH_NORMAL_MS);
        }

        updateToolbarState();
    }

    function openInBackgroundTab(href) {
        try {
            const fullUrl = new URL(href, window.location.origin).href;
            if (typeof GM_openInTab === 'function') {
                GM_openInTab(fullUrl, { active: false, insert: true, setParent: true });
                return true;
            }
            window.open(fullUrl, '_blank', 'noopener');
            return true;
        } catch (e) {
            return false;
        }
    }

    function handleCatalogOpen(e) {
        if (e.defaultPrevented) return;
        if (e.target && e.target.closest && e.target.closest('.custom-catalog-unhide-btn, #custom-catalog-toolbar')) return;

        const isLeft = e.type === 'click' && e.button === 0;
        const isMiddle = e.type === 'auxclick' && e.button === 1;
        if (!isLeft && !isMiddle) return;

        const link = e.target && e.target.closest ? e.target.closest('a[href*="/res/"]') : null;
        if (!link) return;
        const slot = findCatalogSlot(link);
        if (!slot) return;

        const rawHref = link.getAttribute('href') || link.href;
        const threadKey = getCatalogThreadKey(rawHref);

        // Clique esquerdo simples com opcao "Abrir em 2o plano" ligada
        if (isLeft && prefs.bgLeftClick && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
            e.preventDefault();
            e.stopPropagation();
            openInBackgroundTab(rawHref);
        }

        flashAndProcessSlot(slot, threadKey);
    }

    function countHiddenOnCurrentPage() {
        let count = 0;
        getAllCatalogSlots(document).forEach(slot => {
            const key = getSlotThreadKey(slot);
            if (key && openedSet.has(key)) count++;
        });
        return count;
    }

    function resetRestoreArm() {
        restoreConfirmArmed = false;
        if (restoreConfirmTimer) {
            clearTimeout(restoreConfirmTimer);
            restoreConfirmTimer = null;
        }
    }

    function updateToolbarState() {
        const cbBg = document.getElementById('cc-opt-bg-left');
        const cbHide = document.getElementById('cc-opt-hide-opened');
        const btnUndo = document.getElementById('cc-btn-undo');
        const btnShow = document.getElementById('cc-btn-show-hidden');
        const btnRestore = document.getElementById('cc-btn-restore-board');

        if (cbBg) cbBg.checked = prefs.bgLeftClick;
        if (cbHide) cbHide.checked = prefs.hideOpened;

        const hiddenCount = countHiddenOnCurrentPage();

        if (btnUndo) {
            btnUndo.disabled = undoStack.length === 0;
        }

        if (btnShow) {
            btnShow.style.display = prefs.hideOpened ? '' : 'none';
            btnShow.classList.toggle('active', showHiddenMode);
            btnShow.textContent = showHiddenMode
                ? `Ocultar de novo (${hiddenCount})`
                : `Mostrar ocultos (${hiddenCount})`;
            btnShow.disabled = hiddenCount === 0 && !showHiddenMode;
        }

        if (btnRestore) {
            btnRestore.disabled = hiddenCount === 0;
            btnRestore.classList.toggle('armed', restoreConfirmArmed);
            btnRestore.textContent = restoreConfirmArmed
                ? `Confirmar limpar (${hiddenCount})?`
                : `Restaurar /${getBoard()}/ (${hiddenCount})`;
        }

        if (document.body) {
            document.body.classList.toggle('custom-catalog-show-hidden', showHiddenMode && prefs.hideOpened);
        }
    }

    function buildToolbar() {
        if (document.getElementById('custom-catalog-toolbar')) return;

        const bar = document.createElement('div');
        bar.id = 'custom-catalog-toolbar';

        const lblBg = document.createElement('label');
        lblBg.title = 'Ao clicar com o botao esquerdo em um fio, abre em nova aba em 2o plano sem sair do catalogo';
        const cbBg = document.createElement('input');
        cbBg.type = 'checkbox';
        cbBg.id = 'cc-opt-bg-left';
        cbBg.checked = prefs.bgLeftClick;
        cbBg.addEventListener('change', () => {
            prefs.bgLeftClick = cbBg.checked;
            savePrefs();
            updateToolbarState();
        });
        lblBg.appendChild(cbBg);
        lblBg.appendChild(document.createTextNode('Abrir em 2o plano (clique esq.)'));

        const lblHide = document.createElement('label');
        lblHide.title = 'Esconde os fios do catalogo assim que voce abre, limpando a tela (salvo no navegador)';
        const cbHide = document.createElement('input');
        cbHide.type = 'checkbox';
        cbHide.id = 'cc-opt-hide-opened';
        cbHide.checked = prefs.hideOpened;
        cbHide.addEventListener('change', () => {
            prefs.hideOpened = cbHide.checked;
            if (!prefs.hideOpened) showHiddenMode = false;
            savePrefs();
            syncCatalogCards(document);
        });
        lblHide.appendChild(cbHide);
        lblHide.appendChild(document.createTextNode('Esconder ao abrir'));

        const sep = document.createElement('span');
        sep.className = 'cc-sep';
        sep.textContent = '|';

        const btnUndo = document.createElement('button');
        btnUndo.type = 'button';
        btnUndo.id = 'cc-btn-undo';
        btnUndo.textContent = 'Desfazer';
        btnUndo.title = 'Restaura o ultimo fio aberto/escondido nesta pagina';
        btnUndo.addEventListener('click', () => {
            const lastKey = undoStack.pop();
            if (lastKey) unhideSingleThread(lastKey);
            updateToolbarState();
        });

        const btnShow = document.createElement('button');
        btnShow.type = 'button';
        btnShow.id = 'cc-btn-show-hidden';
        btnShow.title = 'Mostra temporariamente os fios escondidos com botao de restaurar individual';
        btnShow.addEventListener('click', () => {
            showHiddenMode = !showHiddenMode;
            updateToolbarState();
        });

        const btnRestore = document.createElement('button');
        btnRestore.type = 'button';
        btnRestore.id = 'cc-btn-restore-board';
        btnRestore.title = 'Restaura todos os fios marcados/escondidos desta board';
        btnRestore.addEventListener('click', () => {
            if (!restoreConfirmArmed) {
                restoreConfirmArmed = true;
                updateToolbarState();
                restoreConfirmTimer = setTimeout(() => {
                    resetRestoreArm();
                    updateToolbarState();
                }, 3200);
                return;
            }
            resetRestoreArm();
            const boardPrefix = `${getBoard()}:`;
            const keysToClear = openedList.filter(k => k.startsWith(boardPrefix));
            removeOpenedKeys(keysToClear);
            undoStack.length = 0;
            showHiddenMode = false;
            syncCatalogCards(document);
        });

        bar.appendChild(lblBg);
        bar.appendChild(lblHide);
        bar.appendChild(sep);
        bar.appendChild(btnUndo);
        bar.appendChild(btnShow);
        bar.appendChild(btnRestore);

        const grid = document.getElementById('Grid');
        if (grid && grid.parentNode) {
            grid.parentNode.insertBefore(bar, grid);
        } else {
            const threadsWrap = document.querySelector('div.threads');
            if (threadsWrap && threadsWrap.parentNode) {
                threadsWrap.parentNode.insertBefore(bar, threadsWrap);
            } else if (document.body) {
                document.body.insertBefore(bar, document.body.firstChild);
            }
        }
    }

    function init() {
        injectStyle();
        buildToolbar();
        syncCatalogCards(document);

        document.addEventListener('click', handleCatalogOpen, false);
        document.addEventListener('auxclick', handleCatalogOpen, false);

        // Observa apenas o container #Grid para reaplicar estados ao ordenar/filtrar catalogo
        const grid = document.getElementById('Grid');
        if (grid) {
            let pendingSync = false;
            const observer = new MutationObserver(() => {
                if (pendingSync) return;
                pendingSync = true;
                requestAnimationFrame(() => {
                    pendingSync = false;
                    syncCatalogCards(grid);
                });
            });
            observer.observe(grid, { childList: true });
        }

        // Sincroniza entre abas caso o usuario tenha mais de um catalogo aberto
        window.addEventListener('storage', function (e) {
            if (e.key === CATALOG_PREFS_KEY) {
                prefs = loadPrefs();
                if (!prefs.hideOpened) showHiddenMode = false;
                syncCatalogCards(document);
            } else if (e.key === CATALOG_OPENED_KEY) {
                openedList = loadOpenedList();
                openedSet = new Set(openedList);
                syncCatalogCards(document);
            }
        });
    }

    init();
})();