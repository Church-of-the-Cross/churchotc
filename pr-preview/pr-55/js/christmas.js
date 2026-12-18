/* ============================================================
   CHRISTMAS EVE PAGE (christmas.html)
   Sends the reply form to office@churchotc.com through Web3Forms
   (web3forms.com, free up to 250 replies a month, no account).
   The access key lives in the form's hidden "access_key" field in
   christmas.html. Web3Forms emails that key to office@churchotc.com
   when someone requests it at web3forms.com; it is safe to publish.
   With no key, or if a send fails, visitors get an "Email my reply"
   button with their answers filled in, so no reply is lost.
   ============================================================ */
(function () {
  var OFFICE_EMAIL = 'office@churchotc.com';
  var ENDPOINT = 'https://api.web3forms.com/submit';
  // Sent to Web3Forms but not shown in the "Email my reply" message
  var INTERNAL = { access_key: 1, subject: 1, from_name: 1, redirect: 1, botcheck: 1 };
  // Contact details first in the email, then the answers
  var FIRST = ['name', 'email', 'phone'];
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

    // A ticked hidden checkbox means a spam bot: pretend it worked
    if (form.elements.botcheck && form.elements.botcheck.checked) {
      showThanks({});
      return;
    }

    var answers = {};
    new FormData(form).forEach(function (value, key) {
      if (key === 'redirect' || key === 'botcheck') return;
      value = String(value).trim();
      if (!value) return;
      answers[key] = answers[key] ? answers[key] + ', ' + value : value;
    });
    if (afterService) delete answers['Coming Christmas Eve'];
    answers.subject = (afterService ? 'Website visitor: ' : 'Christmas Eve reply: ') + answers.name;

    var data = {};
    FIRST.forEach(function (key) { if (answers[key]) data[key] = answers[key]; });
    Object.keys(answers).forEach(function (key) { if (!(key in data)) data[key] = answers[key]; });

    // No key yet: skip straight to the "Email my reply" option
    if (!data.access_key) {
      showFallback(data, new Error('No Web3Forms access key in christmas.html'));
      return;
    }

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
          if (!res.ok || !body || String(body.success) !== 'true') {
            var msg = body && ((body.body && body.body.message) || body.message || body.error);
            throw new Error(msg || 'HTTP ' + res.status);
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
        showFallback(data, err);
      });
  });

  // Offer the same answers as a ready-to-send email, so no reply is lost
  function showFallback(data, err) {
    if (window.console) console.error('Christmas form not sent:', err);
    button.disabled = false;
    button.textContent = 'Try again';
    fallbackLink.href = mailtoFor(data);
    errorEl.hidden = false;
    var fine = form.querySelector('.xmas-fine');
    if (fine) fine.hidden = true;
  }

  var fallbackLink = errorEl.querySelector('[data-email-fallback]');
  var FIELD_LABELS = { name: 'Name', email: 'Email', phone: 'Phone' };

  function mailtoFor(data) {
    var lines = [];
    Object.keys(data).forEach(function (key) {
      if (INTERNAL[key]) return;
      lines.push((FIELD_LABELS[key] || key) + ': ' + data[key]);
    });
    return 'mailto:' + OFFICE_EMAIL +
      '?subject=' + encodeURIComponent(data.subject || 'Christmas Eve reply') +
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
