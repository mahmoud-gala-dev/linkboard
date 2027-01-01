/* Linkboard — rendering, menus, dialogs, toasts */
(function () {
  const $ = function (s, r) { return (r || document).querySelector(s); };
  const $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* Arabic-normalized text: harakat, tatweel, hamza forms, alef maqsura, ta marbuta */
  function norm(s) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
      .replace(/\u0649/g, '\u064A')
      .replace(/\u0624/g, '\u0648')
      .replace(/\u0626/g, '\u064A')
      .replace(/\u0629/g, '\u0647')
      .replace(/[أإآ]/g, 'ا')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function hostOf(url) {
    try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return ''; }
  }
  function normalizeUrl(u) {
    return String(u || '').trim().toLowerCase()
      .replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/+$/, '').replace(/#.*$/, '');
  }
  function faviconUrl(url) {
    const h = hostOf(url);
    return h ? 'https://www.google.com/s2/favicons?domain=' + encodeURIComponent(h) + '&sz=64' : '';
  }

  const settings = {
    get theme() { return localStorage.getItem('lb-theme') || 'dark'; },
    set theme(v) { localStorage.setItem('lb-theme', v); },
    get sidebar() { return localStorage.getItem('lb-sidebar') === '1'; },
    set sidebar(v) { localStorage.setItem('lb-sidebar', v ? '1' : '0'); }
  };

  let mobileOpen = false;
  function sidebarCollapsed() {
    if (window.innerWidth <= 860) return !mobileOpen;
    return settings.sidebar;
  }
  function toggleSidebar() {
    if (window.innerWidth <= 860) mobileOpen = !mobileOpen;
    else settings.sidebar = !settings.sidebar;
    renderSidebar();
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', settings.theme);
    const b = $('#theme-btn'); if (b) b.textContent = settings.theme === 'dark' ? '🌙' : '☀️';
  }

  function applyPageStyles() {
    const p = DB.currentPage();
    const cardScale = p && p.card_scale ? p.card_scale : 1;
    const fontScale = p && p.font_scale ? p.font_scale : 1;
    document.documentElement.style.setProperty('--card-scale', cardScale);
    document.documentElement.style.setProperty('--font-scale', fontScale);
    const cs = $('#card-scale'), fs = $('#font-scale');
    if (cs) cs.value = cardScale;
    if (fs) fs.value = fontScale;
    const bg = p && p.background ? p.background : {};
    document.body.classList.remove('has-bg');
    document.body.style.removeProperty('--page-bg');
    if (bg && bg.css) {
      document.body.style.setProperty('--page-bg', bg.css);
      document.body.classList.add('has-bg');
    }
  }

  /* ---------- toast ---------- */
  let toastTimer = null;
  function toast(msg, actionLabel, action) {
    const el = $('#toast');
    el.innerHTML = '<span>' + esc(msg) + '</span>' + (actionLabel ? '<button id="toast-act">' + esc(actionLabel) + '</button>' : '');
    el.classList.remove('hidden');
    if (actionLabel && action) {
      $('#toast-act').onclick = function () { el.classList.add('hidden'); action(); };
    }
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.add('hidden'); }, actionLabel ? 7000 : 3200);
  }

  /* ---------- context menu ---------- */
  function openMenu(x, y, items) {
    const m = $('#menu');
    m.innerHTML = items.map(function (it, i) {
      if (it.sep) return '<div class="sep"></div>';
      return '<button data-i="' + i + '" class="' + (it.danger ? 'danger' : '') + '">' + (it.icon ? '<span>' + it.icon + '</span>' : '') + '<span>' + esc(it.label) + '</span></button>';
    }).join('');
    m.classList.remove('hidden');
    const rect = m.getBoundingClientRect();
    m.style.left = Math.min(x, window.innerWidth - rect.width - 8) + 'px';
    m.style.top = Math.min(y, window.innerHeight - rect.height - 8) + 'px';
    m.onclick = function (e) {
      const b = e.target.closest('button[data-i]');
      if (!b) return;
      const it = items[Number(b.dataset.i)];
      closeMenu();
      if (it && it.action) it.action();
    };
  }
  function closeMenu() { $('#menu').classList.add('hidden'); }
  document.addEventListener('click', function (e) { if (!e.target.closest('#menu')) closeMenu(); });
  document.addEventListener('scroll', closeMenu, true);

  /* ---------- modal ---------- */
  let modalOnSubmit = null;
  function modal(opts) {
    const m = $('#modal'), card = $('#modal-card');
    card.innerHTML = '<h3>' + esc(opts.title || '') + '</h3>' +
      '<div id="modal-body">' + (opts.body || '') + '</div>' +
      '<div class="modal-actions">' +
      (opts.actions || []).map(function (a, i) {
        return '<button class="btn ' + (a.cls || '') + '" data-a="' + i + '">' + esc(a.label) + '</button>';
      }).join('') +
      (opts.noCancel ? '' : '<button class="btn ghost" data-a="cancel">إلغاء</button>') +
      '</div>';
    m.classList.remove('hidden');
    card.querySelectorAll('button[data-a]').forEach(function (b) {
      b.onclick = async function () {
        const idx = b.dataset.a;
        if (idx === 'cancel') return closeModal();
        const a = opts.actions[Number(idx)];
        if (!a) return;
        let keep;
        try {
          keep = a.action ? a.action(card) : undefined;
          if (keep && typeof keep.then === 'function') keep = await keep;
        } catch (e) {
          console.error(e);
          UI.toast('خطأ: ' + (e.message || e));
          return;
        }
        if (keep === false) return;
        closeModal();
      };
    });
    if (opts.onOpen) opts.onOpen(card);
    const first = card.querySelector('input,textarea,select');
    if (first) setTimeout(function () { first.focus(); }, 30);
  }
  function closeModal() { $('#modal').classList.add('hidden'); $('#modal-card').innerHTML = ''; }
  $('#modal').addEventListener('mousedown', function (e) { if (e.target.id === 'modal') closeModal(); });

  /* ---------- link filtering ---------- */
  function matchLink(link) {
    const S = DB.S;
    if (S.tag) {
      const tags = DB.tagsOfLink(link.id);
      if (!tags.some(function (t) { return t.id === S.tag || t.name === S.tag; })) return false;
    }
    if (!S.search) return true;
    const q = norm(S.search);
    if (!q) return true;
    const tags = DB.tagsOfLink(link.id).map(function (t) { return t.name; }).join(' ');
    const hay = norm([link.title, link.url, link.description, tags].join(' '));
    return q.split(' ').every(function (part) { return hay.indexOf(part) >= 0; });
  }

  /* ---------- card ---------- */
  function iconHtml(link) {
    if (link.icon && /^https?:|^data:/.test(link.icon)) return '<img src="' + esc(link.icon) + '" alt="" onerror="this.style.display=\'none\'">';
    if (link.icon) return '<span>' + esc(link.icon) + '</span>';
    const fav = faviconUrl(link.url);
    const letter = esc((link.title || hostOf(link.url) || '?').trim().charAt(0));
    return '<img src="' + esc(fav) + '" alt="" onerror="this.parentNode.innerHTML=\'<span>' + letter + '</span>\'">';
  }

  function cardHtml(link) {
    const tags = DB.tagsOfLink(link.id);
    const status = link.check_status || 'unknown';
    return '<article class="card" draggable="true" data-id="' + link.id + '" title="' + esc(link.url) + '">' +
      '<div class="badges"><span class="dot ' + status + '" title="حالة الرابط"></span>' +
      (link.click_count ? '<span>' + link.click_count + '↗</span>' : '') + '</div>' +
      '<div class="fav">' + iconHtml(link) + '</div>' +
      '<div class="title">' + esc(link.title) + '</div>' +
      '<div class="host">' + esc(hostOf(link.url)) + '</div>' +
      (link.description ? '<div class="desc">' + esc(link.description) + '</div>' : '') +
      (tags.length ? '<div class="tags">' + tags.map(function (t) { return '<span class="tag">' + esc(t.name) + '</span>'; }).join('') + '</div>' : '') +
      '</article>';
  }

  function tableHtml(links) {
    return '<table class="lb-table"><thead><tr><th>العنوان</th><th>الرابط</th><th>الوسوم</th><th>كليكات</th><th>الحالة</th></tr></thead><tbody>' +
      links.map(function (l) {
        const tags = DB.tagsOfLink(l.id).map(function (t) { return t.name; }).join(', ');
        return '<tr data-id="' + l.id + '" draggable="true"><td>' + esc(l.title) + '</td><td class="url">' + esc(l.url) + '</td><td>' + esc(tags) + '</td><td>' + (l.click_count || 0) + '</td><td>' + (l.check_status || 'unknown') + '</td></tr>';
      }).join('') + '</tbody></table>';
  }

  /* ---------- sidebar ---------- */
  function renderSidebar() {
    const S = DB.S;
    const sel = $('#ws-select');
    sel.innerHTML = S.workspaces.map(function (w) {
      return '<option value="' + w.id + '"' + (w.id === S.wsId ? ' selected' : '') + '>' + esc((w.icon ? w.icon + ' ' : '') + w.name) + '</option>';
    }).join('');
    const nav = $('#pages-nav');
    nav.innerHTML = DB.pagesOf(S.wsId).map(function (p) {
      return '<div class="page-item' + (p.id === S.pageId && S.route === 'page' ? ' active' : '') + '" data-page="' + p.id + '">' +
        '<span>' + esc(p.icon || '📄') + '</span><span class="pi-name">' + esc(p.title) + '</span></div>';
    }).join('');
    const tc = DB.deletedLinks().length;
    const pill = $('#trash-count');
    pill.textContent = tc;
    pill.classList.toggle('hidden', !tc);
    $('#user-email').textContent = (S.user && S.user.email) || '';
    $$('.side-btn[data-route]').forEach(function (b) {
      b.classList.toggle('active', S.route === b.dataset.route);
    });
    $('#sidebar').classList.toggle('collapsed', sidebarCollapsed());
  }

  /* ---------- page head ---------- */
  function renderPageHead() {
    const p = DB.currentPage();
    const head = $('#page-head');
    if (!p || DB.S.route !== 'page') { head.innerHTML = ''; return; }
    const total = DB.linksOf(p.id).length;
    const share = DB.S.shares.find(function (s) { return s.page_id === p.id; });
    head.innerHTML = '<h2>' + esc((p.icon || '') + ' ' + p.title) + '</h2>' +
      '<span class="sub">' + total + ' رابط · عرض ' + viewName(p.view_mode) + (share ? ' · <b>مشتركة (' + (share.mode === 'public' ? 'عامة' : 'قراءة') + ')</b>' : '') + '</span>' +
      '<span class="spacer"></span>' +
      '<button class="btn" id="head-add">＋ رابط</button>' +
      '<button class="btn" id="head-group">＋ مجموعة</button>' +
      '<button class="btn" id="head-widget">＋ ودجة</button>';
    $('#head-add').onclick = function () { Features.linkDialog(); };
    $('#head-group').onclick = function () { Features.groupDialog(); };
    $('#head-widget').onclick = function () { Widgets.widgetDialog(); };
    $$('.view-btn').forEach(function (b) { b.classList.toggle('active', b.dataset.view === (p.view_mode || 'grid')); });
  }
  function viewName(v) {
    return { grid: 'شبكة', list: 'قائمة', table: 'جدول', icons: 'أيقونات' }[v] || 'شبكة';
  }

  /* ---------- content ---------- */
  function renderContent() {
    const S = DB.S;
    const box = $('#content');
    if (S.route === 'trash') { Features.renderTrash(box); return; }
    if (S.route === 'stats') { Features.renderStats(box); return; }
    const p = DB.currentPage();
    if (!p) {
      box.innerHTML = '<div class="empty"><h3>مفيش صفحة</h3><p>اعمل صفحة جديدة من القائمة.</p></div>';
      return;
    }
    const all = DB.linksOf(p.id).filter(matchLink);
    const groups = DB.groupsOf(p.id);
    const grouped = {};
    groups.forEach(function (g) { grouped[g.id] = []; });
    const loose = [];
    all.forEach(function (l) {
      const gl = S.groupLinks.find(function (x) { return x.link_id === l.id; });
      if (gl && grouped[gl.group_id]) grouped[gl.group_id].push(l); else loose.push(l);
    });

    if (!all.length && !S.search && !S.tag) {
      box.innerHTML = '<div class="empty"><h3>الصفحة فاضية</h3><p>أضف أول رابط، أو استورد بوكماركات من المتصفح.</p>' +
        '<button class="btn primary" id="empty-add">＋ أضف رابط</button> <button class="btn" id="empty-import">⬇️ استيراد HTML</button></div>';
      $('#empty-add').onclick = function () { Features.linkDialog(); };
      $('#empty-import').onclick = function () { Features.importDialog(); };
      return;
    }

    const view = p.view_mode || 'grid';
    if (view === 'table') {
      box.innerHTML = tableHtml(all);
      bindCards(box);
      return;
    }
    let html = '';
    groups.forEach(function (g) {
      const links = grouped[g.id] || [];
      html += '<section class="group" data-group="' + g.id + '">' +
        '<div class="group-head"><h3>' + esc((g.icon || '📁') + ' ' + g.name) + '</h3>' +
        '<span class="count">' + links.length + ' رابط</span><span class="spacer"></span>' +
        '<button class="btn ghost" data-openall="' + g.id + '">فتح الكل ↗</button></div>' +
        '<div class="lb-grid ' + view + '">' + (links.length ? links.map(cardHtml).join('') : '<div class="w-empty">اسحب روابط هنا أو أضف روابط للمجموعة.</div>') + '</div>' +
        '</section>';
    });
    if (loose.length || !groups.length) {
      html += '<div class="lb-grid ' + view + '">' + loose.map(cardHtml).join('') + '</div>';
    }
    box.innerHTML = html;
    bindCards(box);
    $$('[data-openall]', box).forEach(function (b) {
      b.onclick = function () { Features.openGroup(b.dataset.openall); };
    });
  }

  function bindCards(root) {
    $$('.card, tr[data-id]', root).forEach(function (el) {
      const id = el.dataset.id;
      const link = DB.byId('links', id);
      if (!link) return;
      el.onclick = function (e) {
        if (e.target.closest('button')) return;
        Features.openLink(link);
      };
      el.oncontextmenu = function (e) {
        e.preventDefault();
        Features.linkMenu(e.clientX, e.clientY, link);
      };
      el.ondragstart = function (e) {
        e.dataTransfer.setData('text/link', id);
        e.dataTransfer.effectAllowed = 'move';
        el.classList.add('dragging');
      };
      el.ondragend = function () { el.classList.remove('dragging'); };
    });
    $$('.group', root).forEach(function (g) {
      g.ondragover = function (e) { e.preventDefault(); g.classList.add('drag-over'); };
      g.ondragleave = function () { g.classList.remove('drag-over'); };
      g.ondrop = async function (e) {
        e.preventDefault(); g.classList.remove('drag-over');
        const id = e.dataTransfer.getData('text/link');
        if (!id) return;
        await DB.setLinkGroup(id, g.dataset.group);
        toast('اتنقل للمجموعة');
      };
      g.oncontextmenu = function (e) {
        if (e.target.closest('.card')) return;
        e.preventDefault();
        Features.groupMenu(e.clientX, e.clientY, DB.byId('groups', g.dataset.group));
      };
    });
    $('#content').oncontextmenu = function (e) {
      if (e.target.closest('.card') || e.target.closest('.group')) return;
      e.preventDefault();
      Features.canvasMenu(e.clientX, e.clientY);
    };
  }

  function render() {
    const S = DB.S;
    if (!S.ready) return;
    applyPageStyles();
    renderSidebar();
    renderPageHead();
    Widgets.renderWidgets();
    renderContent();
    const hint = $('#search-hint');
    if (hint) hint.textContent = S.search ? '' : 'Ctrl+K';
  }

  window.UI = {
    $: $, $$: $$, esc: esc, norm: norm, hostOf: hostOf, normalizeUrl: normalizeUrl, faviconUrl: faviconUrl,
    settings: settings, applyTheme: applyTheme, toast: toast,
    openMenu: openMenu, closeMenu: closeMenu, modal: modal, closeModal: closeModal,
    toggleSidebar: toggleSidebar, render: render, renderContent: renderContent, renderSidebar: renderSidebar, renderPageHead: renderPageHead,
    matchLink: matchLink, viewName: viewName, cardHtml: cardHtml
  };
})();
