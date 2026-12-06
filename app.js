/* Turntable and projection viewer. No framework, no CDN, works from the folder. */
(function () {
    'use strict';

    var PIXELS_PER_FRAME = 12;
    var FRAME_MS = 420;

    function pad(n) { return (n < 10 ? '0' : '') + n; }

    /* Turntables: one frame is fetched at a time, and the picture only changes
       when the next frame has arrived, so nothing queues behind anything. */
    Array.prototype.forEach.call(document.querySelectorAll('[data-turntable]'), function (panel) {
        var base = panel.getAttribute('data-turntable');
        var count = parseInt(panel.getAttribute('data-count'), 10) || 24;
        var img = panel.querySelector('.model-frame');
        if (!img || !count) return;

        var want = 0, shown = 0, pending = -1, ready = false, held = false, turned = false, paused = false;
        var startX = 0, startIndex = 0;

        function src(i) { return base + '-' + pad(i + 1) + '.jpg'; }

        var loader = new Image();
        loader.onload = function () {
            if (pending < 0) return;
            ready = true;
            shown = pending;
            img.src = src(shown);
        };
        loader.onerror = function () {
            if (ready) return;
            panel.classList.add('is-empty');
            img.style.visibility = 'hidden';
        };

        function go(i) {
            want = ((i % count) + count) % count;
            if (!ready && pending >= 0) return;
            if (ready && want === pending) return;
            pending = want;
            loader.src = src(pending);
        }

        /* frame 1 is already in the markup; take it as the first decoded frame */
        go(0);

        var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (!reduce) {
            window.setInterval(function () {
                if (!ready || turned || held || paused) return;
                if (shown !== want) return;
                go(want + 1);
            }, FRAME_MS);
        }

        if ('IntersectionObserver' in window) {
            new IntersectionObserver(function (entries) {
                paused = !entries[0].isIntersecting;
            }).observe(panel);
        }

        panel.addEventListener('pointerdown', function (event) {
            held = true;
            turned = true;
            startX = event.clientX;
            startIndex = want;
            if (panel.setPointerCapture) { try { panel.setPointerCapture(event.pointerId); } catch (e) {} }
        });
        panel.addEventListener('pointermove', function (event) {
            if (!held) return;
            var moved = Math.round((startX - event.clientX) / PIXELS_PER_FRAME);
            go(startIndex + moved);
        });
        panel.addEventListener('pointerup', function () { held = false; });
        panel.addEventListener('pointercancel', function () { held = false; });
        panel.addEventListener('pointerleave', function () { held = false; });
    });

    /* Projections: thumbnails, Previous and Next. */
    Array.prototype.forEach.call(document.querySelectorAll('[data-views]'), function (box) {
        var main = box.querySelector('.views-main img');
        var caption = box.querySelector('.views-caption');
        var counter = box.querySelector('.views-count');
        var thumbs = Array.prototype.slice.call(box.querySelectorAll('.views-thumbs button'));
        if (!main || !thumbs.length) return;
        var index = 0;

        function show(i) {
            index = ((i % thumbs.length) + thumbs.length) % thumbs.length;
            var b = thumbs[index];
            main.src = b.getAttribute('data-src');
            main.alt = b.getAttribute('data-alt');
            if (caption) caption.textContent = b.getAttribute('data-caption');
            if (counter) counter.textContent = b.getAttribute('data-label') + ' · ' + (index + 1) + ' of ' + thumbs.length;
            thumbs.forEach(function (t, j) { t.setAttribute('aria-pressed', j === index ? 'true' : 'false'); });
        }

        thumbs.forEach(function (t, i) { t.addEventListener('click', function () { show(i); }); });
        Array.prototype.forEach.call(box.querySelectorAll('.views-step'), function (step) {
            step.addEventListener('click', function () { show(index + parseInt(step.getAttribute('data-step'), 10)); });
        });
        show(0);
    });
})();
