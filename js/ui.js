/* Linkboard — rendering, menus, dialogs, toasts */
(function () {
  const $ = function (s, r) { return (r || document).querySelector(s); };
  const $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  const I = function (n, cls) { return window.ICON(n, cls); };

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
  /* ---------- favicons: google -> duckduckgo -> site /favicon.ico -> letter ---------- */
  const FAV_KEY = 'lb-fav-cache-v1';
  let FAV = {};
  try { FAV = JSON.parse(localStorage.getItem(FAV_KEY) || '{}') || {}; } catch (e) { FAV = {}; }
  let favTimer = null;
  function favSave() {
    clearTimeout(favTimer);
    favTimer = setTimeout(function () { try { localStorage.setItem(FAV_KEY, JSON.stringify(FAV)); } catch (e) {} }, 400);
  }
  function favCandidates(url) {
    const h = hostOf(url);
    if (!h) return [];
    return [
      'https://www.google.com/s2/favicons?domain=' + encodeURIComponent(h) + '&sz=64',
      'https://icons.duckduckgo.com/ip3/' + h + '.ico',
      'https://' + h + '/favicon.ico'
    ];
  }
  function faviconUrl(url) {
    const h = hostOf(url), c = favCandidates(url);
    if (h && FAV[h] && FAV[h] !== 'letter') return FAV[h];
    return c[0] || '';
  }
  window.__lbFav = {
    ok: function (img) { const h = img.dataset.h; if (h && img.src) { FAV[h] = img.src; favSave(); } },
    fail: function (img) {
      if (!img || !img.isConnected) return;
      const list = (img.dataset.fb || '').split('|').filter(Boolean);
      const i = (+img.dataset.fi || 0) + 1;
      if (i < list.length) { img.dataset.fi = i; img.src = list[i]; return; }
      const h = img.dataset.h;
      if (h) { FAV[h] = 'letter'; favSave(); }
      const box = img.parentNode;
      if (!box) return;
      box.textContent = img.dataset.letter || '?';
      box.classList.add('fav-letter');
    }
  };
  function favImg(url, letter) {
    const h = hostOf(url), cands = favCandidates(url);
    if (!h || !cands.length) return '<span class="fav-letter">' + esc(letter) + '</span>';
    if (FAV[h] === 'letter') return '<span class="fav-letter">' + esc(letter) + '</span>';
    const first = (FAV[h] && FAV[h] !== 'letter') ? FAV[h] : cands[0];
    const rest = cands.filter(function (c) { return c !== first; });
    return '<img src="' + esc(first) + '" alt="" loading="lazy" decoding="async" data-h="' + esc(h) + '" data-letter="' + esc(letter) + '" data-fi="0" data-fb="' + esc(rest.join('|')) + '" onload="__lbFav.ok(this)" onerror="__lbFav.fail(this)">';
  }

  const settings = {
    get theme() { return localStorage.getItem('lb-theme') || 'light'; },
    set theme(v) { localStorage.setItem('lb-theme', v); },
    get sidebar() { return localStorage.getItem('lb-sidebar') === '1'; },
    set sidebar(v) { localStorage.setItem('lb-sidebar', v ? '1' : '0'); }
  };

  function isMobile() { return window.innerWidth <= 900; }
  function sidebarCollapsed() {
    if (isMobile()) return !document.getElementById('shell').classList.contains('drawer-open');
    return settings.sidebar;
  }
  function toggleSidebar() {
    if (isMobile()) {
      const shell = $('#shell');
      shell.classList.toggle('drawer-open');
    } else {
      settings.sidebar = !settings.sidebar;
      renderSidebar();
    }
  }
  function closeDrawer() { if (isMobile()) $('#shell').classList.remove('drawer-open'); }

  function applyTheme() {
    const t = settings.theme;
    document.documentElement.setAttribute('data-theme', t);
    const b = $('#theme-btn');
    if (b) {
      b.innerHTML = I(t === 'dark' ? 'sun' : 'moon');
      b.title = t === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي';
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'dark' ? '#0A0E12' : '#F4F6F7');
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
    if (window.BGALLERY) { window.BGALLERY.apply(bg); }
    else {
      document.body.classList.remove('has-bg');
      document.body.style.removeProperty('--page-bg');
      if (bg && bg.css) { document.body.style.setProperty('--page-bg', bg.css); document.body.classList.add('has-bg'); }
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
    toastTimer = setTimeout(function () { el.classList.add('hidden'); }, actionLabel ? 7000 : 3000);
  }

  /* ---------- icons for menus (legacy emoji → svg) ---------- */
  function iconFor(it) {
    if (it.iconName) return I(it.iconName);
    const mapped = window.emojiToIcon ? window.emojiToIcon(it.icon) : null;
    if (mapped) return I(mapped);
    if (it.icon && /^[a-z-]+$/.test(it.icon)) return I(it.icon);
    return '';
  }

  /* ---------- context menu ---------- */
  function openMenu(x, y, items) {
    const m = $('#menu');
    m.innerHTML = items.map(function (it, i) {
      if (it.sep) return '<div class="sep"></div>';
      if (it.labelOnly) return '<div class="ctx-label">' + esc(it.labelOnly) + '</div>';
      const ic = iconFor(it);
      return '<button data-i="' + i + '" class="' + (it.danger ? 'danger' : '') + '">' + ic + '<span>' + esc(it.label) + '</span></button>';
    }).join('');
    m.classList.remove('hidden');
    const rect = m.getBoundingClientRect();
    m.style.left = Math.max(8, Math.min(x, window.innerWidth - rect.width - 8)) + 'px';
    m.style.top = Math.max(8, Math.min(y, window.innerHeight - rect.height - 8)) + 'px';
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
  function modal(opts) {
    const m = $('#modal'), card = $('#modal-card');
    card.innerHTML = '<h3>' + (opts.icon ? I(opts.icon) : '') + esc(opts.title || '') + '</h3>' +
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
    if (first) setTimeout(function () { first.focus(); }, 40);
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
    if (link.icon && window.ICONLIB) {
      const lib = window.ICONLIB.render(link.icon);
      if (lib) return lib;
    }
    if (link.icon && /^https?:|^data:/.test(link.icon)) return '<img src="' + esc(link.icon) + '" alt="" loading="lazy" decoding="async" onerror="this.remove()">';
    if (link.icon && window.emojiToIcon && window.emojiToIcon(link.icon)) return I(window.emojiToIcon(link.icon));
    if (link.icon) return '<span>' + esc(link.icon) + '</span>';
    const letter = (link.title || hostOf(link.url) || '?').trim().charAt(0);
    return favImg(link.url, letter);
  }

  function statusTitle(s) {
    return { ok: 'الرابط شغال', broken: 'الرابط مكسور', slow: 'مش متأكد من الرابط', unknown: 'لسه ما اتفحصش' }[s] || 'حالة الرابط';
  }

  function cardHtml(link) {
    const tags = DB.tagsOfLink(link.id);
    const status = link.check_status || 'unknown';
    const host = hostOf(link.url);
    return '<article class="card" draggable="true" data-id="' + link.id + '" tabindex="0" title="' + esc(link.title + ' — ' + link.url) + '">' +
      '<div class="card-top"><div class="fav">' + iconHtml(link) + '</div>' +
        '<div class="card-meta">' +
          (link.click_count ? '<span class="click-count">' + link.click_count + '↗</span>' : '') +
          '<span class="status ' + status + '" title="' + statusTitle(status) + '"></span>' +
          '<button class="card-more" data-more="' + link.id + '" title="خيارات" aria-label="خيارات">' + I('more') + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="card-body"><div class="title">' + esc(link.title) + '</div>' +
        (link.description ? '<div class="desc">' + esc(link.description) + '</div>' : '') +
      '</div>' +
      (tags.length ? '<div class="tags">' + tags.slice(0, 3).map(function (t) { return '<span class="tag">' + esc(t.name) + '</span>'; }).join('') + '</div>' : '') +
      '<div class="host">' + I('globe', 'sm') + esc(host) + '</div>' +
      '</article>';
  }

  function tableHtml(links) {
    return '<div class="lb-table-wrap"><table class="lb-table"><thead><tr><th>العنوان</th><th>الرابط</th><th>الوسوم</th><th>كليكات</th><th>الحالة</th></tr></thead><tbody>' +
      links.map(function (l) {
        const tags = DB.tagsOfLink(l.id).map(function (t) { return t.name; }).join('، ');
        const status = l.check_status || 'unknown';
        return '<tr data-id="' + l.id + '" draggable="true"><td><div class="t-title"><span class="t-fav">' + iconHtml(l) + '</span>' + esc(l.title) + '</div></td>' +
          '<td class="url">' + esc(l.url) + '</td><td>' + esc(tags) + '</td><td>' + (l.click_count || 0) + '</td>' +
          '<td><span class="status ' + status + '" style="display:inline-block"></span></td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  /* ---------- sidebar ---------- */
  function pageIconHtml(p) {
    if (p.icon && window.ICONLIB) { const lib = window.ICONLIB.render(p.icon); if (lib) return lib; }
    const mapped = window.emojiToIcon ? window.emojiToIcon(p.icon) : null;
    if (mapped) return I(mapped);
    return '<span style="font-size:14px;line-height:1">' + esc(p.icon || '📄') + '</span>';
  }

  function renderSidebar() {
    const S = DB.S;
    const ws = DB.byId('workspaces', S.wsId);
    if (ws) {
      $('#ws-name').textContent = ws.name || 'مساحتي';
      const av = $('#ws-avatar');
      const mapped = window.emojiToIcon ? window.emojiToIcon(ws.icon) : null;
      av.innerHTML = mapped ? I(mapped, 'sm') : esc((ws.name || 'م').trim().charAt(0));
    }
    const nav = $('#pages-nav');
    nav.innerHTML = DB.pagesOf(S.wsId).map(function (p) {
      const n = DB.linksOf(p.id).length;
      return '<div class="page-item' + (p.id === S.pageId && S.route === 'page' ? ' active' : '') + '" data-page="' + p.id + '" title="' + esc(p.title) + '" role="button" tabindex="0">' +
        '<span class="pi-ic">' + pageIconHtml(p) + '</span><span class="pi-name">' + esc(p.title) + '</span>' +
        (n ? '<span class="pi-count">' + n + '</span>' : '') + '</div>';
    }).join('');

    /* tags */
    const tagBox = $('#side-tags');
    const counts = {};
    S.linkTags.forEach(function (x) { counts[x.tag_id] = (counts[x.tag_id] || 0) + 1; });
    const tags = S.tags.filter(function (t) { return counts[t.id]; })
      .sort(function (a, b) { return (counts[b.id] || 0) - (counts[a.id] || 0); }).slice(0, 8);
    if (tags.length) {
      tagBox.innerHTML = '<div class="side-head"><span>الوسوم</span></div>' +
        tags.map(function (t) {
          return '<div class="tag-item' + (S.tag === t.id ? ' on' : '') + '" data-tag="' + t.id + '" role="button" tabindex="0">' +
            '<span class="hash">#</span><span>' + esc(t.name) + '</span><span class="n">' + counts[t.id] + '</span></div>';
        }).join('') +
        (S.tag ? '<div class="tag-item" data-tag="" role="button" tabindex="0">' + I('x', 'sm') + '<span>إلغاء الفلتر</span></div>' : '');
    } else {
      tagBox.innerHTML = '';
    }

    const tc = DB.deletedLinks().length;
    const pill = $('#trash-count');
    pill.textContent = tc;
    pill.classList.toggle('hidden', !tc);
    const email = (S.user && S.user.email) || '';
    $('#user-email').textContent = email;
    $('#user-name').textContent = email ? email.split('@')[0] : 'حسابي';
    $('#user-avatar').textContent = (email || 'M').trim().charAt(0).toUpperCase();
    $$('.side-btn[data-route]').forEach(function (b) {
      b.classList.toggle('active', S.route === b.dataset.route);
    });
    $('#sidebar').classList.toggle('collapsed', sidebarCollapsed());
  }

  /* ---------- page head ---------- */
  function renderPageHead() {
    const p = DB.currentPage();
    const head = $('#page-head');
    const S = DB.S;
    if (S.route === 'trash') {
      head.innerHTML = '<div class="ph-icon">' + I('trash') + '</div>' +
        '<div class="ph-text"><h1>سلة المحذوفات</h1><div class="sub">' + DB.deletedLinks().length + ' رابط · ينفع ترجعهم في أي وقت</div></div>';
      return;
    }
    if (S.route === 'stats') {
      head.innerHTML = '<div class="ph-icon">' + I('chart') + '</div>' +
        '<div class="ph-text"><h1>إحصاءات الكليكات</h1><div class="sub">أكتر الروابط اللي بتتفتح، وحسب كل صفحة</div></div>';
      return;
    }
    if (!p) { head.innerHTML = ''; return; }
    const total = DB.linksOf(p.id).length;
    const share = S.shares.find(function (s) { return s.page_id === p.id; });
    const groups = DB.groupsOf(p.id).length;
    head.innerHTML = '<div class="ph-icon">' + pageIconHtml(p) + '</div>' +
      '<div class="ph-text"><h1>' + esc(p.title) + '</h1>' +
      '<div class="sub"><span>' + total + ' رابط</span><span class="sep"></span><span>' + groups + ' مجموعة</span><span class="sep"></span><span>' + viewName(p.view_mode) + '</span>' +
      (share ? '<span class="badge">' + I('share', 'sm') + (share.mode === 'public' ? 'عامة' : 'قراءة فقط') + '</span>' : '') +
      '</div></div>' +
      '<div class="ph-actions">' +
        '<button class="btn" id="head-group">' + I('folderplus') + 'مجموعة</button>' +
        '<button class="btn" id="head-widget">' + I('sparkles') + 'ودجة</button>' +
        '<button class="btn primary" id="head-add">' + I('plus') + 'رابط جديد</button>' +
      '</div>';
    $('#head-add').onclick = function () { Features.linkDialog(); };
    $('#head-group').onclick = function () { Features.groupDialog(); };
    $('#head-widget').onclick = function () { Widgets.widgetDialog(); };
    $$('.view-btn').forEach(function (b) { b.classList.toggle('active', b.dataset.view === (p.view_mode || 'grid')); });
  }
  function viewName(v) {
    return { grid: 'شبكة', list: 'قائمة', table: 'جدول', icons: 'أيقونات' }[v] || 'شبكة';
  }

  /* ---------- empty state ---------- */
  function emptyArt() {
    return '<svg viewBox="0 0 120 96" width="120" height="96" fill="none" aria-hidden="true">' +
      '<rect x="6" y="14" width="108" height="70" rx="12" stroke="currentColor" stroke-opacity=".25" stroke-width="2" stroke-dasharray="5 5"/>' +
      '<rect x="18" y="26" width="38" height="26" rx="7" fill="currentColor" fill-opacity=".14"/>' +
      '<rect x="62" y="26" width="40" height="26" rx="7" fill="currentColor" fill-opacity=".08"/>' +
      '<rect x="18" y="58" width="40" height="14" rx="7" fill="currentColor" fill-opacity=".08"/>' +
      '<rect x="62" y="58" width="26" height="14" rx="7" fill="currentColor" fill-opacity=".14"/>' +
      '<circle cx="37" cy="39" r="6" fill="currentColor" fill-opacity=".45"/>' +
      '<path d="M22 46c3-4 6-5 9-3s5 4 9 1" stroke="currentColor" stroke-opacity=".45" stroke-width="2" stroke-linecap="round"/>' +
      '</svg>';
  }

  /* ---------- content ---------- */
  function renderContent() {
    const S = DB.S;
    const box = $('#content');
    if (S.route === 'trash') { Features.renderTrash(box); return; }
    if (S.route === 'stats') { Features.renderStats(box); return; }
    const p = DB.currentPage();
    if (!p) {
      box.innerHTML = '<div class="empty"><div class="empty-art">' + emptyArt() + '</div><h3>مفيش صفحة لسه</h3><p>اعمل صفحة جديدة من القائمة على الشمال وابدأ تضيف روابطك.</p>' +
        '<div class="empty-actions"><button class="btn primary" id="empty-page">' + I('plus') + 'صفحة جديدة</button></div></div>';
      const b = $('#empty-page'); if (b) b.onclick = function () { Features.pageDialog(); };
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

    if (!all.length && (S.search || S.tag)) {
      box.innerHTML = '<div class="empty"><div class="empty-art" style="color:var(--muted)">' + emptyArt() + '</div>' +
        '<h3>مفيش نتايج</h3><p>جرّب كلمة تانية، أو شيل فلتر الوسم.</p>' +
        '<div class="empty-actions"><button class="btn" id="clear-filters">' + I('refresh') + 'مسح البحث والفلاتر</button></div></div>';
      const cf = $('#clear-filters');
      if (cf) cf.onclick = function () { DB.S.search = ''; DB.S.tag = null; const s = $('#search'); if (s) s.value = ''; render(); };
      return;
    }

    if (!all.length) {
      box.innerHTML = '<div class="empty"><div class="empty-art">' + emptyArt() + '</div>' +
        '<h3>الصفحة فاضية</h3><p>ابدأ بأول رابط، أو استورد بوكماركات من المتصفح وكل مجلد هيبقى مجموعة.</p>' +
        '<div class="empty-actions"><button class="btn primary" id="empty-add">' + I('plus') + 'أضف أول رابط</button>' +
        '<button class="btn" id="empty-import">' + I('download') + 'استيراد بوكماركات</button>' +
        '<button class="btn ghost" id="empty-group">' + I('folderplus') + 'مجموعة جديدة</button></div></div>';
      $('#empty-add').onclick = function () { Features.linkDialog(); };
      $('#empty-import').onclick = function () { Features.dataDialog(); };
      $('#empty-group').onclick = function () { Features.groupDialog(); };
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
      const mapped = window.emojiToIcon ? window.emojiToIcon(g.icon) : null;
      html += '<section class="group" data-group="' + g.id + '">' +
        '<div class="group-head">' +
          '<span class="group-ic">' + (mapped ? I(mapped) : '<span style="font-size:15px">' + esc(g.icon || '📁') + '</span>') + '</span>' +
          '<h3>' + esc(g.name) + '</h3>' +
          '<span class="count">' + links.length + ' رابط</span>' +
          '<span class="spacer"></span>' +
          '<div class="group-actions">' +
            '<button class="btn" data-openall="' + g.id + '">' + I('external') + 'فتح الكل</button>' +
            '<button class="btn ghost sm" data-gmenu="' + g.id + '" title="خيارات المجموعة">' + I('more') + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="lb-grid ' + view + '">' + (links.length ? links.map(cardHtml).join('') :
          '<div class="empty compact" style="grid-column:1/-1"><p class="hint">اسحب روابط هنا أو أضف روابط للمجموعة.</p></div>') + '</div>' +
        '</section>';
    });
    if (loose.length || !groups.length) {
      html += (groups.length ? '<div class="group-head" style="margin:18px 2px 10px"><h3 style="font-size:var(--fs-13);color:var(--muted)">روابط غير مجمّعة</h3><span class="count">' + loose.length + '</span></div>' : '') +
        '<div class="lb-grid ' + view + '">' + loose.map(cardHtml).join('') + '</div>';
    }
    box.innerHTML = html;
    bindCards(box);
    $$('[data-openall]', box).forEach(function (b) {
      b.onclick = function (e) { e.stopPropagation(); Features.openGroup(b.dataset.openall); };
    });
    $$('[data-gmenu]', box).forEach(function (b) {
      b.onclick = function (e) {
        e.stopPropagation();
        const r = b.getBoundingClientRect();
        Features.groupMenu(r.left, r.bottom + 6, DB.byId('groups', b.dataset.gmenu));
      };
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
      el.onkeydown = function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); Features.openLink(link); }
      };
      el.oncontextmenu = function (e) {
        e.preventDefault();
        Features.linkMenu(e.clientX, e.clientY, link);
      };
      const more = el.querySelector('[data-more]');
      if (more) {
        more.onclick = function (e) {
          e.stopPropagation();
          const r = more.getBoundingClientRect();
          Features.linkMenu(r.left - 170, r.bottom + 6, link);
        };
      }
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
    const content = $('#content');
    content.oncontextmenu = function (e) {
      if (e.target.closest('.card') || e.target.closest('.group') || e.target.closest('tr[data-id]')) return;
      e.preventDefault();
      Features.canvasMenu(e.clientX, e.clientY);
    };
  }

  /* ---------- sidebar events (delegated once) ---------- */
  document.addEventListener('click', function (e) {
    const tag = e.target.closest('[data-tag]');
    if (tag) {
      DB.S.tag = tag.dataset.tag || null;
      if (DB.S.route !== 'page') DB.S.route = 'page';
      render();
      return;
    }
  });

  function render() {
    const S = DB.S;
    if (!S.ready) return;
    applyPageStyles();
    renderSidebar();
    renderPageHead();
    Widgets.renderWidgets();
    renderContent();
  }

  window.UI = {
    $: $, $$: $$, esc: esc, norm: norm, hostOf: hostOf, normalizeUrl: normalizeUrl, faviconUrl: faviconUrl,
    settings: settings, applyTheme: applyTheme, toast: toast,
    openMenu: openMenu, closeMenu: closeMenu, modal: modal, closeModal: closeModal,
    toggleSidebar: toggleSidebar, closeDrawer: closeDrawer, isMobile: isMobile,
    render: render, renderContent: renderContent, renderSidebar: renderSidebar, renderPageHead: renderPageHead,
    matchLink: matchLink, viewName: viewName, cardHtml: cardHtml, iconHtml: iconHtml, icon: I, emptyArt: emptyArt
  };
})();
