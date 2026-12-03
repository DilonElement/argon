(function () {
    'use strict';

    // Картинка обложки (путь в папке images). Пусто: обложка рисуется текстом.
    const COVER_IMAGE = '';
    const TEXTURES_POS = { left: '24%', right: '77%' };

    const SOURCE = typeof window.ARGON_BOOK_MD === 'string' ? window.ARGON_BOOK_MD : '';

    const viewport = document.getElementById('viewport');
    const flow = document.getElementById('flow');
    const cover = document.getElementById('cover');
    const bgImg = document.getElementById('bgImg');
    const navPrev = document.getElementById('navPrev');
    const navNext = document.getElementById('navNext');

    let cols = 2;
    let gap = 0;
    let colW = 0;
    let step = 0;
    let pages = 1;
    let current = 0;
    let anchorEl = null;
    let startEl = null;
    let spacer = null;

    /* ---------- разбор markdown ---------- */

    function esc(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function inline(text) {
        return esc(text)
            .replace(/`([^`]+)`/g, '<code>$1</code>')
            .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
            .replace(/(https?:\/\/[^\s<)]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');
    }

    function isBlockStart(line) {
        return /^#{1,3}\s/.test(line) || /^>/.test(line) || /^\s*[-*]\s+/.test(line) ||
            /^\s*\d+\.\s+/.test(line) || /^\|/.test(line);
    }

    function parse(md) {
        const lines = md.replace(/\r/g, '').split('\n');
        const blocks = [];
        let i = 0;
        while (i < lines.length) {
            const line = lines[i];
            if (!line.trim()) { i++; continue; }

            let m = line.match(/^(#{1,3})\s+(.*)$/);
            if (m) { blocks.push({ type: 'h' + m[1].length, text: m[2].trim() }); i++; continue; }

            if (/^>/.test(line)) {
                const quote = [];
                while (i < lines.length && /^>/.test(lines[i])) { quote.push(lines[i].replace(/^>\s?/, '')); i++; }
                blocks.push({ type: 'quote', lines: quote });
                continue;
            }

            if (/^\s*[-*]\s+/.test(line)) {
                const items = [];
                while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*[-*]\s+/, '')); i++; }
                blocks.push({ type: 'ul', items });
                continue;
            }

            if (/^\s*\d+\.\s+/.test(line)) {
                const items = [];
                while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*\d+\.\s+/, '')); i++; }
                blocks.push({ type: 'ol', items });
                continue;
            }

            if (/^\|/.test(line)) {
                const rows = [];
                while (i < lines.length && /^\|/.test(lines[i])) {
                    const cells = lines[i].trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
                    if (!cells.every(c => /^:?-{2,}:?$/.test(c))) rows.push(cells);
                    i++;
                }
                blocks.push({ type: 'table', rows });
                continue;
            }

            const para = [];
            while (i < lines.length && lines[i].trim() && (para.length === 0 || !isBlockStart(lines[i]))) {
                para.push(lines[i].trim());
                i++;
            }
            blocks.push({ type: 'p', lines: para });
        }
        return blocks;
    }

    function buildBook(md) {
        let title = '';
        let current = { title: 'О книге', blocks: [] };
        const sections = [current];
        parse(md).forEach(block => {
            if (block.type === 'h1') { title = block.text; return; }
            if (block.type === 'h2') { current = { title: block.text, blocks: [] }; sections.push(current); return; }
            current.blocks.push(block);
        });
        return {
            title,
            sections: sections.filter(s => s.blocks.length && s.title !== 'Содержание')
        };
    }

    function renderBlock(block) {
        if (block.type === 'p') {
            const say = /^\*\*[^*]+\*\*/.test(block.lines[0]) ? ' class="say"' : '';
            return `<p${say}>${block.lines.map(inline).join('<br>')}</p>`;
        }
        if (block.type === 'quote') return `<blockquote>${block.lines.map(inline).join('<br>')}</blockquote>`;
        if (block.type === 'ul') return `<ul>${block.items.map(x => `<li>${inline(x)}</li>`).join('')}</ul>`;
        if (block.type === 'ol') return `<ol>${block.items.map(x => `<li>${inline(x)}</li>`).join('')}</ol>`;
        if (block.type === 'table') {
            const head = block.rows[0] ? block.rows[0][0] : '';
            const cls = head === 'Время' ? 'table time' : 'table';
            const rows = block.rows.map((r, idx) =>
                `<div class="trow${idx === 0 ? ' th' : ''}"><div>${inline(r[0] || '')}</div><div>${inline(r.slice(1).join(' | '))}</div></div>`
            ).join('');
            return `<div class="${cls}">${rows}</div>`;
        }
        return '';
    }

    function renderBook(book) {
        let n = 0;
        const toc = [];
        const parts = [];
        book.sections.forEach((section, index) => {
            const id = 'h' + (++n);
            toc.push({ id, level: 2, text: section.title });
            parts.push(`<h2 class="sec${index === 0 ? ' start' : ''}" data-id="${id}">${inline(section.title)}</h2>`);
            section.blocks.forEach(block => {
                if (block.type === 'h3') {
                    const hid = 'h' + (++n);
                    toc.push({ id: hid, level: 3, text: block.text });
                    parts.push(`<h3 data-id="${hid}">${inline(block.text)}</h3>`);
                } else {
                    parts.push(renderBlock(block));
                }
            });
        });

        const tocLabel = t => (t.level === 3 ? t.text.replace(/\s*\(\d{1,2}:[\d:–-]+\)\s*$/, '') : t.text);
        const tocHtml = '<h1 class="toc-title">Оглавление</h1>' + toc.map(t =>
            `<a class="toc-h${t.level}" href="#${t.id}" data-go="${t.id}">${inline(tocLabel(t))}</a>`
        ).join('');

        return tocHtml + '<div class="spacer" hidden></div>' + parts.join('');
    }

    /* ---------- раскладка по страницам ---------- */

    function colIndex(el) {
        const rect = el.getClientRects()[0];
        if (!rect || !(colW + gap)) return 0;
        const base = flow.getBoundingClientRect();
        return Math.max(0, Math.floor((rect.left - base.left + 1) / (colW + gap)));
    }

    function layout() {
        const style = getComputedStyle(flow);
        cols = parseInt(style.columnCount, 10) || 1;
        const width = viewport.clientWidth;
        gap = Math.round(width * (cols === 2 ? 0.1 : 0.06));
        flow.style.columnGap = gap + 'px';
        colW = (width - (cols - 1) * gap) / cols;
        step = width + gap;

        spacer.hidden = true;
        if (cols === 2 && startEl && colIndex(startEl) % 2 === 1) spacer.hidden = false;

        const base = flow.getBoundingClientRect();
        let maxRight = 0;
        const last = flow.lastElementChild;
        if (last) {
            Array.prototype.forEach.call(last.getClientRects(), r => {
                maxRight = Math.max(maxRight, r.right - base.left);
            });
        }
        const columns = Math.floor(maxRight / (colW + gap)) + 1;
        pages = Math.ceil(columns / cols) + 1;
    }

    function captureAnchor() {
        if (current === 0) return null;
        const box = viewport.getBoundingClientRect();
        let spanning = null;
        for (const el of flow.children) {
            if (el.hidden) continue;
            const rects = el.getClientRects();
            if (!rects.length) continue;
            const first = rects[0];
            if (first.left >= box.left - 2 && first.left < box.right - 2) return el;
            if (!spanning) {
                for (const r of rects) {
                    if (r.right > box.left + 2 && r.left < box.right - 2) { spanning = el; break; }
                }
            }
        }
        return spanning;
    }

    /* ---------- показ страницы ---------- */

    function render(direction) {
        if (current < 0) current = 0;
        if (current > pages - 1) current = pages - 1;

        const onCover = current === 0;
        document.body.dataset.page = onCover ? 'cover' : 'book';

        if (!onCover) {
            bgImg.style.setProperty('--bg-pos', current % 2 === 1 ? TEXTURES_POS.left : TEXTURES_POS.right);
            flow.style.transform = `translateX(${-(current - 1) * step}px)`;
            anchorEl = captureAnchor();
        }

        navPrev.disabled = current <= 0;
        navNext.disabled = current >= pages - 1;

        if (direction) {
            const target = onCover ? cover : viewport;
            [viewport, cover].forEach(el => el.classList.remove('enter-next', 'enter-prev'));
            void target.offsetWidth;
            target.classList.add(direction === 'next' ? 'enter-next' : 'enter-prev');
        }
    }

    function hashFor(index) {
        if (index === 0) return 'cover';
        if (index === 1) return 'toc';
        return 'p' + index;
    }

    function goTo(index, hash) {
        if (index < 0 || index > pages - 1 || index === current) return;
        const direction = index > current ? 'next' : 'prev';
        current = index;
        history.replaceState(null, '', '#' + (hash || hashFor(index)));
        render(direction);
    }

    function goToId(id) {
        const el = flow.querySelector(`[data-id="${CSS.escape(id)}"]`);
        if (!el) return;
        const index = 1 + Math.floor(colIndex(el) / cols);
        if (index === current) { history.replaceState(null, '', '#' + id); return; }
        goTo(index, id);
    }

    function pageFromHash() {
        const hash = decodeURIComponent(location.hash.replace(/^#/, ''));
        if (!hash || hash === 'cover') return 0;
        if (hash === 'toc') return 1;
        const p = hash.match(/^p(\d+)$/);
        if (p) return Number(p[1]);
        const el = flow.querySelector(`[data-id="${CSS.escape(hash)}"]`);
        return el ? 1 + Math.floor(colIndex(el) / cols) : 0;
    }

    function relayout() {
        const keep = anchorEl;
        const onCover = current === 0;
        layout();
        if (!onCover && keep && keep.isConnected) current = 1 + Math.floor(colIndex(keep) / cols);
        render();
    }

    /* ---------- запуск ---------- */

    const book = buildBook(SOURCE);
    document.title = (book.title || 'Книга') + ' — Аргон';
    if (book.title) document.getElementById('coverTitle').textContent = book.title;

    if (COVER_IMAGE) {
        const img = document.createElement('img');
        img.className = 'cover-image';
        img.alt = book.title;
        img.src = COVER_IMAGE;
        cover.insertBefore(img, cover.firstChild);
        cover.classList.add('has-image');
    }

    flow.innerHTML = renderBook(book);
    spacer = flow.querySelector('.spacer');
    startEl = flow.querySelector('.start');

    layout();
    current = pageFromHash();
    render();

    /* ---------- события ---------- */

    flow.addEventListener('click', e => {
        const link = e.target.closest('[data-go]');
        if (!link) return;
        e.preventDefault();
        goToId(link.dataset.go);
    });

    cover.addEventListener('click', () => goTo(1));
    cover.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goTo(1); }
    });

    navPrev.addEventListener('click', () => goTo(current - 1));
    navNext.addEventListener('click', () => goTo(current + 1));

    document.addEventListener('keydown', e => {
        const tag = e.target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (e.target === cover) return;
        if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(current - 1); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); goTo(current + 1); }
        else if (e.key === 'Home') { e.preventDefault(); goTo(0); }
        else if (e.key === 'End') { e.preventDefault(); goTo(pages - 1); }
    });

    let touchX = null;
    let touchY = null;
    document.addEventListener('touchstart', e => {
        touchX = e.changedTouches[0].screenX;
        touchY = e.changedTouches[0].screenY;
    }, { passive: true });
    document.addEventListener('touchend', e => {
        if (touchX == null) return;
        const dx = touchX - e.changedTouches[0].screenX;
        const dy = touchY - e.changedTouches[0].screenY;
        touchX = null;
        if (Math.abs(dx) > 100 && Math.abs(dx) > Math.abs(dy) * 2) goTo(dx > 0 ? current + 1 : current - 1);
    }, { passive: true });

    window.addEventListener('hashchange', () => {
        const index = pageFromHash();
        if (index !== current) {
            const direction = index > current ? 'next' : 'prev';
            current = index;
            render(direction);
        }
    });

    viewport.addEventListener('scroll', () => {
        viewport.scrollLeft = 0;
        viewport.scrollTop = 0;
    });

    let resizeFrame = 0;
    new ResizeObserver(() => {
        cancelAnimationFrame(resizeFrame);
        resizeFrame = requestAnimationFrame(relayout);
    }).observe(viewport);

    if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
})();
