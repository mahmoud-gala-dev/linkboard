/* Linkboard v3 — teams: invite links with roles (viewer / editor / owner), member list,
   and a "shared with me" view. No email needed: the invite link is the invitation. */
(function () {
  var shared = [];          /* pages shared with me (my_shared_pages) */
  var sharedLoaded = false;

  LB3.css(
    '.lb3-mem{display:flex;flex-direction:column;gap:8px;min-width:460px;max-width:620px}' +
    '.lb3-mrow{display:flex;align-items:center;gap:10px;border:1px solid var(--border);border-radius:10px;padding:8px 10px}' +
    '.lb3-mrow .av{width:30px;height:30px;border-radius:50%;background:var(--accent);color:#fff;display:grid;place-items:center;font-size:13px;font-weight:700;flex:none}' +
    '.lb3-mrow .meta{flex:1;min-width:0}.lb3-mrow .nm{font-size:13px;font-weight:600}.lb3-mrow .em{font-size:11px;color:var(--muted);direction:ltr;text-align:start}' +
    '.lb3-invite{display:flex;gap:6px;align-items:center;margin-top:6px;flex-wrap:wrap}' +
    '.lb3-invite input{flex:1;min-width:200px;direction:ltr}' +
    '.lb3-shared{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}' +
    '.lb3-shared .sp{border:1px solid var(--border);border-radius:14px;padding:14px;background:var(--surface);cursor:pointer}' +
    '.lb3-shared .sp:hover{border-color:var(--accent)}.lb3-shared .sp h4{margin:0 0 4px;font-size:15px}' +
    '.lb3-shared .sp .hint{margin:0}.lb3-shared .sp .role{margin-top:8px;display:inline-block;font-size:11px;padding:2px 8px;border-radius:99px;background:var(--surface-2);border:1px solid var(--border)}' +
    '@media(max-width:640px){.lb3-mem{min-width:0;width:100%}}'
  );

  function isMine(page) { return page && page.user_id === LB3.me(); }

  function roleOf(pageId) {
    var p = DB.byId('pages', pageId);
    if (p && isMine(p)) return 'owner';
    var s = shared.filter(function (x) { return x.id === pageId; })[0];
    return s ? s.role : null;
  }

  async function loadShared() {
    if (LB3.isDemo() || !LB3.me()) return;
    var r = await LB3.sb().rpc('my_shared_pages');
    if (r.error) { console.warn('[lb3 social]', r.error.message); return; }
    shared = r.data || [];
    sharedLoaded = true;
  }

  /* ---------- invite ---------- */
  async function makeInvite(pageId, role) {
    var r = await LB3.sb().from('invites').insert({ page_id: pageId, role: role, created_by: LB3.me() }).select().single();
    if (r.error) throw r.error;
    return r.data;
  }

  function inviteUrl(token) {
    return location.origin + location.pathname.replace(/index\.html$/, '') + '#/invite/' + token;
  }

  async function members(pageId) {
    var r = await LB3.sb().rpc('page_members_list', { p_page: pageId });
    if (r.error) throw r.error;
    return r.data || [];
  }

  async function membersDialog(page) {
    var role = roleOf(page.id) || (isMine(page) ? 'owner' : 'viewer');
    if (role !== 'owner') { LB3.toast(LB3.t('الأعضاء بيديرهم صاحب الصفحة بس')); return; }
    var list = [];
    try { list = await members(page.id); } catch (e) { LB3.toast(e.message || String(e)); return; }

    var body = '<div class="lb3-mem"><div id="lb3-members"></div>' +
      '<div style="border-top:1px solid var(--border);padding-top:12px">' +
      '<b style="font-size:13px">' + LB3.esc(LB3.t('دعوة بالرابط')) + '</b>' +
      '<p class="hint">' + LB3.esc(LB3.t('اعمل رابط وابعته لأي حد — يفتح الصفحة بصلاحية محددة. الإيميل مش مطلوب.')) + '</p>' +
      '<div class="lb3-invite"><select id="lb3-inv-role"><option value="viewer">' + LB3.esc(LB3.t('مشاهد — يقرأ بس')) + '</option>' +
      '<option value="editor">' + LB3.esc(LB3.t('محرر — يضيف ويعدل')) + '</option></select>' +
      '<button class="btn primary sm" id="lb3-inv-make">' + LB3.esc(LB3.t('اعمل رابط دعوة')) + '</button></div>' +
      '<div class="lb3-invite" id="lb3-inv-out" hidden><input id="lb3-inv-url" readonly dir="ltr"><button class="btn sm" id="lb3-inv-copy">' + LB3.esc(LB3.t('نسخ')) + '</button></div>' +
      '</div></div>';

    UI.modal({
      icon: 'share',
      title: LB3.t('الأعضاء') + ': ' + (page.title || ''),
      body: body,
      noCancel: true,
      actions: [{ label: LB3.t('إغلاق'), cls: 'ghost', action: function () {} }],
      onOpen: function (card) {
        var box = card.querySelector('#lb3-members');
        function paint() {
          box.innerHTML = list.length ? list.map(function (m) {
            var initial = String(m.name || m.email || '?').trim().charAt(0).toUpperCase();
            return '<div class="lb3-mrow" data-u="' + m.user_id + '"><div class="av">' + LB3.esc(initial) + '</div>' +
              '<div class="meta"><div class="nm">' + LB3.esc(m.name || '') + '</div><div class="em">' + LB3.esc(m.email || '') + '</div></div>' +
              '<select data-role="' + m.user_id + '">' +
              ['viewer', 'editor'].map(function (r) {
                return '<option value="' + r + '"' + (m.role === r ? ' selected' : '') + '>' + LB3.esc(LB3.t(r === 'viewer' ? 'مشاهد' : 'محرر')) + '</option>';
              }).join('') + '</select>' +
              '<button class="btn sm danger" data-rm="' + m.user_id + '">' + LB3.icon('x', 'sm') + '</button></div>';
          }).join('') : '<p class="hint">' + LB3.esc(LB3.t('لسه محدش انضم. ابعت رابط الدعوة.')) + '</p>';

          box.querySelectorAll('[data-role]').forEach(function (sel) {
            sel.onchange = async function () {
              var r = await LB3.sb().rpc('set_member_role', { p_page: page.id, p_user: sel.dataset.role, p_role: sel.value });
              if (r.error) { LB3.toast(r.error.message); return; }
              LB3.toast(LB3.t('اتغيّرت الصلاحية'));
            };
          });
          box.querySelectorAll('[data-rm]').forEach(function (b) {
            b.onclick = async function () {
              if (!confirm(LB3.t('تشيل العضو ده من الصفحة؟'))) return;
              var r = await LB3.sb().rpc('remove_member', { p_page: page.id, p_user: b.dataset.rm });
              if (r.error) { LB3.toast(r.error.message); return; }
              list = list.filter(function (m) { return m.user_id !== b.dataset.rm; });
              paint(); LB3.toast(LB3.t('اتشال'));
            };
          });
        }
        paint();

        card.querySelector('#lb3-inv-make').onclick = async function () {
          var roleSel = card.querySelector('#lb3-inv-role').value;
          try {
            var inv = await makeInvite(page.id, roleSel);
            var out = card.querySelector('#lb3-inv-out');
            out.hidden = false;
            card.querySelector('#lb3-inv-url').value = inviteUrl(inv.token);
          } catch (e) { LB3.toast(LB3.t('مش قادر أعمل دعوة') + ': ' + (e.message || e)); }
        };
        card.querySelector('#lb3-inv-copy').onclick = function () {
          var inp = card.querySelector('#lb3-inv-url');
          inp.select();
          try { navigator.clipboard.writeText(inp.value); LB3.toast(LB3.t('اتنسخ')); } catch (e) { document.execCommand('copy'); }
        };
      }
    });
  }

  /* ---------- accepting an invite ---------- */
  async function acceptFromHash() {
    var m = (location.hash || '').match(/^#\/invite\/([A-Za-z0-9]+)/);
    if (!m) return false;
    var token = m[1];
    history.replaceState(null, '', location.pathname);
    if (!DB.S.user) { LB3._pendingInvite = token; return false; }
    try {
      var r = await LB3.sb().rpc('accept_invite', { p_token: token });
      if (r.error) throw r.error;
      var d = r.data || {};
      if (d.error) {
        LB3.toast(LB3.t(d.error === 'expired' ? 'الدعوة انتهت' : 'الدعوة مش موجودة'));
        return true;
      }
      await DB.load();
      await loadShared();
      DB.S.pageId = d.page_id;
      DB.S.route = 'page';
      LB3.toast(LB3.t('اتضفت للصفحة') + ': ' + (d.title || ''));
      UI.render();
    } catch (e) {
      LB3.toast(LB3.t('مش قادر أقبل الدعوة') + ': ' + (e.message || e));
    }
    return true;
  }

  /* ---------- shared-with-me view ---------- */
  function renderShared() {
    var head = document.getElementById('page-head');
    var box = document.getElementById('content');
    if (head) {
      head.innerHTML = '<div class="ph-icon">' + LB3.icon('share') + '</div>' +
        '<div class="ph-text"><h1>' + LB3.esc(LB3.t('مشترك معايا')) + '</h1>' +
        '<div class="sub"><span>' + shared.length + ' ' + LB3.esc(LB3.t('صفحة')) + '</span></div></div>';
    }
    if (!box) return;
    if (!shared.length) {
      box.innerHTML = '<div class="empty"><div class="empty-art">' + UI.emptyArt() + '</div>' +
        '<h3>' + LB3.esc(LB3.t('مفيش صفحات مشتركة')) + '</h3>' +
        '<p>' + LB3.esc(LB3.t('لما حد يدعوك لصفحة، هتلاقيها هنا.')) + '</p></div>';
      return;
    }
    box.innerHTML = '<div class="lb3-shared">' + shared.map(function (p) {
      return '<div class="sp" data-page="' + p.id + '"><h4>' + LB3.esc(p.title || '') + '</h4>' +
        '<p class="hint">' + LB3.esc(LB3.t('من') + ' ' + (p.owner_name || '') + ' · ' + (p.link_count || 0) + ' ' + LB3.t('رابط')) + '</p>' +
        '<span class="role">' + LB3.esc(LB3.t(p.role === 'editor' ? 'محرر' : 'مشاهد')) + '</span></div>';
    }).join('') + '</div>';
    box.querySelectorAll('.sp').forEach(function (el) {
      el.onclick = function () {
        DB.S.pageId = el.dataset.page;
        DB.S.route = 'page';
        UI.render();
      };
    });
  }

  /* ---------- page-head members button ---------- */
  function paintHead() {
    var actions = document.querySelector('.ph-actions');
    if (!actions || DB.S.route !== 'page') return;
    var page = DB.currentPage();
    if (!page) return;
    var role = roleOf(page.id);
    if (actions.querySelector('#lb3-members-btn')) {
      var old = actions.querySelector('#lb3-members-btn');
      old.style.display = role === 'owner' ? '' : 'none';
      return;
    }
    var b = LB3.el('<button class="btn" id="lb3-members-btn" title="' + LB3.esc(LB3.t('الأعضاء والدعوات')) + '">' +
      LB3.icon('share') + LB3.esc(LB3.t('الأعضاء')) + '</button>');
    actions.insertBefore(b, actions.firstChild);
    b.onclick = function () {
      var p = DB.currentPage();
      if (p) membersDialog(p);
    };
    b.style.display = role === 'owner' ? '' : 'none';
  }

  function paintSidebar() {
    var foot = document.querySelector('.side-foot');
    if (!foot || document.getElementById('lb3-shared-btn')) return;
    var b = LB3.el('<button class="side-btn" id="lb3-shared-btn">' + LB3.icon('share') + '<span>' + LB3.esc(LB3.t('مشترك معايا')) + '</span><span class="pill" id="lb3-shared-count">0</span></button>');
    var anchor = foot.querySelector('[data-route="discover"]');
    if (anchor) foot.insertBefore(b, anchor); else foot.insertBefore(b, foot.firstChild);
    b.onclick = function () {
      DB.S.route = 'shared';
      UI.render();
      if (window.UI) UI.closeDrawer();
    };
  }

  LB3.register('social', {
    init: function () {
      LB3.hook(function () {
        paintSidebar();
        var cnt = document.getElementById('lb3-shared-count');
        if (cnt) { cnt.textContent = shared.length; cnt.classList.toggle('hidden', !shared.length); }
        if (DB.S.route === 'shared') { renderShared(); return; }
        paintHead();
      });
      loadShared().then(function () { if (window.UI && DB.S.ready) UI.render(); }).catch(function () {});
      setTimeout(acceptFromHash, 1200);
      LB3.hook(function () { if (LB3._pendingInvite && DB.S.user) { var t = LB3._pendingInvite; LB3._pendingInvite = null; location.hash = '#/invite/' + t; acceptFromHash(); } });
    },
    roleOf: roleOf,
    shared: function () { return shared; },
    reload: loadShared,
    membersDialog: membersDialog
  });
})();
