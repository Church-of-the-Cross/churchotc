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
   FORM HANDLING
   Sends the Share Your Story, Events and Prayer Request forms to
   office@churchotc.com through Web3Forms (web3forms.com). The access key
   is in each form's hidden "access_key" field; it is safe to publish.
   With no key, or if a send fails, visitors get an "Email it instead"
   button with their answers filled in, so nothing they wrote is lost.
   The Christmas Eve form has its own script, js/christmas.js.
   ---------------------------------------- */
(function () {
  var OFFICE_EMAIL = 'office@churchotc.com';
  var ENDPOINT = 'https://api.web3forms.com/submit';
  // Sent to Web3Forms but left out of the "Email it instead" message
  var INTERNAL = { access_key: 1, subject: 1, from_name: 1 };
  var LABELS = { name: 'Name', email: 'Email' };
  // Some email apps ignore links much longer than this
  var MAX_LINK = 1900;

  document.querySelectorAll('form[data-form]').forEach(function (form) {
    var button = form.querySelector('button[type="submit"]');
    var successEl = form.querySelector('.form-success');
    var errorEl = addErrorBox(form);
    var fallbackLink = errorEl.querySelector('[data-email-fallback]');

    /* The browser checks the required fields before this runs */
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      errorEl.hidden = true;

      // A ticked hidden checkbox means a spam bot: pretend it worked
      if (form.elements.botcheck && form.elements.botcheck.checked) {
        showSuccess();
        return;
      }

      var data = {};
      new FormData(form).forEach(function (value, key) {
        value = String(value).trim();
        if (value && key !== 'botcheck') data[key] = value;
      });
      if (data.name) data.subject = (data.subject || 'Website form') + ': ' + data.name;

      if (!data.access_key) {
        showFallback(data, new Error('No Web3Forms access key in this form'));
        return;
      }

      button.disabled = true;
      button.textContent = 'Sending…';

      // A healthy send takes a second or two. If the email service is slow,
      // say so, and give up after 25 seconds so nobody waits on a frozen button.
      var controller = window.AbortController ? new AbortController() : null;
      var slowTimer = setTimeout(function () { button.textContent = 'Still sending…'; }, 6000);
      var giveUpTimer = controller ? setTimeout(function () { controller.abort(); }, 25000) : null;
      function stopTimers() {
        clearTimeout(slowTimer);
        clearTimeout(giveUpTimer);
      }

      fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(data),
        signal: controller ? controller.signal : undefined
      })
        .then(function (res) {
          return res.json().then(function (body) {
            if (!res.ok || !body || String(body.success) !== 'true') {
              var msg = body && ((body.body && body.body.message) || body.message || body.error);
              throw new Error(msg || 'HTTP ' + res.status);
            }
          });
        })
        .then(function () {
          stopTimers();
          showSuccess();
        })
        .catch(function (err) {
          stopTimers();
          showFallback(data, err);
        });
    });

    function showSuccess() {
      Array.from(form.elements).forEach(function (el) { el.disabled = true; });
      form.classList.add('is-sent');
      button.textContent = 'Sent';
      if (successEl) {
        successEl.style.display = 'block';
        successEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }

    // Offer the same answers as a ready-to-send email
    function showFallback(data, err) {
      if (window.console) console.error('Form not sent:', err);
      button.disabled = false;
      button.textContent = 'Try again';
      fallbackLink.href = mailtoFor(data);
      errorEl.hidden = false;
      errorEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  });

  function addErrorBox(form) {
    var box = document.createElement('div');
    box.className = 'form-error';
    box.setAttribute('role', 'alert');
    box.hidden = true;
    box.innerHTML =
      '<p>That didn\'t go through, but nothing you typed is lost. Try again, email it to the ' +
      'church office instead, or call <a href="tel:3036744130">303-674-4130</a>.</p>' +
      '<a class="btn btn-primary" data-email-fallback href="mailto:' + OFFICE_EMAIL + '">Email it instead</a>';
    form.appendChild(box);
    return box;
  }

  function mailtoFor(data) {
    var start = 'mailto:' + OFFICE_EMAIL +
      '?subject=' + encodeURIComponent(data.subject || 'Website form') + '&body=';
    var text = Object.keys(data).filter(function (key) {
      return !INTERNAL[key];
    }).map(function (key) {
      return (LABELS[key] || key) + ': ' + data[key];
    }).join('\n');

    var link = start + encodeURIComponent(text);
    if (link.length <= MAX_LINK) return link;

    // Too long for an email link: keep what fits and say where the rest is
    var note = '…\n\n(This was too long to copy in full. Please paste the rest from the web page.)';
    var chars = Array.from(text.slice(0, MAX_LINK));
    while (chars.length && (start + encodeURIComponent(chars.join('') + note)).length > MAX_LINK) {
      chars.length = Math.max(0, chars.length - 25);
    }
    return start + encodeURIComponent(chars.join('') + note);
  }
}());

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
