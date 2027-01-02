/* Linkboard — polish layer (v3.1)
   Keeps the page header to one primary action plus an overflow menu, so every
   module can keep adding its own button without cluttering the header. */
(function () {
  if (!window.LB3) return;

  var MORE_ID = 'lb-polish-more';

  function label(btn) {
    var t = (btn.textContent || '').trim();
    return t || btn.getAttribute('title') || btn.getAttribute('aria-label') || 'خيار';
  }

  function consolidate() {
    var bar = document.querySelector('.ph-actions');
    if (!bar) return;
    var buttons = Array.prototype.slice.call(bar.querySelectorAll('button'));
    if (!buttons.length) return;
    var keep = buttons.filter(function (b) { return b.classList.contains('primary'); });
    var rest = buttons.filter(function (b) { return b !== keep[0] && b.id !== MORE_ID; });
    if (keep.length === 0 && rest.length) { keep = [rest.shift()]; }
    if (rest.length < 2) {
      // nothing to fold: restore anything we hid earlier
      rest.forEach(function (b) { b.hidden = false; });
      var m0 = bar.querySelector('#' + MORE_ID);
      if (m0) m0.remove();
      return;
    }
    rest.forEach(function (b) { b.hidden = true; b.setAttribute('data-polish-hidden', '1'); });
    var more = bar.querySelector('#' + MORE_ID);
    if (!more) {
      more = document.createElement('button');
      more.className = 'btn ghost polish-more';
      more.id = MORE_ID;
      more.type = 'button';
      more.title = 'كل الإجراءات';
      more.setAttribute('aria-label', 'كل الإجراءات');
      more.innerHTML = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="6" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18" cy="12" r="1.4"/></svg>';
      bar.insertBefore(more, bar.firstChild);
      more.addEventListener('click', function (e) {
        e.stopPropagation();
        var items = Array.prototype.slice.call(bar.querySelectorAll('[data-polish-hidden]')).map(function (b) {
          return { label: label(b), action: function () { b.click(); } };
        });
        var r = more.getBoundingClientRect();
        window.UI.openMenu(r.left - 40, r.bottom + 6, items);
      });
    }
  }

  function tagsLabel() {
    var box = document.getElementById('side-tags');
    if (!box) return;
    box.setAttribute('aria-label', 'الوسوم');
  }

  function after() {
    consolidate();
    tagsLabel();
  }

  LB3.hook(function () { setTimeout(after, 0); });
  /* the first render can happen before this file loads, so run once on our own too */
  document.addEventListener('DOMContentLoaded', function () { setTimeout(after, 0); });
  [300, 1200].forEach(function (ms) { setTimeout(after, ms); });
})();
