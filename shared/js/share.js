/* The Share button: the share sheet of the device where there is one, and a copied address elsewhere.
   Nothing is sent anywhere by this script. The address it shares ends in ?utm_source=share, so visit counts can tell how many people came from a shared link. */
(function () {
  'use strict';
  function address() {
    var c = document.querySelector('link[rel="canonical"]');
    var u = new URL(c ? c.href : location.href.split('#')[0].split('?')[0]);
    u.searchParams.set('utm_source', 'share');
    return u.href;
  }
  function say(button, text) {
    var note = button.nextElementSibling;
    if (note && note.classList.contains('share-note')) note.textContent = text;
  }
  document.addEventListener('click', function (e) {
    var button = e.target.closest && e.target.closest('[data-share]');
    if (!button) return;
    var url = address(), title = button.getAttribute('data-share') || document.title;
    /* closing the share sheet is not an error */
    if (navigator.share) { navigator.share({ title: title, url: url }).catch(function () {}); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(function () { say(button, 'Link copied. Paste it anywhere.'); }, function () { say(button, url); });
    else say(button, url);
  });
})();
