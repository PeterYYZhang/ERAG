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
