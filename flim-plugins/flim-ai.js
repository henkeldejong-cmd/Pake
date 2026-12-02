// ==UserScript==
// @name         Flim.ai - Master Suite (Hermit Mobile & Desktop)
// @namespace    https://flim.ai/
// @version      8.4
// @description  Draggable Toolbar, Rich Prompt Extractor, Batch Downloader (ZIP, JPG/PNG Toggle), Movie Custom Search Links, All Filters Consolidated, HD Viewer Mode, Mobile Long-Press Context Menu & Direct Media Page Navigation, 0% CPU & Mobile Fix.
// @match        *://app.flim.ai/*
// @match        *://m.flim.ai/*
// @match        *://*.flim.ai/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    // =========================================================================
    // 0. ES2023 POLYFILLS & DOM HELPERS
    // =========================================================================
    function injectPolyfills(target) {
        const proto = target.Array?.prototype;
        if (!proto) return;

        if (!proto.toReversed) {
            Object.defineProperty(proto, 'toReversed', {
                value: function () { return this.slice().reverse(); },
                writable: true, configurable: true, enumerable: false
            });
        }
        if (!proto.toSorted) {
            Object.defineProperty(proto, 'toSorted', {
                value: function (compareFn) { return this.slice().sort(compareFn); },
                writable: true, configurable: true, enumerable: false
            });
        }
        if (!proto.toSpliced) {
            Object.defineProperty(proto, 'toSpliced', {
                value: function (start, deleteCount, ...items) {
                    const copy = this.slice();
                    copy.splice(start, deleteCount, ...items);
                    return copy;
                },
                writable: true, configurable: true, enumerable: false
            });
        }
        if (!proto.with) {
            Object.defineProperty(proto, 'with', {
                value: function (index, value) {
                    const copy = this.slice();
                    const n = Number(index);
                    const actualIndex = n < 0 ? copy.length + n : n;
                    copy[actualIndex] = value;
                    return copy;
                },
                writable: true, configurable: true, enumerable: false
            });
        }
    }

    injectPolyfills(window);
    try {
        const polyScript = document.createElement('script');
        polyScript.textContent = `(${injectPolyfills.toString()})(window);`;
        (document.head || document.documentElement).appendChild(polyScript);
        polyScript.remove();
    } catch (e) {}

    function addStyle(cssText) {
        const style = document.createElement('style');
        style.textContent = cssText;
        (document.head || document.documentElement).appendChild(style);
        return style;
    }

    async function copyToClipboard(text) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            try {
                await navigator.clipboard.writeText(text);
                return true;
            } catch (e) {}
        }
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        let success = false;
        try {
            success = document.execCommand('copy');
        } catch (e) {}
        ta.remove();
        return success;
    }

    let toastTimer = null;
    function showToast(text) {
        let toast = document.getElementById('flim-suite-toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'flim-suite-toast';
            document.body.appendChild(toast);
        }
        toast.textContent = text;
        toast.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toast.classList.remove('show'), 1800);
    }

    // =========================================================================
    // 1. MASTER STYLESHEET
    // =========================================================================
    addStyle(`
        /* --- A. Anti-Compositor, 0% CPU & Mobile Fix --- */
        html, body, #root {
            background-color: #121214 !important;
            background-image: none !important;
        }

        *, *::before, *::after {
            animation: none !important;
            transition: none !important;
            will-change: auto !important;
        }

        #flim-large-viewer-spinner {
            animation: flimViewerSpin 0.7s linear infinite !important;
        }

        div[data-testid="masonry-images-container"],
        div[data-cy="masonry-images-container"],
        div[data-cy="masonry-images-container"]::before,
        div[data-cy="masonry-images-container"]::after,
        div[aria-selected="false"] > div {
            background: #121214 !important;
            background-image: none !important;
        }

        #paywall-visitor-block,
        div[data-testid="image-container"] span:has(svg.lucide-video),
        div[data-cy="image-container"] span:has(svg.lucide-video),
        svg.lucide-video,
        svg[class*="video"],
        span:has(> svg.lucide-video),
        video:not(#flim-preview-video), iframe[src*="video"] {
            display: none !important;
            pointer-events: none !important;
            width: 0 !important;
            height: 0 !important;
            opacity: 0 !important;
        }

        /* Suppress native mobile callouts on cards so long-press menu can fire cleanly */
        div[class*="shot"], div[class*="card"], div[data-testid="shot-card"], a[href*="/shot/"] img {
            -webkit-touch-callout: none !important;
            -webkit-user-select: none !important;
            user-select: none !important;
        }

        /* Responsive 2-column grid override for mobile screens & Hermit */
        @media (max-width: 640px), (max-device-width: 640px) {
            div[data-testid="masonry-images-container"],
            div[data-cy="masonry-images-container"] {
                grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
                column-count: 2 !important;
                gap: 6px !important;
            }

            .flim-compact-badge {
                font-size: 8.5px !important;
                padding: 1px 4px !important;
                max-width: 92% !important;
                bottom: 3px !important;
            }
        }

        /* --- B. Draggable Toolbar Dock --- */
        #flim-suite-toolbar {
            position: fixed !important;
            z-index: 999999 !important;
            display: inline-flex !important;
            align-items: center !important;
            justify-content: flex-start !important;
            height: 34px !important;
            min-height: 34px !important;
            max-height: 34px !important;
            width: max-content !important;
            max-width: calc(100vw - 16px) !important;
            background: rgba(18, 18, 20, 0.94) !important;
            backdrop-filter: blur(14px) !important;
            -webkit-backdrop-filter: blur(14px) !important;
            border: 1px solid rgba(255, 255, 255, 0.18) !important;
            box-shadow: 0 10px 32px rgba(0, 0, 0, 0.85) !important;
            border-radius: 30px !important;
            padding: 2px 6px !important;
            gap: 4px !important;
            user-select: none !important;
            box-sizing: border-box !important;
            touch-action: none !important;
            flex-wrap: nowrap !important;
            overflow: hidden !important;
        }

        #flim-toolbar-drag-handle {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            cursor: grab;
            padding: 0 6px;
            color: #71717a;
            font-size: 14px;
            touch-action: none;
        }
        #flim-toolbar-drag-handle:active {
            cursor: grabbing;
        }

        .flim-toolbar-btn {
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            gap: 4px !important;
            height: 26px !important;
            padding: 0 8px !important;
            color: #d1d5db !important;
            font-size: 11px !important;
            font-weight: 600 !important;
            font-family: inherit !important;
            border: 1px solid rgba(255, 255, 255, 0.1) !important;
            border-radius: 16px !important;
            background: rgba(30, 30, 34, 0.8) !important;
            cursor: pointer !important;
            white-space: nowrap !important;
            outline: none !important;
            -webkit-tap-highlight-color: transparent !important;
            flex-shrink: 0 !important;
        }
        .flim-toolbar-btn:hover, .flim-toolbar-btn:active {
            color: #ffffff !important;
            background-color: rgba(255, 255, 255, 0.15) !important;
        }
        .flim-toolbar-btn.active {
            color: #ff4500 !important;
            border-color: rgba(255, 69, 0, 0.5) !important;
            background-color: rgba(255, 69, 0, 0.16) !important;
        }
        .flim-toolbar-btn svg { flex-shrink: 0; }

        .status-dot {
            width: 6px;
            height: 6px;
            border-radius: 50%;
            background-color: #52525b;
        }
        .flim-toolbar-btn.active .status-dot {
            background-color: #ff4500;
            box-shadow: 0 0 6px rgba(255, 69, 0, 0.8);
        }

        /* --- C. Vertical Filters Dropdown --- */
        div[data-testid="filter-bar"],
        div[data-cy="filter-bar"] {
            position: fixed !important;
            width: 230px !important;
            max-width: 88vw !important;
            height: auto !important;
            display: none !important;
            z-index: 999995 !important;
            background: transparent !important;
            border: none !important;
            overflow: visible !important;
        }
        div[data-testid="filter-bar"].custom-dropdown-open,
        div[data-cy="filter-bar"].custom-dropdown-open {
            display: block !important;
        }

        div[data-testid="filter-bar"] > div,
        div[data-cy="filter-bar"] > div {
            width: 100% !important;
            height: auto !important;
            max-height: 72vh !important;
            background-color: #121214 !important;
            border: 1px solid #27272a !important;
            border-radius: 8px !important;
            box-shadow: 0 12px 36px rgba(0, 0, 0, 0.95) !important;
            overflow-y: auto !important;
            overflow-x: hidden !important;
            display: flex !important;
            flex-direction: column !important;
            padding: 4px 0 !important;
            box-sizing: border-box !important;
            -webkit-overflow-scrolling: touch !important;
        }

        div[data-testid="filter-bar"] button,
        div[data-cy="filter-bar"] button,
        div[data-testid="filter-bar"] div[role="button"],
        div[data-cy="filter-bar"] div[role="button"] {
            width: 100% !important;
            min-height: 38px !important;
            padding: 0 12px !important;
            border-bottom: 1px solid #1c1c1f !important;
            background: transparent !important;
            display: flex !important;
            align-items: center !important;
            justify-content: space-between !important;
            color: #d1d5db !important;
            font-size: 12.5px !important;
            font-weight: 500 !important;
        }

        /* --- D. Thumbnail Badges --- */
        body.flim-badges-hidden .flim-compact-badge {
            display: none !important;
        }

        .flim-compact-badge {
            position: absolute !important;
            bottom: 4px !important;
            left: 50% !important;
            transform: translateX(-50%) !important;
            width: max-content !important;
            max-width: calc(100% - 8px) !important;
            box-sizing: border-box !important;
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            background: rgba(10, 10, 12, 0.85) !important;
            backdrop-filter: blur(4px) !important;
            -webkit-backdrop-filter: blur(4px) !important;
            color: #f4f4f5 !important;
            font-size: 9.5px !important;
            font-weight: 500 !important;
            padding: 2px 6px !important;
            border-radius: 4px !important;
            border: 1px solid rgba(255, 255, 255, 0.16) !important;
            z-index: 25 !important;
            overflow: hidden !important;
            text-overflow: ellipsis !important;
            white-space: nowrap !important;
            cursor: pointer !important;
            -webkit-tap-highlight-color: transparent !important;
        }
        .flim-badge-icon { margin-right: 3px; font-size: 8px; flex-shrink: 0; }

        /* MultiDL Card Selection Highlight */
        .flim-multidl-selected {
            outline: 3px solid #ff4500 !important;
            outline-offset: -3px !important;
            filter: brightness(0.8) !important;
            position: relative;
        }
        .flim-multidl-selected::after {
            content: "✓";
            position: absolute;
            top: 8px;
            left: 8px;
            background: #ff4500;
            color: #fff;
            width: 22px;
            height: 22px;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 13px;
            font-weight: bold;
            z-index: 30;
            pointer-events: none;
        }

        #flim-get-links-btn {
            position: fixed;
            bottom: 60px;
            left: 50%;
            transform: translateX(-50%);
            background-color: #ff4500;
            color: #ffffff;
            padding: 9px 18px;
            border: none;
            border-radius: 30px;
            cursor: pointer;
            font-weight: 700;
            font-size: 13px;
            box-shadow: 0 10px 25px rgba(0, 0, 0, 0.85);
            display: none;
            z-index: 999998;
            white-space: nowrap;
        }

        /* --- E. Helper Pills & Modals --- */
        #flim-suite-helper-pill {
            position: fixed;
            top: 56px;
            left: 50%;
            transform: translateX(-50%);
            background-color: #ff4500;
            color: #ffffff;
            font-size: 11px;
            font-weight: 600;
            padding: 7px 16px;
            border-radius: 20px;
            box-shadow: 0 8px 24px rgba(0, 0, 0, 0.7);
            display: none;
            z-index: 9999998;
            pointer-events: none;
            white-space: nowrap;
        }
        #flim-suite-helper-pill.is-visible { display: block; }

        #flim-prompt-modal {
            position: fixed;
            bottom: 70px;
            left: 50%;
            transform: translateX(-50%);
            width: 92%;
            max-width: 440px;
            background-color: #121214;
            border: 1px solid #27272a;
            border-radius: 10px;
            padding: 14px;
            z-index: 9999999;
            box-shadow: 0 16px 40px rgba(0, 0, 0, 0.9);
            display: none;
            flex-direction: column;
            gap: 10px;
        }
        #flim-prompt-modal.is-visible { display: flex; }
        #flim-prompt-textarea {
            width: 100%;
            height: 110px;
            background-color: #09090b;
            color: #e4e4e7;
            border: 1px solid #27272a;
            border-radius: 6px;
            padding: 10px;
            font-size: 12px;
            line-height: 1.5;
            resize: vertical;
            box-sizing: border-box;
            outline: none;
        }
        .flim-modal-actions {
            display: flex;
            justify-content: flex-end;
            gap: 8px;
        }
        .flim-modal-actions button {
            background: #27272a;
            color: #fff;
            border: none;
            padding: 7px 14px;
            border-radius: 6px;
            cursor: pointer;
            font-size: 12px;
            font-weight: 600;
        }
        .flim-modal-actions button.primary-btn {
            background: #ffffff;
            color: #000;
        }

        /* --- F. Large Image Viewer Overlay --- */
        #flim-large-viewer {
            position: fixed;
            top: 0;
            left: 0;
            width: 100vw;
            height: 100vh;
            background-color: rgba(0, 0, 0, 0.95);
            display: none;
            justify-content: center;
            align-items: center;
            z-index: 1000000;
            cursor: zoom-out;
            touch-action: pinch-zoom;
        }
        #flim-large-viewer.visible { display: flex; }
        #flim-large-viewer-container {
            position: relative;
            display: flex;
            justify-content: center;
            align-items: center;
            width: 96%;
            height: 94%;
        }
        #flim-large-viewer-img {
            max-width: 100%;
            max-height: 100%;
            object-fit: contain;
            border-radius: 4px;
            box-shadow: 0 20px 60px rgba(0, 0, 0, 0.95);
        }
        #flim-large-viewer-spinner {
            position: absolute;
            width: 40px;
            height: 40px;
            border: 3px solid rgba(255, 255, 255, 0.15);
            border-top-color: #ff4500;
            border-radius: 50%;
            display: none;
        }
        #flim-large-viewer-spinner.is-loading { display: block; }
        @keyframes flimViewerSpin { to { transform: rotate(360deg); } }

        .flim-viewer-btn {
            position: absolute;
            top: 16px;
            background: rgba(24, 24, 27, 0.85);
            border: 1px solid rgba(255, 255, 255, 0.2);
            border-radius: 50%;
            color: #ffffff;
            cursor: pointer;
            width: 42px;
            height: 42px;
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 10;
        }
        #flim-viewer-close { right: 16px; font-size: 24px; line-height: 1; }
        #flim-viewer-newtab { right: 68px; }

        /* --- G. Mobile Desktop-Style Context Menu --- */
        #flim-mobile-context-menu {
            position: fixed;
            z-index: 10000000;
            background: #18181b;
            border: 1px solid #27272a;
            border-radius: 8px;
            box-shadow: 0 16px 36px rgba(0, 0, 0, 0.95);
            padding: 4px;
            display: flex;
            flex-direction: column;
            width: 180px;
            color: #f4f4f5;
            font-size: 13px;
            user-select: none;
            backdrop-filter: blur(8px);
            -webkit-backdrop-filter: blur(8px);
        }

        .flim-ctx-item {
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 8px 10px;
            border-radius: 5px;
            cursor: pointer;
            text-decoration: none;
            color: #d1d5db;
        }

        .flim-ctx-item:active, .flim-ctx-item:hover {
            background-color: #27272a;
            color: #ffffff;
        }

        .flim-ctx-item svg {
            width: 15px;
            height: 15px;
            stroke-width: 2;
            flex-shrink: 0;
            opacity: 0.85;
        }

        /* --- H. Movie Page Custom Search Links --- */
        section.flim-movie-card-adjusted,
        section:has(#flim-movie-search-container) {
            grid-template-rows: auto 1fr repeat(2, 40px) !important;
            min-height: 285px !important;
            overflow: visible !important;
        }
        #flim-movie-search-container {
            width: 100% !important;
            padding: 6px 12px !important;
            border-bottom: 1px solid rgba(255, 255, 255, 0.08) !important;
            background: rgba(0, 0, 0, 0.35) !important;
            border-top-left-radius: inherit !important;
            border-top-right-radius: inherit !important;
            overflow: hidden !important;
            z-index: 10 !important;
            box-sizing: border-box !important;
        }
        .flim-movie-search-wrapper {
            display: flex !important;
            flex-wrap: nowrap !important;
            overflow-x: auto !important;
            gap: 6px !important;
            padding-bottom: 2px !important;
            scrollbar-width: thin;
            -webkit-overflow-scrolling: touch;
        }
        .flim-movie-search-link {
            flex-shrink: 0 !important;
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            padding: 3px 9px !important;
            border-radius: 4px !important;
            font-size: 11px !important;
            font-weight: 500 !important;
            text-decoration: none !important;
            color: #d1d5db !important;
            background-color: rgba(255, 255, 255, 0.08) !important;
            border: 1px solid rgba(255, 255, 255, 0.15) !important;
            white-space: nowrap !important;
        }
        .flim-movie-search-link:hover {
            background-color: rgba(255, 69, 0, 0.25) !important;
            border-color: rgba(255, 69, 0, 0.5) !important;
            color: #ffffff !important;
        }

        /* --- I. Toast Feedback --- */
        #flim-suite-toast {
            position: fixed;
            bottom: 60px;
            left: 50%;
            transform: translateX(-50%) translateY(8px);
            background: rgba(15, 15, 15, 0.95);
            color: #4ade80;
            border: 1px solid rgba(255, 255, 255, 0.15);
            padding: 7px 16px;
            border-radius: 20px;
            font-size: 11.5px;
            font-weight: 600;
            box-shadow: 0 4px 18px rgba(0, 0, 0, 0.7);
            z-index: 9999999;
            pointer-events: none;
            opacity: 0;
            white-space: nowrap;
        }
        #flim-suite-toast.show {
            opacity: 1 !important;
            transform: translateX(-50%) translateY(0) !important;
        }
    `);

    // =========================================================================
    // 2. RAM & CPU SAVER: INTERCEPT VIDEO EVENTS
    // =========================================================================
    window.addEventListener('play', (e) => {
        if (e.target && e.target.tagName === 'VIDEO') {
            e.target.pause();
            e.target.currentTime = 0;
        }
    }, true);

    const blockEvents = [
        'mouseover', 'mouseout', 'mouseenter', 'mouseleave',
        'pointerover', 'pointerout', 'pointerenter', 'pointerleave',
        'mousemove', 'pointermove'
    ];
    blockEvents.forEach(eventType => {
        window.addEventListener(eventType, (e) => {
            const container = e.target?.closest?.('[data-testid="image-container"], [data-cy="image-container"]');
            if (container && container.querySelector('svg.lucide-video, svg[class*="video"]')) {
                e.stopPropagation();
            }
        }, true);
    });

    // =========================================================================
    // 3. COMPLETE METADATA & PROMPT HARVESTER (WITH MEDIA ID ENRICHMENT)
    // =========================================================================
    const metaCache = new Map();
    const titleCache = new Map();
    const pendingWiki = new Set();

    function normalizeTitle(t) {
        return String(t || '')
            .toLowerCase()
            .replace(/^(screencaps?|screenshots?|stills?)\s+of\s+/i, '')
            .replace(/\s*\((movie|film|tv series|tv episode|series|music video|ad|commercial)\)/i, '')
            .replace(/\s*\(\d{4}\)/g, '')
            .replace(/[^a-z0-9]/g, '')
            .trim();
    }

    function harvestData(obj) {
        if (!obj || typeof obj !== 'object') return;
        const candidates = [
            obj, obj.media, obj.shot, obj.movie, obj.film, obj.work, obj.item, obj.data
        ].filter(x => x && typeof x === 'object');

        for (const c of candidates) {
            let title = c.title || c.name || c.media_title || c.film_title || c.movie_title;
            if (title && typeof title === 'string') {
                if (/^flim\b/i.test(title) || /screencap search engine/i.test(title)) continue;

                let year = c.year || c.release_year || c.releaseYear || c.release_date || c.date;
                if (!year && c.media) year = c.media.year || c.media.release_year || c.media.date;

                let cleanYear = '';
                if (year) {
                    const ym = String(year).match(/\b(19\d\d|20\d\d)\b/);
                    cleanYear = ym ? ym[1] : '';
                }

                let dir = c.director || c.directors || c.directed_by || c.filmmaker;
                if (!dir && c.media) dir = c.media.director || c.media.directors || c.media.directed_by;

                let cleanDir = '';
                if (Array.isArray(dir)) {
                    cleanDir = dir.map(d => typeof d === 'string' ? d : d?.name || d?.person?.name || '').filter(Boolean).join(', ');
                } else if (typeof dir === 'string') {
                    cleanDir = dir.trim();
                } else if (dir && typeof dir === 'object') {
                    cleanDir = dir.name || dir.person?.name || '';
                }

                let rawType = String(c.type || c.media_type || c.category || c.media?.type || '').toLowerCase();
                let symbol = '🎬';
                let mediaType = 'movie';
                if (rawType.includes('series') || rawType.includes('tv') || rawType.includes('episode')) {
                    symbol = '📺'; mediaType = 'series';
                } else if (rawType.includes('music') || rawType.includes('clip') || rawType.includes('mv')) {
                    symbol = '🎵'; mediaType = 'music-video';
                } else if (rawType.includes('ad') || rawType.includes('commercial')) {
                    symbol = '📢'; mediaType = 'commercial';
                }

                let prompt = c.prompt || c.description || c.visual_description || c.caption || c.summary || c.text;
                if (prompt && typeof prompt === 'string') prompt = prompt.trim();
                else prompt = '';

                // Extract canonical media ID & shot ID
                let mediaId = c.media_id || c.mediaId || c.movie_id || c.movieId || (c.media && (c.media.id || c.media.uuid)) || (c.type === 'movie' ? c.id : '');
                let shotId = c.shot_id || c.shotId || (c.media_id ? c.id : '');

                const meta = {
                    title: title.trim(),
                    year: cleanYear,
                    director: cleanDir,
                    symbol,
                    prompt,
                    mediaId: mediaId ? String(mediaId) : '',
                    mediaType,
                    shotId: shotId ? String(shotId) : ''
                };

                const norm = normalizeTitle(title);
                if (norm) {
                    const existing = titleCache.get(norm);
                    titleCache.set(norm, {
                        ...meta,
                        year: cleanYear || existing?.year || '',
                        director: cleanDir || existing?.director || '',
                        prompt: prompt || existing?.prompt || '',
                        mediaId: meta.mediaId || existing?.mediaId || ''
                    });
                }

                if (c.id) metaCache.set(String(c.id), meta);
                if (c.uuid) metaCache.set(String(c.uuid), meta);
                for (const val of Object.values(c)) {
                    if (typeof val === 'string' && val.includes('/')) {
                        metaCache.set(val, meta);
                        const fn = val.split('/').pop().split('?')[0];
                        if (fn) metaCache.set(fn, meta);
                    }
                }
            }
        }
        for (const val of Object.values(obj)) {
            if (typeof val === 'object' && val !== null) harvestData(val);
        }
    }

    const originalFetch = window.fetch;
    window.fetch = async function (...args) {
        const response = await originalFetch.apply(this, args);
        try {
            const clone = response.clone();
            clone.json().then(data => harvestData(data)).catch(() => {});
        } catch (e) {}
        return response;
    };

    const origSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.send = function (...args) {
        this.addEventListener('load', function () {
            try { harvestData(JSON.parse(this.responseText)); } catch (e) {}
        });
        return origSend.apply(this, args);
    };

    function getFiberMeta(node) {
        if (!node) return null;
        let key = Object.keys(node).find(k => k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$'));
        if (!key) return null;
        let fiber = node[key];
        let depth = 0;
        while (fiber && depth < 60) {
            const p = fiber.memoizedProps || fiber.pendingProps;
            if (p) {
                const candidates = [p, p.shot, p.item, p.media, p.movie, p.film, p.work, p.data];
                for (const c of candidates) {
                    if (c && typeof c === 'object') {
                        let title = c.title || c.name || c.media_title || c.film_title;
                        if (c.media && typeof c.media === 'object') title = c.media.title || c.media.name || title;
                        if (title && typeof title === 'string') {
                            if (/^flim\b/i.test(title) || /screencap search engine/i.test(title)) continue;
                            let year = c.year || c.release_year || c.date;
                            if (!year && c.media) year = c.media.year || c.media.date;
                            let cleanYear = '';
                            if (year) {
                                const ym = String(year).match(/\b(19\d\d|20\d\d)\b/);
                                cleanYear = ym ? ym[1] : '';
                            }
                            let dir = c.director || c.directed_by;
                            if (!dir && c.media) dir = c.media.director;
                            let cleanDir = typeof dir === 'string' ? dir.trim() : (dir?.name || '');
                            let prompt = c.prompt || c.description || c.visual_description || c.caption || c.summary;

                            let mediaId = c.media_id || c.mediaId || c.movie_id || c.movieId || (c.media && (c.media.id || c.media.uuid));
                            let rawType = String(c.type || c.media_type || c.category || c.media?.type || 'movie').toLowerCase();
                            let mediaType = 'movie';
                            if (rawType.includes('series') || rawType.includes('tv')) mediaType = 'series';
                            else if (rawType.includes('music')) mediaType = 'music-video';
                            else if (rawType.includes('ad')) mediaType = 'commercial';

                            let shotId = c.id || c.shot_id || c.shotId || '';

                            return {
                                title: title.trim(),
                                year: cleanYear,
                                director: cleanDir,
                                symbol: '🎬',
                                prompt: typeof prompt === 'string' ? prompt.trim() : '',
                                mediaId: mediaId ? String(mediaId) : '',
                                mediaType,
                                shotId: shotId ? String(shotId) : ''
                            };
                        }
                    }
                }
            }
            fiber = fiber.return;
            depth++;
        }
        return null;
    }

    function parseAlt(alt) {
        if (!alt) return null;
        let text = alt.trim();
        if (!text || /^flim\b/i.test(text) || /screencap search engine/i.test(text)) return null;
        if (/^(screenshots?|stills?)$/i.test(text)) return null;

        let symbol = '🎬';
        if (/\b(?:tv episode|tv series|series|show)\b/i.test(text)) symbol = '📺';
        else if (/\b(?:music video|clip)\b/i.test(text)) symbol = '🎵';
        else if (/^\(Ad\)|\b(?:ad|commercial)\b/i.test(text)) symbol = '📢';

        text = text.replace(/^(Screencaps?|Screenshots?|Stills?)\s+of\s+/i, '')
                   .replace(/^\((?:Ad|Commercial)\)\s*[-:]?\s*/i, '');
        let year = '';
        const ym = text.match(/\b(19\d\d|20\d\d)\b/);
        if (ym) year = ym[1];
        text = text.replace(/\s*\((?:Movie|Film|TV episode|TV series|Series|Music Video|Ad|Commercial)\)/i, '');

        let prompt = '';
        if (text.includes(' - ') || text.includes(' — ')) {
            const parts = text.split(/\s*[-—]\s*/);
            if (parts[0] && parts[0].length >= 2) text = parts[0];
            if (parts.length > 1) prompt = parts.slice(1).join(' - ').trim();
        }
        text = text.replace(/\s*\(\d{4}\)/, '').trim();
        return text ? { title: text, year, director: '', symbol, prompt, mediaId: '', mediaType: 'movie', shotId: '' } : null;
    }

    async function enrichMissingData(meta, onFound) {
        if (!meta || !meta.title || meta.symbol === '📢') return;
        if (meta.year && meta.director) return;
        const norm = normalizeTitle(meta.title);
        if (!norm || pendingWiki.has(norm)) return;
        pendingWiki.add(norm);

        try {
            const query = encodeURIComponent(`${meta.title} film`);
            const res = await fetch(`https://en.wikipedia.org/w/api.php?action=opensearch&search=${query}&limit=1&namespace=0&format=json&origin=*`);
            if (!res.ok) return;
            const data = await res.json();
            const extract = data?.[2]?.[0] || '';
            if (!extract) return;

            let changed = false;
            if (!meta.year) {
                const ym = extract.match(/\b(19\d\d|20\d\d)\b/);
                if (ym) { meta.year = ym[1]; changed = true; }
            }
            if (!meta.director) {
                const dm = extract.match(/(?:directed by|directed and co-written by)\s+([A-Z][A-Za-z\s.'-]+?)(?:\s*,|\s+and|\.|$)/i);
                if (dm && dm[1]) {
                    meta.director = dm[1].trim();
                    changed = true;
                }
            }
            if (changed) {
                titleCache.set(norm, { ...meta });
                if (typeof onFound === 'function') onFound(meta);
            }
        } catch (e) {}
    }

    function resolveMetadata(img, container) {
        const src = img.src || img.getAttribute('src') || '';
        const filename = src.split('/').pop().split('?')[0];
        let meta = metaCache.get(src) || metaCache.get(filename);
        if (!meta || !meta.title) meta = getFiberMeta(container) || getFiberMeta(img);
        if (!meta || !meta.title) meta = parseAlt(img.alt || img.getAttribute('alt'));
        if (meta && meta.title) {
            const norm = normalizeTitle(meta.title);
            const cached = titleCache.get(norm);
            if (cached) {
                meta.year = meta.year || cached.year || '';
                meta.director = meta.director || cached.director || '';
                meta.symbol = cached.symbol || meta.symbol;
                meta.prompt = meta.prompt || cached.prompt || '';
                meta.mediaId = meta.mediaId || cached.mediaId || '';
                meta.mediaType = meta.mediaType || cached.mediaType || 'movie';
                meta.shotId = meta.shotId || cached.shotId || '';
            } else {
                titleCache.set(norm, { ...meta });
            }
        }
        return meta;
    }

    // =========================================================================
    // 4. LARGE IMAGE VIEWER & URL BUILDER
    // =========================================================================
    function constructLargeImageUrl(thumbnailUrl) {
        if (!thumbnailUrl) return null;
        let [base, query] = thumbnailUrl.split('?');
        let modified = base;
        let converted = false;

        if (modified.includes('/thumbs/')) {
            modified = modified.replace(/\/thumbs\/([^\/]+\/)?/, '/full/');
            modified = modified.replace(/([^:]\/)\/+/g, '$1');
            converted = true;
        }
        const jpgRegex = /\.jpe?g$/i;
        if (converted && jpgRegex.test(modified)) {
            modified = modified.replace(jpgRegex, '.png');
        }
        const finalUrl = query ? `${modified}?${query}` : modified;
        return finalUrl.startsWith('http') ? finalUrl : thumbnailUrl;
    }

    let viewerEl, viewerImg, viewerSpinner, currentThumbnailFallback = '';
    function initLargeViewer() {
        if (viewerEl) return;
        viewerEl = document.createElement('div');
        viewerEl.id = 'flim-large-viewer';

        const container = document.createElement('div');
        container.id = 'flim-large-viewer-container';

        viewerSpinner = document.createElement('div');
        viewerSpinner.id = 'flim-large-viewer-spinner';

        viewerImg = document.createElement('img');
        viewerImg.id = 'flim-large-viewer-img';
        viewerImg.alt = '';
        viewerImg.setAttribute('data-flim-done', '1');
        viewerImg.setAttribute('data-flim-ignore', '1');

        viewerImg.onerror = () => {
            if (viewerImg.src.endsWith('.png')) {
                viewerImg.src = viewerImg.src.replace(/\.png(\?.*)?$/i, '.jpg$1');
            } else if (currentThumbnailFallback && viewerImg.src !== currentThumbnailFallback) {
                viewerImg.src = currentThumbnailFallback;
            }
            viewerSpinner.classList.remove('is-loading');
        };
        viewerImg.onload = () => viewerSpinner.classList.remove('is-loading');

        const newTabBtn = document.createElement('button');
        newTabBtn.id = 'flim-viewer-newtab';
        newTabBtn.className = 'flim-viewer-btn';
        newTabBtn.title = 'Open high-res in new tab';
        newTabBtn.innerHTML = `
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                <polyline points="15 3 21 3 21 9"></polyline>
                <line x1="10" y1="14" x2="21" y2="3"></line>
            </svg>
        `;
        newTabBtn.onclick = (e) => {
            e.stopPropagation();
            if (viewerImg.src) window.open(viewerImg.src, '_blank');
        };

        const closeBtn = document.createElement('button');
        closeBtn.id = 'flim-viewer-close';
        closeBtn.className = 'flim-viewer-btn';
        closeBtn.textContent = '×';
        closeBtn.title = 'Close (Esc)';
        closeBtn.onclick = (e) => { e.stopPropagation(); closeViewer(); };

        viewerEl.onclick = closeViewer;
        container.onclick = (e) => e.stopPropagation();

        container.appendChild(viewerSpinner);
        container.appendChild(viewerImg);
        container.appendChild(newTabBtn);
        container.appendChild(closeBtn);
        viewerEl.appendChild(container);
        document.body.appendChild(viewerEl);
    }

    function openViewer(largeUrl, fallback) {
        initLargeViewer();
        currentThumbnailFallback = fallback || '';
        viewerSpinner.classList.add('is-loading');
        viewerImg.src = largeUrl;
        viewerEl.classList.add('visible');
        document.body.style.overflow = 'hidden';
    }

    function closeViewer() {
        if (!viewerEl || !viewerEl.classList.contains('visible')) return;
        viewerEl.classList.remove('visible');
        document.body.style.overflow = '';
        if (viewerImg) viewerImg.src = '';
    }

    // =========================================================================
    // 5. HELPER PILL & PROMPT MODAL
    // =========================================================================
    let isPromptSelecting = false;
    let isViewerSelecting = false;
    let promptModal, promptTextarea, helperPill;

    function initHelperPill() {
        if (helperPill) return;
        helperPill = document.createElement('div');
        helperPill.id = 'flim-suite-helper-pill';
        document.body.appendChild(helperPill);
    }

    function showHelperPill(text) {
        initHelperPill();
        helperPill.textContent = text;
        helperPill.classList.add('is-visible');
    }

    function hideHelperPill() {
        if (helperPill) helperPill.classList.remove('is-visible');
    }

    function initPromptModal() {
        if (promptModal) return;
        promptModal = document.createElement('div');
        promptModal.id = 'flim-prompt-modal';
        promptModal.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; font-weight:600; font-size:13px; color:#fff;">
                <span>✨ Image Scene Prompt</span>
            </div>
            <textarea id="flim-prompt-textarea" readonly></textarea>
            <div class="flim-modal-actions">
                <button id="flim-prompt-close">Close</button>
                <button id="flim-prompt-copy" class="primary-btn">Copy</button>
            </div>
        `;
        document.body.appendChild(promptModal);

        promptTextarea = document.getElementById('flim-prompt-textarea');
        document.getElementById('flim-prompt-close').onclick = () => promptModal.classList.remove('is-visible');
        document.getElementById('flim-prompt-copy').onclick = () => {
            promptTextarea.select();
            copyToClipboard(promptTextarea.value).then(() => {
                showToast('✓ Prompt Copied!');
                promptModal.classList.remove('is-visible');
            });
        };
    }

    function togglePromptMode(forceState) {
        initPromptModal();
        isPromptSelecting = typeof forceState === 'boolean' ? forceState : !isPromptSelecting;
        const btn = document.getElementById('flim-prompt-btn');

        if (isPromptSelecting) {
            if (selectionModeOn) toggleSelectionMode(false);
            if (isViewerSelecting) toggleViewerMode(false);
            btn?.classList.add('active');
            showHelperPill('🎯 Tap any image to extract prompt');
            promptModal.classList.remove('is-visible');
        } else {
            btn?.classList.remove('active');
            hideHelperPill();
        }
    }

    function toggleViewerMode(forceState) {
        isViewerSelecting = typeof forceState === 'boolean' ? forceState : !isViewerSelecting;
        const btn = document.getElementById('flim-viewer-btn');

        if (isViewerSelecting) {
            if (selectionModeOn) toggleSelectionMode(false);
            if (isPromptSelecting) togglePromptMode(false);
            btn?.classList.add('active');
            showHelperPill('🔍 Tap any image to view Full PNG');
        } else {
            btn?.classList.remove('active');
            hideHelperPill();
        }
    }

    // =========================================================================
    // 6. ANDROID, HERMIT & DESKTOP COMPATIBLE DOWNLOAD ENGINE (BASE64 + ZIP)
    // =========================================================================
    const selectedItems = new Map();
    let selectionModeOn = false;
    let getLinksBtn = null;

    function sanitizeFilename(name) {
        return name
            .replace(/^[\p{Extended_Pictographic}\uD800-\uDFFF\uFFFD\s🎬📺🎵📢]+/gu, '')
            .replace(/[\\/:*?"<>|]/g, '_')
            .replace(/\s+/g, ' ')
            .trim();
    }

    // Pure JavaScript ZIP Generator (Store mode)
    const crcTable = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
        let c = i;
        for (let k = 0; k < 8; k++) {
            c = ((c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1));
        }
        crcTable[i] = c >>> 0;
    }

    function crc32(uint8Array) {
        let crc = 0 ^ (-1);
        for (let i = 0; i < uint8Array.length; i++) {
            crc = (crc >>> 8) ^ crcTable[(crc ^ uint8Array[i]) & 0xFF];
        }
        return (crc ^ (-1)) >>> 0;
    }

    function createZipBlob(files) {
        const localHeaders = [];
        const centralHeaders = [];
        let offset = 0;
        const encoder = new TextEncoder();

        for (const file of files) {
            const nameBytes = encoder.encode(file.name);
            const dataBytes = file.data;
            const crc = crc32(dataBytes);
            const size = dataBytes.length;

            const localHeader = new Uint8Array(30 + nameBytes.length);
            const dvLocal = new DataView(localHeader.buffer);
            dvLocal.setUint32(0, 0x04034b50, true);
            dvLocal.setUint16(4, 20, true);
            dvLocal.setUint16(6, 0x0800, true);
            dvLocal.setUint16(8, 0, true);
            dvLocal.setUint16(10, 0, true);
            dvLocal.setUint16(12, 0, true);
            dvLocal.setUint32(14, crc, true);
            dvLocal.setUint32(18, size, true);
            dvLocal.setUint32(22, size, true);
            dvLocal.setUint16(26, nameBytes.length, true);
            dvLocal.setUint16(28, 0, true);
            localHeader.set(nameBytes, 30);

            const centralHeader = new Uint8Array(46 + nameBytes.length);
            const dvCentral = new DataView(centralHeader.buffer);
            dvCentral.setUint32(0, 0x02014b50, true);
            dvCentral.setUint16(4, 20, true);
            dvCentral.setUint16(6, 20, true);
            dvCentral.setUint16(8, 0x0800, true);
            dvCentral.setUint16(10, 0, true);
            dvCentral.setUint16(12, 0, true);
            dvCentral.setUint16(14, 0, true);
            dvCentral.setUint32(16, crc, true);
            dvCentral.setUint32(20, size, true);
            dvCentral.setUint32(24, size, true);
            dvCentral.setUint16(28, nameBytes.length, true);
            dvCentral.setUint16(30, 0, true);
            dvCentral.setUint16(32, 0, true);
            dvCentral.setUint16(34, 0, true);
            dvCentral.setUint16(36, 0, true);
            dvCentral.setUint32(38, 0, true);
            dvCentral.setUint32(42, offset, true);
            centralHeader.set(nameBytes, 46);

            localHeaders.push(localHeader, dataBytes);
            centralHeaders.push(centralHeader);

            offset += localHeader.length + dataBytes.length;
        }

        const centralDirSize = centralHeaders.reduce((sum, h) => sum + h.length, 0);
        const centralDirOffset = offset;

        const eocd = new Uint8Array(22);
        const dvEocd = new DataView(eocd.buffer);
        dvEocd.setUint32(0, 0x06054b50, true);
        dvEocd.setUint16(4, 0, true);
        dvEocd.setUint16(6, 0, true);
        dvEocd.setUint16(8, files.length, true);
        dvEocd.setUint16(10, files.length, true);
        dvEocd.setUint32(12, centralDirSize, true);
        dvEocd.setUint32(16, centralDirOffset, true);
        dvEocd.setUint16(20, 0, true);

        return new Blob([...localHeaders, ...centralHeaders, eocd], { type: 'application/zip' });
    }

    // Universal download dispatcher converting Blobs to Base64 data URLs for Android/Hermit
    async function triggerUniversalDownload(blobOrUrl, filename) {
        let blob = null;

        if (blobOrUrl instanceof Blob) {
            blob = blobOrUrl;
        } else if (typeof blobOrUrl === 'string') {
            if (blobOrUrl.startsWith('data:')) {
                dispatchAnchorDownload(blobOrUrl, filename);
                return;
            }
            const raw = await fetchRawImageBlob(blobOrUrl);
            if (raw && raw.blob) {
                blob = raw.blob;
            }
        }

        if (blob) {
            const dataUrl = await new Promise((resolve) => {
                const reader = new FileReader();
                reader.onloadend = () => resolve(reader.result);
                reader.readAsDataURL(blob);
            });
            dispatchAnchorDownload(dataUrl, filename);
        } else if (typeof blobOrUrl === 'string') {
            dispatchAnchorDownload(blobOrUrl, filename);
        }
    }

    function dispatchAnchorDownload(href, filename) {
        const bridge = window.DownloadBridge || window.NativeBridge || window.Android || window.android;
        if (bridge) {
            if (typeof bridge.downloadBase64 === 'function' && href.startsWith('data:')) {
                bridge.downloadBase64(href, filename);
                return;
            }
            if (typeof bridge.saveFile === 'function') {
                bridge.saveFile(href, filename);
                return;
            }
            if (typeof bridge.downloadBlob === 'function') {
                bridge.downloadBlob(href, filename);
                return;
            }
        }

        const a = document.createElement('a');
        a.href = href;
        a.setAttribute('download', filename);
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        setTimeout(() => a.remove(), 2500);
    }

    async function fetchRawImageBlob(url, fallbackThumb) {
        const candidates = [];
        if (url) {
            candidates.push(url);
            if (url.toLowerCase().includes('.png')) {
                candidates.push(url.replace(/\.png(\?.*)?$/i, '.jpg$1'));
                candidates.push(url.replace(/\.png(\?.*)?$/i, '.jpeg$1'));
            }
        }
        if (fallbackThumb) {
            candidates.push(fallbackThumb);
            if (fallbackThumb.includes('/thumbs/')) {
                candidates.push(fallbackThumb.replace(/\/thumbs\/([^\/]+\/)?/, '/full/'));
            }
        }

        for (const candidateUrl of candidates) {
            try {
                const res = await fetch(candidateUrl);
                if (res && res.ok) {
                    const blob = await res.blob();
                    if (blob && blob.size > 1000) {
                        let ext = candidateUrl.toLowerCase().includes('.png') ? 'png' : 'jpg';
                        return { blob, ext };
                    }
                }
            } catch (_) {}

            try {
                const blob = await new Promise((resolve) => {
                    const img = new Image();
                    img.crossOrigin = 'anonymous';
                    img.onload = () => {
                        try {
                            const canvas = document.createElement('canvas');
                            canvas.width = img.naturalWidth || img.width;
                            canvas.height = img.naturalHeight || img.height;
                            const ctx = canvas.getContext('2d');
                            ctx.drawImage(img, 0, 0);
                            canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.92);
                        } catch (e) {
                            resolve(null);
                        }
                    };
                    img.onerror = () => resolve(null);
                    img.src = candidateUrl;
                });
                if (blob && blob.size > 1000) {
                    return { blob, ext: 'jpg' };
                }
            } catch (_) {}
        }
        return null;
    }

    async function convertBlobToJpeg(blob, quality = 0.90) {
        if (!blob) return null;
        try {
            let imgSource;
            if (window.createImageBitmap) {
                try { imgSource = await createImageBitmap(blob); } catch (e) {}
            }
            if (!imgSource) {
                imgSource = await new Promise((resolve, reject) => {
                    const img = new Image();
                    const url = URL.createObjectURL(blob);
                    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
                    img.onerror = (e) => { URL.revokeObjectURL(url); reject(e); };
                    img.src = url;
                });
            }

            const canvas = document.createElement('canvas');
            canvas.width = imgSource.width;
            canvas.height = imgSource.height;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(imgSource, 0, 0);

            if (imgSource.close) imgSource.close();

            const jpegBlob = await new Promise(resolve => {
                canvas.toBlob(b => resolve(b), 'image/jpeg', quality);
            });

            return jpegBlob || blob;
        } catch (err) {
            return blob;
        }
    }

    async function fetchImageForDownload(url, fallbackThumb, format = 'jpeg') {
        const raw = await fetchRawImageBlob(url, fallbackThumb);
        if (!raw || !raw.blob) return null;

        if (format === 'jpeg') {
            const jpegBlob = await convertBlobToJpeg(raw.blob, 0.90);
            return { blob: jpegBlob, ext: 'jpg' };
        } else {
            return { blob: raw.blob, ext: raw.ext || 'png' };
        }
    }

    function toggleSelectionMode(forceState) {
        selectionModeOn = typeof forceState === 'boolean' ? forceState : !selectionModeOn;
        const btn = document.getElementById('flim-select-btn');
        const textSpan = btn?.querySelector('.btn-text');

        if (selectionModeOn) {
            if (isPromptSelecting) togglePromptMode(false);
            if (isViewerSelecting) toggleViewerMode(false);
            btn?.classList.add('active');
            if (textSpan) textSpan.textContent = 'SELECT: ON';
        } else {
            btn?.classList.remove('active');
            if (textSpan) textSpan.textContent = 'SELECT: OFF';
            clearAllSelections();
        }
        updateGetLinksButton();
    }

    function clearAllSelections() {
        selectedItems.forEach(item => {
            if (item.element) item.element.classList.remove('flim-multidl-selected');
        });
        document.querySelectorAll('.flim-multidl-selected').forEach(el => el.classList.remove('flim-multidl-selected'));
        selectedItems.clear();
        updateGetLinksButton();
    }

    function updateGetLinksButton() {
        if (!getLinksBtn) {
            getLinksBtn = document.createElement('button');
            getLinksBtn.id = 'flim-get-links-btn';
            getLinksBtn.onclick = showBatchDownloadModal;
            document.body.appendChild(getLinksBtn);
        }
        const count = selectedItems.size;
        if (count > 0 && selectionModeOn) {
            getLinksBtn.textContent = `Get ${count} Link${count > 1 ? 's' : ''}`;
            getLinksBtn.style.display = 'block';
        } else {
            getLinksBtn.style.display = 'none';
        }
    }

    function handleCardSelection(card) {
        const img = card.querySelector('img');
        if (!img || !img.src) return;
        const shotId = card.dataset.id || img.src.split('?')[0];

        if (selectedItems.has(shotId)) {
            selectedItems.delete(shotId);
            card.classList.remove('flim-multidl-selected');
        } else {
            const meta = resolveMetadata(img, card);
            let baseName = meta?.title ? (meta.year ? `${meta.title} (${meta.year})` : meta.title) : '';
            selectedItems.set(shotId, {
                thumbUrl: img.src,
                element: card,
                title: meta?.title || '',
                year: meta?.year || '',
                baseName: baseName ? sanitizeFilename(baseName) : ''
            });
            card.classList.add('flim-multidl-selected');
        }
        updateGetLinksButton();
    }

    function showBatchDownloadModal() {
        let currentFormat = localStorage.getItem('flim_dl_format') || 'jpeg';

        const modal = document.createElement('div');
        modal.id = 'flim-links-modal';
        modal.style.cssText = `
            position:fixed; top:0; left:0; width:100vw; height:100vh;
            background:rgba(0,0,0,0.85); z-index:9999999; display:flex;
            justify-content:center; align-items:center; backdrop-filter:blur(4px);
        `;

        const box = document.createElement('div');
        box.style.cssText = `
            background:#121214; color:#eee; padding:16px; border-radius:10px;
            width:92%; max-width:620px; border:1px solid #27272a; max-height:85vh;
            display:flex; flex-direction:column; gap:10px; box-sizing:border-box;
        `;

        const titleHeader = document.createElement('h3');
        titleHeader.style.cssText = 'margin:0; font-size:14px; font-weight:600; display:flex; justify-content:space-between; align-items:center;';
        titleHeader.innerHTML = `
            <span>Selected Images (${selectedItems.size})</span>
            <span style="font-size:10px; font-weight:normal; color:#a1a1aa;">Single ZIP packaging</span>
        `;

        const formatBar = document.createElement('div');
        formatBar.style.cssText = `
            display:flex; align-items:center; justify-content:space-between; background:#18181b;
            padding:6px 10px; border-radius:6px; border:1px solid #27272a; font-size:11px;
        `;
        formatBar.innerHTML = `
            <span style="font-weight:600; color:#d1d5db;">Format:</span>
            <div style="display:inline-flex; gap:6px;">
                <button type="button" id="flim-fmt-jpg" style="border-radius:14px; padding:3px 10px; font-size:10px; font-weight:600; cursor:pointer; border:1px solid transparent;">
                    JPG (~300 KB)
                </button>
                <button type="button" id="flim-fmt-png" style="border-radius:14px; padding:3px 10px; font-size:10px; font-weight:600; cursor:pointer; border:1px solid transparent;">
                    Original PNG
                </button>
            </div>
        `;

        const jpgToggleBtn = formatBar.querySelector('#flim-fmt-jpg');
        const pngToggleBtn = formatBar.querySelector('#flim-fmt-png');

        const listContainer = document.createElement('div');
        listContainer.style.cssText = `
            max-height:260px; overflow-y:auto; background:#09090b;
            border:1px solid #27272a; border-radius:6px; padding:8px;
            display:flex; flex-direction:column; gap:6px;
        `;

        const links = [];
        const nameTracker = new Map();

        selectedItems.forEach((item, id) => {
            const largeUrl = constructLargeImageUrl(item.thumbUrl);
            let base = item.baseName || 'flim_image';
            let count = (nameTracker.get(base) || 0) + 1;
            nameTracker.set(base, count);
            const uniqueName = count > 1 ? `${base} (${count})` : base;

            links.push({
                url: largeUrl,
                thumbUrl: item.thumbUrl,
                baseName: uniqueName,
                id
            });

            const row = document.createElement('div');
            row.style.cssText = 'display:flex; align-items:center; justify-content:space-between; gap:8px; background:#18181b; padding:6px 10px; border-radius:4px; font-size:11px;';

            const infoCol = document.createElement('div');
            infoCol.style.cssText = 'display:flex; align-items:center; gap:8px; overflow:hidden; flex-grow:1;';
            infoCol.innerHTML = `
                <span style="background:rgba(255,69,0,0.15); color:#ff6a33; padding:2px 6px; border-radius:3px; white-space:nowrap; max-width:140px; overflow:hidden; text-overflow:ellipsis;">
                    ${uniqueName}
                </span>
                <span style="color:#a1a1aa; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-family:monospace; font-size:10px;">
                    ${largeUrl}
                </span>
            `;

            const btnCol = document.createElement('div');
            btnCol.style.cssText = 'display:flex; align-items:center; gap:5px; flex-shrink:0;';

            const singleDlBtn = document.createElement('button');
            singleDlBtn.textContent = '⬇ Save';
            singleDlBtn.style.cssText = 'background:#27272a; color:#fff; border:1px solid #3f3f46; border-radius:4px; padding:3px 8px; font-size:10px; font-weight:600; cursor:pointer;';

            singleDlBtn.onclick = async () => {
                singleDlBtn.textContent = '...';
                singleDlBtn.disabled = true;

                const targetUrl = largeUrl || item.thumbUrl;
                const res = await fetchImageForDownload(targetUrl, item.thumbUrl, currentFormat);

                if (res && res.blob) {
                    await triggerUniversalDownload(res.blob, `${uniqueName}.${res.ext}`);
                    singleDlBtn.textContent = `✓ ${res.ext.toUpperCase()}`;
                    showToast(`✓ Saved: ${uniqueName}.${res.ext}`);
                } else {
                    const ext = targetUrl.toLowerCase().includes('.png') ? 'png' : 'jpg';
                    await triggerUniversalDownload(targetUrl, `${uniqueName}.${ext}`);
                    singleDlBtn.textContent = '✓ Saved';
                    showToast(`✓ Saved: ${uniqueName}`);
                }

                setTimeout(() => {
                    singleDlBtn.disabled = false;
                    singleDlBtn.textContent = '⬇ Save';
                }, 2000);
            };

            btnCol.appendChild(singleDlBtn);
            row.appendChild(infoCol);
            row.appendChild(btnCol);
            listContainer.appendChild(row);
        });

        const actions = document.createElement('div');
        actions.style.cssText = 'display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap;';

        const copyBtn = document.createElement('button');
        copyBtn.textContent = 'Copy All';
        copyBtn.style.cssText = 'background:#fff; color:#000; padding:7px 14px; border-radius:6px; border:none; font-weight:600; cursor:pointer; font-size:12px;';
        copyBtn.onclick = () => {
            const allUrls = links.map(l => l.url).join('\n');
            copyToClipboard(allUrls).then(() => {
                copyBtn.textContent = 'Copied!';
                setTimeout(() => copyBtn.textContent = 'Copy All', 1400);
            });
        };

        const zipBtn = document.createElement('button');
        zipBtn.style.cssText = 'background:#ff4500; color:#fff; padding:7px 14px; border-radius:6px; border:none; font-weight:600; cursor:pointer; font-size:12px;';

        const downloadSeqBtn = document.createElement('button');
        downloadSeqBtn.title = 'Downloads individual files directly to storage';
        downloadSeqBtn.style.cssText = 'background:#27272a; color:#eee; border:1px solid #3f3f46; padding:7px 12px; border-radius:6px; font-weight:600; cursor:pointer; font-size:12px;';

        function updateFormatUI() {
            if (currentFormat === 'jpeg') {
                jpgToggleBtn.style.background = '#ff4500';
                jpgToggleBtn.style.color = '#fff';
                pngToggleBtn.style.background = '#27272a';
                pngToggleBtn.style.color = '#a1a1aa';
                zipBtn.textContent = links.length === 1 ? 'Download (JPG)' : 'Download ZIP (JPG)';
                downloadSeqBtn.textContent = 'Download Files (JPG)';
            } else {
                pngToggleBtn.style.background = '#ff4500';
                pngToggleBtn.style.color = '#fff';
                jpgToggleBtn.style.background = '#27272a';
                jpgToggleBtn.style.color = '#a1a1aa';
                zipBtn.textContent = links.length === 1 ? 'Download (PNG)' : 'Download ZIP (PNG)';
                downloadSeqBtn.textContent = 'Download Files (PNG)';
            }
        }

        jpgToggleBtn.onclick = () => {
            currentFormat = 'jpeg';
            localStorage.setItem('flim_dl_format', currentFormat);
            updateFormatUI();
        };
        pngToggleBtn.onclick = () => {
            currentFormat = 'png';
            localStorage.setItem('flim_dl_format', currentFormat);
            updateFormatUI();
        };
        updateFormatUI();

        zipBtn.onclick = async () => {
            zipBtn.disabled = true;

            if (links.length === 1) {
                zipBtn.textContent = 'Downloading...';
                const item = links[0];
                const res = await fetchImageForDownload(item.url, item.thumbUrl, currentFormat);
                if (res && res.blob) {
                    await triggerUniversalDownload(res.blob, `${item.baseName}.${res.ext}`);
                    showToast(`✓ Downloaded image (${res.ext.toUpperCase()})`);
                } else {
                    const ext = item.url.toLowerCase().includes('.png') ? 'png' : 'jpg';
                    await triggerUniversalDownload(item.url, `${item.baseName}.${ext}`);
                    showToast(`✓ Saved image`);
                }
                zipBtn.disabled = false;
                updateFormatUI();
                return;
            }

            const zipFiles = [];
            let processed = 0;

            for (let i = 0; i < links.length; i++) {
                const item = links[i];
                processed++;
                zipBtn.textContent = `Packaging (${processed}/${links.length})...`;
                const res = await fetchImageForDownload(item.url, item.thumbUrl, currentFormat);
                if (res && res.blob) {
                    const buf = await res.blob.arrayBuffer();
                    zipFiles.push({
                        name: `${item.baseName}.${res.ext}`,
                        data: new Uint8Array(buf)
                    });
                }
            }

            if (zipFiles.length > 0) {
                zipBtn.textContent = 'Saving ZIP...';
                const zipBlob = createZipBlob(zipFiles);
                await triggerUniversalDownload(zipBlob, `flim_export_${Date.now()}.zip`);
                showToast(`✓ Saved ZIP (${zipFiles.length} images)`);
            } else {
                showToast('Downloading images directly to device...');
                downloadSeqBtn.click();
            }

            zipBtn.disabled = false;
            updateFormatUI();
        };

        downloadSeqBtn.onclick = async () => {
            downloadSeqBtn.disabled = true;
            let successCount = 0;

            for (let i = 0; i < links.length; i++) {
                const item = links[i];
                downloadSeqBtn.textContent = `Saving (${i + 1}/${links.length})...`;
                const targetUrl = item.url || item.thumbUrl;

                const res = await fetchImageForDownload(targetUrl, item.thumbUrl, currentFormat);
                if (res && res.blob) {
                    await triggerUniversalDownload(res.blob, `${item.baseName}.${res.ext}`);
                    successCount++;
                } else {
                    const ext = targetUrl.toLowerCase().includes('.png') ? 'png' : 'jpg';
                    await triggerUniversalDownload(targetUrl, `${item.baseName}.${ext}`);
                    successCount++;
                }
                await new Promise(r => setTimeout(r, 700));
            }

            showToast(`✓ Downloaded ${successCount}/${links.length} images to device`);
            downloadSeqBtn.textContent = 'Completed!';
            setTimeout(() => {
                downloadSeqBtn.disabled = false;
                updateFormatUI();
            }, 2000);
        };

        const closeBtn = document.createElement('button');
        closeBtn.textContent = 'Close';
        closeBtn.style.cssText = 'background:#18181b; color:#a1a1aa; border:1px solid #27272a; padding:7px 14px; border-radius:6px; cursor:pointer; font-size:12px;';
        closeBtn.onclick = () => modal.remove();

        actions.appendChild(copyBtn);
        if (links.length > 1) actions.appendChild(downloadSeqBtn);
        actions.appendChild(zipBtn);
        actions.appendChild(closeBtn);

        box.appendChild(titleHeader);
        box.appendChild(formatBar);
        box.appendChild(listContainer);
        box.appendChild(actions);
        modal.appendChild(box);
        modal.onclick = (e) => { if (e.target === modal) modal.remove(); };
        document.body.appendChild(modal);
    }

    // =========================================================================
    // 7. MOVIE PAGE SEARCH LINKS
    // =========================================================================
    const searchSites = [
        { name: "G",      url: "https://www.google.com/search?q={q}" },
        { name: "Lboxd",  url: "https://www.google.com/search?btnI=1&q=letterboxd+{q}" },
        { name: "Wiki",   url: "https://www.google.com/search?btnI=1&q=site:en.wikipedia.org+{q}" },
        { name: "TMDB",   url: "https://www.themoviedb.org/search?query={q}" },
        { name: "SIMKL",  url: "https://simkl.com/search/?q={q}" },
        { name: "IMDb",   url: "https://www.google.com/search?btnI=1&q=imdb+{q}" },
        { name: "Trlr",   url: "https://www.google.com/search?btnI=1&q=site:youtube.com+{q}+trailer" },
        { name: "YT",     url: "https://www.youtube.com/results?search_query={q}" },
        { name: "Reddit", url: "https://www.reddit.com/search/?q={q}" },
        { name: "Crit",   url: "https://www.criterion.com/search#stq={q_raw}" },
        { name: "Mubi",   url: "https://mubi.com/en/search/films?query={q_raw}" },
        { name: "FramS",  url: "https://frameset.app/stills?search={q_plus}" },
        { name: "ShotD",  url: "https://shotdeck.com/browse/stills#/s/{q_raw}" }
    ];

    function injectMovieSearchLinks() {
        const titleEl = document.querySelector('h1[data-testid="media-title"], h1[data-cy="media-title"]');
        if (!titleEl) return;
        const card = titleEl.closest('section') || titleEl.closest('div[class*="rounded"]');
        if (!card) return;

        const title = titleEl.textContent.trim();
        let year = '';
        const yearEl = document.querySelector('span[data-testid="year-tag-1"], span[data-cy="year-tag-1"], [data-testid="year"], [data-cy="year"]');
        if (yearEl) {
            const ym = yearEl.textContent.match(/\b(19\d{2}|20\d{2})\b/);
            if (ym) year = ym[1];
        }

        const currentId = `${title}_${year}`;
        const existing = document.getElementById('flim-movie-search-container');
        if (existing) {
            if (existing.dataset.mediaId === currentId) return;
            existing.remove();
        }

        const container = document.createElement('div');
        container.id = 'flim-movie-search-container';
        container.dataset.mediaId = currentId;

        const wrapper = document.createElement('div');
        wrapper.className = 'flim-movie-search-wrapper';
        wrapper.addEventListener('wheel', (e) => {
            if (e.deltaY !== 0) {
                e.preventDefault();
                wrapper.scrollLeft += e.deltaY;
            }
        }, { passive: false });

        const q = encodeURIComponent(`${title} ${year}`.trim());
        const q_raw = encodeURIComponent(title);
        const q_plus = title.replace(/\s+/g, '+');

        searchSites.forEach(s => {
            const a = document.createElement('a');
            a.className = 'flim-movie-search-link';
            a.textContent = s.name;
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            a.href = s.url.replace('{q}', q).replace('{q_raw}', q_raw).replace('{q_plus}', q_plus);
            wrapper.appendChild(a);
        });

        container.appendChild(wrapper);
        card.classList.add('flim-movie-card-adjusted');
        card.prepend(container);
    }

    // =========================================================================
    // 8. DRAGGABLE TOOLBAR & COMPACT DROPDOWN
    // =========================================================================
    function getFilterBar() {
        return document.querySelector('div[data-testid="filter-bar"], div[data-cy="filter-bar"]');
    }

    function positionFilterDropdown() {
        const toggleBtn = document.getElementById('flim-filter-btn');
        const filterBar = getFilterBar();
        if (!toggleBtn || !filterBar) return;
        const rect = toggleBtn.getBoundingClientRect();

        if (rect.bottom + 260 > window.innerHeight) {
            filterBar.style.top = 'auto';
            filterBar.style.bottom = `${window.innerHeight - rect.top + 6}px`;
        } else {
            filterBar.style.bottom = 'auto';
            filterBar.style.top = `${rect.bottom + 6}px`;
        }

        let leftPos = rect.left;
        const maxLeft = window.innerWidth - 240;
        if (leftPos > maxLeft) leftPos = Math.max(8, maxLeft);
        filterBar.style.left = `${leftPos}px`;
    }

    function makeDraggable(el) {
        let isDragging = false;
        let startX, startY, origLeft, origTop;
        const STORAGE_KEY = 'flim_toolbar_pos_v8';

        function applyPosition(x, y) {
            const maxX = window.innerWidth - el.offsetWidth - 8;
            const maxY = window.innerHeight - el.offsetHeight - 8;
            const clampedX = Math.max(8, Math.min(maxX, x));
            const clampedY = Math.max(8, Math.min(maxY, y));
            el.style.left = `${clampedX}px`;
            el.style.top = `${clampedY}px`;
            el.style.bottom = 'auto';
            el.style.right = 'auto';
            el.style.transform = 'none';
            return { x: clampedX, y: clampedY };
        }

        try {
            const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
            if (saved && typeof saved.x === 'number') {
                applyPosition(saved.x, saved.y);
            } else {
                if (window.innerWidth >= 769) {
                    applyPosition(window.innerWidth - 380, 10);
                } else {
                    applyPosition(Math.max(8, (window.innerWidth - 320) / 2), window.innerHeight - 56);
                }
            }
        } catch (e) {}

        function onPointerDown(e) {
            if (e.target.closest('button')) return;
            isDragging = false;
            const clientX = e.touches ? e.touches[0].clientX : e.clientX;
            const clientY = e.touches ? e.touches[0].clientY : e.clientY;
            startX = clientX;
            startY = clientY;

            const rect = el.getBoundingClientRect();
            origLeft = rect.left;
            origTop = rect.top;

            window.addEventListener('mousemove', onPointerMove, { passive: false });
            window.addEventListener('mouseup', onPointerUp, { passive: false });
            window.addEventListener('touchmove', onPointerMove, { passive: false });
            window.addEventListener('touchend', onPointerUp, { passive: false });
        }

        function onPointerMove(e) {
            const clientX = e.touches ? e.touches[0].clientX : e.clientX;
            const clientY = e.touches ? e.touches[0].clientY : e.clientY;
            const dx = clientX - startX;
            const dy = clientY - startY;

            if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
                isDragging = true;
                if (e.cancelable) e.preventDefault();
                applyPosition(origLeft + dx, origTop + dy);
            }
        }

        function onPointerUp() {
            window.removeEventListener('mousemove', onPointerMove);
            window.removeEventListener('mouseup', onPointerUp);
            window.removeEventListener('touchmove', onPointerMove);
            window.removeEventListener('touchend', onPointerUp);

            if (isDragging) {
                const rect = el.getBoundingClientRect();
                try {
                    localStorage.setItem(STORAGE_KEY, JSON.stringify({ x: rect.left, y: rect.top }));
                } catch (e) {}
            }
        }

        el.addEventListener('mousedown', onPointerDown);
        el.addEventListener('touchstart', onPointerDown, { passive: true });

        window.addEventListener('resize', () => {
            const rect = el.getBoundingClientRect();
            applyPosition(rect.left, rect.top);
        });
    }

    function injectSuiteToolbar() {
        let toolbar = document.getElementById('flim-suite-toolbar');
        if (!toolbar) {
            toolbar = document.createElement('div');
            toolbar.id = 'flim-suite-toolbar';

            const dragHandle = document.createElement('span');
            dragHandle.id = 'flim-toolbar-drag-handle';
            dragHandle.innerHTML = '⠿';
            dragHandle.title = 'Drag to reposition';
            toolbar.appendChild(dragHandle);

            const filterBtn = document.createElement('button');
            filterBtn.id = 'flim-filter-btn';
            filterBtn.className = 'flim-toolbar-btn';
            filterBtn.type = 'button';
            filterBtn.innerHTML = `
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon>
                </svg>
                <span>Filters</span>
            `;
            filterBtn.onclick = (e) => {
                e.stopPropagation();
                const nativeMobileBtn = document.querySelector('button:has(> svg.lucide-sliders-horizontal)');
                if (nativeMobileBtn && window.location.host.includes('m.')) {
                    nativeMobileBtn.click();
                    return;
                }
                const filterBar = getFilterBar();
                if (filterBar) {
                    const isOpen = filterBar.classList.toggle('custom-dropdown-open');
                    filterBtn.classList.toggle('active', isOpen);
                    if (isOpen) positionFilterDropdown();
                }
            };

            const selectBtn = document.createElement('button');
            selectBtn.id = 'flim-select-btn';
            selectBtn.className = 'flim-toolbar-btn';
            selectBtn.type = 'button';
            selectBtn.innerHTML = `
                <span class="status-dot"></span>
                <span class="btn-text">SELECT: OFF</span>
            `;
            selectBtn.onclick = (e) => { e.stopPropagation(); toggleSelectionMode(); };

            const promptBtn = document.createElement('button');
            promptBtn.id = 'flim-prompt-btn';
            promptBtn.className = 'flim-toolbar-btn';
            promptBtn.type = 'button';
            promptBtn.innerHTML = `
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                </svg>
                <span>Prompt</span>
            `;
            promptBtn.onclick = (e) => { e.stopPropagation(); togglePromptMode(); };

            const viewerBtn = document.createElement('button');
            viewerBtn.id = 'flim-viewer-btn';
            viewerBtn.className = 'flim-toolbar-btn';
            viewerBtn.type = 'button';
            viewerBtn.title = 'Tap an image to view Full PNG';
            viewerBtn.innerHTML = `
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="11" cy="11" r="8"></circle>
                    <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
                <span>Viewer</span>
            `;
            viewerBtn.onclick = (e) => { e.stopPropagation(); toggleViewerMode(); };

            const badgesToggleBtn = document.createElement('button');
            badgesToggleBtn.id = 'flim-badges-toggle-btn';
            badgesToggleBtn.className = 'flim-toolbar-btn';
            badgesToggleBtn.type = 'button';
            badgesToggleBtn.innerHTML = `<span>Titles: ON</span>`;
            badgesToggleBtn.onclick = (e) => {
                e.stopPropagation();
                const isHidden = document.body.classList.toggle('flim-badges-hidden');
                badgesToggleBtn.innerHTML = `<span>Titles: ${isHidden ? 'OFF' : 'ON'}</span>`;
                badgesToggleBtn.classList.toggle('active', isHidden);
            };

            toolbar.appendChild(filterBtn);
            toolbar.appendChild(selectBtn);
            toolbar.appendChild(promptBtn);
            toolbar.appendChild(viewerBtn);
            toolbar.appendChild(badgesToggleBtn);

            document.body.appendChild(toolbar);
            makeDraggable(toolbar);
        } else if (toolbar.parentElement !== document.body) {
            document.body.appendChild(toolbar);
        }
    }

    document.addEventListener('click', (e) => {
        const filterBar = getFilterBar();
        const toggleBtn = document.getElementById('flim-filter-btn');
        if (filterBar && filterBar.classList.contains('custom-dropdown-open')) {
            if (toggleBtn?.contains(e.target) || filterBar.contains(e.target)) return;
            const isPopup = e.target.closest('[role="dialog"], [role="menu"], [data-slot="popover-content"], [data-base-ui-popup]');
            if (!isPopup) {
                filterBar.classList.remove('custom-dropdown-open');
                toggleBtn?.classList.remove('active');
            }
        }
    });

    window.addEventListener('resize', () => {
        const filterBar = getFilterBar();
        if (filterBar && filterBar.classList.contains('custom-dropdown-open')) {
            positionFilterDropdown();
        }
    });

    // =========================================================================
    // 9. CARD SCANNER & BADGE STAMPING
    // =========================================================================
    function isIndividualMediaPage() {
        const path = window.location.pathname.toLowerCase();
        const search = window.location.search.toLowerCase();
        return /^\/(movie|film|series|tv|media|commercial|music-video|video|still|shot)\//i.test(path) ||
               search.includes('img=') ||
               Boolean(document.querySelector('h1[data-testid="media-title"], h1[data-cy="media-title"]'));
    }

    let lastBadgeClickTime = 0;
    function processCards() {
        if (isIndividualMediaPage()) {
            document.body.classList.add('flim-individual-page');
            document.querySelectorAll('.flim-compact-badge').forEach(b => b.remove());
            injectMovieSearchLinks();
            return;
        }
        document.body.classList.remove('flim-individual-page');

        const images = document.querySelectorAll('img:not([data-flim-done])');
        if (!images.length) return;

        images.forEach(img => {
            img.setAttribute('data-flim-done', '1');
            if (img.width > 0 && img.width < 50) return;

            const container = img.closest('div[class*="shot"], div[class*="card"], div[class*="item"], div[data-id]') || img.parentElement;
            if (!container || container.querySelector('.flim-compact-badge')) return;

            const meta = resolveMetadata(img, container);
            if (!meta || !meta.title) return;

            container.classList.add('flim-card-scoped');
            if (getComputedStyle(container).position === 'static') {
                container.style.position = 'relative';
            }

            const badge = document.createElement('div');
            badge.className = 'flim-compact-badge';

            function renderBadge() {
                const yearDisplay = meta.year ? ` (${meta.year})` : '';
                badge.innerHTML = `<span class="flim-badge-icon">${meta.symbol}</span><span>${meta.title}${yearDisplay}</span>`;
            }
            renderBadge();

            if (!meta.year || !meta.director) {
                enrichMissingData(meta, () => renderBadge());
            }

            badge.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();

                const now = Date.now();
                const isDoubleTap = (now - lastBadgeClickTime) < 350;
                lastBadgeClickTime = now;

                const fresh = resolveMetadata(img, container) || meta;
                const title = fresh.title || meta.title;
                const year = fresh.year || meta.year;
                const director = fresh.director || meta.director;
                const yearStr = year ? ` (${year})` : '';

                if (e.shiftKey || isDoubleTap) {
                    const dirStr = director ? ` • ${director}` : '';
                    const text = `${title}${yearStr}${dirStr}`.trim();
                    copyToClipboard(text).then(() => showToast(`✓ Copied: ${text}`));
                } else {
                    const text = `${title}${yearStr}`.trim();
                    copyToClipboard(text).then(() => showToast(`✓ Copied: ${text}`));
                }
            });

            container.appendChild(badge);
        });
    }

    // =========================================================================
    // 10. MOBILE LONG-PRESS CONTEXT MENU & SAFE MEDIA REDIRECT
    // =========================================================================
    let activeCtxMenu = null;
    function closeMobileContextMenu() {
        if (activeCtxMenu) {
            activeCtxMenu.remove();
            activeCtxMenu = null;
        }
    }

    document.addEventListener('click', closeMobileContextMenu);
    window.addEventListener('scroll', closeMobileContextMenu, { passive: true });

    function showFallbackContextMenu(x, y, card, meta) {
        closeMobileContextMenu();

        const shotLink = card.closest('a[href*="/shot/"]') || card.querySelector('a[href*="/shot/"]');
        const shotPath = shotLink ? shotLink.getAttribute('href') : '';
        const shotId = shotPath ? shotPath.split('/').pop().split('?')[0] : (card.dataset.id || meta?.shotId || '');

        const menu = document.createElement('div');
        menu.id = 'flim-mobile-context-menu';

        const menuWidth = 180;
        const posX = Math.min(x, window.innerWidth - menuWidth - 10);
        const posY = Math.min(y, window.innerHeight - 190);

        menu.style.left = `${Math.max(10, posX)}px`;
        menu.style.top = `${Math.max(10, posY)}px`;

        menu.innerHTML = `
            <div class="flim-ctx-item" id="fctx-open">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>
                <span>Open</span>
            </div>
            <div class="flim-ctx-item" id="fctx-edit">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                <span>Edit</span>
            </div>
            <div class="flim-ctx-item" id="fctx-similar">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                <span>Find similar</span>
            </div>
            <div class="flim-ctx-item" id="fctx-media">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18"></rect><line x1="7" y1="2" x2="7" y2="22"></line><line x1="17" y1="2" x2="17" y2="22"></line><line x1="2" y1="12" x2="22" y2="12"></line><line x1="2" y1="7" x2="7" y2="7"></line><line x1="2" y1="17" x2="7" y2="17"></line><line x1="17" y1="17" x2="22" y2="17"></line><line x1="17" y1="7" x2="22" y2="7"></line></svg>
                <span>Go to media page</span>
            </div>
        `;

        menu.querySelector('#fctx-open').onclick = () => {
            if (shotPath) window.location.href = shotPath;
            else if (shotId) window.location.href = `/shot/${shotId}`;
            else card.click();
            closeMobileContextMenu();
        };

        menu.querySelector('#fctx-edit').onclick = () => {
            if (shotId) window.location.href = `/shot/${shotId}?edit=true`;
            else if (shotPath) window.location.href = `${shotPath}?edit=true`;
            closeMobileContextMenu();
        };

        menu.querySelector('#fctx-similar').onclick = () => {
            if (shotId) window.location.href = `/similar/${shotId}`;
            else if (shotPath) {
                const sid = shotPath.split('/').pop().split('?')[0];
                window.location.href = `/similar/${sid}`;
            }
            closeMobileContextMenu();
        };

        menu.querySelector('#fctx-media').onclick = () => {
            // 1. Direct DOM check for existing movie/media link
            const mediaLink = card.querySelector('a[href*="/movie/"], a[href*="/series/"], a[href*="/media/"], a[href*="/commercial/"], a[href*="/music-video/"]');
            if (mediaLink && mediaLink.getAttribute('href')) {
                window.location.href = mediaLink.getAttribute('href');
                closeMobileContextMenu();
                return;
            }

            // 2. Canonical media page routing via captured mediaId
            const mediaId = meta?.mediaId;
            const mediaType = meta?.mediaType || 'movie';
            if (mediaId) {
                window.location.href = `/${mediaType}/${mediaId}`;
                closeMobileContextMenu();
                return;
            }

            // 3. Fallback to shot page where film link is always embedded
            if (shotPath) {
                window.location.href = shotPath;
                closeMobileContextMenu();
                return;
            } else if (shotId) {
                window.location.href = `/shot/${shotId}`;
                closeMobileContextMenu();
                return;
            }

            // 4. In-page search trigger (Zero 404s)
            if (meta?.title) {
                let searchInput = document.querySelector('input[type="search"], input[placeholder*="Search" i], header input');
                if (!searchInput) {
                    const searchBtn = document.querySelector('button:has(svg.lucide-search), header button');
                    if (searchBtn) {
                        searchBtn.click();
                        searchInput = document.querySelector('input[type="search"], input[placeholder*="Search" i], header input');
                    }
                }
                if (searchInput) {
                    searchInput.focus();
                    searchInput.value = meta.title;
                    searchInput.dispatchEvent(new Event('input', { bubbles: true }));
                    searchInput.dispatchEvent(new Event('change', { bubbles: true }));
                    searchInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
                } else {
                    window.location.href = `/?q=${encodeURIComponent(meta.title)}`;
                }
            }
            closeMobileContextMenu();
        };

        document.body.appendChild(menu);
        activeCtxMenu = menu;
    }

    // Long-press detection on touch screens
    let pressTimer = null;
    let touchStartX = 0;
    let touchStartY = 0;
    let longPressed = false;

    document.addEventListener('touchstart', (e) => {
        if (e.touches.length !== 1) return;
        const touch = e.touches[0];
        touchStartX = touch.clientX;
        touchStartY = touch.clientY;
        longPressed = false;

        const card = touch.target.closest('div[class*="shot"], div[class*="card"], div[data-testid="shot-card"], a[href*="/shot/"]');
        if (!card) return;

        clearTimeout(pressTimer);
        pressTimer = setTimeout(() => {
            longPressed = true;
            if (navigator.vibrate) navigator.vibrate(40);

            // Step A: Dispatch desktop contextmenu event
            const contextEvent = new MouseEvent('contextmenu', {
                bubbles: true,
                cancelable: true,
                view: window,
                button: 2,
                buttons: 2,
                clientX: touch.clientX,
                clientY: touch.clientY,
                screenX: touch.screenX,
                screenY: touch.screenY
            });
            touch.target.dispatchEvent(contextEvent);

            // Step B: If Flim unmounted Radix context menu on mobile, spawn fallback menu
            setTimeout(() => {
                const nativeMenu = document.querySelector('[role="menu"], [data-radix-menu-content]');
                if (!nativeMenu) {
                    const img = card.querySelector('img');
                    const meta = img ? resolveMetadata(img, card) : null;
                    showFallbackContextMenu(touch.clientX, touch.clientY, card, meta);
                }
            }, 120);
        }, 400);
    }, { passive: true });

    document.addEventListener('touchmove', (e) => {
        if (!pressTimer) return;
        const touch = e.touches[0];
        if (Math.hypot(touch.clientX - touchStartX, touch.clientY - touchStartY) > 10) {
            clearTimeout(pressTimer);
            pressTimer = null;
        }
    }, { passive: true });

    document.addEventListener('touchend', (e) => {
        clearTimeout(pressTimer);
        if (longPressed) {
            e.preventDefault();
            e.stopPropagation();
        }
    }, { passive: false });

    // =========================================================================
    // 11. UNIFIED DELEGATED CLICK DISPATCHER
    // =========================================================================
    document.addEventListener('click', (e) => {
        if (viewerEl && viewerEl.classList.contains('visible')) return;

        if (e.target.closest('#flim-suite-toolbar, #flim-large-viewer, #flim-prompt-modal, #flim-links-modal, #flim-suite-helper-pill, #flim-suite-toast, #flim-mobile-context-menu, header, nav, [role="dialog"], [role="menu"]')) {
            return;
        }

        if (e.target.closest('.flim-compact-badge')) return;

        let targetImg = null;
        let card = null;

        if (e.target.tagName === 'IMG') {
            targetImg = e.target;
            card = targetImg.closest('div.group.cursor-pointer, a[href*="/shot/"], div[data-testid="shot-card"], div[data-id], button:has(img)');
        } else {
            card = e.target.closest('div.group.cursor-pointer, a[href*="/shot/"], div[data-testid="shot-card"], div[data-id], button:has(img)');
            if (card) targetImg = card.querySelector('img');
        }

        if (!targetImg || !card) return;

        // MODE 1: Multi-Link Select Mode
        if (selectionModeOn) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            handleCardSelection(card);
            return;
        }

        // MODE 2: Prompt Extractor Mode
        if (isPromptSelecting) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();

            const meta = resolveMetadata(targetImg, card);
            let promptText = meta?.prompt || '';

            if (!promptText) {
                const fiber = getFiberMeta(card) || getFiberMeta(targetImg);
                if (fiber?.prompt) promptText = fiber.prompt;
            }

            if (!promptText) {
                const alt = targetImg.getAttribute('alt') || '';
                if (alt.length > 20 && !/^screenshots?\b/i.test(alt) && !/^stills?\b/i.test(alt)) {
                    const parts = alt.split(/\s*[-—]\s*/);
                    promptText = parts.length > 1 ? parts.slice(1).join(' - ').trim() : alt.trim();
                }
            }

            if (!promptText) {
                if (meta?.title) {
                    promptText = `${meta.title}${meta.year ? ` (${meta.year})` : ''}${meta.director ? ` • Directed by ${meta.director}` : ''}`;
                } else {
                    promptText = "No AI prompt or scene description found for this shot.";
                }
            }

            promptTextarea.value = promptText;
            promptModal.classList.add('is-visible');
            promptTextarea.focus();
            promptTextarea.select();
            togglePromptMode(false);
            return;
        }

        // MODE 3: Viewer (HD Overlay) Mode
        if (isViewerSelecting) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();

            const largeUrl = constructLargeImageUrl(targetImg.currentSrc || targetImg.src);
            openViewer(largeUrl, targetImg.src);
            toggleViewerMode(false);
            return;
        }

        // Desktop Shortcut: Ctrl / Cmd + Click directly opens HD Viewer
        if ((e.ctrlKey || e.metaKey) && e.button === 0) {
            e.preventDefault();
            e.stopPropagation();
            const largeUrl = constructLargeImageUrl(targetImg.currentSrc || targetImg.src);
            openViewer(largeUrl, targetImg.src);
            return;
        }
    }, true);

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeViewer();
            closeMobileContextMenu();
            if (isPromptSelecting) togglePromptMode(false);
            if (isViewerSelecting) toggleViewerMode(false);
            if (promptModal) promptModal.classList.remove('is-visible');
            const filterBar = getFilterBar();
            if (filterBar) {
                filterBar.classList.remove('custom-dropdown-open');
                document.getElementById('flim-filter-btn')?.classList.remove('active');
            }
        }
    });

    // =========================================================================
    // 12. LIFECYCLE & FRAME-SCHEDULED SCANNER
    // =========================================================================
    let isScanQueued = false;
    function triggerScan() {
        if (isScanQueued) return;
        isScanQueued = true;
        requestAnimationFrame(() => {
            processCards();
            injectSuiteToolbar();
            isScanQueued = false;
        });
    }

    window.addEventListener('popstate', triggerScan);
    const origPush = history.pushState;
    history.pushState = function (...args) {
        origPush.apply(this, args);
        setTimeout(triggerScan, 300);
    };
    const origReplace = history.replaceState;
    history.replaceState = function (...args) {
        origReplace.apply(this, args);
        setTimeout(triggerScan, 300);
    };

    let scrollTimeout = null;
    window.addEventListener('scroll', () => {
        clearTimeout(scrollTimeout);
        scrollTimeout = setTimeout(triggerScan, 140);
    }, { passive: true });

    const domObserver = new MutationObserver(triggerScan);
    domObserver.observe(document.documentElement, { childList: true, subtree: true });

    window.addEventListener('DOMContentLoaded', () => {
        if (window.__NEXT_DATA__) harvestData(window.__NEXT_DATA__);
        triggerScan();
    });

    setTimeout(triggerScan, 400);
    setTimeout(triggerScan, 1800);
})();