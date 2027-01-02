/* Linkboard — bootstrap, auth, routing, chrome events */
(function () {
  const U = window.UI, $ = U.$, $$ = U.$$;
  const I = function (n, cls) { return window.ICON(n, cls); };

  let renderTimer = null;
  let renderReason = '';
  /* A widgets-only change (ticking a task, typing in a note) must not rebuild the
     board: it patches the widget that changed and leaves the rest of the page,
     the grid and every other widget's DOM exactly as it is. */
  function scheduleRender(what) {
    clearTimeout(renderTimer);
    renderReason = what || '';
    renderTimer = setTimeout(function () {
      const w = renderReason;
      if ((w === 'widgets' || w === 'realtime:widgets') && window.Widgets) {
        window.Widgets.renderWidgets();
        return;
      }
      U.render();
    }, 60);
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
      return renderShare(hash.replace(/^#\/s\//, '').split('?')[0]);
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

  /* ---------------- service worker: keep open tabs on the latest deploy ---------------- */
  function setupSW() {
    var hadController = !!navigator.serviceWorker.controller;
    var reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      /* a newer worker took over: reload once so an open tab shows the new build */
      if (!hadController || reloading) return;
      reloading = true;
      location.reload();
    });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (reg) {
      var check = function () { reg.update().catch(function () {}); };
      check();
      setInterval(check, 30 * 60 * 1000);
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') check();
      });
    }).catch(function () {});
  }

  /* ---------------- build check: never stay on a stale cached page ----------------
     A newer build on the server shows a small bar at the bottom instead of
     reloading under the user's hands: they click it when they are ready, and
     the page comes back on the new build (cache-busted with ?b=<build>). */
  var BUILD = (function () {
    var m = document.querySelector('meta[name="lb-build"]');
    return m ? m.getAttribute('content') : '';
  })();
  var updateRemote = '';
  var updateDismissed = '';

  function tr(s) { return (window.LB3 && window.LB3.t) ? window.LB3.t(s) : s; }

  function showUpdateBar(remote) {
    updateRemote = remote;
    var bar = document.getElementById('lb-update');
    if (!bar) return;
    var msg = document.getElementById('lb-update-msg');
    if (msg) msg.textContent = tr('فيه نسخة جديدة متاحة — اضغط للتحديث') + ' · ' + remote;
    var go = document.getElementById('lb-update-go');
    if (go) go.textContent = tr('تحديث');
    bar.classList.add('on');
  }

  function hideUpdateBar() { var bar = document.getElementById('lb-update'); if (bar) bar.classList.remove('on'); }

  function goUpdate() {
    var u = new URL(location.href);
    if (updateRemote) u.searchParams.set('b', updateRemote);
    location.replace(u.toString());
  }

  function checkBuild(manual) {
    if (!BUILD || !window.fetch) return;
    fetch('version.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        var remote = j && j.build;
        if (!remote) return;
        if (remote !== BUILD) {
          if (!manual && updateDismissed === remote) return;
          showUpdateBar(remote);
        } else {
          hideUpdateBar();
          if (manual && U.toast) U.toast(tr('إنت على آخر نسخة') + ' · ' + BUILD);
        }
      })
      .catch(function () {});
  }

  function wireUpdateBar() {
    var go = document.getElementById('lb-update-go');
    var x = document.getElementById('lb-update-x');
    if (go) go.onclick = goUpdate;
    if (x) x.onclick = function () { updateDismissed = updateRemote; hideUpdateBar(); };
    window.LB_UPDATE = { check: checkBuild, build: BUILD };
    checkBuild();
    setInterval(function () { checkBuild(); }, 5 * 60 * 1000);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') checkBuild();
    });
  }

  function startApp() {
    $('#auth').classList.add('hidden');
    $('#shell').classList.remove('hidden');
    if (!isDemo) DB.startRealtime();
    DB.onChange(scheduleRender);
    U.render();
    if (!isDemo && navigator.serviceWorker && location.protocol === 'https:') setupSW();
    if (!isDemo) handleShareTarget();
    window.addEventListener('hashchange', function () {
      if (/^#\/s\//.test(location.hash)) renderShare(location.hash.replace(/^#\/s\//, '').split('?')[0]);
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

  try {
    wireUpdateBar();
  } catch (e) {}

  /* ---------------- background picker ---------------- */
  function backgroundDialog() {
    const p = DB.currentPage();
    if (!p) return;
    window.BGALLERY.open(p.background || {}, async function (bg) {
      await DB.update('pages', p.id, { background: bg || {} });
      U.render();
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
          '<div class="card-top"><div class="fav">' + U.iconHtml(l) + '</div></div>' +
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
