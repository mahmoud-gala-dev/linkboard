/* Linkboard — bootstrap, auth, routing, chrome events */
(function () {
  const U = window.UI, $ = U.$, $$ = U.$$;

  let renderTimer = null;
  function scheduleRender() {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(function () { U.render(); }, 60);
  }

  /* ---------------- boot ---------------- */
  document.addEventListener('DOMContentLoaded', boot);

  async function boot() {
    U.applyTheme();
    wireChrome();
    const hash = location.hash || '';
    if (/^#\/s\//.test(hash)) {
      $('#boot').classList.add('hidden');
      return renderShare(hash.replace('#/s/', '').split('?')[0]);
    }
    try {
      const user = await DB.init();
      $('#boot').classList.add('hidden');
      if (user) startApp(); else showAuth();
    } catch (e) {
      $('#boot').classList.add('hidden');
      showAuth();
      authMsg('مشكلة في الاتصال: ' + (e.message || e));
    }
  }

  function showAuth() {
    $('#auth').classList.remove('hidden');
    $('#shell').classList.add('hidden');
  }

  function startApp() {
    $('#auth').classList.add('hidden');
    $('#shell').classList.remove('hidden');
    DB.startRealtime();
    DB.onChange(scheduleRender);
    U.render();
    if (navigator.serviceWorker && location.protocol === 'https:') {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    }
    handleShareTarget();
    window.addEventListener('hashchange', function () {
      if (/^#\/s\//.test(location.hash)) renderShare(location.hash.replace('#/s/', '').split('?')[0]);
    });
  }

  /* ---------------- auth UI ---------------- */
  let authMode = 'in';
  function authMsg(msg, ok) {
    const el = $('#auth-msg');
    el.textContent = msg || '';
    el.style.color = ok ? '#22c55e' : '#ef4444';
  }

  function wireAuth() {
    $$('.auth-tab').forEach(function (t) {
      t.onclick = function () {
        authMode = t.dataset.authtab;
        $$('.auth-tab').forEach(function (x) { x.classList.toggle('active', x === t); });
        $('#auth-submit').textContent = authMode === 'in' ? 'دخول' : 'إنشاء حساب';
        $('#auth-pass').autocomplete = authMode === 'in' ? 'current-password' : 'new-password';
        authMsg('');
      };
    });
    $('#auth-form').onsubmit = async function (e) {
      e.preventDefault();
      const email = $('#auth-email').value.trim();
      const pass = $('#auth-pass').value;
      const btn = $('#auth-submit');
      btn.disabled = true;
      authMsg('…');
      try {
        if (authMode === 'in') {
          await DB.signIn(email, pass);
          $('#boot').classList.add('hidden');
          startApp();
        } else {
          const r = await DB.signUp(email, pass);
          if (r.needsConfirm) authMsg('اتعمل الحساب — افتح الإيميل وأكد الحساب وبعدها سجّل دخول.', true);
          else { startApp(); }
        }
      } catch (err) {
        authMsg(err.message || 'حصل خطأ');
      } finally {
        btn.disabled = false;
      }
    };
  }

  /* ---------------- chrome ---------------- */
  function wireChrome() {
    wireAuth();

    /* sidebar */
    $('#ws-select').onchange = function (e) {
      DB.S.wsId = e.target.value;
      const pages = DB.pagesOf(DB.S.wsId);
      DB.S.pageId = pages[0] ? pages[0].id : null;
      DB.S.route = 'page';
      U.render();
    };
    $('#ws-add').onclick = function () { Features.workspaceDialog(); };
    $('#page-add').onclick = function () { Features.pageDialog(); };
    $('#pages-nav').onclick = function (e) {
      const item = e.target.closest('[data-page]');
      if (!item) return;
      DB.S.pageId = item.dataset.page;
      DB.S.route = 'page';
      DB.S.search = '';
      $('#search').value = '';
      U.render();
    };
    $('#pages-nav').oncontextmenu = function (e) {
      const item = e.target.closest('[data-page]');
      if (!item) return;
      e.preventDefault();
      Features.pageMenu(e.clientX, e.clientY, DB.byId('pages', item.dataset.page));
    };
    $('#side-collapse').onclick = function () {
      U.settings.sidebar = !U.settings.sidebar;
      U.renderSidebar();
    };
    $$('.side-btn[data-route]').forEach(function (b) {
      b.onclick = function () {
        DB.S.route = b.dataset.route;
        DB.S.search = '';
        $('#search').value = '';
        U.render();
      };
    });
    $('#data-btn').onclick = function () { Features.dataDialog(); };
    $('#user-btn').onclick = function (e) {
      U.openMenu(e.clientX - 200, e.clientY - 90, [
        { icon: '📧', label: DB.S.user.email || '', action: function () {} },
        { icon: '🚪', label: 'تسجيل خروج', danger: true, action: async function () {
          DB.stopRealtime();
          await DB.signOut();
          showAuth();
        } }
      ]);
    };

    /* topbar */
    let searchTimer = null;
    $('#search').oninput = function (e) {
      clearTimeout(searchTimer);
      const v = e.target.value;
      searchTimer = setTimeout(function () {
        DB.S.search = v;
        if (DB.S.route !== 'page') { DB.S.route = 'page'; }
        U.render();
      }, 120);
    };
    $$('.view-btn').forEach(function (b) {
      b.onclick = async function () {
        const p = DB.currentPage();
        if (!p) return;
        await DB.update('pages', p.id, { view_mode: b.dataset.view });
        $$('.view-btn').forEach(function (x) { x.classList.toggle('active', x === b); });
        U.render();
      };
    });
    $('#card-scale').oninput = function (e) {
      const p = DB.currentPage();
      document.documentElement.style.setProperty('--card-scale', e.target.value);
      if (p) clearTimeout(window.__cs); window.__cs = setTimeout(function () { DB.update('pages', p.id, { card_scale: Number(e.target.value) }); }, 400);
    };
    $('#font-scale').oninput = function (e) {
      const p = DB.currentPage();
      document.documentElement.style.setProperty('--font-scale', e.target.value);
      if (p) { clearTimeout(window.__fs); window.__fs = setTimeout(function () { DB.update('pages', p.id, { font_scale: Number(e.target.value) }); }, 400); }
    };
    $('#theme-btn').onclick = function () {
      U.settings.theme = U.settings.theme === 'dark' ? 'light' : 'dark';
      U.applyTheme();
    };
    $('#bg-btn').onclick = function () { backgroundDialog(); };
    $('#share-btn').onclick = function () { Features.shareDialog(); };
    $('#link-add').onclick = function () { Features.linkDialog(); };
    $('#menu-toggle').onclick = function () {
      const sb = $('#sidebar');
      sb.classList.toggle('collapsed');
    };

    /* keyboard */
    document.addEventListener('keydown', function (e) {
      const typing = /input|textarea|select/i.test((document.activeElement || {}).tagName || '');
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        $('#search').focus();
        return;
      }
      if (e.key === 'Escape') { U.closeMenu(); U.closeModal(); return; }
      if (typing) return;
      if (e.key.toLowerCase() === 'n' && !e.ctrlKey && !e.metaKey && DB.S.ready) {
        e.preventDefault();
        Features.linkDialog();
      }
    });
  }

  /* ---------------- background picker ---------------- */
  const BGS = [
    { name: 'افتراضي', css: '' },
    { name: 'ليل أزرق', css: 'linear-gradient(135deg,#0b1220,#1e293b)' },
    { name: 'بنفسجي', css: 'linear-gradient(135deg,#1e1b4b,#4c1d95)' },
    { name: 'غروب', css: 'linear-gradient(135deg,#7c2d12,#be185d)' },
    { name: 'زمردي', css: 'linear-gradient(135deg,#052e2b,#065f46)' },
    { name: 'نهار', css: 'linear-gradient(135deg,#e0f2fe,#f8fafc)' },
    { name: 'وردة', css: 'linear-gradient(135deg,#fdf2f8,#ede9fe)' }
  ];

  function backgroundDialog() {
    const p = DB.currentPage();
    if (!p) return;
    const cur = (p.background && p.background.css) || '';
    U.modal({
      title: 'خلفية الصفحة',
      body: '<div class="swatches">' + BGS.map(function (b, i) {
        return '<button class="swatch' + (cur === b.css ? ' on' : '') + '" data-i="' + i + '" title="' + b.name + '" style="background:' + (b.css || 'var(--panel-2)') + '"></button>';
      }).join('') + '</div>' +
        '<label class="field" style="margin-top:14px"><span>أو CSS مخصص</span><input id="bg-css" dir="ltr" placeholder="linear-gradient(…)" value="' + U.esc(cur) + '"></label>' +
        '<p class="hint">أمثلة: linear-gradient(135deg,#0b1220,#1e293b) — أو url(https://…jpg) لتغيير الصورة.</p>',
      actions: [{ label: 'حفظ', cls: 'primary', action: async function (card) {
        const css = $('#bg-css', card).value.trim();
        await DB.update('pages', p.id, { background: css ? { css: css } : {} });
        U.render();
      } }],
      onOpen: function (card) {
        card.querySelectorAll('.swatch').forEach(function (s) {
          s.onclick = function () {
            $('#bg-css', card).value = BGS[Number(s.dataset.i)].css;
            card.querySelectorAll('.swatch').forEach(function (x) { x.classList.toggle('on', x === s); });
          };
        });
      }
    });
  }

  /* ---------------- share target ---------------- */
  function handleShareTarget() {
    const q = new URLSearchParams(location.search);
    const url = q.get('url') || q.get('text') || '';
    if (!url) return;
    history.replaceState(null, '', location.pathname + location.hash);
    setTimeout(function () {
      Features.linkDialog({ url: url, title: '' });
    }, 400);
  }

  /* ---------------- public share view ---------------- */
  async function renderShare(token) {
    const box = $('#share-body');
    $('#share').classList.remove('hidden');
    box.innerHTML = '<div class="empty">بيحمّل…</div>';
    try {
      const data = await DB.getSharedPage(token);
      if (!data || data.error) {
        box.innerHTML = '<div class="empty"><h3>الرابط مش متاح</h3><p>' + (data && data.error === 'expired' ? 'المشاركة انتهت.' : 'الصفحة مش موجودة أو اتلغت المشاركة.') + '</p></div>';
        return;
      }
      $('#share-icon').textContent = (data.page && data.page.icon) || '📄';
      $('#share-name').textContent = (data.page && data.page.title) || 'صفحة مشتركة';
      const links = (data.links || []).filter(function (l) { return !l.is_deleted; });
      const groups = data.groups || [];
      const gl = data.group_links || [];
      const groupOf = {};
      gl.forEach(function (x) { groupOf[x.link_id] = x.group_id; });
      const host = function (u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
      const card = function (l) {
        return '<a class="card" href="' + U.esc(l.url) + '" target="_blank" rel="noopener">' +
          '<div class="fav"><img src="https://www.google.com/s2/favicons?domain=' + encodeURIComponent(host(l.url)) + '&sz=64" alt=""></div>' +
          '<div class="title">' + U.esc(l.title) + '</div><div class="host">' + U.esc(host(l.url)) + '</div>' +
          (l.description ? '<div class="desc">' + U.esc(l.description) + '</div>' : '') + '</a>';
      };
      let html = '';
      groups.forEach(function (g) {
        const items = links.filter(function (l) { return groupOf[l.id] === g.id; });
        if (!items.length) return;
        html += '<section class="group"><div class="group-head"><h3>' + U.esc((g.icon || '📁') + ' ' + g.name) + '</h3><span class="count">' + items.length + '</span></div>' +
          '<div class="lb-grid">' + items.map(card).join('') + '</div></section>';
      });
      const loose = links.filter(function (l) { return !groupOf[l.id]; });
      if (loose.length) html += '<div class="lb-grid">' + loose.map(card).join('') + '</div>';
      box.innerHTML = html || '<div class="empty"><h3>الصفحة فاضية</h3></div>';
      const btn = $('#share-copy-page');
      if (data.allow_copy) {
        btn.hidden = false;
        btn.onclick = async function () {
          try {
            if (!DB.S.user) {
              const u = await DB.init();
              if (!u) { location.hash = ''; showAuth(); return; }
            }
            await DB.importSharedPage(token);
            U.toast('اتنسخت لمساحتك');
            location.hash = '';
            location.reload();
          } catch (e) { U.toast('مش قادر أنسخ: ' + (e.message || e)); }
        };
      } else btn.hidden = true;
    } catch (e) {
      box.innerHTML = '<div class="empty"><h3>خطأ</h3><p>' + U.esc(e.message || '') + '</p></div>';
    }
  }

  window.LB = { scheduleRender: scheduleRender, renderShare: renderShare };
})();
