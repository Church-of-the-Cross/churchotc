/* ============================================================
   CHRISTMAS EVE PAGE (christmas.html)
   Sends the reply form to the church office email through
   FormSubmit (formsubmit.co), which needs no account. The very first
   submission sends an "Activate Form" email to the address below;
   someone with access to that inbox must click it once before
   replies start arriving.
   ============================================================ */
(function () {
  var OFFICE_EMAIL = 'office@churchotc.com';
  var ENDPOINT = 'https://formsubmit.co/ajax/' + OFFICE_EMAIL;
  // Service is 4:00 PM Mountain time on Thursday, December 24, 2026
  var SERVICE_OVER = Date.parse('2026-12-24T17:15:00-07:00');
  var GOOGLE_CAL = 'https://calendar.google.com/calendar/render?action=TEMPLATE' +
    '&text=' + encodeURIComponent('Christmas Eve Candlelight & Communion Service') +
    '&dates=20261224T230000Z/20261225T000000Z' +
    '&location=' + encodeURIComponent('Church of the Cross, 28253 Meadow Drive, Evergreen, CO 80439') +
    '&details=' + encodeURIComponent('https://www.churchotc.com/christmas');

  var form = document.getElementById('christmas-form');
  if (!form) return;

  var afterService = Date.now() > SERVICE_OVER;

  /* After Christmas Eve: switch to a general "visit us" page */
  if (afterService) {
    document.body.classList.add('is-after-service');
    document.querySelectorAll('[data-after-service]').forEach(function (el) { el.hidden = false; });
    document.querySelectorAll('[data-after-text]').forEach(function (el) {
      el.textContent = el.getAttribute('data-after-text');
    });
  }

  /* Android phones handle a Google Calendar link better than an .ics file */
  if (/Android/i.test(navigator.userAgent)) {
    document.querySelectorAll('[data-add-calendar]').forEach(function (a) {
      a.href = GOOGLE_CAL;
      a.target = '_blank';
      a.rel = 'noopener';
    });
  }

  /* Record how the visitor reached the page, so the church can see
     how many replies came from the ad's QR code */
  var src = new URLSearchParams(window.location.search).get('src');
  var foundBy = 'Typed the web address or followed a link';
  if (src === 'qr') foundBy = 'Scanned the QR code in the ad';
  else if (src === 'home') foundBy = 'Christmas Eve card on the home page';
  else if (src) foundBy = 'Link marked "' + src.slice(0, 40) + '"';
  else if (document.referrer.indexOf('churchotc.com') !== -1) foundBy = 'Another page on the church website';
  form.elements['Found this page by'].value = foundBy;

  /* Group size only matters for people who are coming */
  var group = form.querySelector('.xmas-group');
  form.querySelectorAll('input[name="Coming Christmas Eve"]').forEach(function (radio) {
    radio.addEventListener('change', function () {
      group.hidden = radio.value === 'Not this time';
      if (group.hidden) form.elements['Group size'].value = '';
    });
  });

  var button = form.querySelector('button[type="submit"]');
  var errorEl = form.querySelector('.xmas-error');
  var wrap = document.querySelector('.xmas-form-wrap');
  var thanks = document.querySelector('.xmas-thanks');

  /* The browser checks the required fields before this runs */
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    errorEl.hidden = true;

    var data = {};
    new FormData(form).forEach(function (value, key) {
      if (key === '_next') return;
      value = String(value).trim();
      if (!value) return;
      data[key] = data[key] ? data[key] + ', ' + value : value;
    });
    if (afterService) delete data['Coming Christmas Eve'];
    data._subject = (afterService ? 'Website visitor: ' : 'Christmas Eve reply: ') + data.name;

    var label = button.textContent;
    button.disabled = true;
    button.textContent = 'Sending…';

    // A healthy send takes a second or two. If the email service is slow,
    // say so, and give up after 25 seconds so nobody waits on a frozen button.
    var controller = window.AbortController ? new AbortController() : null;
    var slowTimer = setTimeout(function () { button.textContent = 'Still sending…'; }, 6000);
    var giveUpTimer = controller ? setTimeout(function () { controller.abort(); }, 25000) : null;

    fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(data),
      signal: controller ? controller.signal : undefined
    })
      .then(function (res) {
        return res.json().then(function (body) {
          if (!res.ok || String(body.success) !== 'true') {
            throw new Error(body && body.message ? body.message : 'HTTP ' + res.status);
          }
        });
      })
      .then(function () {
        clearTimeout(slowTimer);
        clearTimeout(giveUpTimer);
        showThanks(data);
      })
      .catch(function (err) {
        clearTimeout(slowTimer);
        clearTimeout(giveUpTimer);
        if (window.console) console.error('Christmas form not sent:', err);
        button.disabled = false;
        button.textContent = 'Try again';
        // Offer the same answers as a ready-to-send email, so no reply is lost
        fallbackLink.href = mailtoFor(data);
        errorEl.hidden = false;
        var fine = form.querySelector('.xmas-fine');
        if (fine) fine.hidden = true;
      });
  });

  var fallbackLink = errorEl.querySelector('[data-email-fallback]');
  var FIELD_LABELS = { name: 'Name', email: 'Email', phone: 'Phone' };

  function mailtoFor(data) {
    var lines = [];
    Object.keys(data).forEach(function (key) {
      if (key.charAt(0) === '_') return;
      lines.push((FIELD_LABELS[key] || key) + ': ' + data[key]);
    });
    return 'mailto:' + OFFICE_EMAIL +
      '?subject=' + encodeURIComponent(data._subject) +
      '&body=' + encodeURIComponent(lines.join('\n'));
  }

  function showThanks(data) {
    var first = (data.name || '').split(/\s+/)[0];
    thanks.querySelector('[data-first-name]').textContent = first ? ', ' + first : '';
    var coming = data['Coming Christmas Eve'];
    thanks.querySelector('[data-thanks-coming]').hidden =
      afterService || !(coming === "Yes, we'll be there" || coming === 'Hoping to');
    wrap.hidden = true;
    thanks.hidden = false;
    thanks.focus();
    document.getElementById('reply').scrollIntoView({ block: 'start' });
  }

  /* Visitors without JavaScript post the form normally and come back here */
  if (new URLSearchParams(window.location.search).get('sent') === '1') {
    wrap.hidden = true;
    thanks.hidden = false;
  }
}());
