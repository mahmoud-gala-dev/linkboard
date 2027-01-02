/* Linkboard — dialogs, menus, actions, import/export, trash, stats */
(function () {
  const U = window.UI, esc = U.esc, $ = U.$, $$ = U.$$;

  function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }

  function download(filename, text, mime) {
    const blob = new Blob([text], { type: mime || 'application/octet-stream' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }

  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); U.toast('اتنسخ'); }
    catch (e) { U.toast('مش قادر أنسخ — انسخ يدوي'); }
  }

  /* ---------------- open ---------------- */
  function openLink(link) {
    DB.recordClick(link.id);
    window.open(link.url, '_blank', 'noopener');
  }
  function openGroup(groupId) {
    const g = DB.byId('groups', groupId);
    const ids = DB.groupLinkIds(groupId);
    const links = ids.map(function (id) { return DB.byId('links', id); }).filter(Boolean);
    if (!links.length) return U.toast('المجموعة فاضية');
    const mode = g && g.open_mode === 'window' ? 'width=1280,height=860' : '';
    links.forEach(function (l, i) {
      setTimeout(function () {
        window.open(l.url, '_blank', mode || 'noopener');
        DB.recordClick(l.id);
      }, i * 120);
    });
    U.toast('بيفتح ' + links.length + ' رابط');
  }

  /* ---------------- menus ---------------- */
  function linkMenu(x, y, link) {
    const tags = DB.tagsOfLink(link.id);
    const gl = DB.S.groupLinks.find(function (g) { return g.link_id === link.id; });
    const items = [
      { icon: '↗', label: 'فتح', action: function () { openLink(link); } },
      { icon: '🔗', label: 'نسخ الرابط', action: function () { copyText(link.url); } },
      { icon: '✏️', label: 'تعديل', action: function () { linkDialog(link); } },
      { icon: '📁', label: gl ? 'نقل لمجموعة تانية' : 'إضافة لمجموعة', action: function () { groupPickDialog(link); } },
      { icon: '🏷️', label: 'وسوم', action: function () { tagsDialog(link); } },
      { icon: '🔍', label: 'افحص الرابط', action: function () { Widgets.checkOne(link); } },
      { icon: '📊', label: 'كليكات: ' + (link.click_count || 0), action: function () { U.toast('اتفتح ' + (link.click_count || 0) + ' مرة' + (link.last_clicked_at ? ' · آخر مرة ' + new Date(link.last_clicked_at).toLocaleString('ar-EG') : '')); } },
      { icon: '📋', label: 'نسخ العنوان', action: function () { copyText(link.title); } },
      { sep: true },
      { icon: '🗑️', label: 'حذف (لسلة المحذوفات)', danger: true, action: function () { trashWithUndo(link); } }
    ];
    if (tags.length) items.splice(6, 0, { icon: '🚫', label: 'شيل الوسوم', action: async function () { for (const t of tags) await DB.removeLinkTag(link.id, t.id); } });
    U.openMenu(x, y, items);
  }

  function groupMenu(x, y, group) {
    if (!group) return;
    U.openMenu(x, y, [
      { icon: '↗', label: 'فتح كل روابط المجموعة', action: function () { openGroup(group.id); } },
      { icon: '✏️', label: 'تعديل المجموعة', action: function () { groupDialog(group); } },
      { icon: '🪟', label: group.open_mode === 'window' ? 'افتح في تاب واحد' : 'افتح في نافذة واحدة', action: function () { DB.update('groups', group.id, { open_mode: group.open_mode === 'window' ? 'tabs' : 'window' }); } },
      { sep: true },
      { icon: '🗑️', label: 'حذف المجموعة', danger: true, action: async function () { if (confirm('تحذف المجموعة؟ الروابط هتفضل موجودة.')) await DB.remove('groups', group.id); } }
    ]);
  }

  function canvasMenu(x, y) {
    U.openMenu(x, y, [
      { icon: '＋', label: 'رابط جديد', action: function () { linkDialog(); } },
      { icon: '📁', label: 'مجموعة جديدة', action: function () { groupDialog(); } },
      { icon: '🧩', label: 'ودجة جديدة', action: function () { Widgets.widgetDialog(); } },
      { sep: true },
      { icon: '🔍', label: 'افحص كل الروابط', action: function () { Widgets.checkAll(); } },
      { icon: '👯', label: 'كشف الروابط المكررة', action: function () { showDuplicates(); } }
    ]);
  }

  function pageMenu(x, y, page) {
    U.openMenu(x, y, [
      { icon: '✏️', label: 'تعديل الصفحة', action: function () { pageDialog(page); } },
      { icon: '🔗', label: 'مشاركة الصفحة', action: function () { shareDialog(page); } },
      { icon: '🔒', label: 'كلمة سر للصفحة', action: function () { pagePasswordDialog(page); } },
      { icon: '🖨️', label: 'طباعة / PDF', action: function () { window.print(); } },
      { sep: true },
      { icon: '🗑️', label: 'حذف الصفحة', danger: true, action: async function () {
        if (!confirm('تحذف الصفحة وكل روابطها؟')) return;
        await DB.remove('pages', page.id);
        DB.S.pageId = (DB.pagesOf(DB.S.wsId)[0] || {}).id || null;
        U.render();
      } }
    ]);
  }

  /* ---------------- page password ---------------- */
  function pagePasswordDialog(page) {
    const existing = DB.S.shares.find(function (s) { return s.page_id === page.id; });
    if (!existing) {
      U.toast('اعمل مشاركة للصفحة الأول، وبعدين تقدر تقفلها بكلمة سر');
      return shareDialog(page);
    }
    const locked = !!existing.pass_hash;
    U.modal({
      icon: 'sliders',
      title: 'كلمة سر: ' + page.title,
      body: '<div class="form-grid">' +
        '<p class="hint">' + (locked ? 'الصفحة مقفولة بكلمة سر حاليًا. اكتب كلمة سر جديدة أو سيبها فاضية وشيل القفل.' : 'مفيش قفل. اكتب كلمة سر وهتتطلب من أي حد يفتح رابط المشاركة.') + '</p>' +
        '<label class="field"><span>كلمة السر</span><input id="pp-pass" type="password" placeholder="••••••" autocomplete="new-password"></label></div>',
      actions: [{ label: locked ? 'حفظ / إزالة' : 'قفل', cls: 'primary', action: async function (card) {
        const v = $('#pp-pass', card).value.trim();
        const hash = v ? await V2.sha256(v) : null;
        await DB.update('shares', existing.id, { pass_hash: hash });
        U.toast(hash ? 'اتقفلت بكلمة سر' : 'اتشال القفل');
      } }]
    });
  }

  /* ---------------- link dialog ---------------- */
  function linkDialog(link) {
    const isEdit = !!link;
    const cur = link || {};
    const groups = DB.groupsOf(DB.S.pageId);
    const curGroup = link ? (DB.S.groupLinks.find(function (g) { return g.link_id === link.id; }) || {}).group_id : '';
    const body =
      '<div class="form-grid">' +
      '<label class="field"><span>الرابط</span><div class="share-link"><input id="f-url" dir="ltr" placeholder="https://…" value="' + esc(cur.url || '') + '"><button class="btn" type="button" id="f-paste" title="لصق من الحافظة">لصق</button></div></label>' +
      '<label class="field"><span>العنوان</span><input id="f-title" placeholder="اسم الرابط" value="' + esc(cur.title || '') + '"></label>' +
      '<details class="adv"><summary>خيارات إضافية — وصف، أيقونة، مجموعة، وسوم</summary>' +
      '<label class="field"><span>وصف (اختياري)</span><textarea id="f-desc" rows="2">' + esc(cur.description || '') + '</textarea></label>' +
      '<div class="row2">' +
      '<label class="field"><span>الأيقونة</span><div class="icon-pick"><button type="button" class="btn" id="f-icon-btn"><span class="icon-pick-prev" id="f-icon-prev"></span><span>اختر أيقونة</span></button><input type="hidden" id="f-icon" value="' + esc(cur.icon || '') + '"></div></label>' +
      '<label class="field"><span>المجموعة</span><select id="f-group"><option value="">بدون</option>' +
      groups.map(function (g) { return '<option value="' + g.id + '"' + (g.id === curGroup ? ' selected' : '') + '>' + esc(g.name) + '</option>'; }).join('') +
      '</select></label></div>' +
      '<label class="field"><span>وسوم (فاصلة بينهم)</span><input id="f-tags" placeholder="عمل, تعلم" value="' + esc((isEdit ? DB.tagsOfLink(link.id).map(function (t) { return t.name; }).join(', ') : '')) + '"></label>' +
      '</details>' +
      '</div>';
    U.modal({
      icon: 'link',
      title: isEdit ? 'تعديل الرابط' : 'رابط جديد',
      body: body,
      actions: [{ label: isEdit ? 'حفظ' : 'إضافة', cls: 'primary', action: save }],
      onOpen: function (card) {
        const url = $('#f-url', card), title = $('#f-title', card);
        const pasteBtn = $('#f-paste', card);
        if (pasteBtn) pasteBtn.onclick = async function () {
          try {
            const t = (await navigator.clipboard.readText()).trim();
            if (!t) return U.toast('الحافظة فاضية');
            url.value = t;
            if (!title.value.trim()) title.value = U.hostOf(t) || '';
          } catch (e) { U.toast('المتصفح منع القراءة من الحافظة — الصق يدوي'); }
        };
        url.addEventListener('blur', function () {
          if (!title.value.trim() && url.value.trim()) {
            let guess = U.hostOf(url.value) || url.value;
            title.value = guess;
          }
          if (url.value.trim() && !/^https?:\/\//i.test(url.value.trim())) url.value = 'https://' + url.value.trim();
        });
        const iconPrev = $('#f-icon-prev', card), iconInput = $('#f-icon', card);
        const paintIcon = function () {
          const v = iconInput.value;
          if (v && window.ICONLIB) {
            const lib = window.ICONLIB.render(v);
            iconPrev.innerHTML = lib || (/^https?:|^data:/.test(v) ? '<img src="' + U.esc(v) + '" alt="">' : U.esc(v));
          } else iconPrev.innerHTML = '<span class="muted-dot">•</span>';
        };
        paintIcon();
        $('#f-icon-btn', card).onclick = function () {
          window.ICONLIB.open({ value: iconInput.value, onPick: function (v) { iconInput.value = v; paintIcon(); } });
        };
        if (isEdit) { const d = card.querySelector('.adv'); if (d) d.open = true; }
        [url, title].forEach(function (el) {
          el.addEventListener('keydown', function (e) {
            if (e.key === 'Enter') { e.preventDefault(); const b = card.querySelector('.modal-actions .btn.primary'); if (b) b.click(); }
          });
        });
        setTimeout(function () { url.focus(); }, 40);
        if (!isEdit && !url.value) {
          try {
            navigator.clipboard.readText().then(function (t) {
              const v = String(t || '').trim();
              if (/^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(\/\S*)?$/i.test(v)) {
                url.value = v;
                title.value = U.hostOf(v) || '';
                U.toast('لقيت رابط في الحافظة');
              }
            }).catch(function () {});
          } catch (e) { /* ignore */ }
        }
      }
    });

    async function save(card) {
      let url = $('#f-url', card).value.trim();
      const title = $('#f-title', card).value.trim();
      if (!url) { U.toast('اكتب الرابط'); return false; }
      if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
      const data = {
        url: url,
        title: title || U.hostOf(url) || url,
        description: $('#f-desc', card).value.trim() || null,
        icon: $('#f-icon', card).value.trim() || null
      };
      const groupId = $('#f-group', card).value;
      const tagNames = $('#f-tags', card).value.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
      try {
        let row;
        if (isEdit) row = await DB.update('links', link.id, data);
        else row = await DB.addLink(DB.S.pageId, data);
        if (groupId !== undefined) await DB.setLinkGroup(row.id, groupId || null);
        for (const t of tagNames) await DB.addLinkTag(row.id, t);
        U.render();
      } catch (e) { U.toast('خطأ: ' + (e.message || e)); return false; }
    }
  }

  /* ---------------- tags ---------------- */
  function tagsDialog(link) {
    const tags = DB.tagsOfLink(link.id);
    const all = DB.S.tags;
    U.modal({
      icon: 'tag',
      title: 'وسوم: ' + link.title,
      body: '<div class="chips" id="tag-chips">' +
        all.map(function (t) {
          const on = tags.some(function (x) { return x.id === t.id; });
          return '<button class="chip' + (on ? ' on' : '') + '" data-tag="' + t.id + '">' + esc(t.name) + '</button>';
        }).join('') + '</div>' +
        '<div class="share-link" style="margin-top:12px"><input id="new-tag" placeholder="وسم جديد…"><button class="btn" id="add-tag">إضافة</button></div>',
      actions: [{ label: 'تم', cls: 'primary' }],
      onOpen: function (card) {
        card.querySelectorAll('.chip').forEach(function (c) {
          c.onclick = async function () {
            const tid = c.dataset.tag;
            if (c.classList.contains('on')) { await DB.removeLinkTag(link.id, tid); c.classList.remove('on'); }
            else { const t = DB.S.tags.find(function (x) { return x.id === tid; }); await DB.addLinkTag(link.id, t.name); c.classList.add('on'); }
            U.render();
          };
        });
        $('#add-tag', card).onclick = async function () {
          const v = $('#new-tag', card).value.trim();
          if (!v) return;
          await DB.addLinkTag(link.id, v);
          $('#new-tag', card).value = '';
          U.render();
          U.toast('اتضاف الوسم');
        };
      }
    });
  }

  function groupPickDialog(link) {
    const groups = DB.groupsOf(DB.S.pageId);
    if (!groups.length) { U.toast('مفيش مجموعات — اعمل مجموعة الأول'); return groupDialog(); }
    U.modal({
      icon: 'folder',
      title: 'اختار مجموعة',
      body: '<div class="chips">' + groups.map(function (g) {
        return '<button class="chip" data-g="' + g.id + '">' + esc((g.icon || '📁') + ' ' + g.name) + '</button>';
      }).join('') + '<button class="chip" data-g="">بدون</button></div>',
      actions: [{ label: 'إغلاق', cls: 'ghost' }],
      onOpen: function (card) {
        card.querySelectorAll('.chip').forEach(function (c) {
          c.onclick = async function () { await DB.setLinkGroup(link.id, c.dataset.g || null); U.closeModal(); U.render(); };
        });
      }
    });
  }

  /* ---------------- group / page / workspace dialogs ---------------- */
  function groupDialog(group) {
    const isEdit = !!group;
    const cur = group || {};
    U.modal({
      icon: 'folder',
      title: isEdit ? 'تعديل المجموعة' : 'مجموعة جديدة',
      body: '<div class="form-grid">' +
        '<label class="field"><span>الاسم</span><input id="g-name" value="' + esc(cur.name || '') + '"></label>' +
        '<div class="row2"><label class="field"><span>الأيقونة</span><div class="icon-pick"><button type="button" class="btn" id="g-icon-btn"><span class="icon-pick-prev" id="g-icon-prev"></span><span>اختر أيقونة</span></button><input type="hidden" id="g-icon" value="' + esc(cur.icon || '') + '"></div></label>' +
        '<label class="field"><span>فتح الروابط</span><select id="g-mode"><option value="tabs"' + (cur.open_mode === 'window' ? '' : ' selected') + '>تابات منفصلة</option><option value="window"' + (cur.open_mode === 'window' ? ' selected' : '') + '>نافذة واحدة</option></select></label></div></div>',
      onOpen: function (card) {
        const iconInput = $('#g-icon', card), iconPrev = $('#g-icon-prev', card);
        const paintIcon = function () {
          const v = iconInput.value;
          iconPrev.innerHTML = v && window.ICONLIB ? (window.ICONLIB.render(v) || (/^https?:|^data:/.test(v) ? '<img src="' + U.esc(v) + '" alt="">' : U.esc(v))) : '<span class="muted-dot">•</span>';
        };
        paintIcon();
        $('#g-icon-btn', card).onclick = function () {
          window.ICONLIB.open({ value: iconInput.value, onPick: function (v) { iconInput.value = v; paintIcon(); } });
        };
      },
      actions: [{ label: 'حفظ', cls: 'primary', action: async function (card) {
        const name = $('#g-name', card).value.trim();
        if (!name) { U.toast('اكتب اسم'); return false; }
        const data = { name: name, icon: $('#g-icon', card).value.trim() || '📁', open_mode: $('#g-mode', card).value };
        void 0;
        if (isEdit) await DB.update('groups', group.id, data);
        else await DB.addGroup(DB.S.pageId, data);
        U.render();
      } }]
    });
  }

  function pageDialog(page) {
    const isEdit = !!page;
    const cur = page || {};
    U.modal({
      icon: 'note',
      title: isEdit ? 'تعديل الصفحة' : 'صفحة جديدة',
      body: '<div class="form-grid"><label class="field"><span>العنوان</span><input id="p-title" value="' + esc(cur.title || '') + '"></label>' +
        '<label class="field"><span>إيموجي</span><input id="p-icon" maxlength="4" value="' + esc(cur.icon || '📄') + '"></label></div>',
      actions: [{ label: 'حفظ', cls: 'primary', action: async function (card) {
        const title = $('#p-title', card).value.trim();
        if (!title) { U.toast('اكتب عنوان'); return false; }
        if (isEdit) await DB.update('pages', page.id, { title: title, icon: $('#p-icon', card).value.trim() || '📄' });
        else {
          const pos = DB.pagesOf(DB.S.wsId).length;
          const row = await DB.insert('pages', { workspace_id: DB.S.wsId, title: title, icon: $('#p-icon', card).value.trim() || '📄', position: pos });
          DB.S.pageId = row.id;
        }
        U.render();
      } }]
    });
  }

  function workspaceDialog(ws) {
    const isEdit = !!ws;
    const cur = ws || {};
    U.modal({
      icon: 'layers',
      title: isEdit ? 'تعديل مساحة العمل' : 'مساحة عمل جديدة',
      body: '<div class="form-grid"><label class="field"><span>الاسم</span><input id="w-name" value="' + esc(cur.name || '') + '"></label>' +
        '<label class="field"><span>إيموجي</span><input id="w-icon" maxlength="4" value="' + esc(cur.icon || '🗂️') + '"></label></div>',
      actions: [{ label: 'حفظ', cls: 'primary', action: async function (card) {
        const name = $('#w-name', card).value.trim();
        if (!name) { U.toast('اكتب اسم'); return false; }
        if (isEdit) await DB.update('workspaces', ws.id, { name: name, icon: $('#w-icon', card).value.trim() || '🗂️' });
        else {
          const row = await DB.insert('workspaces', { name: name, icon: $('#w-icon', card).value.trim() || '🗂️', position: DB.S.workspaces.length });
          DB.S.wsId = row.id;
          const p = await DB.insert('pages', { workspace_id: row.id, title: 'الرئيسية', icon: '🏠', position: 0 });
          DB.S.pageId = p.id;
        }
        U.render();
      } }]
    });
  }

  /* ---------------- share ---------------- */
  function shareLink(token) {
    const base = location.origin + location.pathname.replace(/index\.html$/, '');
    return base + '#/s/' + token;
  }

  function shareDialog(page) {
    page = page || DB.currentPage();
    if (!page) return;
    const existing = DB.S.shares.find(function (s) { return s.page_id === page.id; });
    const mode = existing ? existing.mode : 'private';
    const allow = existing ? existing.allow_copy : false;
    U.modal({
      icon: 'share',
      title: 'مشاركة: ' + page.title,
      body: '<div class="form-grid">' +
        '<label class="field"><span>نوع المشاركة</span><select id="s-mode">' +
        '<option value="private"' + (mode === 'private' ? ' selected' : '') + '>خاصة (مش مشتركة)</option>' +
        '<option value="read"' + (mode === 'read' ? ' selected' : '') + '>رابط قراءة فقط</option>' +
        '<option value="public"' + (mode === 'public' ? ' selected' : '') + '>عامة (قراءة + نسخ + تظهر في الصفحات العامة)</option>' +
        '</select></label>' +
        '<label class="field" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" id="s-copy"' + (allow ? ' checked' : '') + '> السماح بنسخ الصفحة لمساحة المستخدم</label>' +
        '<label class="field"><span>كلمة سر للصفحة (اختياري)</span><input id="s-pass" type="password" autocomplete="new-password" placeholder="' + (existing && existing.pass_hash ? 'مقفولة — اكتب كلمة سر جديدة أو سيبها فاضية وتشيل القفل' : 'اتركها فاضية لو مش عايز قفل') + '"></label>' +
        '<div id="s-linkwrap"></div>' +
        '<p class="hint">رابط القراءة يفتح من غير تسجيل دخول. العامة بتسمح لأي حد داخل بـLinkboard ينسخ الصفحة عنده، وبتظهر في دليل الصفحات العامة.</p>' +
        '</div>',
      actions: [{ label: 'حفظ', cls: 'primary', action: async function (card) {
        const m = $('#s-mode', card).value;
        const ac = $('#s-copy', card).checked;
        if (m === 'private') { await DB.revokeShare(page.id); U.toast('اتلغت المشاركة'); U.render(); return; }
        const pass = $('#s-pass', card).value.trim();
        const hash = pass ? await V2.sha256(pass) : null;
        const s = await DB.createShare(page.id, m, ac, hash);
        const url = shareLink(s.token);
        $('#s-linkwrap', card).innerHTML = '<label class="field"><span>الرابط</span><div class="share-link"><input id="s-url" dir="ltr" readonly value="' + esc(url) + '"><button class="btn" type="button" id="s-copy-btn">نسخ</button></div></label>';
        $('#s-copy-btn', card).onclick = function () { copyText(url); };
        U.render();
        return false;
      } }],
      onOpen: function (card) {
        if (existing) {
          const url = shareLink(existing.token);
          $('#s-linkwrap', card).innerHTML = '<label class="field"><span>الرابط الحالي</span><div class="share-link"><input id="s-url" dir="ltr" readonly value="' + esc(url) + '"><button class="btn" type="button" id="s-copy-btn">نسخ</button></div></label>';
          $('#s-copy-btn', card).onclick = function () { copyText(url); };
        }
      }
    });
  }

  /* ---------------- data (export/import) ---------------- */
  function dataDialog() {
    U.modal({
      icon: 'download',
      title: 'تصدير / استيراد',
      body: '<div class="form-grid">' +
        '<button class="btn" id="x-json">⬇️ تصدير كل البيانات JSON</button>' +
        '<button class="btn" id="x-html">⬇️ تصدير الصفحة الحالية HTML (بوكماركات)</button>' +
        '<button class="btn" id="x-csv">⬇️ تصدير الصفحة الحالية CSV</button>' +
        '<button class="btn" id="x-md">⬇️ تصدير الصفحة الحالية Markdown</button>' +
        '<hr style="border:0;border-top:1px solid var(--line);margin:6px 0">' +
        '<button class="btn" id="i-html">⬆️ استيراد بوكماركات HTML</button>' +
        '<button class="btn" id="i-json">⬆️ استيراد JSON</button>' +
        '<button class="btn" id="i-csv">⬆️ استيراد CSV</button>' +
        '<button class="btn" id="i-md">⬆️ استيراد Markdown</button>' +
        '<button class="btn" id="i-bulk">➕ إضافة روابط متعددة (لصق قائمة)</button>' +
        '<p class="hint">استيراد HTML بيقرأ ملف البوكماركات اللي بيطلع من كروم/فايرفوكس، وبيعمل صفحة جديدة فيها المجلدات كمجموعات. CSV و Markdown بيدعموا ملفات بسيطة: عمود/سطر لكل رابط.</p>' +
        '</div>',
      actions: [{ label: 'إغلاق', cls: 'ghost' }],
      onOpen: function (card) {
        $('#x-json', card).onclick = function () {
          const S = DB.S;
          const dump = { app: 'linkboard', version: 2, exported_at: new Date().toISOString(), workspaces: S.workspaces, pages: S.pages, links: S.links, groups: S.groups, group_links: S.groupLinks, tags: S.tags, link_tags: S.linkTags, widgets: S.widgets };
          download('linkboard-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(dump, null, 2), 'application/json');
        };
        $('#x-html', card).onclick = function () { exportHtml(DB.S.pageId); };
        $('#x-csv', card).onclick = function () { exportCsv(DB.S.pageId); };
        $('#x-md', card).onclick = function () { exportMarkdown(DB.S.pageId); };
        $('#i-html', card).onclick = function () { pickFile('.html,text/html', importHtml); };
        $('#i-json', card).onclick = function () { pickFile('.json,application/json', importJson); };
        $('#i-csv', card).onclick = function () { pickFile('.csv,text/csv,text/plain', importCsv); };
        $('#i-md', card).onclick = function () { pickFile('.md,.markdown,.txt,text/plain', importMarkdown); };
        $('#i-bulk', card).onclick = function () { U.closeModal(); V2.bulkAddDialog(); };
      }
    });
  }

  /* ---------------- csv / markdown ---------------- */
  function pageRows(pageId) {
    const groups = DB.groupsOf(pageId);
    const gname = {};
    groups.forEach(function (g) { gname[g.id] = g.name; });
    return DB.linksOf(pageId).map(function (l) {
      const gl = DB.S.groupLinks.find(function (x) { return x.link_id === l.id; });
      return {
        title: l.title, url: l.url, description: l.description || '',
        group: (gl && gname[gl.group_id]) || '',
        tags: DB.tagsOfLink(l.id).map(function (t) { return t.name; }).join(' '),
        clicks: l.click_count || 0
      };
    });
  }
  function csvCell(v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }
  function exportCsv(pageId) {
    const page = DB.byId('pages', pageId);
    if (!page) return;
    const rows = pageRows(pageId);
    const head = ['العنوان', 'الرابط', 'الوصف', 'المجموعة', 'الوسوم', 'الكليكات'];
    const csv = [head.map(csvCell).join(',')].concat(rows.map(function (r) {
      return [r.title, r.url, r.description, r.group, r.tags, r.clicks].map(csvCell).join(',');
    })).join('\r\n');
    download('linkboard-' + page.title.replace(/\s+/g, '-') + '.csv', '\ufeff' + csv, 'text/csv;charset=utf-8');
  }
  function exportMarkdown(pageId) {
    const page = DB.byId('pages', pageId);
    if (!page) return;
    const rows = pageRows(pageId);
    const byGroup = {};
    rows.forEach(function (r) { (byGroup[r.group || ''] = byGroup[r.group || ''] || []).push(r); });
    let md = '# ' + page.title + '\n\n';
    Object.keys(byGroup).forEach(function (g) {
      md += '## ' + (g || 'بدون مجموعة') + '\n\n';
      byGroup[g].forEach(function (r) {
        md += '- [' + r.title + '](' + r.url + ')' + (r.description ? ' — ' + r.description : '') + (r.tags ? ' `' + r.tags + '`' : '') + '\n';
      });
      md += '\n';
    });
    download('linkboard-' + page.title.replace(/\s+/g, '-') + '.md', md, 'text/markdown;charset=utf-8');
  }

  function parseCsv(text) {
    const rows = [];
    let cur = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) {
        if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (ch === '"') q = false;
        else cell += ch;
      } else if (ch === '"') q = true;
      else if (ch === ',') { cur.push(cell); cell = ''; }
      else if (ch === '\n') { cur.push(cell); rows.push(cur); cur = []; cell = ''; }
      else if (ch !== '\r') cell += ch;
    }
    if (cell || cur.length) { cur.push(cell); rows.push(cur); }
    return rows.filter(function (r) { return r.some(function (c) { return String(c).trim(); }); });
  }

  function importRows(rows, name) {
    if (!rows.length) return U.toast('مفيش روابط في الملف');
    U.modal({
      title: 'استيراد ' + rows.length + ' رابط',
      body: '<p class="hint">هيتعمل صفحة جديدة بالروابط دي.</p><label class="field"><span>اسم الصفحة</span><input id="imp-name" value="' + esc(name || 'استيراد') + '"></label>',
      actions: [{ label: 'استورد', cls: 'primary', action: async function (card) {
        const title = $('#imp-name', card).value.trim() || 'استيراد';
        const pos = DB.pagesOf(DB.S.wsId).length;
        const page = await DB.insert('pages', { workspace_id: DB.S.wsId, title: title, icon: '📥', position: pos });
        let n = 0;
        for (const r of rows) {
          if (!r.url || !/^https?:/i.test(r.url)) continue;
          const row = await DB.addLink(page.id, { url: r.url, title: r.title || U.hostOf(r.url) });
          if (r.group) {
            let g = DB.groupsOf(page.id).find(function (x) { return x.name === r.group; });
            if (!g) g = await DB.addGroup(page.id, { name: r.group, icon: '📁' });
            await DB.setLinkGroup(row.id, g.id);
          }
          if (r.tags) for (const t of String(r.tags).split(/[,\s]+/).filter(Boolean)) await DB.addLinkTag(row.id, t);
          n++;
        }
        DB.S.pageId = page.id;
        U.render();
        U.toast('اتستورد ' + n + ' رابط');
      } }]
    });
  }

  function importCsv(text, filename) {
    const rows = parseCsv(text);
    if (!rows.length) return U.toast('ملف CSV فاضي');
    const header = rows[0].map(function (h) { return String(h).toLowerCase(); });
    const hasHeader = header.some(function (h) { return /url|link|رابط|title|عنوان|name/.test(h); });
    const idx = { url: -1, title: -1, group: -1, tags: -1, desc: -1 };
    if (hasHeader) {
      header.forEach(function (h, i) {
        if (idx.url < 0 && /url|link|رابط/.test(h)) idx.url = i;
        if (idx.title < 0 && /title|name|عنوان|اسم/.test(h)) idx.title = i;
        if (idx.group < 0 && /group|folder|مجموعة|مجلد/.test(h)) idx.group = i;
        if (idx.tags < 0 && /tag|وسم/.test(h)) idx.tags = i;
        if (idx.desc < 0 && /desc|وصف/.test(h)) idx.desc = i;
      });
    }
    const body = hasHeader ? rows.slice(1) : rows;
    const out = [];
    body.forEach(function (r) {
      let url = idx.url >= 0 ? r[idx.url] : '';
      if (!url) url = r.find(function (c) { return /^https?:\/\//i.test(String(c).trim()); }) || '';
      url = String(url || '').trim();
      if (!url) return;
      if (!/^https?:/i.test(url)) url = 'https://' + url;
      out.push({
        url: url,
        title: idx.title >= 0 ? String(r[idx.title] || '').trim() : '',
        group: idx.group >= 0 ? String(r[idx.group] || '').trim() : '',
        tags: idx.tags >= 0 ? String(r[idx.tags] || '').trim() : '',
        desc: idx.desc >= 0 ? String(r[idx.desc] || '').trim() : ''
      });
    });
    importRows(out, (filename || 'CSV').replace(/\.csv$/i, ''));
  }

  function importMarkdown(text, filename) {
    const out = [];
    let group = '';
    String(text || '').split(/\r?\n/).forEach(function (line) {
      const h = line.match(/^#{1,6}\s+(.*)$/);
      if (h) { group = h[1].trim(); return; }
      const md = line.match(/^\s*[-*+]\s*\[([^\]]+)\]\(([^)\s]+)\)/);
      if (md) { out.push({ title: md[1], url: md[2], group: group }); return; }
      const bare = line.match(/https?:\/\/[^\s)]+/);
      if (bare) out.push({ title: '', url: bare[0], group: group });
    });
    importRows(out, (filename || 'Markdown').replace(/\.(md|markdown|txt)$/i, ''));
  }

  function pickFile(accept, cb) {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = accept;
    inp.onchange = function () {
      const f = inp.files[0];
      if (!f) return;
      const fr = new FileReader();
      fr.onload = function () { cb(String(fr.result), f.name); };
      fr.readAsText(f);
    };
    inp.click();
  }

  function exportHtml(pageId) {
    const page = DB.byId('pages', pageId);
    if (!page) return;
    const groups = DB.groupsOf(pageId);
    const links = DB.linksOf(pageId);
    const byGroup = {};
    groups.forEach(function (g) { byGroup[g.id] = []; });
    const loose = [];
    links.forEach(function (l) {
      const gl = DB.S.groupLinks.find(function (x) { return x.link_id === l.id; });
      if (gl && byGroup[gl.group_id]) byGroup[gl.group_id].push(l); else loose.push(l);
    });
    const item = function (l) { return '      <DT><A HREF="' + esc(l.url) + '" ADD_DATE="' + Math.floor(new Date(l.created_at || Date.now()).getTime() / 1000) + '">' + esc(l.title) + '</A>\n'; };
    let html = '<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">\n<TITLE>Bookmarks</TITLE>\n<H1>Bookmarks</H1>\n<DL><p>\n';
    html += '  <DT><H3>' + esc(page.title) + '</H3>\n  <DL><p>\n';
    loose.forEach(function (l) { html += item(l); });
    groups.forEach(function (g) {
      html += '    <DT><H3>' + esc(g.name) + '</H3>\n    <DL><p>\n';
      (byGroup[g.id] || []).forEach(function (l) { html += item(l); });
      html += '    </DL><p>\n';
    });
    html += '  </DL><p>\n</DL><p>\n';
    download('linkboard-' + page.title.replace(/\s+/g, '-') + '.html', html, 'text/html');
  }

  function importHtml(text, filename) {
    const doc = new DOMParser().parseFromString(text, 'text/html');
    const folders = [];
    const walk = function (dl, folder) {
      if (!dl) return;
      const kids = Array.prototype.slice.call(dl.children);
      for (const node of kids) {
        if (node.tagName === 'DT') {
          const h3 = node.querySelector(':scope > H3');
          const a = node.querySelector(':scope > A');
          const sub = node.querySelector(':scope > DL');
          if (h3) {
            folders.push({ name: h3.textContent.trim(), links: [] });
            if (sub) walk(sub, folders[folders.length - 1]);
          } else if (a) {
            const url = a.getAttribute('href') || a.getAttribute('HREF');
            if (url && /^https?:/i.test(url)) {
              (folder ? folder.links : (folders[0] || (folders.push({ name: 'عام', links: [] }), folders[0]))).links.push({ url: url, title: a.textContent.trim() || url });
            }
          }
          if (sub && !h3) walk(sub, folder);
        }
      }
    };
    const rootDl = doc.querySelector('dl');
    walk(rootDl, null);
    const total = folders.reduce(function (n, f) { return n + f.links.length; }, 0);
    if (!total) { U.toast('مفيش روابط في الملف'); return; }
    U.modal({
      title: 'استيراد ' + total + ' رابط',
      body: '<p class="hint">هيتعمل صفحة جديدة فيها ' + folders.length + ' مجموعة.</p><label class="field"><span>اسم الصفحة</span><input id="imp-name" value="' + esc((filename || 'استيراد').replace(/\.html?$/i, '')) + '"></label>',
      actions: [{ label: 'استورد', cls: 'primary', action: async function (card) {
        const name = $('#imp-name', card).value.trim() || 'استيراد';
        const pos = DB.pagesOf(DB.S.wsId).length;
        const page = await DB.insert('pages', { workspace_id: DB.S.wsId, title: name, icon: '📥', position: pos });
        let n = 0;
        for (const f of folders) {
          if (!f.links.length) continue;
          const g = await DB.addGroup(page.id, { name: f.name || 'عام', icon: '📁', position: n++ });
          for (const l of f.links) {
            const row = await DB.addLink(page.id, { url: l.url, title: l.title });
            await DB.setLinkGroup(row.id, g.id);
          }
        }
        DB.S.pageId = page.id;
        U.render();
        U.toast('اتستورد ' + total + ' رابط');
      } }]
    });
  }

  async function importJson(text) {
    let data;
    try { data = JSON.parse(text); } catch (e) { return U.toast('ملف JSON غير صالح'); }
    if (!data || !data.pages) return U.toast('الملف مش بتاع Linkboard');
    const pos = DB.pagesOf(DB.S.wsId).length;
    const map = {};
    let count = 0;
    for (const p of data.pages) {
      const page = await DB.insert('pages', { workspace_id: DB.S.wsId, title: p.title || 'صفحة', icon: p.icon || '📄', position: pos + (p.position || 0), view_mode: p.view_mode || 'grid' });
      map[p.id] = page.id;
      const gmap = {};
      (data.groups || []).filter(function (g) { return g.page_id === p.id; }).forEach(function (g) { gmap[g.id] = g; });
      const createdGroups = {};
      for (const gid in gmap) {
        const g = await DB.addGroup(page.id, { name: gmap[gid].name, icon: gmap[gid].icon || '📁' });
        createdGroups[gid] = g.id;
      }
      const links = (data.links || []).filter(function (l) { return l.page_id === p.id && !l.is_deleted; });
      for (const l of links) {
        const row = await DB.addLink(page.id, { url: l.url, title: l.title, description: l.description, icon: l.icon });
        const gl = (data.group_links || []).find(function (x) { return x.link_id === l.id; });
        if (gl && createdGroups[gl.group_id]) await DB.setLinkGroup(row.id, createdGroups[gl.group_id]);
        count++;
      }
    }
    U.render();
    U.toast('اتستورد ' + count + ' رابط');
  }

  /* ---------------- trash ---------------- */
  function trashWithUndo(link) {
    DB.trashLink(link.id).then(function () { U.render(); });
    U.toast('الرابط اتحذف', 'تراجع', function () { DB.restoreLink(link.id).then(function () { U.render(); }); });
  }

  function renderTrash(box) {
    const items = DB.deletedLinks();
    if (!items.length) {
      box.innerHTML = '<div class="empty"><div class="empty-art">' + U.emptyArt() + '</div><h3>السلة فاضية</h3><p>أي رابط تحذفه بيجي هنا وينفع ترجعه في أي وقت.</p></div>';
      return;
    }
    box.innerHTML = '<div style="display:flex;justify-content:flex-end;margin-bottom:12px"><button class="btn danger" id="empty-trash">' + U.icon('trash') + 'تفريغ السلة</button></div>' +
      '<div class="lb-table-wrap"><table class="lb-table"><thead><tr><th>العنوان</th><th>الرابط</th><th>اتحذف</th><th></th></tr></thead><tbody>' +
      items.map(function (l) {
        return '<tr><td><div class="t-title">' + esc(l.title) + '</div></td><td class="url">' + esc(l.url) + '</td><td>' + (l.deleted_at ? new Date(l.deleted_at).toLocaleDateString('ar-EG') : '') + '</td>' +
          '<td style="white-space:nowrap"><button class="btn sm" data-restore="' + l.id + '">تراجع</button> <button class="btn sm danger" data-purge="' + l.id + '">حذف نهائي</button></td></tr>';
      }).join('') + '</tbody></table></div>';
    box.querySelectorAll('[data-restore]').forEach(function (b) {
      b.onclick = function () { DB.restoreLink(b.dataset.restore).then(function () { U.render(); }); };
    });
    box.querySelectorAll('[data-purge]').forEach(function (b) {
      b.onclick = function () { DB.remove('links', b.dataset.purge).then(function () { U.render(); }); };
    });
    const et = $('#empty-trash', box);
    if (et) et.onclick = async function () {
      if (!confirm('تفريغ السلة نهائي؟')) return;
      for (const l of items) await DB.remove('links', l.id);
      U.render();
    };
  }

  /* ---------------- stats ---------------- */
  function renderStats(box) {
    const links = DB.S.links.filter(function (l) { return !l.is_deleted; });
    const clicks = links.reduce(function (n, l) { return n + (l.click_count || 0); }, 0);
    const top = links.slice().sort(function (a, b) { return (b.click_count || 0) - (a.click_count || 0); }).slice(0, 12);
    const max = Math.max.apply(null, [1].concat(top.map(function (l) { return l.click_count || 0; })));
    const perPage = DB.S.pages.map(function (p) {
      const ls = DB.linksOf(p.id);
      return { page: p, count: ls.length, clicks: ls.reduce(function (n, l) { return n + (l.click_count || 0); }, 0) };
    }).sort(function (a, b) { return b.clicks - a.clicks; });
    box.innerHTML = '<div class="stat-grid">' +
      '<div class="stat"><div class="n">' + links.length + '</div><div class="l">إجمالي الروابط</div></div>' +
      '<div class="stat"><div class="n">' + clicks + '</div><div class="l">إجمالي الكليكات</div></div>' +
      '<div class="stat"><div class="n">' + DB.S.pages.length + '</div><div class="l">الصفحات</div></div>' +
      '<div class="stat"><div class="n">' + DB.S.groups.length + '</div><div class="l">المجموعات</div></div>' +
      '</div>' +
      '<h3 class="section-title">' + U.icon('star') + 'أكتر روابط بتتفتح</h3>' +
      '<div class="lb-table-wrap"><table class="lb-table"><thead><tr><th>الرابط</th><th>الكليكات</th><th style="width:26%"></th></tr></thead><tbody>' +
      (top.length ? top.map(function (l) {
        return '<tr><td><div class="t-title">' + U.iconHtml(l) + esc(l.title) + '</div></td><td>' + (l.click_count || 0) + '</td><td><div class="bar"><i style="width:' + Math.round(((l.click_count || 0) / max) * 100) + '%"></i></div></td></tr>';
      }).join('') : '<tr><td colspan="3">مفيش كليكات لسه</td></tr>') + '</tbody></table></div>' +
      '<h3 class="section-title">' + U.icon('layers') + 'حسب الصفحة</h3>' +
      '<div class="lb-table-wrap"><table class="lb-table"><thead><tr><th>الصفحة</th><th>روابط</th><th>كليكات</th></tr></thead><tbody>' +
      perPage.map(function (r) { return '<tr><td><div class="t-title">' + esc(r.page.title) + '</div></td><td>' + r.count + '</td><td>' + r.clicks + '</td></tr>'; }).join('') +
      '</tbody></table></div>';
  }

  /* ---------------- duplicates ---------------- */
  function showDuplicates() {
    const map = {};
    DB.S.links.filter(function (l) { return !l.is_deleted; }).forEach(function (l) {
      const k = U.normalizeUrl(l.url);
      (map[k] = map[k] || []).push(l);
    });
    const dups = Object.keys(map).map(function (k) { return map[k]; }).filter(function (a) { return a.length > 1; });
    if (!dups.length) return U.toast('مفيش روابط مكررة 👌');
    U.modal({
      title: 'روابط مكررة (' + dups.length + ' مجموعة)',
      body: dups.map(function (group) {
        return '<div style="margin-bottom:10px"><div class="host" style="direction:ltr;color:var(--muted);font-size:12px">' + esc(group[0].url) + '</div>' +
          group.map(function (l) { return '<div style="display:flex;gap:8px;align-items:center"><span>' + esc(l.title) + '</span><span class="spacer" style="flex:1"></span><button class="btn danger" data-del="' + l.id + '">حذف</button></div>'; }).join('') + '</div>';
      }).join(''),
      actions: [{ label: 'إغلاق', cls: 'ghost' }],
      onOpen: function (card) {
        card.querySelectorAll('[data-del]').forEach(function (b) {
          b.onclick = async function () { await DB.trashLink(b.dataset.del); b.closest('div').remove(); U.render(); };
        });
      }
    });
  }

  window.Features = {
    openLink: openLink, openGroup: openGroup,
    linkMenu: linkMenu, groupMenu: groupMenu, canvasMenu: canvasMenu, pageMenu: pageMenu,
    linkDialog: linkDialog, groupDialog: groupDialog, pageDialog: pageDialog, workspaceDialog: workspaceDialog,
    tagsDialog: tagsDialog, groupPickDialog: groupPickDialog, shareDialog: shareDialog, shareLink: shareLink,
    dataDialog: dataDialog, exportHtml: exportHtml, importHtml: importHtml, importJson: importJson,
    exportCsv: exportCsv, exportMarkdown: exportMarkdown, importCsv: importCsv, importMarkdown: importMarkdown,
    pagePasswordDialog: pagePasswordDialog,
    renderTrash: renderTrash, renderStats: renderStats, showDuplicates: showDuplicates,
    copyText: copyText, download: download, trashWithUndo: trashWithUndo
  };
})();
