/* Linkboard — v2 additions: layout, multi-select & bulk actions, command palette,
   keyboard shortcuts, focus mode, quick add, bulk add, tag manager, deeper stats,
   public pages directory, page password. */
(function () {
  const U = window.UI, DB = window.DB;
  const $ = U.$, $$ = U.$$, esc = U.esc, I = function (n, c) { return window.ICON(n, c); };

  function toast(m) { U.toast(m); }
  async function sha256(s) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(s)));
    return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  }

  /* =========================================================
     1) Page layout: columns + card shape
     ========================================================= */
  function pageLayout(p) {
    const l = (p && p.layout) || {};
    return { columns: Number(l.columns) || 0, shape: l.shape || 'rounded' };
  }
  function applyLayout() {
    const p = DB.currentPage();
    const l = pageLayout(p);
    const root = document.documentElement;
    if (l.columns) root.style.setProperty('--cols', l.columns); else root.style.removeProperty('--cols');
    document.body.setAttribute('data-shape', l.shape || 'rounded');
    if (l.columns) document.body.setAttribute('data-cols', l.columns); else document.body.removeAttribute('data-cols');
    const sel = $('#layout-cols');
    if (sel) sel.value = l.columns || 0;
    const sh = $('#layout-shape');
    if (sh) sh.value = l.shape || 'rounded';
  }
  async function setLayout(patch) {
    const p = DB.currentPage();
    if (!p) return;
    const next = Object.assign(pageLayout(p), patch);
    await DB.update('pages', p.id, { layout: next });
    applyLayout();
    U.render();
  }

  /* =========================================================
     2) Multi-select + bulk actions
     ========================================================= */
  const Sel = { on: false, ids: new Set() };

  function selMode(on) {
    Sel.on = on === undefined ? !Sel.on : !!on;
    if (!Sel.on) Sel.ids.clear();
    document.body.classList.toggle('select-mode', Sel.on);
    paintSelection();
    paintBulkBar();
  }
  function toggleSel(id) {
    if (!id) return;
    if (Sel.ids.has(id)) Sel.ids.delete(id); else Sel.ids.add(id);
    paintSelection();
    paintBulkBar();
  }
  function paintSelection() {
    $$('[data-id]').forEach(function (el) {
      const on = Sel.ids.has(el.dataset.id);
      el.classList.toggle('sel', on);
    });
  }
  function paintBulkBar() {
    const bar = $('#bulkbar');
    if (!bar) return;
    const n = Sel.ids.size;
    if (!Sel.on) { bar.classList.add('hidden'); return; }
    bar.classList.remove('hidden');
    const c = $('#bulk-count', bar);
    if (c) c.textContent = n ? (n + ' محدد') : 'اختار روابط';
    const dis = n === 0;
    $$('[data-bulk]', bar).forEach(function (b) {
      const needsSel = b.dataset.bulk !== 'all' && b.dataset.bulk !== 'close';
      b.disabled = needsSel && dis;
    });
  }
  function selectedLinks() {
    return Array.from(Sel.ids).map(function (id) { return DB.byId('links', id); }).filter(Boolean);
  }
  async function bulkAction(kind) {
    const links = selectedLinks();
    if (kind === 'all') {
      const p = DB.currentPage();
      if (!p) return;
      DB.linksOf(p.id).filter(U.matchLink).forEach(function (l) { Sel.ids.add(l.id); });
      paintSelection(); paintBulkBar(); return;
    }
    if (kind === 'close') { selMode(false); return; }
    if (!links.length) return;
    if (kind === 'open') {
      links.forEach(function (l, i) {
        setTimeout(function () { window.open(l.url, '_blank', 'noopener'); DB.recordClick(l.id); }, i * 120);
      });
      toast('بيفتح ' + links.length + ' رابط');
      return;
    }
    if (kind === 'copy') {
      U.toast('اتنسخ');
      try { await navigator.clipboard.writeText(links.map(function (l) { return l.url; }).join('\n')); }
      catch (e) { toast('مش قادر أنسخ'); }
      return;
    }
    if (kind === 'trash') {
      const ids = links.map(function (l) { return l.id; });
      for (const id of ids) await DB.trashLink(id);
      selMode(false);
      U.render();
      U.toast('اتحذف ' + ids.length + ' رابط', 'تراجع', async function () {
        for (const id of ids) await DB.restoreLink(id);
        U.render();
      });
      return;
    }
    if (kind === 'group') {
      const groups = DB.groupsOf(DB.S.pageId);
      U.modal({
        icon: 'folder', title: 'نقل ' + links.length + ' رابط لمجموعة',
        body: '<div class="chips">' + groups.map(function (g) {
          return '<button class="chip" data-g="' + g.id + '">' + esc((g.icon || '📁') + ' ' + g.name) + '</button>';
        }).join('') + '<button class="chip" data-g="">بدون مجموعة</button></div>',
        actions: [{ label: 'إغلاق', cls: 'ghost' }],
        onOpen: function (card) {
          card.querySelectorAll('[data-g]').forEach(function (c) {
            c.onclick = async function () {
              for (const l of links) await DB.setLinkGroup(l.id, c.dataset.g || null);
              U.closeModal(); selMode(false); U.render(); toast('اتنقلوا');
            };
          });
        }
      });
      return;
    }
    if (kind === 'tag') {
      U.modal({
        icon: 'tag', title: 'وسم ' + links.length + ' رابط',
        body: '<label class="field"><span>اسم الوسم</span><input id="bulk-tag" placeholder="مثال: عمل"></label>',
        actions: [{ label: 'ضيف', cls: 'primary', action: async function (card) {
          const name = $('#bulk-tag', card).value.trim();
          if (!name) return false;
          for (const l of links) await DB.addLinkTag(l.id, name);
          selMode(false); U.render(); toast('اتوسم');
        } }]
      });
    }
  }

  function wireSelection() {
    const content = $('#content');
    if (!content) return;
    content.addEventListener('click', function (e) {
      if (!Sel.on) return;
      if (e.target.closest('[data-openall],[data-gmenu],[data-more]')) return;
      const el = e.target.closest('[data-id]');
      if (!el) return;
      e.preventDefault(); e.stopPropagation();
      toggleSel(el.dataset.id);
    }, true);
  }

  /* =========================================================
     3) Command palette
     ========================================================= */
  const CMDS = [
    { icon: 'plus', label: 'رابط جديد', hint: 'N', run: function () { Features.linkDialog(); } },
    { icon: 'note', label: 'صفحة جديدة', run: function () { Features.pageDialog(); } },
    { icon: 'layers', label: 'مساحة عمل جديدة', run: function () { Features.workspaceDialog(); } },
    { icon: 'folderplus', label: 'مجموعة جديدة', run: function () { Features.groupDialog(); } },
    { icon: 'copy', label: 'إضافة روابط متعددة (لصق قائمة)', run: function () { bulkAddDialog(); } },
    { icon: 'download', label: 'تصدير / استيراد', run: function () { Features.dataDialog(); } },
    { icon: 'check-circle', label: 'وضع التحديد المتعدد', run: function () { selMode(true); } },
    { icon: 'star', label: 'وضع التركيز', hint: 'Ctrl+Shift+F', run: function () { focusMode(); } },
    { icon: 'sparkles', label: 'إضافة سريعة من الحافظة', hint: 'Ctrl+Shift+V', run: function () { quickAdd(); } },
    { icon: 'search', label: 'فحص كل روابط الصفحة', run: function () { Widgets.checkAll(); } },
    { icon: 'copy', label: 'كشف الروابط المكررة', run: function () { Features.showDuplicates(); } },
    { icon: 'tag', label: 'إدارة الوسوم', run: function () { tagManager(); } },
    { icon: 'chart', label: 'الإحصاءات', run: function () { DB.S.route = 'stats'; U.render(); } },
    { icon: 'globe', label: 'الصفحات العامة', run: function () { DB.S.route = 'discover'; U.render(); } },
    { icon: 'trash', label: 'سلة المحذوفات', run: function () { DB.S.route = 'trash'; U.render(); } },
    { icon: 'moon', label: 'تبديل الوضع الليلي', run: function () { $('#theme-btn').click(); } },
    { icon: 'menu', label: 'اختصارات لوحة المفاتيح', hint: '?', run: function () { shortcutsSheet(); } }
  ];

  let palOpen = false, palIndex = 0, palItems = [];
  function openPalette() {
    const box = $('#palette');
    if (!box) return;
    palOpen = true;
    box.classList.remove('hidden');
    const inp = $('#pal-input');
    inp.value = ''; inp.focus();
    renderPalette('');
  }
  function closePalette() {
    palOpen = false;
    const box = $('#palette');
    if (box) box.classList.add('hidden');
  }
  function renderPalette(q) {
    const list = $('#pal-list');
    const nq = U.norm(q);
    const cmds = CMDS.filter(function (c) { return !nq || U.norm(c.label).indexOf(nq) >= 0; })
      .map(function (c) { return { kind: 'cmd', icon: c.icon, label: c.label, hint: c.hint || '', run: c.run }; });
    const pages = DB.S.pages.filter(function (p) { return !nq || U.norm(p.title).indexOf(nq) >= 0; }).slice(0, 5)
      .map(function (p) {
        return {
          kind: 'page', icon: 'note', label: 'صفحة: ' + p.title, hint: DB.linksOf(p.id).length + ' رابط',
          run: function () { DB.S.wsId = p.workspace_id; DB.S.pageId = p.id; DB.S.route = 'page'; U.render(); }
        };
      });
    const links = DB.S.links.filter(function (l) { return !l.is_deleted && (!nq || U.norm(l.title + ' ' + l.url).indexOf(nq) >= 0); }).slice(0, 8)
      .map(function (l) {
        return {
          kind: 'link', icon: 'link', label: l.title, hint: U.hostOf(l.url),
          run: function () { Features.openLink(l); }
        };
      });
    palItems = cmds.concat(pages, links);
    palIndex = 0;
    list.innerHTML = palItems.length ? palItems.map(function (it, i) {
      return '<button class="pal-item' + (i === 0 ? ' on' : '') + '" data-i="' + i + '">' +
        '<span class="pal-ic">' + I(it.icon) + '</span><span class="pal-label">' + esc(it.label) + '</span>' +
        (it.hint ? '<span class="pal-hint">' + esc(it.hint) + '</span>' : '') + '</button>';
    }).join('') : '<div class="pal-empty">مفيش نتايج</div>';
    list.querySelectorAll('.pal-item').forEach(function (b) {
      b.onmouseenter = function () { palIndex = Number(b.dataset.i); paintPal(); };
      b.onclick = function () { runPal(Number(b.dataset.i)); };
    });
  }
  function paintPal() {
    $$('#pal-list .pal-item').forEach(function (b, i) { b.classList.toggle('on', i === palIndex); });
  }
  function runPal(i) {
    const it = palItems[i];
    if (!it) return;
    closePalette();
    setTimeout(function () { it.run(); }, 30);
  }
  function paletteKeys(e) {
    if (e.key === 'Escape') { e.preventDefault(); closePalette(); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); palIndex = Math.min(palIndex + 1, palItems.length - 1); paintPal(); scrollPal(); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); palIndex = Math.max(palIndex - 1, 0); paintPal(); scrollPal(); return; }
    if (e.key === 'Enter') { e.preventDefault(); runPal(palIndex); }
  }
  function scrollPal() {
    const el = $$('#pal-list .pal-item')[palIndex];
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
  }

  /* =========================================================
     4) Focus mode + shortcuts sheet
     ========================================================= */
  function focusMode(on) {
    const next = on === undefined ? !document.body.classList.contains('focus-mode') : !!on;
    document.body.classList.toggle('focus-mode', next);
    toast(next ? 'وضع التركيز — Esc للخروج' : 'خرجت من وضع التركيز');
  }

  function shortcutsSheet() {
    const rows = [
      ['Ctrl + K', 'لوحة الأوامر والبحث'],
      ['N', 'رابط جديد'],
      ['Ctrl + Shift + V', 'إضافة سريعة من الحافظة'],
      ['Ctrl + Shift + F', 'وضع التركيز'],
      ['Ctrl + A', 'تحديد كل الروابط'],
      ['Delete', 'حذف المحدد (لسلة المحذوفات)'],
      ['Alt + ↑ / ↓', 'تحريك الرابط المحدد'],
      ['/', 'التركيز على البحث'],
      ['Esc', 'إغلاق أي نافذة / وضع'],
      ['?', 'الشاشة دي']
    ];
    U.modal({
      icon: 'menu', title: 'اختصارات لوحة المفاتيح',
      body: '<div class="kb-list">' + rows.map(function (r) {
        return '<div class="kb-row"><kbd class="kbd">' + esc(r[0]) + '</kbd><span>' + esc(r[1]) + '</span></div>';
      }).join('') + '</div>',
      actions: [{ label: 'تم', cls: 'primary' }]
    });
  }

  /* =========================================================
     5) Quick add + bulk add
     ========================================================= */
  function looksLikeUrl(s) {
    return /^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(\/\S*)?$/i.test(String(s || '').trim());
  }
  async function quickAdd() {
    let text = '';
    try { text = await navigator.clipboard.readText(); } catch (e) { text = ''; }
    if (!text || !looksLikeUrl(text)) {
      toast('الحافظة مفيهاش رابط — هفتح نافذة الإضافة');
      return Features.linkDialog();
    }
    const url = /^https?:\/\//i.test(text.trim()) ? text.trim() : 'https://' + text.trim();
    try {
      const row = await DB.addLink(DB.S.pageId, { url: url, title: U.hostOf(url) || url });
      U.render();
      U.toast('اتضاف من الحافظة', 'تراجع', async function () { await DB.trashLink(row.id); U.render(); });
    } catch (e) { toast('خطأ: ' + (e.message || e)); }
  }

  function parseBulk(text) {
    const out = [];
    String(text || '').split(/[\r\n]+/).forEach(function (line) {
      const raw = line.trim();
      if (!raw) return;
      const md = raw.match(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/);
      if (md) { out.push({ title: md[1], url: md[2] }); return; }
      const m = raw.match(/https?:\/\/[^\s,]+/i) || raw.match(/([\w-]+\.)+[a-z]{2,}[^\s,]*/i);
      if (!m) return;
      let url = m[0];
      if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
      let title = raw.replace(m[0], '').replace(/^[\s|,\-–]+|[\s|,\-–]+$/g, '').trim();
      out.push({ title: title || U.hostOf(url) || url, url: url });
    });
    return out;
  }

  function bulkAddDialog() {
    U.modal({
      icon: 'copy', title: 'إضافة روابط متعددة',
      body: '<div class="form-grid">' +
        '<label class="field"><span>كل سطر رابط — وينفع "العنوان | الرابط" أو Markdown</span>' +
        '<textarea id="bulk-text" rows="8" dir="ltr" placeholder="https://github.com\nفيجما | https://figma.com\n- [نوشن](https://notion.so)"></textarea></label>' +
        '<label class="field"><span>المجموعة (اختياري)</span><select id="bulk-group"><option value="">بدون</option>' +
        DB.groupsOf(DB.S.pageId).map(function (g) { return '<option value="' + g.id + '">' + esc(g.name) + '</option>'; }).join('') +
        '</select></label><p class="hint" id="bulk-preview"></p></div>',
      actions: [{ label: 'أضف', cls: 'primary', action: async function (card) {
        const rows = parseBulk($('#bulk-text', card).value);
        if (!rows.length) { toast('مفيش روابط مفهومة'); return false; }
        const gid = $('#bulk-group', card).value;
        for (const r of rows) {
          const row = await DB.addLink(DB.S.pageId, { url: r.url, title: r.title });
          if (gid) await DB.setLinkGroup(row.id, gid);
        }
        U.render();
        toast('اتضاف ' + rows.length + ' رابط');
      } }],
      onOpen: function (card) {
        const ta = $('#bulk-text', card), pv = $('#bulk-preview', card);
        const upd = function () {
          const n = parseBulk(ta.value).length;
          pv.textContent = n ? ('جاهز لإضافة ' + n + ' رابط') : 'لسه مفيش روابط';
        };
        ta.oninput = upd; upd();
      }
    });
  }

  /* =========================================================
     6) Tag manager
     ========================================================= */
  function tagManager() {
    const S = DB.S;
    const counts = {};
    S.linkTags.forEach(function (x) { counts[x.tag_id] = (counts[x.tag_id] || 0) + 1; });
    const rows = S.tags.slice().sort(function (a, b) { return (counts[b.id] || 0) - (counts[a.id] || 0); });
    U.modal({
      icon: 'tag', title: 'إدارة الوسوم',
      body: rows.length ? '<div class="tagmgr">' + rows.map(function (t) {
        return '<div class="tagmgr-row" data-t="' + t.id + '">' +
          '<input type="color" class="tagmgr-color" value="' + esc(t.color || '#0ea5e9') + '" title="لون">' +
          '<input class="tagmgr-name" value="' + esc(t.name) + '">' +
          '<span class="tagmgr-n">' + (counts[t.id] || 0) + '</span>' +
          '<button class="btn sm" data-ren="' + t.id + '">حفظ</button>' +
          '<button class="btn sm danger" data-del="' + t.id + '">حذف</button>' +
          '</div>';
      }).join('') + '</div>' : '<p class="hint">مفيش وسوم لسه.</p>',
      actions: [{ label: 'إغلاق', cls: 'ghost' }],
      onOpen: function (card) {
        card.querySelectorAll('[data-ren]').forEach(function (b) {
          b.onclick = async function () {
            const row = b.closest('.tagmgr-row');
            const name = row.querySelector('.tagmgr-name').value.trim();
            const color = row.querySelector('.tagmgr-color').value;
            if (!name) return;
            await DB.update('tags', b.dataset.ren, { name: name, color: color });
            U.render(); toast('اتحفظ');
          };
        });
        card.querySelectorAll('[data-del]').forEach(function (b) {
          b.onclick = async function () {
            if (!confirm('تحذف الوسم من كل الروابط؟')) return;
            await DB.remove('tags', b.dataset.del);
            b.closest('.tagmgr-row').remove();
            U.render();
          };
        });
      }
    });
  }

  /* =========================================================
     7) Deeper stats
     ========================================================= */
  function renderStats2(box) {
    const S = DB.S;
    const links = S.links.filter(function (l) { return !l.is_deleted; });
    const clicks = links.reduce(function (n, l) { return n + (l.click_count || 0); }, 0);
    const broken = links.filter(function (l) { return l.check_status === 'broken'; }).length;
    const slow = links.filter(function (l) { return l.check_status === 'slow'; }).length;
    const never = links.filter(function (l) { return !l.click_count; }).length;
    const top = links.slice().sort(function (a, b) { return (b.click_count || 0) - (a.click_count || 0); }).slice(0, 10);
    const max = Math.max.apply(null, [1].concat(top.map(function (l) { return l.click_count || 0; })));

    /* clicks per day, last 14 days (from clicks table when available) */
    const days = [];
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const byDay = {};
    (S.clicks || []).forEach(function (c) {
      const d = new Date(c.clicked_at); d.setHours(0, 0, 0, 0);
      const k = d.getTime(); byDay[k] = (byDay[k] || 0) + 1;
    });
    for (let i = 13; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 86400000);
      days.push({ d: d, n: byDay[d.getTime()] || 0 });
    }
    const maxDay = Math.max.apply(null, [1].concat(days.map(function (x) { return x.n; })));
    const perPage = S.pages.map(function (p) {
      const ls = DB.linksOf(p.id);
      return { page: p, count: ls.length, clicks: ls.reduce(function (n, l) { return n + (l.click_count || 0); }, 0) };
    }).sort(function (a, b) { return b.clicks - a.clicks; });
    const tagCounts = {};
    S.linkTags.forEach(function (x) { tagCounts[x.tag_id] = (tagCounts[x.tag_id] || 0) + 1; });
    const topTags = S.tags.slice().sort(function (a, b) { return (tagCounts[b.id] || 0) - (tagCounts[a.id] || 0); }).slice(0, 8);

    box.innerHTML =
      '<div class="stat-grid">' +
        '<div class="stat"><div class="n">' + links.length + '</div><div class="l">إجمالي الروابط</div></div>' +
        '<div class="stat"><div class="n">' + clicks + '</div><div class="l">إجمالي الكليكات</div></div>' +
        '<div class="stat"><div class="n">' + S.pages.length + '</div><div class="l">الصفحات</div></div>' +
        '<div class="stat"><div class="n">' + (broken + slow) + '</div><div class="l">روابط محتاجة مراجعة</div></div>' +
      '</div>' +
      '<div class="stat-grid" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">' +
        '<div class="stat"><div class="n">' + broken + '</div><div class="l">مكسورة</div></div>' +
        '<div class="stat"><div class="n">' + slow + '</div><div class="l">مش متأكد منها</div></div>' +
        '<div class="stat"><div class="n">' + never + '</div><div class="l">عمرها ما اتفتحت</div></div>' +
        '<div class="stat"><div class="n">' + S.tags.length + '</div><div class="l">الوسوم</div></div>' +
      '</div>' +
      '<h3 class="section-title">' + I('chart') + 'الكليكات آخر ١٤ يوم</h3>' +
      '<div class="spark">' + days.map(function (x) {
        return '<div class="spark-col" title="' + x.d.toLocaleDateString('ar-EG') + ' — ' + x.n + ' كليك">' +
          '<i style="height:' + Math.round((x.n / maxDay) * 100) + '%"></i></div>';
      }).join('') + '</div>' +
      '<h3 class="section-title">' + I('star') + 'أكتر روابط بتتفتح</h3>' +
      '<div class="lb-table-wrap"><table class="lb-table"><thead><tr><th>الرابط</th><th>الكليكات</th><th style="width:26%"></th></tr></thead><tbody>' +
      (top.length ? top.map(function (l) {
        return '<tr><td><div class="t-title">' + U.iconHtml(l) + esc(l.title) + '</div></td><td>' + (l.click_count || 0) + '</td><td><div class="bar"><i style="width:' + Math.round(((l.click_count || 0) / max) * 100) + '%"></i></div></td></tr>';
      }).join('') : '<tr><td colspan="3">مفيش كليكات لسه</td></tr>') + '</tbody></table></div>' +
      '<h3 class="section-title">' + I('layers') + 'حسب الصفحة</h3>' +
      '<div class="lb-table-wrap"><table class="lb-table"><thead><tr><th>الصفحة</th><th>روابط</th><th>كليكات</th></tr></thead><tbody>' +
      perPage.map(function (r) { return '<tr><td><div class="t-title">' + esc(r.page.title) + '</div></td><td>' + r.count + '</td><td>' + r.clicks + '</td></tr>'; }).join('') +
      '</tbody></table></div>' +
      (topTags.length ? '<h3 class="section-title">' + I('tag') + 'أكتر الوسوم</h3><div class="chips">' +
        topTags.map(function (t) { return '<span class="chip on">' + esc(t.name) + ' · ' + (tagCounts[t.id] || 0) + '</span>'; }).join('') + '</div>' : '');
  }

  /* =========================================================
     8) Public pages directory
     ========================================================= */
  async function renderDiscover(box) {
    box.innerHTML = '<div class="empty compact"><p class="hint">بيحمّل…</p></div>';
    try {
      const r = await DB.sb.rpc('list_public_pages', { p_limit: 60 });
      if (r.error) throw r.error;
      const rows = r.data || [];
      if (!rows.length) {
        box.innerHTML = '<div class="empty"><div class="empty-art">' + U.emptyArt() + '</div><h3>مفيش صفحات عامة لسه</h3>' +
          '<p>أي صفحة تشاركها كـ«عامة» هتظهر هنا للناس.</p></div>';
        return;
      }
      box.innerHTML = '<div class="lb-grid grid">' + rows.map(function (p) {
        return '<a class="card" href="#/s/' + esc(p.token) + '">' +
          '<div class="card-top"><div class="fav">' + I('note') + '</div></div>' +
          '<div class="card-body"><div class="title">' + esc(p.title || 'صفحة') + '</div>' +
          '<div class="desc">' + (p.link_count || 0) + ' رابط · ' + esc(p.owner || '') + '</div></div>' +
          '<div class="host">' + I('globe', 'sm') + 'صفحة عامة</div></a>';
      }).join('') + '</div>';
    } catch (e) {
      box.innerHTML = '<div class="empty"><h3>مش قادر أجيب الصفحات العامة</h3><p class="hint">' + esc(e.message || '') + '</p></div>';
    }
  }

  /* =========================================================
     9) Page password (share)
     ========================================================= */
  async function setPagePassword(page, password) {
    const existing = DB.S.shares.find(function (s) { return s.page_id === page.id; });
    if (!existing) { toast('اعمل مشاركة الأول'); return false; }
    const hash = password ? await sha256(password) : null;
    await DB.update('shares', existing.id, { pass_hash: hash });
    toast(hash ? 'اتقفلت بكلمة سر' : 'اتشالت كلمة السر');
    return true;
  }

  /* =========================================================
     10) Reorder (Alt+arrows / drag)
     ========================================================= */
  async function reorderLink(link, dir) {
    const list = DB.linksOf(link.page_id).slice();
    const i = list.findIndex(function (l) { return l.id === link.id; });
    if (i < 0) return;
    const j = dir === 'top' ? 0 : dir === 'bottom' ? list.length - 1 : i + (dir === 'up' ? -1 : 1);
    if (j < 0 || j >= list.length || j === i) return;
    const [item] = list.splice(i, 1);
    list.splice(j, 0, item);
    await DB.reorderLinks(link.page_id, list.map(function (l) { return l.id; }));
    U.render();
  }

  /* =========================================================
     Wiring
     ========================================================= */
  function wireKeys() {
    document.addEventListener('keydown', function (e) {
      const typing = /input|textarea|select/i.test(((document.activeElement || {}).tagName) || '') || (document.activeElement || {}).isContentEditable;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault(); e.stopPropagation();
        if (palOpen) closePalette(); else openPalette();
        return;
      }
      if (palOpen) { if (!typing || document.activeElement.id === 'pal-input') { paletteKeys(e); } return; }
      if (e.key === '?' && !typing) { e.preventDefault(); shortcutsSheet(); return; }
      if (mod && e.shiftKey && e.key.toLowerCase() === 'f') { e.preventDefault(); focusMode(); return; }
      if (mod && e.shiftKey && e.key.toLowerCase() === 'v') { e.preventDefault(); quickAdd(); return; }
      if (mod && e.key.toLowerCase() === 'a' && !typing && DB.S.route === 'page') {
        e.preventDefault(); selMode(true); bulkAction('all'); return;
      }
      if (e.key === 'Delete' && Sel.on && Sel.ids.size && !typing) { e.preventDefault(); bulkAction('trash'); return; }
      if (e.key === 'Escape') {
        if (document.body.classList.contains('focus-mode')) focusMode(false);
        if (Sel.on) selMode(false);
        return;
      }
      if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'Home' || e.key === 'End') && !typing) {
        const sel = Sel.ids.size === 1 ? DB.byId('links', Array.from(Sel.ids)[0]) : null;
        if (!sel) return;
        e.preventDefault();
        reorderLink(sel, e.key === 'Home' ? 'top' : e.key === 'End' ? 'bottom' : e.key === 'ArrowUp' ? 'up' : 'down');
        return;
      }
      if (e.key === '/' && !typing) { e.preventDefault(); $('#search').focus(); }
    }, true);
  }

  function wireBulkBar() {
    const bar = $('#bulkbar');
    if (!bar) return;
    $$('[data-bulk]', bar).forEach(function (b) {
      b.onclick = function () { bulkAction(b.dataset.bulk); };
    });
  }

  function wirePalette() {
    const inp = $('#pal-input');
    if (!inp) return;
    inp.oninput = function () { renderPalette(inp.value); };
    const scrim = $('#palette');
    scrim.addEventListener('mousedown', function (e) { if (e.target.id === 'palette') closePalette(); });
  }

  function wireLayout() {
    const sel = $('#layout-cols');
    if (sel) sel.onchange = function () { setLayout({ columns: Number(sel.value) }); };
    const sh = $('#layout-shape');
    if (sh) sh.onchange = function () { setLayout({ shape: sh.value }); };
  }

  /* patch UI.render so layout + selection survive re-renders, and add the discover route */
  const origRender = U.render;
  U.render = function () {
    if (DB.S.ready && DB.S.route === 'discover') {
      applyLayout();
      U.renderSidebar();
      const head = $('#page-head');
      if (head) head.innerHTML = '<div class="ph-icon">' + I('globe') + '</div>' +
        '<div class="ph-text"><h1>الصفحات العامة</h1><div class="sub">صفحات شاركها مستخدمين تانيين كعامة</div></div>';
      const wbox = $('#widgets'); if (wbox) wbox.innerHTML = '';
      const content = $('#content');
      if (content) renderDiscover(content);
      paintBulkBar();
      return;
    }
    applyLayout();
    origRender();
    paintSelection();
    paintBulkBar();
  };

  /* patch stats route */
  Features.renderStats = function (box) { return renderStats2(box); };

  /* expose */
  window.V2 = {
    selMode: selMode, bulkAction: bulkAction, openPalette: openPalette,
    focusMode: focusMode, shortcutsSheet: shortcutsSheet, quickAdd: quickAdd,
    bulkAddDialog: bulkAddDialog, tagManager: tagManager, reorderLink: reorderLink,
    setPagePassword: setPagePassword, sha256: sha256, setLayout: setLayout,
    renderDiscover: renderDiscover, parseBulk: parseBulk
  };

  document.addEventListener('DOMContentLoaded', function () {
    wireSelection(); wireBulkBar(); wirePalette(); wireLayout(); wireKeys();
  });
})();
