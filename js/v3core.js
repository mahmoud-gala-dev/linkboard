/* Linkboard v3 core — shared helpers, render hooks, settings shell, module loader.
   Loaded from index.html after js/main.js. Every feature module lives in its own
   file under js/ and registers itself through LB3.register(name, api). */
(function () {
  var LB3 = window.LB3 = {
    version: '3.0.0',
    modules: {},
    sections: [],
    hooks: [],
    lang: 'ar',
    settings: null,
    _css: ''
  };

  /* ---------- small helpers ---------- */
  LB3.css = function (css) {
    if (LB3._css.indexOf(css) >= 0) return;
    LB3._css += css;
    var s = document.createElement('style');
    s.setAttribute('data-lb3', '1');
    s.textContent = css;
    document.head.appendChild(s);
  };

  LB3.icon = function (n, cls) { return window.ICON ? window.ICON(n, cls) : ''; };
  LB3.esc = function (s) { return window.UI ? UI.esc(s) : String(s == null ? '' : s); };
  LB3.el = function (html) {
    var t = document.createElement('template');
    t.innerHTML = String(html).trim();
    return t.content.firstElementChild;
  };
  LB3.toast = function (m, a, f) { if (window.UI) UI.toast(m, a, f); };
  LB3.$ = function (sel, root) { return (root || document).querySelector(sel); };
  LB3.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  LB3.t = function (s) { return LB3.translate ? LB3.translate(s) : s; };
  LB3.build = function () { var m = document.querySelector('meta[name="lb-build"]'); return m ? m.getAttribute('content') : ''; };
  LB3.sb = function () { return window.DB && DB.sb; };
  LB3.me = function () { return window.DB && DB.S.user ? DB.S.user.id : null; };
  LB3.isDemo = function () { return !!(window.DB && DB.S.demo); };
  LB3.host = function (u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
  LB3.uid = function () { return Math.random().toString(36).slice(2, 10); };

  LB3.hook = function (fn) { if (LB3.hooks.indexOf(fn) < 0) LB3.hooks.push(fn); };
  LB3.register = function (name, api) { LB3.modules[name] = api || {}; return api; };
  LB3.mod = function (name) { return LB3.modules[name]; };

  /* ---------- render hooks: run after every UI.render ---------- */
  function runHooks() {
    for (var i = 0; i < LB3.hooks.length; i++) {
      try { LB3.hooks[i](); } catch (e) { console.warn('[lb3] hook', e && e.message); }
    }
  }
  LB3.runHooks = runHooks;

  function wrapRender() {
    if (!window.UI || UI.__lb3wrapped) return;
    var orig = UI.render;
    UI.render = function () {
      orig.apply(UI, arguments);
      runHooks();
    };
    UI.__lb3wrapped = true;
  }

  /* ---------- user settings (AI key, language, misc) ---------- */
  LB3.loadSettings = function (force) {
    if (LB3.isDemo() || !LB3.me()) return Promise.resolve({});
    if (LB3.settings && !force) return Promise.resolve(LB3.settings);
    return LB3.sb().from('user_settings').select('*').eq('user_id', LB3.me()).maybeSingle()
      .then(function (r) {
        if (r.error) { console.warn('[lb3] settings', r.error.message); return {}; }
        LB3.settings = r.data || {};
        if (LB3.settings.lang) LB3.setLang(LB3.settings.lang, true);
        return LB3.settings;
      });
  };

  LB3.saveSettings = function (patch) {
    if (LB3.isDemo()) { LB3.settings = Object.assign({}, LB3.settings || {}, patch); return Promise.resolve(LB3.settings); }
    var row = Object.assign({ user_id: LB3.me(), updated_at: new Date().toISOString() }, patch);
    return LB3.sb().from('user_settings').upsert(row, { onConflict: 'user_id' }).select().maybeSingle()
      .then(function (r) {
        if (r.error) throw r.error;
        LB3.settings = Object.assign({}, LB3.settings || {}, r.data || patch);
        return LB3.settings;
      });
  };

  /* ---------- language ---------- */
  LB3.setLang = function (lang, quiet) {
    lang = lang === 'en' ? 'en' : 'ar';
    if (LB3.lang === lang && LB3._langApplied) return;
    LB3.lang = lang;
    LB3._langApplied = true;
    var html = document.documentElement;
    html.setAttribute('lang', lang);
    html.setAttribute('dir', lang === 'en' ? 'ltr' : 'rtl');
    document.body.classList.toggle('lb-en', lang === 'en');
    try { localStorage.setItem('lb-lang', lang); } catch (e) {}
    if (LB3.applyLang) LB3.applyLang();
    if (!quiet) {
      LB3.saveSettings({ lang: lang }).catch(function () {});
      if (window.UI && DB.S.ready) UI.render();
    }
  };

  /* ---------- settings dialog ---------- */
  LB3.addSection = function (sec) { LB3.sections.push(sec); };

  LB3.openSettings = function (activeId) {
    var sections = LB3.sections.slice();
    if (!sections.length) return;
    activeId = activeId || sections[0].id;
    var body = document.createElement('div');
    body.className = 'lb3-set';
    body.innerHTML = '<div class="lb3-set-tabs">' + sections.map(function (s) {
      return '<button class="lb3-set-tab' + (s.id === activeId ? ' on' : '') + '" data-sec="' + s.id + '">' +
        (s.icon ? LB3.icon(s.icon, 'sm') : '') + '<span>' + LB3.esc(LB3.t(s.label)) + '</span></button>';
    }).join('') + '</div><div class="lb3-set-body" id="lb3-set-body"></div>';

    var card = document.createElement('div');
    card.innerHTML = '<h3>' + LB3.icon('sliders') + LB3.esc(LB3.t('الإعدادات')) + '</h3>';
    card.appendChild(body);
    var actions = document.createElement('div');
    actions.className = 'modal-actions';
    actions.innerHTML = '<button class="btn ghost" id="lb3-set-close">' + LB3.esc(LB3.t('إغلاق')) + '</button>';
    card.appendChild(actions);

    var modal = document.getElementById('modal');
    var host = document.getElementById('modal-card');
    host.innerHTML = '';
    host.appendChild(card);
    modal.classList.remove('hidden');
    actions.querySelector('#lb3-set-close').onclick = function () { UI.closeModal(); };

    function paint(id) {
      var sec = sections.filter(function (s) { return s.id === id; })[0];
      var box = body.querySelector('#lb3-set-body');
      box.innerHTML = '';
      LB3.$$('.lb3-set-tab', body).forEach(function (b) { b.classList.toggle('on', b.dataset.sec === id); });
      if (sec && sec.render) { try { sec.render(box); } catch (e) { box.innerHTML = '<p class="hint">' + LB3.esc(e.message || '') + '</p>'; } }
    }
    body.querySelector('.lb3-set-tabs').onclick = function (e) {
      var b = e.target.closest('[data-sec]');
      if (b) paint(b.dataset.sec);
    };
    paint(activeId);
  };

  /* ---------- core settings sections ---------- */
  LB3.addSection({
    id: 'general', label: 'عام', icon: 'sliders',
    render: function (box) {
      box.innerHTML =
        '<div class="lb3-row"><div><b>' + LB3.esc(LB3.t('لغة الواجهة')) + '</b><p class="hint">' + LB3.esc(LB3.t('عربي أو إنجليزي — الاتجاه بيتغيّر تلقائي.')) + '</p></div>' +
        '<div class="lb3-seg"><button class="btn sm' + (LB3.lang === 'ar' ? ' primary' : '') + '" data-lang="ar">عربي</button>' +
        '<button class="btn sm' + (LB3.lang === 'en' ? ' primary' : '') + '" data-lang="en">English</button></div></div>' +
        '<div class="lb3-row"><div><b>' + LB3.esc(LB3.t('تثبيت التطبيق')) + '</b><p class="hint">' + LB3.esc(LB3.t('ثبّت Linkboard كتطبيق على الموبايل أو الكمبيوتر.')) + '</p></div>' +
        '<button class="btn sm" id="lb3-install">' + LB3.esc(LB3.t('تثبيت')) + '</button></div>' +
        '<div class="lb3-row"><div><b>' + LB3.esc(LB3.t('الحساب')) + '</b><p class="hint" dir="ltr">' + LB3.esc((DB.S.user && DB.S.user.email) || '') + '</p></div></div>' +
        '<div class="lb3-row"><div><b>' + LB3.esc(LB3.t('نسخة التطبيق')) + '</b><p class="hint" dir="ltr">' + LB3.esc(LB3.build()) + '</p></div>' +
        '<button class="btn sm" id="lb3-check-update">' + LB3.esc(LB3.t('فحص التحديثات')) + '</button></div>';
      box.querySelectorAll('[data-lang]').forEach(function (b) {
        b.onclick = function () { LB3.setLang(b.dataset.lang); };
      });
      var upd = box.querySelector('#lb3-check-update');
      if (upd) upd.onclick = function () { if (window.LB_UPDATE) { upd.textContent = LB3.t('بيفحص…'); window.LB_UPDATE.check(true); setTimeout(function () { upd.textContent = LB3.t('فحص التحديثات'); }, 1600); } };
      var inst = box.querySelector('#lb3-install');
      if (inst) inst.onclick = function () { if (window.LB3PWA && LB3PWA.install) LB3PWA.install(); else LB3.toast(LB3.t('التثبيت مش متاح في المتصفح ده')); };
    }
  });

  /* ---------- sidebar entry ---------- */
  LB3.css('.lb3-set{min-width:520px;max-width:640px}.lb3-set-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:2px 0 14px}' +
    '.lb3-set-tab{display:flex;align-items:center;gap:6px;border:1px solid var(--border);background:var(--surface-2);color:var(--text);border-radius:10px;padding:7px 11px;font:inherit;font-size:13px;cursor:pointer}' +
    '.lb3-set-tab.on{background:var(--accent);color:#fff;border-color:transparent}' +
    '.lb3-row{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:11px 0;border-bottom:1px solid var(--border)}' +
    '.lb3-row:last-child{border-bottom:0}.lb3-row b{font-size:14px}.lb3-row .hint{margin:3px 0 0}' +
    '.lb3-seg{display:flex;gap:6px}.lb3-set-body{max-height:56vh;overflow:auto}' +
    '@media(max-width:640px){.lb3-set{min-width:0;width:100%}}');

  function mountSidebar() {
    var foot = document.querySelector('.side-foot');
    if (!foot || document.getElementById('lb3-settings-btn')) return;
    var btn = LB3.el('<button class="side-btn" id="lb3-settings-btn">' + LB3.icon('sliders') + '<span>' + LB3.esc(LB3.t('الإعدادات')) + '</span></button>');
    var userRow = foot.querySelector('.user-row');
    if (userRow) foot.insertBefore(btn, userRow); else foot.appendChild(btn);
    btn.onclick = function () { LB3.openSettings(); if (window.UI) UI.closeDrawer(); };
  }

  /* ---------- module loader ---------- */
  var MODULES = ['i18n', 'docs', 'snapshots', 'social', 'ai', 'widgets3', 'drag', 'pwa', 'extras'];

  function loadOne(name) {
    var url = 'js/' + name + '.js?v=12';
    return fetch(url, { method: 'HEAD' }).then(function (r) {
      if (!r.ok) return null;
      return new Promise(function (res) {
        var s = document.createElement('script');
        s.src = url;
        s.async = false;
        s.onload = res;
        s.onerror = res;
        document.body.appendChild(s);
      });
    }).catch(function () { return null; });
  }

  LB3.boot = async function () {
    wrapRender();
    try { var saved = localStorage.getItem('lb-lang'); if (saved) LB3.lang = saved === 'en' ? 'en' : 'ar'; } catch (e) {}
    for (var i = 0; i < MODULES.length; i++) await loadOne(MODULES[i]);
    Object.keys(LB3.modules).forEach(function (k) {
      try { if (LB3.modules[k].init) LB3.modules[k].init(); } catch (e) { console.warn('[lb3] init ' + k, e && e.message); }
    });
    LB3.ready = true;
    LB3.hook(mountSidebar);
    if (window.DB && DB.S.ready) { LB3.loadSettings().catch(function () {}); }
    if (window.UI && DB.S.ready) UI.render();
  };

  /* first paint: wait for the app shell, then boot */
  function whenReady() {
    if (window.UI && window.DB && DB.S.ready) { LB3.boot(); return; }
    if (window.UI && !DB.S.ready) {
      /* the app renders after sign-in; retry until ready */
      setTimeout(whenReady, 400);
      return;
    }
    setTimeout(whenReady, 200);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', whenReady);
  else whenReady();
})();
