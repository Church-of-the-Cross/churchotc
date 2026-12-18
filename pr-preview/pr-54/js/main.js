/* ============================================================
   CHURCH OF THE CROSS — Main JavaScript
   ============================================================ */

/* ----------------------------------------
   SCROLL-AWARE HEADER
   ---------------------------------------- */
(function () {
  var header = document.getElementById('site-header');
  if (!header) return;

  function onScroll() {
    if (window.scrollY > 24) {
      header.classList.add('scrolled');
    } else {
      header.classList.remove('scrolled');
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll(); // run on load in case page is already scrolled
}());

/* ----------------------------------------
   MOBILE MENU
   ---------------------------------------- */
(function () {
  var toggle = document.getElementById('mobile-menu-toggle');
  var nav    = document.getElementById('main-nav');
  if (!toggle || !nav) return;

  function openMenu() {
    nav.classList.add('open');
    toggle.classList.add('active');
    toggle.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
  }

  function closeMenu() {
    nav.classList.remove('open');
    toggle.classList.remove('active');
    toggle.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  }

  toggle.addEventListener('click', function () {
    nav.classList.contains('open') ? closeMenu() : openMenu();
  });

  // Close on ESC
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('open')) closeMenu();
  });

  // Close on outside tap
  document.addEventListener('click', function (e) {
    if (nav.classList.contains('open') &&
        !nav.contains(e.target) &&
        !toggle.contains(e.target)) {
      closeMenu();
    }
  });
}());

/* ----------------------------------------
   FORM HANDLING (client-side feedback only)
   Note: wire up a backend / form service (e.g. Formspree, Netlify Forms)
   by setting action="" on the <form> element.
   ---------------------------------------- */
document.querySelectorAll('form[data-form]').forEach(function (form) {
  form.addEventListener('submit', function (e) {
    e.preventDefault();

    var successEl  = form.querySelector('.form-success') ||
                     (form.nextElementSibling && form.nextElementSibling.classList.contains('form-success')
                       ? form.nextElementSibling
                       : null);
    var customMsg  = form.getAttribute('data-success');

    // Hide form, show success
    Array.from(form.elements).forEach(function (el) {
      if (el.tagName !== 'LABEL') el.disabled = true;
    });
    form.style.opacity = '0.4';
    form.style.pointerEvents = 'none';

    if (successEl) {
      if (customMsg) successEl.textContent = customMsg;
      successEl.style.display = 'block';
      successEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  });
});

/* ----------------------------------------
   FOOTER YEAR
   Shows the current year in Evergreen (Mountain time) and flips it at
   midnight on January 1, even for a page that is left open. The year typed
   in the HTML is only a fallback for browsers without JavaScript.
   ---------------------------------------- */
(function () {
  var els = document.querySelectorAll('[data-current-year]');
  if (!els.length) return;

  function churchYear() {
    try {
      return parseInt(new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Denver', year: 'numeric'
      }).format(new Date()), 10);
    } catch (e) {
      return new Date().getFullYear();
    }
  }

  function update() {
    var year = churchYear();
    for (var i = 0; i < els.length; i++) els[i].textContent = year;

    // Midnight on Jan 1 in Evergreen is 07:00 UTC (Mountain Standard Time).
    var nextNewYear = Date.UTC(year + 1, 0, 1, 7, 0, 0);
    var wait = nextNewYear - Date.now() + 1000;
    // setTimeout can only wait about 24 days, so only arm it when close.
    if (wait > 0 && wait < 2147483647) setTimeout(update, wait);
  }

  update();
}());

/* ----------------------------------------
   ACTIVE NAV LINK HIGHLIGHTING
   ---------------------------------------- */
(function () {
  var page = window.location.pathname.split('/').pop() || 'index.html';

  document.querySelectorAll('.nav-list .nav-link, .dropdown a').forEach(function (link) {
    var href = link.getAttribute('href');
    if (href && href === page) {
      var item = link.closest('.nav-item');
      if (item) item.classList.add('active');
    }
  });
}());
