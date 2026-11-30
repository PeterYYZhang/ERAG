/* ERAG — interactions */
(function () {
  'use strict';

  // ---- Fade-in on scroll ----
  const revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('is-visible');
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }

  // ---- Hero stage: floor screen + slide to unlock ----
  const stage = document.getElementById('stage');
  if (stage) {
    const pin = stage.querySelector('.stage-pin');
    const unlock = stage.querySelector('.unlock');
    const knob = stage.querySelector('.unlock-knob');
    const toggle = stage.querySelector('.floor-toggle');
    const copy = stage.querySelector('.hero-copy');
    const projects = document.getElementById('projects');
    const set = (name, v) => stage.style.setProperty(name, v.toFixed(4));
    const clamp = (v) => Math.min(1, Math.max(0, v));

    // Scroll position is the single source of truth: it raises the floor and moves the knob.
    const pinTop = () => parseFloat(getComputedStyle(pin).top) || 0;
    const range = () => stage.offsetHeight - pin.offsetHeight;   // 0 when pinning is off
    const start = () => stage.getBoundingClientRect().top + window.scrollY - pinTop();
    let localKnob = null;                                        // knob position when pinning is off

    function render() {
      const r = range();
      const p = r > 8 ? clamp((window.scrollY - start()) / r) : 0;
      const k = localKnob !== null ? localKnob : p;
      set('--p', p);
      const e = 0.6 * p * (2 - p) + 0.4 * p * p * (3 - 2 * p);
      set('--e', e);
      // Until the stage fills the window its bottom is below the fold; keep the controls in view,
      // but never over the copy.
      const room = pin.offsetHeight - copy.offsetTop - copy.offsetHeight - 170;
      const below = pin.getBoundingClientRect().bottom - window.innerHeight;
      const lift = Math.max(0, Math.min(below, room));
      stage.style.setProperty('--lift', `${lift.toFixed(1)}px`);
      window.__stage = { e, copyEnd: copy.offsetTop + copy.offsetHeight };   // read by floor.js
      set('--k', k);
      stage.classList.toggle('is-raised', p > 0.32);
      stage.classList.toggle('is-unlocked', k > 0.97);
    }
    let queued = false;
    const queue = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; render(); });
    };
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    if (document.fonts) document.fonts.ready.then(queue);
    render();

    // Drag the knob. A plain click or Enter still follows the link to #projects.
    let drag = null;
    let dragged = false;
    knob.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const track = unlock.clientWidth - knob.offsetWidth - 12;
      const k0 = parseFloat(stage.style.getPropertyValue('--k')) || 0;
      drag = { x: e.clientX, k0, k: k0, track };
      dragged = false;
      knob.setPointerCapture(e.pointerId);
      unlock.classList.add('is-dragging');
    });
    knob.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      if (Math.abs(dx) > 4) dragged = true;
      if (!dragged) return;
      drag.k = clamp(drag.k0 + dx / drag.track);
      const r = range();
      if (r > 8) {
        window.scrollTo({ top: start() + drag.k * r, behavior: 'instant' });
      } else {
        localKnob = drag.k;
        queue();
      }
    });
    const release = () => {
      if (!drag) return;
      const { k } = drag;
      drag = null;
      unlock.classList.remove('is-dragging');
      if (!dragged) return;
      localKnob = null;
      if (k > 0.85) {
        projects.scrollIntoView();
      } else if (range() > 8) {
        window.scrollTo({ top: Math.min(window.scrollY, start()) });
      }
      queue();
    };
    knob.addEventListener('pointerup', release);
    knob.addEventListener('pointercancel', release);
    unlock.addEventListener('click', (e) => {
      if (dragged) e.preventDefault();
      dragged = false;
    });
    unlock.addEventListener('dragstart', (e) => e.preventDefault());

    // Pause button, and no animation work while the stage is off screen.
    toggle.hidden = false;
    toggle.addEventListener('click', () => {
      const paused = stage.classList.toggle('is-paused');
      toggle.setAttribute('aria-pressed', String(paused));
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => stage.classList.toggle('is-away', !e.isIntersecting)).observe(stage);
    }
  }

  // ---- Placeholder generator (used by <img onerror>) ----
  // Renders an in-page placeholder if the asset image is missing,
  // so the layout looks complete before screenshots are added.
  window.__placeholder = function (title, sub) {
    const div = document.createElement('div');
    div.className = 'placeholder';
    const t = document.createElement('div');
    t.className = 'placeholder-title';
    t.textContent = title;
    const s = document.createElement('div');
    s.className = 'placeholder-sub';
    s.textContent = sub;
    div.appendChild(t);
    div.appendChild(s);
    return div;
  };
})();
