/*
  SISTECHWORK — Site runtime v9 (no dependencies)

  Loader + page-transition curtain, header (mega menus, mobile drawer),
  reveals, scroll-linked effects (statement, parallax, tilt-in, the
  zigzag product story, commit graph), tabs, counters, the hero's cloud
  depth and product ring, the footer's pixel logo and local time,
  the sample-call player, the need finder, the lead relay, the
  full-size screenshot viewer, the hero's loupe, the before-and-after
  slider, magnetic buttons and the receipt rail.
  Every module is optional: it bails out when its markup is absent.
  Without JS (or with reduced motion) the pages stay complete and static.
*/
(function () {
    'use strict';

    var d = document;
    var w = window;
    var html = d.documentElement;
    var REDUCED = !!(w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var FINE = !!(w.matchMedia && w.matchMedia('(hover: hover) and (pointer: fine)').matches);
    var HAS_TRANSLATE = 'translate' in html.style;

    function $(s, c) { return (c || d).querySelector(s); }
    function $$(s, c) { return Array.prototype.slice.call((c || d).querySelectorAll(s)); }
    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    function range(v, a, b) { return clamp((v - a) / (b - a), 0, 1); }
    function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
    function pageTop(el) { var y = 0; while (el) { y += el.offsetTop; el = el.offsetParent; } return y; }
    function onReady(fn) { if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', fn, { once: true }); else fn(); }

    /* =====================================================================
       1. LOADER + CURTAIN
       ===================================================================== */
    var loader = $('#ldr');
    var revealed = false;
    var revealQueue = [];
    function emitRevealed() {
        if (revealed) return;
        revealed = true;
        html.classList.add('sw-revealed');
        revealQueue.forEach(function (fn) { fn(); });
        revealQueue = [];
    }
    function whenRevealed(fn) { if (revealed) fn(); else revealQueue.push(fn); }
    setTimeout(emitRevealed, 6500); // never leave content hidden

    function onAnimEnd(el, cb, ms) {
        var done = false;
        function finish() { if (done) return; done = true; el.removeEventListener('animationend', h); cb(); }
        function h(e) { if (e.target === el) finish(); }
        el.addEventListener('animationend', h);
        setTimeout(finish, ms);
    }
    function lift() {
        if (!loader) { emitRevealed(); return; }
        loader.classList.add('is-leaving');
        setTimeout(emitRevealed, REDUCED ? 0 : 360);
        onAnimEnd(loader, function () {
            loader.classList.remove('is-leaving', 'is-entering', 'is-transition');
            loader.classList.add('is-done');
        }, REDUCED ? 400 : 1500);
    }
    function fontsReady(ms) {
        return new Promise(function (res) {
            var t = setTimeout(res, ms);
            if (d.fonts && d.fonts.ready) d.fonts.ready.then(function () { clearTimeout(t); res(); });
        });
    }
    function runPreloader() {
        var bar = $('.ldr-bar b', loader);
        var count = $('.ldr-count', loader);
        var start = performance.now();
        var MIN = REDUCED ? 250 : 1400;
        var MAX = 4500;
        var tasks = [fontsReady(3000), new Promise(function (res) {
            if (d.readyState === 'complete') res(); else w.addEventListener('load', res, { once: true });
        })];
        $$('img').forEach(function (img) {
            if (img.loading === 'lazy' || img.closest('#ldr')) return;
            tasks.push(new Promise(function (res) {
                if (img.complete) res();
                else { img.addEventListener('load', res, { once: true }); img.addEventListener('error', res, { once: true }); }
            }));
        });
        var total = tasks.length;
        var done = 0;
        tasks.forEach(function (p) { p.then(function () { done++; }); });
        var shown = 0;
        (function frame(now) {
            var el = now - start;
            var target = Math.max(total ? done / total : 1, Math.min(0.9, el / MAX));
            if (el > MAX) target = 1;
            if (el < MIN) target = Math.min(target, 0.94 * (el / MIN) + 0.05);
            shown += (target - shown) * 0.1;
            if (target === 1 && shown > 0.995) shown = 1;
            if (bar) bar.style.transform = 'scaleX(' + shown.toFixed(4) + ')';
            if (count) count.textContent = ('00' + Math.round(shown * 100)).slice(-3);
            if (shown >= 1 && el >= MIN) { setTimeout(lift, REDUCED ? 0 : 140); return; }
            requestAnimationFrame(frame);
        }(start));
    }
    function runReturn() {
        Promise.all([new Promise(function (res) { onReady(res); }), fontsReady(900)]).then(function () {
            setTimeout(lift, REDUCED ? 0 : 100);
        });
    }
    if (loader) {
        loader.classList.add('is-ctl');
        if (html.classList.contains('is-return')) runReturn(); else runPreloader();
    } else {
        onReady(emitRevealed);
    }
    try { sessionStorage.setItem('sw-visited', '1'); } catch (e) { /* storage blocked */ }

    function normPath(p) { return p.replace(/\/index\.html$/, '/').replace(/\.html$/, '').replace(/\/+$/, '') || '/'; }
    function samePage(u) { return u.origin === location.origin && normPath(u.pathname) === normPath(location.pathname) && u.search === location.search; }
    var leaving = false;
    function leaveTo(href) {
        if (leaving) return;
        if (!loader) { location.href = href; return; }
        leaving = true;
        loader.classList.remove('is-done', 'is-leaving');
        loader.classList.add('is-transition', 'is-entering');
        onAnimEnd(loader, function () { location.href = href; }, REDUCED ? 220 : 720);
    }
    d.addEventListener('click', function (e) {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
        if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
        var raw = a.getAttribute('href') || '';
        if (!raw || raw === '#' || /^(mailto|tel|javascript):/i.test(raw)) return;
        var u;
        try { u = new URL(a.href, location.href); } catch (err) { return; }
        if (u.protocol !== location.protocol || u.origin !== location.origin) return;
        closeMenus();
        if (samePage(u)) {
            if (u.hash) {
                var t = d.getElementById(decodeURIComponent(u.hash.slice(1)));
                if (t) {
                    e.preventDefault();
                    t.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' });
                    if (history.pushState) history.pushState(null, '', u.hash);
                }
            }
            return;
        }
        e.preventDefault();
        leaveTo(u.href);
    });
    w.addEventListener('pageshow', function (e) {
        if (!e.persisted || !loader) return;
        leaving = false;
        loader.classList.remove('is-entering', 'is-leaving', 'is-transition');
        loader.classList.add('is-done');
    });

    /* =====================================================================
       2. HEADER — scrolled state, progress, mega menus, mobile drawer
       ===================================================================== */
    var hdr = $('.hdr');
    var bar = d.createElement('div');
    bar.className = 'scrollbar';
    bar.setAttribute('aria-hidden', 'true');
    (d.body || html).appendChild(bar);

    var megaOpen = null;
    var megaTimer = 0;
    function setMega(btn, open) {
        var panel = btn && d.getElementById(btn.getAttribute('aria-controls'));
        if (!panel) return;
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        panel.classList.toggle('is-open', open);
        if (open) megaOpen = btn; else if (megaOpen === btn) megaOpen = null;
    }
    function closeMenus() {
        if (megaOpen) setMega(megaOpen, false);
        if (html.classList.contains('menu-open')) toggleDrawer(false);
    }
    $$('[data-mega]').forEach(function (btn) {
        var li = btn.parentNode;
        btn.addEventListener('click', function (e) {
            e.preventDefault();
            var open = btn.getAttribute('aria-expanded') !== 'true';
            if (megaOpen && megaOpen !== btn) setMega(megaOpen, false);
            setMega(btn, open);
        });
        if (FINE) {
            li.addEventListener('pointerenter', function () {
                clearTimeout(megaTimer);
                megaTimer = setTimeout(function () {
                    if (megaOpen && megaOpen !== btn) setMega(megaOpen, false);
                    setMega(btn, true);
                }, megaOpen ? 0 : 70);
            });
            li.addEventListener('pointerleave', function () {
                clearTimeout(megaTimer);
                megaTimer = setTimeout(function () { setMega(btn, false); }, 140);
            });
        }
    });
    d.addEventListener('click', function (e) {
        if (megaOpen && !e.target.closest('.has-mega')) setMega(megaOpen, false);
    });
    d.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape') return;
        if (megaOpen) { var b = megaOpen; setMega(b, false); b.focus(); }
        if (html.classList.contains('menu-open')) toggleDrawer(false);
    });

    var burger = $('.burger');
    function toggleDrawer(open) {
        html.classList.toggle('menu-open', open);
        if (burger) burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    if (burger) burger.addEventListener('click', function () { toggleDrawer(!html.classList.contains('menu-open')); });
    $$('.drawer-group > button').forEach(function (b) {
        b.addEventListener('click', function () {
            var g = b.parentNode;
            var open = !g.classList.contains('is-open');
            g.classList.toggle('is-open', open);
            b.setAttribute('aria-expanded', open ? 'true' : 'false');
        });
    });

    /* =====================================================================
       3. SCROLL ENGINE — one rAF loop for everything scroll-linked
       ===================================================================== */
    var S = { y: w.pageYOffset, vh: w.innerHeight, vw: html.clientWidth };
    var tickers = [];
    var measurers = [];
    var raf = 0;
    function loop() {
        raf = 0;
        S.y = w.pageYOffset;
        for (var i = 0; i < tickers.length; i++) tickers[i]();
    }
    function kick() { if (!raf) raf = requestAnimationFrame(loop); }
    var mq = false;
    var lastW = S.vw;
    var lastH = S.vh;
    function measureAll() {
        mq = false;
        S.vh = w.innerHeight;
        S.vw = html.clientWidth;
        S.y = w.pageYOffset;
        for (var i = 0; i < measurers.length; i++) measurers[i]();
        kick();
    }
    function queueMeasure() { if (!mq) { mq = true; requestAnimationFrame(measureAll); } }
    w.addEventListener('scroll', kick, { passive: true });
    w.addEventListener('resize', function () {
        var nw = html.clientWidth;
        var nh = w.innerHeight;
        if (nw !== lastW || Math.abs(nh - lastH) > 140) { lastW = nw; lastH = nh; queueMeasure(); }
        else { S.vh = nh; kick(); }
    });
    w.addEventListener('load', queueMeasure);
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(queueMeasure);
    if ('ResizeObserver' in w && d.body) new ResizeObserver(queueMeasure).observe(d.body);

    // header state + reading progress
    tickers.push(function () {
        if (hdr) hdr.classList.toggle('is-scrolled', S.y > 8);
        var max = html.scrollHeight - S.vh;
        bar.style.transform = 'scaleX(' + (max > 0 ? clamp(S.y / max, 0, 1) : 0).toFixed(4) + ')';
    });

    /* =====================================================================
       4. SPLIT HEADLINES + REVEALS
       ===================================================================== */
    $$('[data-split]').forEach(function (el) {
        var wi = 0;
        (function walk(node) {
            Array.prototype.slice.call(node.childNodes).forEach(function (ch) {
                if (ch.nodeType === 3) {
                    var frag = d.createDocumentFragment();
                    ch.nodeValue.split(/(\s+)/).forEach(function (part) {
                        if (!part) return;
                        if (/^\s+$/.test(part)) { frag.appendChild(d.createTextNode(' ')); return; }
                        var o = d.createElement('span');
                        o.className = 'sw';
                        var i = d.createElement('span');
                        i.className = 'swi';
                        i.style.setProperty('--wi', wi++);
                        i.textContent = part;
                        o.appendChild(i);
                        frag.appendChild(o);
                    });
                    ch.parentNode.replaceChild(frag, ch);
                } else if (ch.nodeType === 1 && ch.tagName !== 'BR') {
                    walk(ch);
                }
            });
        }(el));
    });
    $$('[data-stagger]').forEach(function (g) {
        var step = parseInt(g.getAttribute('data-stagger'), 10) || 80;
        Array.prototype.forEach.call(g.children, function (c, i) {
            if (!c.hasAttribute('data-reveal')) c.setAttribute('data-reveal', '');
            c.style.setProperty('--d', i * step);
        });
    });
    var revealEls = $$('[data-reveal], [data-split], [data-inview]');
    if (REDUCED || !('IntersectionObserver' in w)) {
        revealEls.forEach(function (el) { el.classList.add('is-in'); });
    } else {
        whenRevealed(function () {
            var io = new IntersectionObserver(function (es) {
                es.forEach(function (e) {
                    if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
                });
            }, { rootMargin: '0px 0px -8% 0px', threshold: 0.01 });
            revealEls.forEach(function (el) { io.observe(el); });
        });
    }

    /* =====================================================================
       5. STATEMENT — words light up as the paragraph scrolls through
       ===================================================================== */
    $$('[data-words]').forEach(function (el) {
        var words = [];
        (function walk(node, hl) {
            Array.prototype.slice.call(node.childNodes).forEach(function (ch) {
                if (ch.nodeType === 3) {
                    var frag = d.createDocumentFragment();
                    ch.nodeValue.split(/(\s+)/).forEach(function (part) {
                        if (!part) return;
                        if (/^\s+$/.test(part)) { frag.appendChild(d.createTextNode(' ')); return; }
                        var s = d.createElement('span');
                        s.className = 'w' + (hl ? ' hl' : '');
                        s.textContent = part;
                        words.push(s);
                        frag.appendChild(s);
                    });
                    ch.parentNode.replaceChild(frag, ch);
                } else if (ch.nodeType === 1) {
                    walk(ch, hl || ch.tagName === 'EM');
                }
            });
        }(el, false));
        if (REDUCED) { words.forEach(function (s) { s.classList.add('on'); }); return; }
        var top = 0;
        var h = 0;
        var lit = -1;
        measurers.push(function () { top = pageTop(el); h = el.offsetHeight; lit = -1; });
        tickers.push(function () {
            var rel = top - S.y;
            var p = range(S.vh * 0.82 - rel, 0, h + S.vh * 0.3);
            var n = Math.round(p * words.length);
            if (n === lit) return;
            lit = n;
            for (var i = 0; i < words.length; i++) words[i].classList.toggle('on', i < n);
        });
    });

    /* =====================================================================
       6. PARALLAX [data-speed] + TILT-IN [data-tilt-in]
       ===================================================================== */
    if (!REDUCED && HAS_TRANSLATE) {
        var plx = $$('[data-speed]').map(function (el) { return { el: el, k: parseFloat(el.getAttribute('data-speed')) || 0, top: 0, h: 0 }; });
        if (plx.length) {
            measurers.push(function () { plx.forEach(function (it) { it.top = pageTop(it.el); it.h = it.el.offsetHeight; }); });
            tickers.push(function () {
                for (var i = 0; i < plx.length; i++) {
                    var it = plx[i];
                    var rel = it.top + it.h / 2 - S.y - S.vh / 2;
                    if (rel < -S.vh * 1.3 || rel > S.vh * 1.3) continue;
                    it.el.style.translate = '0 ' + (-rel * it.k).toFixed(1) + 'px';
                }
            });
        }
    }
    if (!REDUCED) {
        var tilts = $$('[data-tilt-in]').map(function (el) { return { el: el, top: 0, h: 0, last: -1 }; });
        if (tilts.length) {
            measurers.push(function () { tilts.forEach(function (t) { t.top = pageTop(t.el); t.h = t.el.offsetHeight; t.last = -1; }); });
            tickers.push(function () {
                for (var i = 0; i < tilts.length; i++) {
                    var t = tilts[i];
                    var rel = t.top - S.y;
                    if (rel > S.vh * 1.15 || rel + t.h < -S.vh * 0.2) continue;
                    var p = easeOut(range(S.vh - rel, 0, S.vh * 0.6));
                    if (Math.abs(p - t.last) < 0.001) continue;
                    t.last = p;
                    t.el.style.transform = p >= 0.999 ? '' :
                        'perspective(1600px) translateY(' + ((1 - p) * 60).toFixed(1) + 'px) rotateX(' + ((1 - p) * 26).toFixed(2) + 'deg) scale(' + (0.9 + 0.1 * p).toFixed(4) + ')';
                }
            });
        }
    }

    /* =====================================================================
       7. PRODUCT STORY — copy and product swap sides row by row; a line
       weaves around them and inks in as you read, lighting each product's
       dot as it passes
       ===================================================================== */
    $$('[data-zigzag]').forEach(function (root) {
        var track = $('.zz-track', root);
        var ink = $('.zz-ink', root);
        var grad = $('linearGradient', root);
        var head = $('.zz-head', root);
        var rows = $$('.zz-row', root);
        if (!track || !ink || !grad || !head || !rows.length || !ink.getTotalLength) return;
        var SVGNS = 'http://www.w3.org/2000/svg';
        var STEP = 6;
        var dots = rows.map(function (r) {
            var el = d.createElement('span');
            el.className = 'zz-dot';
            el.setAttribute('aria-hidden', 'true');
            el.style.setProperty('--pc', r.style.getPropertyValue('--pc'));
            root.appendChild(el);
            return el;
        });
        var colors = rows.map(function (r) { return r.style.getPropertyValue('--pc').trim() || '#0066FF'; });
        var top = 0;
        var total = 0;
        var samples = [];
        var nodes = [];
        var shown = 0;
        var target = 0;
        var animating = false;
        var cur = -2;

        function f1(v) { return v.toFixed(1); }
        function relTop(el) { var y = 0; while (el && el !== root) { y += el.offsetTop; el = el.offsetParent; } return y; }
        function lenAtY(y) {
            var n = samples.length;
            if (!n) return 0;
            if (y <= samples[0][2]) return 0;
            if (y >= samples[n - 1][2]) return total;
            var lo = 0;
            var hi = n - 1;
            while (hi - lo > 1) { var m = (lo + hi) >> 1; if (samples[m][2] < y) lo = m; else hi = m; }
            var a = samples[lo];
            var b = samples[hi];
            return a[0] + (b[0] - a[0]) * (b[2] > a[2] ? (y - a[2]) / (b[2] - a[2]) : 0);
        }
        function pointAt(len) {
            var i = clamp(Math.floor(len / STEP), 0, samples.length - 2);
            var a = samples[i];
            var b = samples[i + 1];
            var t = b[0] > a[0] ? clamp((len - a[0]) / (b[0] - a[0]), 0, 1) : 0;
            return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
        }
        function build() {
            top = pageTop(root);
            var W = root.offsetWidth;
            var H = root.offsetHeight;
            if (!W || !H) return;
            var lane = parseFloat(getComputedStyle(root).getPropertyValue('--lane')) || 22;
            var pts = rows.map(function (r) {
                var text = $('.zz-text', r);
                var media = $('.zz-media', r);
                var logo = $('.ps-head .plogo', r) || $('.ps-head', r) || text;
                var stacked = media.offsetTop >= text.offsetTop + text.offsetHeight - 2;
                var rev = !stacked && r.classList.contains('zz-row--rev');
                var rt = r.offsetTop;
                return {
                    x: rev ? W - lane : lane,
                    top: rt + Math.min(text.offsetTop, media.offsetTop) - 20,
                    bottom: rt + Math.max(text.offsetTop + text.offsetHeight, media.offsetTop + media.offsetHeight) + 20,
                    node: relTop(logo) + logo.offsetHeight / 2
                };
            });
            // down the lane beside each row's copy, then an S-curve under the screenshot to the next lane
            var path = 'M' + f1(pts[0].x) + ' 0';
            for (var i = 0; i < pts.length; i++) {
                var a = pts[i];
                var b = pts[i + 1];
                if (!b) { path += ' L' + f1(a.x) + ' ' + f1(a.bottom); break; }
                if (Math.abs(a.x - b.x) < 1) continue;
                var yA = a.bottom;
                var yB = b.top;
                if (yB - yA < 56) { var mid = (yA + yB) / 2; yA = mid - 28; yB = mid + 28; }
                var c = (yB - yA) * 0.62;
                path += ' L' + f1(a.x) + ' ' + f1(yA) + ' C' + f1(a.x) + ' ' + f1(yA + c) + ' ' + f1(b.x) + ' ' + f1(yB - c) + ' ' + f1(b.x) + ' ' + f1(yB);
            }
            track.setAttribute('d', path);
            ink.setAttribute('d', path);
            total = ink.getTotalLength();
            ink.style.strokeDasharray = f1(total) + ' ' + f1(total + 20);
            samples = [];
            for (var L = 0; L < total; L += STEP) { var p = ink.getPointAtLength(L); samples.push([L, p.x, p.y]); }
            var end = ink.getPointAtLength(total);
            samples.push([total, end.x, end.y]);
            nodes = pts.map(function (q) { return lenAtY(q.node); });
            dots.forEach(function (dot, k) { var q = pointAt(nodes[k]); dot.style.left = f1(q[0]) + 'px'; dot.style.top = f1(q[1]) + 'px'; });
            // the ink takes each product's colour as it passes that product
            grad.setAttribute('x1', '0');
            grad.setAttribute('x2', '0');
            grad.setAttribute('y1', '0');
            grad.setAttribute('y2', f1(H));
            while (grad.firstChild) grad.removeChild(grad.firstChild);
            pts.forEach(function (q, k) {
                var st = d.createElementNS(SVGNS, 'stop');
                st.setAttribute('offset', clamp(q.node / H, 0, 1).toFixed(4));
                st.setAttribute('stop-color', colors[k]);
                grad.appendChild(st);
            });
            if (REDUCED) shown = total;
            target = Math.min(target, total);
            shown = Math.min(shown, total);
            cur = -2;
            render();
        }
        function render() {
            ink.style.strokeDashoffset = f1(total - shown);
            var q = pointAt(shown);
            head.style.transform = 'translate3d(' + f1(q[0]) + 'px,' + f1(q[1]) + 'px,0)';
            var on = -1;
            for (var i = 0; i < nodes.length; i++) {
                var lit = shown >= nodes[i] - 1;
                dots[i].classList.toggle('is-on', lit);
                if (lit) on = i;
            }
            if (on !== cur) { cur = on; head.style.setProperty('--hc', colors[Math.max(0, on)]); }
            root.classList.toggle('is-live', !REDUCED && shown > 2 && shown < total - 2);
        }
        function step() {
            var diff = target - shown;
            if (Math.abs(diff) < 0.5) { shown = target; animating = false; render(); return; }
            shown += diff * 0.14;
            render();
            requestAnimationFrame(step);
        }
        measurers.push(build);
        tickers.push(function () {
            if (!total || REDUCED) return;
            target = lenAtY(S.y + S.vh * 0.6 - top);
            if (!animating && Math.abs(target - shown) >= 0.5) { animating = true; requestAnimationFrame(step); }
        });
    });

    /* =====================================================================
       8. COMMIT GRAPH — the line draws and the pixel travels it
       ===================================================================== */
    $$('[data-graph]').forEach(function (g) {
        var line = $('.graph-line', g);
        var head = $('.graph-head', g);
        var commits = $$('.commit', g);
        var top = 0;
        var h = 0;
        var offs = [];
        measurers.push(function () {
            top = pageTop(g);
            h = line ? line.offsetHeight : g.offsetHeight;
            offs = commits.map(function (c) { return c.offsetTop; });
        });
        tickers.push(function () {
            var p = REDUCED ? 1 : range(S.y + S.vh * 0.55 - top, 0, h);
            g.style.setProperty('--gp', p.toFixed(4));
            if (head) g.style.setProperty('--gy', (p * h).toFixed(1) + 'px');
            for (var i = 0; i < commits.length; i++) commits[i].classList.toggle('is-on', p * h + 6 >= offs[i]);
        });
    });

    /* =====================================================================
       9. TABS (product galleries, autoplay while visible)
       ===================================================================== */
    $$('[data-tabs]').forEach(function (root) {
        var btns = $$('.tab-btn', root);
        var panels = $$('.tab-panel', root);
        var cap = $('.tab-caption', root);
        var dur = parseInt(root.getAttribute('data-tabs'), 10) || 0;
        var idx = 0;
        var timer = 0;
        var inView = false;
        var paused = false;
        if (dur) root.style.setProperty('--tdur', dur + 'ms');
        function go(i) {
            idx = (i + btns.length) % btns.length;
            btns.forEach(function (b, k) { b.classList.toggle('is-active', k === idx); b.setAttribute('aria-selected', k === idx ? 'true' : 'false'); });
            panels.forEach(function (p, k) { p.classList.toggle('is-active', k === idx); });
            if (cap) cap.textContent = btns[idx].getAttribute('data-caption') || '';
            schedule();
        }
        function schedule() {
            clearTimeout(timer);
            var play = dur && inView && !paused && !REDUCED && !d.hidden;
            root.classList.remove('is-playing');
            if (play) { void root.offsetWidth; root.classList.add('is-playing'); timer = setTimeout(function () { go(idx + 1); }, dur); }
        }
        btns.forEach(function (b, k) { b.addEventListener('click', function () { go(k); }); });
        root.addEventListener('pointerenter', function () { paused = true; schedule(); });
        root.addEventListener('pointerleave', function () { paused = false; schedule(); });
        if ('IntersectionObserver' in w) {
            new IntersectionObserver(function (es) { inView = es[0].isIntersecting; schedule(); }, { threshold: 0.35 }).observe(root);
        }
        d.addEventListener('visibilitychange', schedule);
        go(0);
    });

    /* =====================================================================
       10. COUNTERS [data-count]
       ===================================================================== */
    $$('[data-count]').forEach(function (el) {
        var to = parseFloat(el.getAttribute('data-count'));
        var dec = parseInt(el.getAttribute('data-dec') || '0', 10);
        var suf = el.getAttribute('data-suffix') || '';
        var comma = el.hasAttribute('data-comma');
        function fmt(v) {
            var s = v.toFixed(dec);
            if (comma) s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
            return s + suf;
        }
        var final = fmt(to);
        if (REDUCED || !('IntersectionObserver' in w)) { el.textContent = final; return; }
        el.textContent = fmt(0);
        whenRevealed(function () {
            var io = new IntersectionObserver(function (es) {
                if (!es[0].isIntersecting) return;
                io.disconnect();
                var t0 = null;
                requestAnimationFrame(function step(t) {
                    if (t0 === null) t0 = t;
                    var p = clamp((t - t0) / 1500, 0, 1);
                    el.textContent = fmt(to * (p >= 1 ? 1 : 1 - Math.pow(2, -10 * p)));
                    if (p < 1) requestAnimationFrame(step); else el.textContent = final;
                });
            }, { threshold: 0.5 });
            io.observe(el);
        });
    });

    /* =====================================================================
       11. HERO SKY — the cloud layers sit at different depths: they lag
       behind the scroll and lean away from the cursor, the far one least
       ===================================================================== */
    (function skyDepth() {
        var hero = $('.hero');
        var far = $('.sky-layer--far');
        var mid = $('.sky-layer--mid');
        if (!hero || !far || !mid || REDUCED) return;
        var h = 0;
        var px = 0;
        var py = 0;
        var tx = 0;
        var ty = 0;
        var easing = false;
        function apply() {
            var sy = Math.min(S.y, h);
            far.style.transform = 'translate3d(' + (px * -12).toFixed(2) + 'px,' + (sy * 0.28 + py * -6).toFixed(2) + 'px,0)';
            mid.style.transform = 'translate3d(' + (px * -26).toFixed(2) + 'px,' + (sy * 0.14 + py * -12).toFixed(2) + 'px,0)';
        }
        function ease() {
            px += (tx - px) * 0.05;
            py += (ty - py) * 0.05;
            apply();
            if (Math.abs(tx - px) + Math.abs(ty - py) > 0.002) requestAnimationFrame(ease); else easing = false;
        }
        function aim(x, y) {
            tx = x;
            ty = y;
            if (!easing) { easing = true; requestAnimationFrame(ease); }
        }
        measurers.push(function () { h = hero.offsetHeight; });
        tickers.push(function () { if (S.y <= h + 40) apply(); });
        if (FINE) {
            hero.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') aim(e.clientX / S.vw * 2 - 1, e.clientY / S.vh * 2 - 1); });
            hero.addEventListener('pointerleave', function () { aim(0, 0); });
        }
    }());

    /* =====================================================================
       12. PRODUCT RING — real screens on a turning carousel. One sits in
       front, brought forward; one waits behind it on each side. While it
       is on screen the ring turns on its own, each card travelling along
       the circle; tabs, arrow keys, a swipe or a click on a side card turn
       it too, and the button pauses it.
       ===================================================================== */
    $$('[data-stack]').forEach(function (root) {
        var cards = $$('.stack-card', root);
        var tabs = $$('.stack-tab', root);
        var deck = $('.stack-cards', root);
        var nav = $('.stack-nav', root);
        var cap = $('.stack-cap', root);
        var capText = $('.stack-cap-text', root);
        var link = $('.stack-link', root);
        var linkText = link && $('span', link);
        var toggle = $('.stack-toggle', root);
        var n = cards.length;
        if (n < 3 || tabs.length !== n || !deck) return;
        var SIDE = 0.78;   // scale of the two cards waiting behind
        var BACK = 0.6;    // scale at the very back of the ring
        var TURN = 1100;   // ms for one step around the ring
        var dur = parseInt(root.getAttribute('data-stack'), 10) || 5600;
        var idx = 0;
        var rot = 0;       // how far the ring has turned, in cards
        var tween = null;
        var lean = 1;      // +1 turning forwards, -1 backwards
        var raf = 0;
        var ready = false;
        var rx = 30;
        var rise = 30;
        var drop = 6;
        var timer = 0;
        var capTimer = 0;
        var remaining = dur;
        var startedAt = 0;
        var running = false;
        var inView = !('IntersectionObserver' in w);
        var kbFocus = false;
        var stopped = REDUCED;
        var swiped = false;
        root.style.setProperty('--sdur', dur + 'ms');

        // where every card sits for the current turn of the ring
        function render() {
            for (var i = 0; i < n; i++) {
                // shortest way round the ring; anything beyond the two sides waits at the back
                var dd = ((i - rot) % n + n) % n;
                if (dd > n / 2) dd -= n;
                var th = clamp(dd, -2, 2) * Math.PI / 2;
                var x = Math.sin(th);
                var z = Math.cos(th);
                var sc = z >= 0 ? SIDE + (1 - SIDE) * z : SIDE + (SIDE - BACK) * z;
                var ty = z >= 0 ? -rise + (rise + drop) * z : -rise;
                var op = clamp((z + 1) / 0.8, 0, 1);
                var s = cards[i].style;
                s.transform = 'translate3d(' + (x * rx).toFixed(3) + '%,' + ty.toFixed(1) + 'px,0) scale(' + sc.toFixed(4) + ')';
                s.opacity = op.toFixed(3);
                s.visibility = op < 0.01 ? 'hidden' : 'visible';
                s.zIndex = String(Math.round((z + 1) * 100) * 2 + (x * lean > 0.001 ? 1 : 0));
                s.setProperty('--dim', ((1 - Math.max(0, z)) * 0.36).toFixed(3));
            }
        }
        function measure() {
            var cw = deck.clientWidth;
            var fw = cards[0].offsetWidth;
            var fh = cards[0].offsetHeight;
            if (!cw || !fw) return;
            rx = (cw / 2 - fw * SIDE / 2) / fw * 100; // the side cards reach the edge of the ring
            rise = fh * 0.08;
            drop = fh * 0.016;
            if (!ready) {
                ready = true;
                cards.forEach(function (c) { c.classList.remove('pos-0', 'pos-r', 'pos-l'); });
            }
            render();
        }
        function easeIO(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
        function frame(now) {
            raf = 0;
            if (!tween) return;
            var t = clamp((now - tween.t0) / TURN, 0, 1);
            rot = tween.a + (tween.b - tween.a) * easeIO(t);
            render();
            if (t < 1) raf = requestAnimationFrame(frame);
            else { rot = tween.b; tween = null; render(); }
        }
        function turnTo(target) {
            lean = target >= rot ? 1 : -1;
            if (REDUCED || !ready) { tween = null; rot = target; render(); return; }
            tween = { a: rot, b: target, t0: performance.now() };
            if (!raf) raf = requestAnimationFrame(frame);
        }
        function sync() {
            var t = tabs[idx];
            tabs.forEach(function (b, k) {
                var on = k === idx;
                b.classList.toggle('is-active', on);
                b.setAttribute('aria-selected', on ? 'true' : 'false');
                b.tabIndex = on ? 0 : -1;
            });
            cards.forEach(function (c, k) {
                c.classList.toggle('is-front', k === idx);
                if (k === idx) c.removeAttribute('aria-hidden'); else c.setAttribute('aria-hidden', 'true');
            });
            clearTimeout(capTimer);
            if (cap && !REDUCED) cap.classList.add('is-out');
            capTimer = setTimeout(function () {
                if (capText) capText.textContent = t.getAttribute('data-cap') || '';
                if (link) link.setAttribute('href', t.getAttribute('data-href') || link.getAttribute('href'));
                if (linkText) linkText.textContent = 'Explore ' + (t.getAttribute('data-name') || '');
                if (cap) cap.classList.remove('is-out');
            }, REDUCED ? 0 : 220);
        }
        function canPlay() { return inView && !kbFocus && !stopped && !d.hidden; }
        function update() {
            var should = canPlay();
            if (should && !running) {
                running = true;
                if (!root.classList.contains('is-playing')) { void root.offsetWidth; root.classList.add('is-playing'); }
                root.classList.remove('is-paused');
                startedAt = performance.now();
                timer = setTimeout(function () { running = false; go(idx + 1, 1); }, remaining);
            } else if (!should && running) {
                running = false;
                clearTimeout(timer);
                remaining = Math.max(150, remaining - (performance.now() - startedAt));
                root.classList.add('is-paused');
            }
        }
        // dir: +1 turns forwards (the card on the right comes round), -1 backwards, 0 the short way
        function go(i, dir) {
            i = ((i % n) + n) % n;
            if (i === idx) return;
            var diff = i - idx;
            if (dir > 0 && diff < 0) diff += n;
            else if (dir < 0 && diff > 0) diff -= n;
            else if (!dir) { if (diff > n / 2) diff -= n; else if (diff < -n / 2) diff += n; }
            idx = i;
            turnTo((tween ? tween.b : rot) + diff);
            sync();
            clearTimeout(timer);
            running = false;
            remaining = dur;
            root.classList.remove('is-playing', 'is-paused');
            update();
        }

        tabs.forEach(function (b, k) { b.addEventListener('click', function () { go(k, 0); }); });
        if (nav) {
            nav.addEventListener('keydown', function (e) {
                var to;
                var dir = 0;
                if (e.key === 'ArrowRight') { to = idx + 1; dir = 1; }
                else if (e.key === 'ArrowLeft') { to = idx - 1; dir = -1; }
                else if (e.key === 'Home') to = 0;
                else if (e.key === 'End') to = n - 1;
                else return;
                e.preventDefault();
                to = ((to % n) + n) % n;
                go(to, dir);
                tabs[to].focus();
            });
        }
        cards.forEach(function (c, i) {
            c.addEventListener('click', function () {
                if (swiped) return;
                var rel = ((i - idx) % n + n) % n;
                if (rel === 0 || rel === 1) go(idx + 1, 1);
                else if (rel === n - 1) go(idx - 1, -1);
            });
        });
        var sx = 0;
        var sy = 0;
        var sid = null;
        deck.addEventListener('pointerdown', function (e) { if (e.button) return; sid = e.pointerId; sx = e.clientX; sy = e.clientY; });
        deck.addEventListener('pointerup', function (e) {
            if (e.pointerId !== sid) return;
            sid = null;
            var dx = e.clientX - sx;
            var dy = e.clientY - sy;
            if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.3) {
                swiped = true;
                if (dx < 0) go(idx + 1, 1); else go(idx - 1, -1);
                setTimeout(function () { swiped = false; }, 80);
            }
        });
        deck.addEventListener('pointercancel', function () { sid = null; });
        deck.addEventListener('dragstart', function (e) { e.preventDefault(); });
        root.addEventListener('focusin', function () {
            var vis = true;
            try { vis = !!root.querySelector(':focus-visible'); } catch (err) { /* old browser: treat as keyboard */ }
            kbFocus = vis;
            update();
        });
        root.addEventListener('focusout', function (e) { if (!e.relatedTarget || !root.contains(e.relatedTarget)) { kbFocus = false; update(); } });
        function paintToggle() {
            root.classList.toggle('is-stopped', stopped);
            if (!toggle) return;
            toggle.setAttribute('aria-label', stopped ? 'Play the slideshow' : 'Pause the slideshow');
            toggle.title = stopped ? 'Play' : 'Pause';
        }
        if (toggle) toggle.addEventListener('click', function () { stopped = !stopped; paintToggle(); update(); });
        if ('IntersectionObserver' in w) {
            new IntersectionObserver(function (es) { inView = es[0].isIntersecting; update(); }, { threshold: 0.3 }).observe(deck);
        }
        d.addEventListener('visibilitychange', update);
        measurers.push(measure);
        measure();
        cards[0].classList.add('is-front');
        paintToggle();
        update();
    });

    /* =====================================================================
       13. FOOTER LOGO — the wordmark rebuilt from its own pixels. It sets
       itself on first view, makes room for the cursor and springs back;
       a tap sends a ripple through it. The K keeps shedding a pixel or two.
       ===================================================================== */
    $$('[data-pixel-logo]').forEach(function (box) {
        var img = $('img', box);
        var cv = $('canvas', box);
        if (!img || !cv || !cv.getContext) return;
        var ctx = cv.getContext('2d');
        var host = box.closest('footer') || box;
        var BLEED = 48;
        var K = 0.055;
        var DAMP = 0.84;
        var R = 84;
        var FORCE = 6;
        var src = null;
        var iw = 0;
        var ih = 0;
        var W = 0;
        var H = 0;
        var dpr = 1;
        var count = 0;
        var hx, hy, x, y, vx, vy, sz, cl, dl;
        var palette = ['#13223F', '#0066FF'];
        var trail = [];
        var running = false;
        var last = 0;
        var started = false;
        var assembling = false;
        var t0 = 0;
        var visible = false;
        var near = false;
        var mx = -1e4;
        var my = -1e4;
        var idle = 0;

        function readSource() {
            iw = img.naturalWidth;
            ih = img.naturalHeight;
            if (!iw || !ih) return false;
            var oc = d.createElement('canvas');
            oc.width = iw;
            oc.height = ih;
            var o = oc.getContext('2d');
            o.drawImage(img, 0, 0);
            try { src = o.getImageData(0, 0, iw, ih).data; } catch (err) { src = null; }
            return !!src;
        }
        function layout() {
            W = box.clientWidth;
            if (!W || !src) return false;
            H = Math.round(W * ih / iw);
            dpr = Math.min(2, w.devicePixelRatio || 1);
            var cell = W < 560 ? 2 : 3;
            var cw = W + BLEED * 2;
            var ch = H + BLEED * 2;
            cv.width = Math.round(cw * dpr);
            cv.height = Math.round(ch * dpr);
            cv.style.width = cw + 'px';
            cv.style.height = ch + 'px';
            cv.style.left = -BLEED + 'px';
            cv.style.top = -BLEED + 'px';
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            // sample the logo cell by cell: how much ink is in the cell, and which of the two inks
            var k = iw / W;
            var cols = Math.ceil(W / cell);
            var rows = Math.ceil(H / cell);
            var list = [];
            var sum = [[0, 0, 0, 0], [0, 0, 0, 0]];
            for (var r = 0; r < rows; r++) {
                var y0 = Math.floor(r * cell * k);
                var y1 = Math.min(ih, Math.max(y0 + 1, Math.floor((r + 1) * cell * k)));
                for (var c = 0; c < cols; c++) {
                    var x0 = Math.floor(c * cell * k);
                    var x1 = Math.min(iw, Math.max(x0 + 1, Math.floor((c + 1) * cell * k)));
                    var ink = 0;
                    var cr = 0;
                    var cg = 0;
                    var cb = 0;
                    var px = 0;
                    for (var yy = y0; yy < y1; yy++) {
                        for (var xx = x0; xx < x1; xx++) {
                            var q = (yy * iw + xx) * 4;
                            var a = src[q + 3] / 255 * (1 - Math.min(src[q], src[q + 1], src[q + 2]) / 255);
                            ink += a;
                            cr += src[q] * a;
                            cg += src[q + 1] * a;
                            cb += src[q + 2] * a;
                            px++;
                        }
                    }
                    var cov = px ? ink / px : 0;
                    if (cov < 0.38) continue;
                    cr /= ink;
                    cg /= ink;
                    cb /= ink;
                    var blue = cb - cr > 110 ? 1 : 0;
                    if (cov > 0.8) { var s = sum[blue]; s[0] += cr; s[1] += cg; s[2] += cb; s[3]++; }
                    list.push(c * cell, r * cell, cov, blue);
                }
            }
            sum.forEach(function (s, i) {
                if (s[3]) palette[i] = 'rgb(' + Math.round(s[0] / s[3]) + ',' + Math.round(s[1] / s[3]) + ',' + Math.round(s[2] / s[3]) + ')';
            });
            count = list.length / 4;
            hx = new Float32Array(count); hy = new Float32Array(count);
            x = new Float32Array(count); y = new Float32Array(count);
            vx = new Float32Array(count); vy = new Float32Array(count);
            sz = new Float32Array(count); dl = new Float32Array(count);
            cl = new Uint8Array(count);
            trail = [];
            for (var i = 0; i < count; i++) {
                var gx = list[i * 4];
                var gy = list[i * 4 + 1];
                var size = Math.max(1, Math.round(cell * 0.84 * Math.max(0.6, Math.min(1, Math.sqrt(list[i * 4 + 2]))) * dpr)) / dpr;
                hx[i] = x[i] = BLEED + gx + (cell - size) / 2;
                hy[i] = y[i] = BLEED + gy + (cell - size) / 2;
                sz[i] = size;
                cl[i] = list[i * 4 + 3];
                dl[i] = gx / W * 700 + Math.random() * 240;
                if (cl[i] === 1 && gx > W * 0.9) trail.push(i);
            }
            return true;
        }
        function draw(now) {
            ctx.clearRect(0, 0, W + BLEED * 2, H + BLEED * 2);
            if (!started) return;
            for (var c = 0; c < 2; c++) {
                ctx.fillStyle = palette[c];
                for (var i = 0; i < count; i++) {
                    if (cl[i] !== c) continue;
                    if (assembling) {
                        var age = now - t0 - dl[i];
                        if (age <= 0) continue;
                        if (age < 260) {
                            ctx.globalAlpha = age / 260;
                            ctx.fillRect(x[i], y[i], sz[i], sz[i]);
                            ctx.globalAlpha = 1;
                            continue;
                        }
                    }
                    ctx.fillRect(x[i], y[i], sz[i], sz[i]);
                }
            }
        }
        function physics(now) {
            var moving = 0;
            var R2 = R * R;
            for (var i = 0; i < count; i++) {
                if (assembling && now < t0 + dl[i]) { moving++; continue; }
                var ax = (hx[i] - x[i]) * K;
                var ay = (hy[i] - y[i]) * K;
                if (near) {
                    var dx = x[i] - mx;
                    var dy = y[i] - my;
                    var d2 = dx * dx + dy * dy;
                    if (d2 < R2) {
                        var dd = Math.sqrt(d2) || 1;
                        var f = 1 - dd / R;
                        f = f * f * FORCE;
                        ax += dx / dd * f;
                        ay += dy / dd * f;
                    }
                }
                vx[i] = (vx[i] + ax) * DAMP;
                vy[i] = (vy[i] + ay) * DAMP;
                x[i] += vx[i];
                y[i] += vy[i];
                if (vx[i] * vx[i] + vy[i] * vy[i] > 0.0004 || (!near && Math.abs(hx[i] - x[i]) + Math.abs(hy[i] - y[i]) > 0.08)) moving++;
            }
            return moving;
        }
        function frame(now) {
            if (!running) return;
            var steps = last ? clamp(Math.round((now - last) / 16.7), 1, 3) : 1;
            last = now;
            var moving = 0;
            for (var s = 0; s < steps; s++) moving = physics(now);
            if (assembling && now - t0 > 1300 && !moving) assembling = false;
            if (!moving && !near) { for (var i = 0; i < count; i++) { x[i] = hx[i]; y[i] = hy[i]; } }
            draw(now);
            if (moving || assembling) requestAnimationFrame(frame);
            else { running = false; last = 0; }
        }
        function wake() {
            if (running || !count || d.hidden) return;
            running = true;
            last = 0;
            requestAnimationFrame(frame);
        }
        function assemble() {
            started = true;
            if (REDUCED) { draw(0); return; }
            assembling = true;
            t0 = performance.now();
            for (var i = 0; i < count; i++) {
                x[i] = hx[i] + (Math.random() - 0.5) * 6;
                y[i] = hy[i] - 22 - Math.random() * 40;
                vx[i] = 0;
                vy[i] = 0;
            }
            wake();
        }
        function shed() {
            clearTimeout(idle);
            if (REDUCED || !visible || !trail.length) return;
            idle = setTimeout(function () {
                if (visible && !near && !d.hidden) {
                    var m = 2 + Math.floor(Math.random() * 3);
                    for (var j = 0; j < m; j++) {
                        var i = trail[Math.floor(Math.random() * trail.length)];
                        vx[i] += 0.4 + Math.random() * 1.1;
                        vy[i] -= 0.6 + Math.random() * 1.4;
                    }
                    wake();
                }
                shed();
            }, 2200 + Math.random() * 2600);
        }
        function locate(e) {
            var r = cv.getBoundingClientRect();
            mx = e.clientX - r.left;
            my = e.clientY - r.top;
            return mx > BLEED * 0.5 && my > BLEED * 0.5 && mx < r.width - BLEED * 0.5 && my < r.height - BLEED * 0.5;
        }
        function init() {
            if (!readSource() || !layout()) return;
            box.classList.add('is-ready');
            if (REDUCED || !('IntersectionObserver' in w)) { assemble(); return; }
            new IntersectionObserver(function (es) {
                visible = es[0].isIntersecting;
                if (visible && !started) assemble();
                shed();
            }, { threshold: 0.4 }).observe(box);
            host.addEventListener('pointermove', function (e) {
                var inside = started && locate(e);
                if (inside || near) { near = inside; wake(); }
            }, { passive: true });
            host.addEventListener('pointerleave', function () { if (near) { near = false; wake(); } });
            host.addEventListener('pointerdown', function (e) {
                if (!started || !locate(e)) return;
                for (var i = 0; i < count; i++) {
                    var dx = x[i] - mx;
                    var dy = y[i] - my;
                    var dd = Math.sqrt(dx * dx + dy * dy) || 1;
                    if (dd > 170) continue;
                    var f = Math.pow(1 - dd / 170, 1.5) * 13;
                    vx[i] += dx / dd * f;
                    vy[i] += dy / dd * f;
                }
                wake();
            });
            measurers.push(function () {
                if (box.clientWidth === W) return;
                if (layout()) { if (started) draw(performance.now()); }
            });
            d.addEventListener('visibilitychange', function () { if (!d.hidden) shed(); });
        }
        if (img.complete && img.naturalWidth) init();
        else img.addEventListener('load', init, { once: true });
    });

    /* =====================================================================
       14. SMALL HUMAN THINGS — Chennai's local time in the footer, and the
       receipts' code lines retype themselves when you hover them
       ===================================================================== */
    $$('[data-clock]').forEach(function (el) {
        var t = $('time', el);
        var fmt;
        var hourFmt;
        if (!t || !w.Intl) return;
        try {
            fmt = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', hour12: true });
            hourFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', hourCycle: 'h23' });
        } catch (err) { return; }
        (function tick() {
            var now = new Date();
            t.textContent = fmt.format(now);
            t.setAttribute('datetime', now.toISOString());
            var hr = parseInt(hourFmt.format(now), 10);
            el.classList.toggle('is-night', hr < 6 || hr >= 19);
            setTimeout(tick, 60000 - (now.getTime() % 60000) + 40);
        }());
        el.hidden = false;
    });
    if (FINE && !REDUCED) {
        $$('.receipt').forEach(function (card) {
            var code = $('code', card);
            if (!code) return;
            var full = code.textContent;
            var typing = false;
            var lastRun = 0;
            card.addEventListener('pointerenter', function () {
                if (typing || Date.now() - lastRun < 4000) return;
                typing = true;
                code.style.minHeight = code.offsetHeight + 'px';
                code.classList.add('is-typing');
                var i = 0;
                (function type() {
                    i++;
                    code.textContent = full.slice(0, i);
                    if (i < full.length) { setTimeout(type, 26 + Math.random() * 48); return; }
                    setTimeout(function () { code.classList.remove('is-typing'); code.style.minHeight = ''; typing = false; lastRun = Date.now(); }, 900);
                }());
            });
        });
    }

    /* =====================================================================
       15. SAMPLE CALL PLAYER — a call plays out line by line, words arriving
       like live captions; the details panel fills in as the caller gives
       them, the way Nimmi's own call screen does
       ===================================================================== */
    $$('[data-convo]').forEach(function (root) {
        var tabs = $$('.convo-tab', root);
        var scenes = $$('.convo-scene', root);
        var replay = $('.convo-replay', root);
        var cur = 0;
        var timers = [];
        var inView = false;
        var auto = true;
        var playing = false;
        var WORD = 55;
        // captions: every word of every line becomes its own span
        $$('.cl p', root).forEach(function (p) {
            var words = p.textContent.split(/\s+/).filter(Boolean);
            p.textContent = '';
            words.forEach(function (w, i) {
                var s = d.createElement('span');
                s.className = 'w';
                s.style.setProperty('--i', i);
                s.textContent = w;
                p.appendChild(s);
                if (i < words.length - 1) p.appendChild(d.createTextNode(' '));
            });
        });
        function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
        function stop() { timers.forEach(clearTimeout); timers = []; playing = false; }
        function clock(el, s) { el.textContent = Math.floor(s / 60) + ':' + ('0' + Math.floor(s % 60)).slice(-2); }
        function select(i) {
            cur = i;
            tabs.forEach(function (t, k) { t.classList.toggle('is-active', k === i); t.setAttribute('aria-selected', k === i ? 'true' : 'false'); });
            scenes.forEach(function (s, k) { s.classList.toggle('is-active', k === i); s.hidden = k !== i; });
        }
        function fill(scene, k) {
            $$('[data-at="' + k + '"]', scene).forEach(function (f) { f.classList.add('is-in'); });
        }
        function play(i) {
            stop();
            select(i);
            var scene = scenes[i];
            var lines = $$('.cl', scene);
            var list = $('.call-lines', scene);
            var lang = $('.call-lang', scene);
            var time = $('.call-time', scene);
            var first = lines.filter(function (l) { return l.getAttribute('data-lang'); })[0];
            if (REDUCED) {
                lines.forEach(function (l, k) { l.classList.add('is-in'); fill(scene, k); });
                if (first) lang.textContent = lines[lines.length - 1].getAttribute('data-lang') || first.getAttribute('data-lang');
                return;
            }
            playing = true;
            lines.forEach(function (l) { l.classList.remove('is-in'); });
            $$('[data-at]', scene).forEach(function (f) { f.classList.remove('is-in'); });
            if (first) lang.textContent = first.getAttribute('data-lang');
            list.scrollTop = 0;
            var t = 500;
            var secs = 0;
            clock(time, 0);
            lines.forEach(function (ln, k) {
                var kind = ln.classList.contains('cl-ai') ? 'ai' : ln.classList.contains('cl-caller') ? 'caller' : 'sys';
                var n = $$('.w', ln).length;
                var speak = kind === 'sys' ? 450 : n * WORD + 350;
                var spoken = kind === 'sys' ? 2 : Math.max(2, n * 0.42);
                later(function () {
                    scene.setAttribute('data-speaking', kind);
                    var l = ln.getAttribute('data-lang');
                    if (l && l !== lang.textContent) { lang.textContent = l; lang.classList.remove('is-new'); void lang.offsetWidth; lang.classList.add('is-new'); }
                    ln.classList.add('is-in');
                    list.scrollTo({ top: list.scrollHeight, behavior: 'smooth' });
                    var from = secs;
                    var to = secs + spoken;
                    var t0 = performance.now();
                    (function tick(now) {
                        var p = Math.min(1, (now - t0) / speak);
                        clock(time, from + (to - from) * p);
                        if (p < 1 && playing) requestAnimationFrame(tick);
                    }(t0));
                }, t);
                secs += spoken;
                t += speak;
                later(function () { scene.removeAttribute('data-speaking'); fill(scene, k); }, t);
                t += kind === 'sys' ? 650 : 520 + n * 32;
            });
            later(function () {
                playing = false;
                if (auto && inView && !d.hidden) later(function () { play((cur + 1) % scenes.length); }, 3600);
            }, t);
        }
        tabs.forEach(function (b, k) { b.addEventListener('click', function () { auto = false; play(k); }); });
        if (replay) replay.addEventListener('click', function () { auto = false; play(cur); });
        if (REDUCED || !('IntersectionObserver' in w)) { play(0); return; }
        var seen = false;
        new IntersectionObserver(function (es) {
            inView = es[0].isIntersecting;
            if (inView && !seen) { seen = true; play(0); }
        }, { threshold: 0.35 }).observe(root);
    });

    /* =====================================================================
       16. SCREENSHOT VIEWER — any product screenshot opens full size, zooming
       out of the page; arrow keys move through every screenshot on it
       ===================================================================== */
    (function viewer() {
        var shots = $$('main figure.frame').filter(function (f) { return !f.closest('.stack-card') && $('img', f); });
        if (!shots.length) return;
        var ICON = {
            x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
            l: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>',
            r: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>'
        };
        var box = null;
        var big = null;
        var cap = null;
        var num = null;
        var btns = [];
        var idx = 0;
        var opener = null;
        // built on first use, so pages carry no empty viewer until someone opens a screenshot
        function build() {
            box = d.createElement('div');
            box.className = 'lb';
            box.hidden = true;
            box.setAttribute('role', 'dialog');
            box.setAttribute('aria-modal', 'true');
            box.setAttribute('aria-label', 'Screenshot viewer');
            box.innerHTML = '<div class="lb-bg"></div><figure class="lb-fig"><img alt=""><figcaption><span class="lb-cap"></span><span class="lb-n"></span></figcaption></figure>' +
                '<button class="lb-btn lb-x" type="button" aria-label="Close">' + ICON.x + '</button>' +
                '<button class="lb-btn lb-prev" type="button" aria-label="Previous screenshot">' + ICON.l + '</button>' +
                '<button class="lb-btn lb-next" type="button" aria-label="Next screenshot">' + ICON.r + '</button>';
            d.body.appendChild(box);
            big = $('img', box);
            cap = $('.lb-cap', box);
            num = $('.lb-n', box);
            btns = $$('.lb-btn', box);
            $('.lb-bg', box).addEventListener('click', close);
            $('.lb-x', box).addEventListener('click', close);
            $('.lb-prev', box).addEventListener('click', function () { set(idx - 1); });
            $('.lb-next', box).addEventListener('click', function () { set(idx + 1); });
            box.addEventListener('keydown', function (e) {
                if (e.key === 'Escape') { e.preventDefault(); close(); }
                else if (e.key === 'ArrowLeft') { e.preventDefault(); set(idx - 1); }
                else if (e.key === 'ArrowRight') { e.preventDefault(); set(idx + 1); }
                else if (e.key === 'Tab') {
                    var k = btns.indexOf(d.activeElement);
                    e.preventDefault();
                    btns[(k + (e.shiftKey ? -1 : 1) + btns.length) % btns.length].focus();
                }
            });
            var sx = null;
            box.addEventListener('pointerdown', function (e) { sx = e.clientX; });
            box.addEventListener('pointerup', function (e) {
                if (sx === null) return;
                var dx = e.clientX - sx;
                sx = null;
                if (Math.abs(dx) > 50) set(idx + (dx < 0 ? 1 : -1));
            });
        }
        function label(f) { var s = $('.frame-bar span', f); return s ? s.textContent : ''; }
        function set(i) {
            idx = (i + shots.length) % shots.length;
            var im = $('img', shots[idx]);
            big.src = im.currentSrc || im.src;
            big.alt = im.alt || label(shots[idx]);
            cap.textContent = label(shots[idx]);
            num.textContent = (idx + 1) + ' / ' + shots.length;
        }
        function open(i) {
            if (!box) build();
            opener = d.activeElement;
            set(i);
            box.hidden = false;
            html.classList.add('lb-open');
            requestAnimationFrame(function () {
                box.classList.add('is-open');
                if (!REDUCED && big.animate) {
                    var a = $('img', shots[i]).getBoundingClientRect();
                    var b = big.getBoundingClientRect();
                    if (b.width && a.width) {
                        big.animate([
                            { transform: 'translate(' + (a.left - b.left) + 'px,' + (a.top - b.top) + 'px) scale(' + (a.width / b.width) + ')', transformOrigin: '0 0', opacity: 0.6 },
                            { transform: 'none', transformOrigin: '0 0', opacity: 1 }
                        ], { duration: 460, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
                    }
                }
            });
            $('.lb-x', box).focus();
        }
        function close() {
            box.classList.remove('is-open');
            html.classList.remove('lb-open');
            box.hidden = true;
            if (opener && opener.focus) opener.focus();
        }
        shots.forEach(function (f, i) {
            f.classList.add('is-zoomable');
            f.setAttribute('tabindex', '0');
            f.setAttribute('role', 'button');
            f.setAttribute('aria-label', 'View full size: ' + (label(f) || 'screenshot'));
            f.addEventListener('click', function () { open(i); });
            f.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(i); } });
        });
    }());

    /* =====================================================================
       17. NEED FINDER (homepage) — "I need to ___": pick the job and the
       product built for it slides in, the answer underlined by hand
       ===================================================================== */
    $$('[data-finder]').forEach(function (root) {
        var tabs = $$('.need[role="tab"]', root);
        var panels = $$('.need-panel', root);
        var word = $('.finder-word', root);
        var slot = $('.finder-slot', root);
        var line = $('.finder-u', root);
        if (!tabs.length || tabs.length !== panels.length || !word) return;
        var idx = 0;
        var swap = 0;
        function tint(i) { root.style.setProperty('--pt', panels[i].style.getPropertyValue('--pt')); }
        function draw() {
            if (!line) return;
            line.classList.remove('is-drawn');
            void line.getBoundingClientRect();
            line.classList.add('is-drawn');
        }
        function go(i, focus) {
            i = (i + tabs.length) % tabs.length;
            if (focus) tabs[i].focus();
            if (i === idx) return;
            idx = i;
            tabs.forEach(function (t, k) {
                var on = k === i;
                t.classList.toggle('is-active', on);
                t.setAttribute('aria-selected', on ? 'true' : 'false');
                t.tabIndex = on ? 0 : -1;
            });
            panels.forEach(function (p, k) {
                var on = k === i;
                p.hidden = !on;
                p.classList.toggle('is-active', on);
                p.classList.remove('is-entering');
                if (on && !REDUCED) { void p.offsetWidth; p.classList.add('is-entering'); }
            });
            tint(i);
            clearTimeout(swap);
            if (REDUCED) { word.textContent = tabs[i].textContent; return; }
            word.classList.add('is-out');
            swap = setTimeout(function () { word.textContent = tabs[i].textContent; word.classList.remove('is-out'); draw(); }, 220);
        }
        tabs.forEach(function (t, k) { t.addEventListener('click', function () { go(k); }); });
        $('.needs', root).addEventListener('keydown', function (e) {
            if (e.key === 'ArrowRight') { e.preventDefault(); go(idx + 1, true); }
            else if (e.key === 'ArrowLeft') { e.preventDefault(); go(idx - 1, true); }
        });
        tint(0);
        if (REDUCED || !('IntersectionObserver' in w)) { if (line) line.classList.add('is-drawn'); return; }
        new IntersectionObserver(function (es, o) {
            if (es[0].isIntersecting) { o.disconnect(); setTimeout(draw, 450); }
        }, { threshold: 0.6 }).observe(slot);
    });

    /* =====================================================================
       18. LEAD RELAY (Thulir) — one sample lead travels from desk to desk:
       the card hops to whoever holds it, its status is stamped, a note is
       pinned on, and the lead's history writes itself underneath
       ===================================================================== */
    $$('[data-relay]').forEach(function (root) {
        var steps = $$('.relay-step', root);
        var panes = $$('.relay-pane', root);
        var desks = $$('.relay-desk', root);
        var lines = $$('.relay-log li', root);
        var card = $('.relay-card', root);
        var stamp = $('.relay-stamp', root);
        var note = $('.relay-note', root);
        var toggle = $('.relay-toggle', root);
        if (!steps.length || steps.length !== panes.length || !card) return;
        var DWELL = 6500;
        var cur = -1;
        var timer = 0;
        var inView = false;
        var hover = false;
        var auto = !REDUCED;
        root.style.setProperty('--dwell', DWELL / 1000 + 's');

        function renew(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
        function deskOf(i) { return +steps[i].getAttribute('data-desk'); }
        function show(i) {
            var from = cur;
            cur = i;
            steps.forEach(function (b, k) {
                var on = k === i;
                b.classList.toggle('is-active', on);
                b.classList.toggle('is-done', k < i);
                b.setAttribute('aria-selected', on ? 'true' : 'false');
                b.tabIndex = on ? 0 : -1;
            });
            panes.forEach(function (p, k) { p.classList.toggle('is-active', k === i); });
            var desk = deskOf(i);
            desks.forEach(function (dk, k) { dk.classList.toggle('is-at', k === desk); });
            root.style.setProperty('--at', desk);
            stamp.textContent = steps[i].getAttribute('data-stamp');
            note.textContent = steps[i].getAttribute('data-note');
            lines.forEach(function (li) {
                var k = +li.getAttribute('data-step');
                li.classList.toggle('is-on', k <= i);
                li.classList.toggle('is-new', k === i);
            });
            if (REDUCED || from < 0) return;
            if (deskOf(from) !== desk) renew(card, 'is-hop');
            renew(stamp, 'is-new');
            renew(note, 'is-new');
        }
        function running() { return auto && inView && !hover && !d.hidden; }
        function schedule() {
            clearTimeout(timer);
            root.classList.remove('is-auto');
            if (!running()) return;
            void root.offsetWidth;
            root.classList.add('is-auto');
            // the last step stays a little longer before the journey starts again
            timer = setTimeout(function () { show((cur + 1) % steps.length); schedule(); }, cur === steps.length - 1 ? DWELL + 2600 : DWELL);
        }
        function stopAuto() {
            auto = false;
            root.classList.add('is-stopped');
            if (toggle) { toggle.setAttribute('aria-label', 'Play the journey'); toggle.title = 'Play'; }
            schedule();
        }
        steps.forEach(function (b, k) {
            b.addEventListener('click', function () { show(k); stopAuto(); });
        });
        $('.relay-steps', root).addEventListener('keydown', function (e) {
            var k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
            if (!k) return;
            e.preventDefault();
            var i = (cur + k + steps.length) % steps.length;
            show(i);
            steps[i].focus();
            stopAuto();
        });
        if (toggle) toggle.addEventListener('click', function () {
            if (auto) { stopAuto(); return; }
            auto = true;
            root.classList.remove('is-stopped');
            toggle.setAttribute('aria-label', 'Pause the journey');
            toggle.title = 'Pause';
            if (cur === steps.length - 1) show(0);
            schedule();
        });
        // reading pauses it: the pointer anywhere over the relay holds the current step
        root.addEventListener('mouseenter', function () { hover = true; schedule(); });
        root.addEventListener('mouseleave', function () { hover = false; schedule(); });
        show(0);
        if (REDUCED || !('IntersectionObserver' in w)) { root.classList.add('is-stopped'); return; }
        new IntersectionObserver(function (es) { inView = es[0].isIntersecting; schedule(); }, { threshold: 0.35 }).observe(root);
        d.addEventListener('visibilitychange', schedule);
    });

    /* =====================================================================
       19. THE DESIGNER'S LOUPE (homepage hero) — rest the pointer on the
       headline and a magnifying glass shows the sketch underneath: pencil
       outlines on graph paper, guide lines in red pencil, the underline's
       curve with its handles, and a handwritten note with the real values
       ===================================================================== */
    $$('[data-blueprint]').forEach(function (src) {
        var hero = src.closest('.hero');
        var h1 = $('h1', src);
        var hint = $('.bp-hint', src);
        if (!hero || !h1 || !FINE) return;
        var NS = 'http://www.w3.org/2000/svg';
        var Z = 1.16;
        function make(tag, cls, parent) {
            var el = d.createElement(tag);
            el.className = cls;
            if (parent) parent.appendChild(el);
            return el;
        }
        // a copy of the hero text, drawn as a pencil sketch under the glass
        function sketch(extra) {
            var c = src.cloneNode(true);
            c.removeAttribute('data-blueprint');
            c.className = src.className + ' bp-in' + (extra ? ' ' + extra : '');
            $$('[data-reveal], [data-inview], [data-split]', c).forEach(function (el) {
                el.removeAttribute('data-reveal');
                el.removeAttribute('data-inview');
                el.removeAttribute('data-split');
            });
            $$('a, button', c).forEach(function (el) { el.setAttribute('tabindex', '-1'); });
            var h = $('.bp-hint', c);
            if (h) h.parentNode.removeChild(h);
            // the copy's headline becomes a plain block, so the page keeps a single h1
            var t = $('h1', c);
            if (t) {
                var block = d.createElement('div');
                block.className = t.className + ' bp-h1';
                block.innerHTML = t.innerHTML;
                t.parentNode.replaceChild(block, t);
            }
            return c;
        }
        var layer = make('div', 'bp');
        layer.setAttribute('aria-hidden', 'true');
        var zoom = make('div', 'bp-zoom', layer);
        make('div', 'bp-paper', zoom);
        var ghost = sketch('bp-in--ghost');
        var copy = sketch('');
        zoom.appendChild(ghost);
        zoom.appendChild(copy);
        var guides = d.createElementNS(NS, 'svg');
        guides.setAttribute('class', 'bp-guides');
        zoom.appendChild(guides);
        var notes = make('div', 'bp-notes', layer);
        var loupe = make('div', 'loupe');
        loupe.setAttribute('aria-hidden', 'true');
        make('i', 'loupe-handle', loupe);
        var note = make('div', 'loupe-note');
        note.setAttribute('aria-hidden', 'true');
        hero.appendChild(layer);
        hero.appendChild(loupe);
        hero.appendChild(note);

        function draw(name, attrs) {
            var el = d.createElementNS(NS, name);
            Object.keys(attrs).forEach(function (k) { el.setAttribute(k, attrs[k]); });
            guides.appendChild(el);
        }
        // the cubic segments of a path written with M, C and c commands
        function curves(path) {
            var t = path.match(/[MmCc]|-?(?:\d+\.?\d*|\.\d+)/g) || [];
            var out = [];
            var at = [0, 0];
            var cmd = '';
            var i = 0;
            function n() { return parseFloat(t[i++]); }
            while (i < t.length) {
                if (/[MmCc]/.test(t[i])) cmd = t[i++];
                if (cmd === 'M' || cmd === 'm') {
                    var mx = n(), my = n();
                    at = cmd === 'm' ? [at[0] + mx, at[1] + my] : [mx, my];
                } else if (cmd === 'C' || cmd === 'c') {
                    var o = cmd === 'c' ? at : [0, 0];
                    var c1 = [o[0] + n(), o[1] + n()];
                    var c2 = [o[0] + n(), o[1] + n()];
                    var end = [o[0] + n(), o[1] + n()];
                    out.push([at, c1, c2, end]);
                    at = end;
                } else {
                    i++;
                }
            }
            return out;
        }

        var R = 110;
        var lines = [];   // per headline line: its guides, as [y, label element]
        function place() {
            // measure the sketch at true size; the magnification goes back on at the end
            zoom.style.transform = 'none';
            var hr = hero.getBoundingClientRect();
            var r = src.getBoundingClientRect();
            [ghost, copy].forEach(function (c) {
                c.style.left = (r.left - hr.left) + 'px';
                c.style.top = (r.top - hr.top) + 'px';
                c.style.width = r.width + 'px';
            });
            guides.setAttribute('width', hr.width);
            guides.setAttribute('height', hr.height);
            guides.setAttribute('viewBox', '0 0 ' + hr.width + ' ' + hr.height);
            while (guides.firstChild) guides.removeChild(guides.firstChild);
            notes.textContent = '';
            lines = [];
            var cs = getComputedStyle(h1);
            var fs = parseFloat(cs.fontSize);
            R = clamp(fs * 1.35, 92, 124);
            loupe.style.setProperty('--r', R + 'px');
            var ctx = d.createElement('canvas').getContext('2d');
            ctx.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
            var cap = ctx.measureText('H').actualBoundingBoxAscent || fs * 0.71;
            var xh = ctx.measureText('x').actualBoundingBoxAscent || fs * 0.53;
            // baseline, x-height and cap height for each line, across the whole sheet
            $$('.ln > span', copy).forEach(function (sp) {
                var probe = d.createElement('i');
                probe.className = 'bp-probe';
                sp.appendChild(probe);
                var base = probe.getBoundingClientRect().top - hr.top;
                sp.removeChild(probe);
                var marks = [];
                [[base - cap, 'cap height', 'g'], [base - xh, 'x-height', 'g'], [base, 'baseline', 'g g--base']].forEach(function (g) {
                    draw('line', { x1: 24, y1: g[0], x2: hr.width - 24, y2: g[0], 'class': g[2] });
                    var label = make('span', '', notes);
                    label.textContent = g[1];
                    marks.push([g[0], label]);
                });
                lines.push({ top: base - cap, base: base, marks: marks });
            });
            // the underline as the curve it is, with its handles
            var u = $('.mark-u', copy);
            var p = u && $('path', u);
            if (p && u.getScreenCTM && w.DOMPoint) {
                var m = u.getScreenCTM();
                var pt = function (q) { var o = new DOMPoint(q[0], q[1]).matrixTransform(m); return [o.x - hr.left, o.y - hr.top]; };
                curves(p.getAttribute('d')).forEach(function (s) {
                    var a = pt(s[0]), c1 = pt(s[1]), c2 = pt(s[2]), e = pt(s[3]);
                    draw('line', { x1: a[0], y1: a[1], x2: c1[0], y2: c1[1], 'class': 'hd' });
                    draw('line', { x1: e[0], y1: e[1], x2: c2[0], y2: c2[1], 'class': 'hd' });
                    draw('circle', { cx: c1[0], cy: c1[1], r: 3, 'class': 'cp' });
                    draw('circle', { cx: c2[0], cy: c2[1], r: 3, 'class': 'cp' });
                    [a, e].forEach(function (q) { draw('rect', { x: q[0] - 3.5, y: q[1] - 3.5, width: 7, height: 7, 'class': 'an' }); });
                });
            }
            zoom.style.transform = '';
        }

        // the note: what the glass is over, in plain words, with values read from the page
        var WEIGHT = { 100: 'Thin', 200: 'ExtraLight', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'Semibold', 700: 'Bold', 800: 'ExtraBold', 900: 'Black' };
        function hex(rgb) {
            var n = rgb.match(/\d+(\.\d+)?/g);
            if (!n || n.length < 3) return '';
            return '#' + n.slice(0, 3).map(function (v) { return ('0' + Math.round(+v).toString(16)).slice(-2); }).join('').toUpperCase();
        }
        function typeNote() {
            var cs = getComputedStyle(h1);
            var fs = parseFloat(cs.fontSize);
            var ls = parseFloat(cs.letterSpacing) || 0;
            var fam = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim();
            return fam + ' ' + (WEIGHT[cs.fontWeight] || cs.fontWeight) + ', ' + Math.round(fs) + 'px' +
                (ls < 0 ? ', letters pulled in ' + Math.abs(ls / fs * 100).toFixed(1) + '%' : '');
        }
        var lastEl = null;
        function describe(x, y) {
            var el = d.elementFromPoint(x, y);
            if (!el || el === lastEl) return;
            lastEl = el;
            var text = typeNote();
            if (el.closest('.mark')) {
                text = 'the underline is one pen-style stroke: two curves, four handles';
            } else if (el.closest('.grad-text')) {
                var gs = getComputedStyle(el.closest('.grad-text'));
                var cols = (gs.backgroundImage.match(/rgba?\([^)]+\)/g) || []).map(hex).filter(Boolean);
                text = cols.length > 1 ? 'same type, in a blue gradient, ' + cols[0] + ' to ' + cols[cols.length - 1]
                                       : 'same type, in our blue ' + hex(gs.color);
            }
            note.textContent = text;
        }

        // x, y: where the glass is; a: how far it has appeared; tilt: the hand's sway
        var st = { x: 0, y: 0, tx: 0, ty: 0, a: 0, ta: 0, tilt: 0 };
        var raf = 0, wait = 0, seen = false;
        function inZone() {
            var r = h1.getBoundingClientRect();
            return st.tx > r.left - 30 && st.tx < r.right + 30 && st.ty > r.top - 24 && st.ty < r.bottom + 24;
        }
        function tick() {
            var k = REDUCED ? 1 : 0.24;
            var vx = st.tx - st.x;
            st.x += vx * k;
            st.y += (st.ty - st.y) * k;
            st.a += (st.ta - st.a) * (REDUCED ? 1 : 0.2);
            if (Math.abs(st.ta - st.a) < 0.01) st.a = st.ta;
            st.tilt += ((REDUCED ? 0 : clamp(vx * 0.12, -8, 8)) - st.tilt) * 0.15;
            if (Math.abs(st.tilt) < 0.02) st.tilt = 0;
            var hr = hero.getBoundingClientRect();
            var lx = st.x - hr.left;
            var ly = st.y - hr.top;
            var s = 0.8 + 0.2 * st.a;
            var r = st.a > 0.01 ? R * s : 0;
            layer.style.clipPath = 'circle(' + r.toFixed(1) + 'px at ' + lx.toFixed(1) + 'px ' + ly.toFixed(1) + 'px)';
            zoom.style.transformOrigin = lx.toFixed(1) + 'px ' + ly.toFixed(1) + 'px';
            loupe.style.opacity = st.a.toFixed(3);
            loupe.style.transform = 'translate3d(' + lx.toFixed(1) + 'px,' + ly.toFixed(1) + 'px,0) rotate(' + st.tilt.toFixed(2) + 'deg) scale(' + s.toFixed(3) + ')';
            // label only the line under the glass, each label just inside the rim
            var near = null, best = 1e9;
            lines.forEach(function (ln) {
                var dist = ly < ln.top ? ln.top - ly : ly > ln.base ? ly - ln.base : 0;
                if (dist < best) { best = dist; near = ln; }
            });
            lines.forEach(function (ln) {
                ln.marks.forEach(function (mk, i) {
                    var ys = ly + (mk[0] - ly) * Z;
                    var dy = ys - ly;
                    var on = ln === near && st.a > 0.6 && st.ta > 0 && Math.abs(dy) < r - 18;
                    mk[1].classList.toggle('is-on', on);
                    if (on) {
                        // cap height and baseline on the left; x-height, which sits close to cap height, on the right
                        var half = Math.sqrt(r * r - dy * dy);
                        if (i === 1 && !mk[2]) mk[2] = mk[1].offsetWidth;
                        var xs = i === 1 ? lx + half - 12 - (mk[2] || 60) : lx - half + 12;
                        mk[1].style.transform = 'translate3d(' + xs.toFixed(1) + 'px,' + (ys - 19).toFixed(1) + 'px,0)';
                    }
                });
            });
            if (st.a > 0.3) describe(st.x, st.y);
            var nw = note.offsetWidth || 190;
            var nx = lx + R * 0.72;
            if (nx + nw > hr.width - 12) nx = lx - R * 0.72 - nw;
            note.style.transform = 'translate3d(' + nx.toFixed(1) + 'px,' + (ly - R - note.offsetHeight + 4).toFixed(1) + 'px,0) rotate(-3deg)';
            note.classList.toggle('is-on', st.a > 0.6 && st.ta > 0);
            var moving = Math.abs(st.tx - st.x) > 0.3 || Math.abs(st.ty - st.y) > 0.3 || st.a !== st.ta || st.tilt !== 0;
            raf = moving ? requestAnimationFrame(tick) : 0;
        }
        function wake() { if (!raf) raf = requestAnimationFrame(tick); }
        function show() {
            wait = 0;
            if (!inZone()) return;
            if (st.a < 0.05) { st.x = st.tx; st.y = st.ty; }
            st.ta = 1;
            if (!seen) {
                seen = true;
                if (hint) hint.classList.add('is-off');
            }
            wake();
        }
        // it waits a moment, so a pointer passing over the headline doesn't set it off
        function update() {
            if (inZone()) {
                if (!st.ta && !wait) wait = setTimeout(show, REDUCED ? 0 : 160);
            } else {
                clearTimeout(wait);
                wait = 0;
                st.ta = 0;
            }
            wake();
        }
        hero.addEventListener('pointermove', function (e) {
            if (e.pointerType && e.pointerType !== 'mouse') return;
            st.tx = e.clientX;
            st.ty = e.clientY;
            update();
        });
        hero.addEventListener('pointerleave', function () {
            clearTimeout(wait);
            wait = 0;
            st.ta = 0;
            wake();
        });
        w.addEventListener('scroll', function () { if (st.a > 0 || st.ta > 0) update(); }, { passive: true });
        var rt = 0;
        w.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(place, 160); });
        (d.fonts && d.fonts.ready ? d.fonts.ready : Promise.resolve()).then(place);
        // a handwritten nudge, once the headline has risen; it leaves when the glass is used
        if (hint) setTimeout(function () { if (!seen) hint.classList.add('is-on'); }, REDUCED ? 0 : 2600);
    });

    /* =====================================================================
       20. BEFORE & AFTER — drag the line between the spreadsheet a team
       outgrows and the same leads in Thulir
       ===================================================================== */
    $$('[data-ba]').forEach(function (root) {
        var knob = $('.ba-knob', root);
        if (!knob) return;
        var pos = 55, drag = false, touched = false, anim = 0;
        function set(p) {
            pos = clamp(p, 0, 100);
            root.style.setProperty('--pos', pos.toFixed(2) + '%');
            var v = Math.round(pos);
            knob.setAttribute('aria-valuenow', v);
            knob.setAttribute('aria-valuetext', v + '% spreadsheet, ' + (100 - v) + '% Thulir');
        }
        function at(e) {
            var r = root.getBoundingClientRect();
            return (e.clientX - r.left) / r.width * 100;
        }
        function stopHint() { touched = true; cancelAnimationFrame(anim); }
        root.addEventListener('pointerdown', function (e) {
            if (e.button) return;
            stopHint();
            drag = true;
            root.classList.add('is-dragging');
            try { root.setPointerCapture(e.pointerId); } catch (err) { /* not supported */ }
            // a mouse click jumps the line there; a finger only moves it once it drags sideways
            if (e.pointerType === 'mouse') {
                set(at(e));
                e.preventDefault();
                knob.focus({ preventScroll: true });
            }
        });
        root.addEventListener('pointermove', function (e) { if (drag) set(at(e)); });
        function end() { drag = false; root.classList.remove('is-dragging'); }
        root.addEventListener('pointerup', end);
        root.addEventListener('pointercancel', end);
        knob.addEventListener('keydown', function (e) {
            var k = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, PageDown: -20, PageUp: 20, Home: -100, End: 100 }[e.key];
            if (!k) return;
            e.preventDefault();
            stopHint();
            set(pos + k);
        });
        set(55);
        if (REDUCED || !('IntersectionObserver' in w)) return;
        // once, the first time it is seen: a small nudge that says "this moves"
        new IntersectionObserver(function (es, o) {
            if (!es[0].isIntersecting) return;
            o.disconnect();
            setTimeout(function () {
                if (touched) return;
                var keys = [[0, 55], [700, 70], [1500, 38], [2150, 55]];
                var t0 = performance.now();
                (function step(now) {
                    if (touched) return;
                    var t = now - t0;
                    var k = 1;
                    while (k < keys.length - 1 && t > keys[k][0]) k++;
                    var a = keys[k - 1], b = keys[k];
                    var p = clamp((t - a[0]) / (b[0] - a[0]), 0, 1);
                    var e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
                    set(a[1] + (b[1] - a[1]) * e);
                    if (t < keys[keys.length - 1][0]) anim = requestAnimationFrame(step);
                }(t0));
            }, 500);
        }, { threshold: 0.55 }).observe(root);
    });

    /* =====================================================================
       21. MAGNETIC BUTTONS — the main calls to action lean a little toward
       the pointer, then spring back when it leaves
       ===================================================================== */
    if (FINE && !REDUCED && HAS_TRANSLATE) {
        $$('.btn-lg, .hdr .btn-primary').forEach(function (b) {
            b.classList.add('is-magnetic');
            b.addEventListener('pointermove', function (e) {
                var r = b.getBoundingClientRect();
                var dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
                var dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
                b.classList.add('is-pulled');
                b.style.setProperty('--mx', (clamp(dx, -1, 1) * 6).toFixed(2) + 'px');
                b.style.setProperty('--my', (clamp(dy, -1, 1) * 4).toFixed(2) + 'px');
            });
            b.addEventListener('pointerleave', function () {
                b.classList.remove('is-pulled');
                b.style.setProperty('--mx', '0px');
                b.style.setProperty('--my', '0px');
            });
        });
    }

    /* =====================================================================
       22. THE RECEIPT RAIL (homepage) — each claim prints out as a receipt
       on a rail: it feeds out of its clip when it comes into view, sways when
       the pointer brushes past, and takes a rubber stamp when clicked
       ===================================================================== */
    $$('[data-rail]').forEach(function (root) {
        var tickets = $$('.ticket', root);
        var count = root.parentNode ? $('[data-rail-count]', root.parentNode) : null;
        if (!tickets.length) return;
        var now = new Date();
        var printedAt = now.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) + ', ' +
            now.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }).toUpperCase();
        var dateStamp = now.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase();
        // each paper is a little pendulum: a: angle in degrees, v: its speed
        var swing = tickets.map(function (t) { return { el: t, paper: $('.ticket-paper', t), a: 0, v: 0 }; });
        var raf = 0, last = 0;
        function step(t) {
            var dt = Math.min(0.033, (t - last) / 1000 || 0.016);
            last = t;
            var moving = false;
            swing.forEach(function (s) {
                s.v += (-70 * s.a - 5 * s.v) * dt;
                s.a = clamp(s.a + s.v * dt, -9, 9);
                if (Math.abs(s.a) < 0.03 && Math.abs(s.v) < 0.08) { s.a = 0; s.v = 0; } else { moving = true; }
                s.paper.style.transform = s.a ? 'rotate(' + s.a.toFixed(2) + 'deg)' : '';
            });
            raf = moving ? requestAnimationFrame(step) : 0;
        }
        function push(s, dv) {
            if (REDUCED) return;
            s.v += dv;
            if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); }
        }
        // a pointer brushing across the papers pushes their lower edge along with it
        if (FINE) {
            var px = null, pt = 0;
            root.addEventListener('pointermove', function (e) {
                var t = performance.now();
                if (px !== null && t - pt < 90) {
                    var vx = (e.clientX - px) / Math.max(8, t - pt);
                    swing.forEach(function (s) {
                        var r = s.paper.getBoundingClientRect();
                        if (e.clientY < r.top || e.clientY > r.bottom + 12) return;
                        var reach = r.width * 0.7;
                        var dx = Math.abs(e.clientX - (r.left + r.width / 2));
                        if (dx > reach) return;
                        // lower on the paper, more leverage
                        var lever = 0.35 + 0.65 * clamp((e.clientY - r.top) / r.height, 0, 1);
                        push(s, clamp(-vx * 16 * (1 - dx / reach) * lever, -26, 26));
                    });
                }
                px = e.clientX;
                pt = t;
            });
            root.addEventListener('pointerleave', function () { px = null; });
        }
        // stamping: once per receipt, by click, tap or the stamp button
        function tally() {
            if (!count) return;
            var n = swing.filter(function (s) { return s.el.classList.contains('is-stamped'); }).length;
            count.textContent = n === swing.length ? 'all ' + (n === 6 ? 'six' : n) + ' checked. we keep our receipts.'
                : n ? n + ' of ' + swing.length + ' checked' : FINE ? 'click a receipt to stamp it' : 'swipe through, and tap one to stamp it';
        }
        swing.forEach(function (s, i) {
            var btn = $('.tk-btn', s.el);
            var date = $('[data-stamp-date]', s.el);
            s.paper.addEventListener('click', function () {
                if (s.el.classList.contains('is-stamped')) return;
                if (date) date.textContent = dateStamp;
                s.el.classList.add('is-stamped');
                if (btn) { btn.setAttribute('aria-pressed', 'true'); btn.textContent = 'stamped'; }
                // the thud sets the paper swinging
                push(s, i % 2 ? 34 : -34);
                tally();
            });
        });
        tally();
        // printing: one after another, the first time the rail comes into view
        function print() {
            swing.forEach(function (s, i) {
                var when = $('[data-printed]', s.el);
                if (when) when.textContent = printedAt;
                setTimeout(function () {
                    s.el.classList.add('is-printed');
                    setTimeout(function () { push(s, i % 2 ? 16 : -16); }, 1180);
                }, REDUCED ? 0 : i * 190);
            });
        }
        if (REDUCED || !('IntersectionObserver' in w)) { print(); return; }
        new IntersectionObserver(function (es, o) {
            if (!es[0].isIntersecting) return;
            o.disconnect();
            print();
        }, { threshold: 0.12 }).observe(root);
    });

    /* =====================================================================
       23. SPOTLIGHT, FILTERS, CONTACT PREFILL, YEAR
       ===================================================================== */
    if (FINE && !REDUCED) {
        $$('[data-spotlight]').forEach(function (el) {
            el.addEventListener('pointermove', function (e) {
                var r = el.getBoundingClientRect();
                el.style.setProperty('--mx', (e.clientX - r.left).toFixed(0) + 'px');
                el.style.setProperty('--my', (e.clientY - r.top).toFixed(0) + 'px');
            });
        });
    }
    $$('[data-filters]').forEach(function (bar) {
        var grid = d.getElementById(bar.getAttribute('data-filters'));
        if (!grid) return;
        $$('button', bar).forEach(function (b) {
            b.addEventListener('click', function () {
                var f = b.getAttribute('data-filter');
                $$('button', bar).forEach(function (x) { x.classList.toggle('is-active', x === b); x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
                $$('[data-cat]', grid).forEach(function (c) { c.classList.toggle('is-hidden', f !== 'all' && c.getAttribute('data-cat').split(' ').indexOf(f) < 0); });
            });
        });
    });
    (function prefill() {
        var scope = d.getElementById('contact-scope');
        if (!scope) return;
        var topic = new URLSearchParams(location.search).get('topic');
        if (topic && !scope.value) scope.value = topic.slice(0, 120);
    }());
    $$('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });

    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    if (!location.hash) w.scrollTo(0, 0);
    measureAll();
}());
