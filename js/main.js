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
   Sends the Say Hello (home), Events and Prayer Request forms to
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
  // Contact details come first in the email, then the answers
  var FIRST = ['name', 'email', 'phone'];
  var LABELS = { name: 'Name', email: 'Email', phone: 'Phone' };
  // Some email apps ignore links much longer than this
  var MAX_LINK = 1900;

  // What each form does beyond sending. "prepare" tidies the answers before
  // they go out, and "thanks" returns the message shown afterwards.
  var EXTRAS = { hello: helloForm, events: eventsForm, prayer: prayerForm };

  document.querySelectorAll('form[data-form]').forEach(function (form) {
    var button = form.querySelector('button[type="submit"]');
    var card = form.parentNode;
    var thanksEl = card.querySelector('.ask-thanks');
    if (!thanksEl) return; // without this box the form still sends, the plain way
    var errorEl = addErrorBox(form);
    var fallbackLink = errorEl.querySelector('[data-email-fallback]');
    var extras = EXTRAS[form.getAttribute('data-form')](form);

    /* The browser checks the required fields before this runs */
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      errorEl.hidden = true;

      var answers = {};
      new FormData(form).forEach(function (value, key) {
        value = String(value).trim();
        if (!value || key === 'botcheck') return;
        answers[key] = answers[key] ? answers[key] + ', ' + value : value;
      });
      var data = {};
      FIRST.concat(Object.keys(answers)).forEach(function (key) {
        if (answers[key]) data[key] = answers[key];
      });
      if (data.name) data.subject += ': ' + data.name;
      extras.prepare(data);

      // A ticked hidden checkbox means a spam bot: pretend it worked
      if (form.elements.botcheck.checked) {
        showThanks(data);
        return;
      }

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
          showThanks(data);
        })
        .catch(function (err) {
          stopTimers();
          showFallback(data, err);
        });
    });

    function showThanks(data) {
      var first = (data.name || '').split(/\s+/)[0];
      thanksEl.querySelector('[data-first-name]').textContent = first ? ', ' + first : '';
      thanksEl.querySelector('[data-thanks-text]').textContent = extras.thanks(data);
      form.hidden = true;
      thanksEl.hidden = false;
      thanksEl.focus({ preventScroll: true });
      card.scrollIntoView({ block: 'nearest' });
    }

    // Offer the same answers as a ready-to-send email
    function showFallback(data, err) {
      if (window.console) console.error('Form not sent:', err);
      button.disabled = false;
      button.textContent = 'Try again';
      fallbackLink.href = mailtoFor(data);
      errorEl.hidden = false;
      errorEl.scrollIntoView({ block: 'nearest' });
    }
  });

  /* Say Hello: the prompt over the text box follows the topic */
  function helloForm(form) {
    var hint = form.querySelector('[data-prompt]');
    form.querySelectorAll('input[data-ask]').forEach(function (radio) {
      radio.addEventListener('change', function () { hint.textContent = radio.getAttribute('data-ask'); });
    });
    return {
      prepare: function (data) {
        if (data.About) data.subject += ' (' + data.About + ')';
        if (data.About === 'Prayer') data.subject = 'Confidential: ' + data.subject;
      },
      thanks: function (data) {
        return data.About === 'Prayer'
          ? 'We\'ll be praying for you, and the church office will get back to you.'
          : 'We have your message, and the church office will get back to you.';
      }
    };
  }

  /* Events: point out when the date doesn't match the hours table above */
  function eventsForm(form) {
    var date = form.elements.Date;
    var note = form.querySelector('.ask-day');
    var now = new Date();
    date.min = [now.getFullYear(), two(now.getMonth() + 1), two(now.getDate())].join('-');

    function two(n) { return (n < 10 ? '0' : '') + n; }
    function picked() {
      var p = /^(\d{4})-(\d\d)-(\d\d)$/.exec(date.value);
      return p ? new Date(+p[1], p[2] - 1, +p[3]) : null;
    }
    function checkDay() {
      var day = picked() ? picked().getDay() : -1; // 0 is Sunday
      var type = form.elements['Type of event'].value;
      var text = '';
      if (type === 'Meeting or small gathering') {
        if (day >= 1 && day <= 5) text = 'Weekday meetings are in the evening, after 6:00 PM.';
      } else if (type && type !== 'Something else' && day >= 1 && day <= 4) {
        text = 'We host events like this Friday through Sunday. If your date can move, send this and we\'ll find one that works.';
      }
      note.textContent = text;
      note.hidden = !text;
    }
    form.addEventListener('change', checkDay);

    return {
      prepare: function (data) {
        if (data['Type of event']) data.subject += ' (' + data['Type of event'] + ')';
        if (picked()) {
          data.Date = picked().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
        }
      },
      thanks: function () {
        return 'We have the details of your event. A member of our staff will be in touch about availability.';
      }
    };
  }

  /* Prayer: name and email are only needed if they want to hear back */
  function prayerForm(form) {
    var contact = form.elements['Please contact me'];
    var phone = form.querySelector('[data-if-contact]');
    function update() {
      phone.hidden = form.elements.phone.disabled = !contact.checked;
      form.elements.name.required = form.elements.email.required = contact.checked;
      form.querySelectorAll('[data-optional]').forEach(function (el) { el.hidden = contact.checked; });
    }
    contact.addEventListener('change', update);
    update();

    var WHO = { 'My family': 'your family', 'A friend': 'your friend', 'Our community': 'our community' };
    return {
      prepare: function (data) {
        if (data.Sharing !== 'OK to share with the congregation') data.subject = 'Confidential: ' + data.subject;
      },
      thanks: function (data) {
        return 'We\'ll be praying for ' + (WHO[data['Prayer is for']] || 'you') + '.' +
          (contact.checked ? ' Someone from the church will be in touch.' : '');
      }
    };
  }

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
   CHRISTMAS TAKE-DOWN
   Hides the Christmas bar and home page section at midnight starting
   December 26, 2026 in Evergreen, even on a page that is left open, and
   sends /christmas visitors to the home page. A scheduled job then deletes
   it all, this block included (.github/workflows/remove-christmas.yml).
   ---------------------------------------- */
(function () {
  var wait = Date.parse('2026-12-26T00:00:00-07:00') - Date.now();

  function hide() {
    document.querySelectorAll('.christmas-eve-banner, .christmas-eve-section').forEach(function (el) {
      el.parentNode.removeChild(el);
    });
  }

  if (wait > 0) {
    // setTimeout can only wait about 24 days
    if (wait < 2147483647) setTimeout(hide, wait);
    return;
  }
  hide();
  if (document.getElementById('christmas-form')) window.location.replace('./');
}());
/* END CHRISTMAS TAKE-DOWN */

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
