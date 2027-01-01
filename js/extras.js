/* Linkboard v3 — the rest of the start.me inventory: bookmarklet, recent additions,
   open-all on a page, and optional preview images on cards. */
(function () {
  var SHOW_IMAGES = false;

  LB3.css(
    '.lb3-recent{display:flex;flex-direction:column;gap:8px}' +
    '.lb3-recent .rc{display:flex;align-items:center;gap:10px;border:1px solid var(--border);border-radius:10px;padding:9px 11px;background:var(--surface);cursor:pointer}' +
    '.lb3-recent .rc:hover{border-color:var(--accent)}' +
    '.lb3-recent .rc .tt{flex:1;min-width:0}.lb3-recent .rc .tt b{font-size:13px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.lb3-recent .rc .tt small{color:var(--muted);font-size:11px}' +
    '.card.lb3-img{background-size:cover;background-position:center top;position:relative}' +
    '.card.lb3-img::after{content:"";position:absolute;inset:0;border-radius:inherit;background:linear-gradient(180deg,rgba(8,12,16,.15),rgba(8,12,16,.82))}' +
    '.card.lb3-img>*{position:relative;z-index:1}' +
    '.card.lb3-img .title,.card.lb3-img .desc,.card.lb3-img .host{color:#fff}'
  );

  function bookmarklet() {
    var base = location.origin + location.pathname.replace(/index\.html$/, '');
    return "javascript:(function(){window.open('" + base + "?url='+encodeURIComponent(location.href)+'&title='+encodeURIComponent(document.title),'_blank')})();";
  }

  /* ---------- recent additions ---------- */
  function renderRecent() {
    var head = document.getElementById('page-head');
    var box = document.getElementById('content');
    var links = (DB.S.links || []).filter(function (l) { return !l.is_deleted; })
      .sort(function (a, b) { return new Date(b.created_at || 0) - new Date(a.created_at || 0); }).slice(0, 60);
    if (head) {
      head.innerHTML = '<div class="ph-icon">' + LB3.icon('clock') + '</div>' +
        '<div class="ph-text"><h1>' + LB3.esc(LB3.t('آخر ما أضفت')) + '</h1>' +
        '<div class="sub"><span>' + links.length + ' ' + LB3.esc(LB3.t('رابط')) + '</span></div></div>';
    }
    if (!box) return;
    if (!links.length) {
      box.innerHTML = '<div class="empty"><div class="empty-art">' + UI.emptyArt() + '</div><h3>' + LB3.esc(LB3.t('مفيش روابط لسه')) + '</h3></div>';
      return;
    }
    box.innerHTML = '<div class="lb3-recent">' + links.map(function (l) {
      var page = DB.byId('pages', l.page_id);
      var when = l.created_at ? new Date(l.created_at).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' }) : '';
      return '<div class="rc" data-id="' + l.id + '">' + LB3.icon('link', 'sm') +
        '<div class="tt"><b>' + LB3.esc(l.title || l.url) + '</b><small>' + LB3.esc((page && page.title) || '') + ' · ' + LB3.esc(LB3.host(l.url)) + '</small></div>' +
        '<small class="hint">' + LB3.esc(when) + '</small></div>';
    }).join('') + '</div>';
    box.querySelectorAll('.rc').forEach(function (el) {
      el.onclick = function () {
        var l = DB.byId('links', el.dataset.id);
        if (l) window.open(l.url, '_blank', 'noopener');
      };
      el.oncontextmenu = function (e) {
        e.preventDefault();
        var l = DB.byId('links', el.dataset.id);
        if (l) Features.linkMenu(e.clientX, e.clientY, l);
      };
    });
  }

  function paintSidebar() {
    var foot = document.querySelector('.side-foot');
    if (!foot || document.getElementById('lb3-recent-btn')) return;
    var b = LB3.el('<button class="side-btn" id="lb3-recent-btn">' + LB3.icon('clock') + '<span>' + LB3.esc(LB3.t('آخر ما أضفت')) + '</span></button>');
    var anchor = document.getElementById('lb3-shared-btn') || foot.querySelector('[data-route="discover"]');
    if (anchor && anchor.nextSibling) foot.insertBefore(b, anchor.nextSibling); else foot.insertBefore(b, foot.firstChild);
    b.onclick = function () {
      DB.S.route = 'recent';
      UI.render();
      if (window.UI) UI.closeDrawer();
    };
  }

  function paintHead() {
    var actions = document.querySelector('.ph-actions');
    if (!actions || DB.S.route !== 'page') return;
    if (actions.querySelector('#lb3-openall-btn')) return;
    var b = LB3.el('<button class="btn" id="lb3-openall-btn" title="' + LB3.esc(LB3.t('افتح كل روابط الصفحة')) + '">' + LB3.icon('external') + LB3.esc(LB3.t('افتح الكل')) + '</button>');
    actions.insertBefore(b, actions.firstChild);
    b.onclick = function () {
      var p = DB.currentPage();
      if (!p) return;
      var links = DB.linksOf(p.id).slice(0, 25);
      if (!links.length) { LB3.toast(LB3.t('الصفحة فاضية')); return; }
      if (!confirm(LB3.t('هفتح') + ' ' + links.length + ' ' + LB3.t('تاب — أكمل؟'))) return;
      links.forEach(function (l, i) { setTimeout(function () { window.open(l.url, '_blank', 'noopener'); }, i * 220); });
    };
  }

  function paintImages() {
    if (!SHOW_IMAGES || !window.LB3Snapshots) return;
    LB3.$$('#content .card[data-id]').forEach(function (card) {
      if (card.classList.contains('lb3-img')) return;
      var s = LB3Snapshots.get(card.dataset.id);
      if (s && s.image) {
        card.style.backgroundImage = 'url("' + String(s.image).replace(/"/g, '%22') + '")';
        card.classList.add('lb3-img');
      }
    });
  }

  LB3.register('extras', {
    init: function () {
      LB3.hook(function () {
        paintSidebar();
        if (DB.S.route === 'recent') { renderRecent(); return; }
        paintHead();
        paintImages();
      });
      LB3.addSection({
        id: 'extras', label: 'إضافات', icon: 'link',
        render: function (box) {
          box.innerHTML = '<div class="lb3-row"><div><b>' + LB3.esc(LB3.t('زر إضافة سريع')) + '</b>' +
            '<p class="hint">' + LB3.esc(LB3.t('اسحب الزر ده لشريط المفضلة: أي صفحة بتفتحها، دوس عليه يتضاف رابطها هنا.')) + '</p></div>' +
            '<a class="lb3-bm" href="' + LB3.esc(bookmarklet()) + '" onclick="return false" draggable="true">+ Linkboard</a></div>' +
            '<div class="lb3-row"><div><b>' + LB3.esc(LB3.t('صور معاينة على البطاقات')) + '</b>' +
            '<p class="hint">' + LB3.esc(LB3.t('يعرض صورة الصفحة المحفوظة كخلفية للكارت.')) + '</p></div>' +
            '<label class="lb3-seg"><input type="checkbox" id="lb3-imgs"' + (SHOW_IMAGES ? ' checked' : '') + '></label></div>';
          var cb = box.querySelector('#lb3-imgs');
          cb.onchange = function () {
            SHOW_IMAGES = cb.checked;
            try { localStorage.setItem('lb3-imgs', SHOW_IMAGES ? '1' : '0'); } catch (e) {}
            UI.render();
          };
        }
      });
      try { SHOW_IMAGES = localStorage.getItem('lb3-imgs') === '1'; } catch (e) {}
    }
  });
})();
