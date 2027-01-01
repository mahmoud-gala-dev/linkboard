/* Linkboard — bootstrap, auth, routing, chrome events */
(function () {
  const U = window.UI, $ = U.$, $$ = U.$$;
  const I = function (n, cls) { return window.ICON(n, cls); };

  let renderTimer = null;
  function scheduleRender() {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(function () { U.render(); }, 60);
  }

  const isDemo = /(?:^|[?&])demo=1(?:&|$)/.test(location.search);

  /* ---------------- boot ---------------- */
  document.addEventListener('DOMContentLoaded', boot);

  async function boot() {
    U.applyTheme();
    wireChrome();
    const hash = location.hash || '';
    if (/^#\/s\//.test(hash)) {
      $('#boot').classList.add('hidden');
      return renderShare(hash.replace('#\/s\//', '').split('?')[0]);
    }
    if (isDemo && window.DEMO_SEED) {
      DB.initDemo(window.DEMO_SEED);
      $('#boot').classList.add('hidden');
      return startApp();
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
    if (!isDemo) DB.startRealtime();
    DB.onChange(scheduleRender);
    U.render();
    if (!isDemo && navigator.serviceWorker && location.protocol === 'https:') {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    }
    if (!isDemo) handleShareTarget();
    window.addEventListener('hashchange', function () {
      if (/^#\/s\//.test(location.hash)) renderShare(location.hash.replace('#\/s\//', '').split('?')[0]);
    });
  }

  /* ---------------- auth UI ---------------- */
  let authMode = 'in';
  function authMsg(msg, ok) {
    const el = $('#auth-msg');
    el.textContent = msg || '';
    el.style.color = ok ? 'var(--success)' : 'var(--danger)';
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
    $('#ws-card').onclick = function (e) {
      const S = DB.S;
      const items = S.workspaces.map(function (w) {
        return {
          icon: w.icon, label: w.name + (w.id === S.wsId ? '  ✓' : ''), action: function () {
            S.wsId = w.id;
            const pages = DB.pagesOf(S.wsId);
            S.pageId = pages[0] ? pages[0].id : null;
            S.route = 'page';
            U.render();
          }
        };
      });
      items.push({ sep: true });
      items.push({ iconName: 'plus', label: 'مساحة عمل جديدة', action: function () { Features.workspaceDialog(); } });
      if (S.wsId) items.push({ iconName: 'edit', label: 'تعديل المساحة الحالية', action: function () { Features.workspaceDialog(DB.byId('workspaces', S.wsId)); } });
      const r = e.currentTarget.getBoundingClientRect();
      U.openMenu(r.left, r.bottom + 6, items);
    };
    $('#page-add').onclick = function () { Features.pageDialog(); };
    $('#pages-nav').onclick = function (e) {
      const item = e.target.closest('[data-page]');
      if (!item) return;
      DB.S.pageId = item.dataset.page;
      DB.S.route = 'page';
      DB.S.search = '';
      DB.S.tag = null;
      $('#search').value = '';
      U.render();
      U.closeDrawer();
    };
    $('#pages-nav').oncontextmenu = function (e) {
      const item = e.target.closest('[data-page]');
      if (!item) return;
      e.preventDefault();
      Features.pageMenu(e.clientX, e.clientY, DB.byId('pages', item.dataset.page));
    };
    $('#side-collapse').onclick = function () { U.toggleSidebar(); };
    $$('.side-btn[data-route]').forEach(function (b) {
      b.onclick = function () {
        DB.S.route = b.dataset.route;
        DB.S.search = '';
        DB.S.tag = null;
        $('#search').value = '';
        U.render();
        U.closeDrawer();
      };
    });
    $('#data-btn').onclick = function () { Features.dataDialog(); };
    $('#user-btn').onclick = function (e) {
      const S = DB.S;
      U.openMenu(e.clientX - 190, e.clientY - 110, [
        { labelOnly: (S.user && S.user.email) || 'حسابي' },
        { sep: true },
        { iconName: 'chart', label: 'إحصاءات الكليكات', action: function () { DB.S.route = 'stats'; U.render(); } },
        { iconName: 'download', label: 'تصدير / استيراد', action: function () { Features.dataDialog(); } },
        { sep: true },
        { iconName: 'logout', label: 'تسجيل خروج', danger: true, action: async function () {
          DB.stopRealtime();
          await DB.signOut();
          showAuth();
        } }
      ]);
    };

    /* drawer */
    const scrim = $('#scrim');
    if (scrim) scrim.onclick = function () { U.closeDrawer(); };

    /* topbar */
    let searchTimer = null;
    $('#search').oninput = function (e) {
      clearTimeout(searchTimer);
      const v = e.target.value;
      searchTimer = setTimeout(function () {
        DB.S.search = v;
        if (DB.S.route !== 'page') DB.S.route = 'page';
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

    /* view options popover */
    const pop = $('#view-pop');
    $('#view-opts').onclick = function (e) {
      e.stopPropagation();
      pop.classList.toggle('hidden');
    };
    pop.onclick = function (e) { e.stopPropagation(); };
    document.addEventListener('click', function () { pop.classList.add('hidden'); });

    $('#card-scale').oninput = function (e) {
      const p = DB.currentPage();
      document.documentElement.style.setProperty('--card-scale', e.target.value);
      if (p) { clearTimeout(window.__cs); window.__cs = setTimeout(function () { DB.update('pages', p.id, { card_scale: Number(e.target.value) }); }, 400); }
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
    $('#menu-toggle').onclick = function () { U.toggleSidebar(); };

    /* mobile bar */
    const mbAdd = $('#mb-add'), mbSearch = $('#mb-search'), mbMenu = $('#mb-menu');
    if (mbAdd) mbAdd.onclick = function () { Features.linkDialog(); };
    if (mbSearch) mbSearch.onclick = function () { $('#search').focus(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
    if (mbMenu) mbMenu.onclick = function () { U.toggleSidebar(); };

    /* keyboard */
    document.addEventListener('keydown', function (e) {
      const typing = /input|textarea|select/i.test((document.activeElement || {}).tagName || '');
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        $('#search').focus();
        return;
      }
      if (e.key === 'Escape') { U.closeMenu(); U.closeModal(); U.closeDrawer(); pop.classList.add('hidden'); return; }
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
    { name: 'زيتي هادي', css: 'linear-gradient(150deg,#0f2e2b,#0a1a19)' },
    { name: 'رمادي دخاني', css: 'linear-gradient(150deg,#1b2126,#0e1215)' },
    { name: 'بحري', css: 'linear-gradient(150deg,#0b2a3f,#071722)' },
    { name: 'نهار', css: 'linear-gradient(150deg,#eef4f3,#f7f8f9)' },
    { name: 'رملي', css: 'linear-gradient(150deg,#f6f1e9,#efe7db)' }
  ];

  function backgroundDialog() {
    const p = DB.currentPage();
    if (!p) return;
    const cur = (p.background && p.background.css) || '';
    U.modal({
      icon: 'image',
      title: 'خلفية الصفحة',
      body: '<div class="swatches">' + BGS.map(function (b, i) {
        return '<button class="swatch' + (cur === b.css ? ' on' : '') + '" data-i="' + i + '" title="' + b.name + '" style="background:' + (b.css || 'var(--surface-2)') + '"></button>';
      }).join('') + '</div>' +
        '<label class="field" style="margin-top:16px"><span>أو CSS مخصص</span><input id="bg-css" dir="ltr" placeholder="linear-gradient(…)" value="' + U.esc(cur) + '"></label>' +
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
  async function renderShare(token, passHash) {
    const box = $('#share-body');
    $('#share').classList.remove('hidden');
    box.innerHTML = '<div class="empty compact"><p class="hint">بيحمّل…</p></div>';
    try {
      const data = await DB.getSharedPage(token, passHash);
      if (data && data.error === 'password_required') {
        $('#share-name').textContent = 'صفحة مقفولة';
        box.innerHTML = '<div class="lockbox"><div class="lock-ic">' + I('sliders') + '</div>' +
          '<h3>الصفحة دي محمية بكلمة سر</h3><p class="hint">اكتب كلمة السر اللي صاحب الصفحة بعتها لك.</p>' +
          '<div class="share-link" style="max-width:420px;margin:0 auto"><input id="share-pass" type="password" placeholder="كلمة السر" autocomplete="current-password"><button class="btn primary" id="share-pass-go">فتح</button></div>' +
          '<p class="auth-msg" id="share-pass-msg"></p></div>';
        const go = async function () {
          const v = $('#share-pass').value;
          if (!v) return;
          const h = await V2.sha256(v);
          const again = await DB.getSharedPage(token, h);
          if (again && again.error === 'password_required') { $('#share-pass-msg').textContent = 'كلمة السر غلط'; return; }
          renderShareWith(token, again);
        };
        $('#share-pass-go').onclick = go;
        $('#share-pass').onkeydown = function (e) { if (e.key === 'Enter') go(); };
        return;
      }
      renderShareWith(token, data);
    } catch (e) {
      box.innerHTML = '<div class="empty"><h3>خطأ</h3><p>' + U.esc(e.message || '') + '</p></div>';
    }
  }

  function renderShareWith(token, data) {
    const box = $('#share-body');
    $('#share').classList.remove('hidden');
    if (!data || data.error) {
        box.innerHTML = '<div class="empty"><div class="empty-art">' + U.emptyArt() + '</div><h3>الرابط مش متاح</h3><p>' +
          (data && data.error === 'expired' ? 'المشاركة انتهت.' : 'الصفحة مش موجودة أو اتلغت المشاركة.') + '</p></div>';
        return;
      }
      $('#share-icon').innerHTML = I('link');
      $('#share-name').textContent = (data.page && data.page.title) || 'صفحة مشتركة';
      const links = (data.links || []).filter(function (l) { return !l.is_deleted; });
      const groups = data.groups || [];
      const gl = data.group_links || [];
      const groupOf = {};
      gl.forEach(function (x) { groupOf[x.link_id] = x.group_id; });
      const host = function (u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
      const card = function (l) {
        return '<a class="card" href="' + U.esc(l.url) + '" target="_blank" rel="noopener">' +
          '<div class="card-top"><div class="fav"><img src="https://www.google.com/s2/favicons?domain=' + encodeURIComponent(host(l.url)) + '&sz=64" alt="" loading="lazy"></div></div>' +
          '<div class="card-body"><div class="title">' + U.esc(l.title) + '</div>' +
          (l.description ? '<div class="desc">' + U.esc(l.description) + '</div>' : '') + '</div>' +
          '<div class="host">' + I('globe', 'sm') + U.esc(host(l.url)) + '</div></a>';
      };
      let html = '';
      groups.forEach(function (g) {
        const items = links.filter(function (l) { return groupOf[l.id] === g.id; });
        if (!items.length) return;
        html += '<section class="group"><div class="group-head"><span class="group-ic">' + I('folder') + '</span><h3>' + U.esc(g.name) + '</h3>' +
          '<span class="count">' + items.length + ' رابط</span></div>' +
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
  }

  window.LB = { scheduleRender: scheduleRender, renderShare: renderShare, isDemo: isDemo };
})();
