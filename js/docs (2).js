/* Linkboard v3 — documents: private Supabase Storage bucket per user, attached to links.
   Upload / view / download / delete from the UI, with a hard size limit. */
(function () {
  var MAX = 10 * 1024 * 1024;
  var cache = {};        /* link_id -> [attachments] */
  var loadedPages = {};
  var busy = false;

  LB3.css(
    '.lb3-docbtn{position:relative;border:0;background:transparent;color:var(--muted);cursor:pointer;padding:2px;border-radius:6px;display:inline-flex;align-items:center;gap:3px;font-size:11px}' +
    '.lb3-docbtn:hover{color:var(--accent);background:var(--surface-2)}' +
    '.lb3-docbtn .n{font-variant-numeric:tabular-nums}' +
    '.lb3-docs{display:flex;flex-direction:column;gap:8px;min-width:460px;max-width:620px}' +
    '.lb3-doc{display:flex;align-items:center;gap:10px;border:1px solid var(--border);border-radius:10px;padding:8px 10px}' +
    '.lb3-doc .ic{color:var(--accent);flex:none}' +
    '.lb3-doc .meta{flex:1;min-width:0}.lb3-doc .nm{font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.lb3-doc .sz{font-size:11px;color:var(--muted)}' +
    '.lb3-doc .acts{display:flex;gap:4px;flex:none}' +
    '.lb3-drop{border:1.5px dashed var(--border);border-radius:12px;padding:16px;text-align:center;color:var(--muted);font-size:13px;cursor:pointer}' +
    '.lb3-drop.over{border-color:var(--accent);color:var(--accent);background:var(--surface-2)}' +
    '.lb3-drop{position:relative}.lb3-drop input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}' +
    '@media(max-width:640px){.lb3-docs{min-width:0;width:100%}}'
  );

  function fmtSize(b) {
    b = Number(b) || 0;
    if (b < 1024) return b + ' B';
    if (b < 1024 * 1024) return (b / 1024).toFixed(0) + ' KB';
    return (b / 1048576).toFixed(1) + ' MB';
  }

  function safeName(n) {
    return String(n || 'file').replace(/[^\w.\-\u0600-\u06FF ]+/g, '_').slice(0, 120);
  }

  function isImage(mime) { return /^image\//.test(String(mime || '')); }
  function isPdf(mime) { return /pdf/.test(String(mime || '')); }

  /* ---------- load attachments for the current page ---------- */
  async function loadForPage() {
    if (LB3.isDemo() || !LB3.me() || busy) return;
    var p = DB.currentPage();
    if (!p) return;
    var key = p.id;
    if (loadedPages[key] === (DB.linksOf(p.id).length + ':' + (DB.S.route || ''))) return;
    busy = true;
    try {
      var ids = DB.linksOf(p.id).map(function (l) { return l.id; });
      var rows = [];
      if (ids.length) {
        var r1 = await LB3.sb().from('attachments').select('*').in('link_id', ids);
        if (r1.error) throw r1.error;
        rows = rows.concat(r1.data || []);
      }
      var r2 = await LB3.sb().from('attachments').select('*').eq('page_id', p.id);
      if (!r2.error && r2.data) rows = rows.concat(r2.data);
      var next = {};
      rows.forEach(function (a) {
        if (a.link_id) { (next[a.link_id] = next[a.link_id] || []).push(a); }
      });
      cache = next;
      loadedPages[key] = DB.linksOf(p.id).length + ':' + (DB.S.route || '');
    } catch (e) {
      console.warn('[lb3 docs]', e && e.message);
    } finally { busy = false; }
  }

  function countFor(linkId) { return (cache[linkId] || []).length; }

  /* ---------- signed url helper ---------- */
  async function signed(path, download) {
    var opts = download ? { download: download } : undefined;
    var r = await LB3.sb().storage.from('documents').createSignedUrl(path, 3600, opts);
    if (r.error) throw r.error;
    return r.data.signedUrl;
  }

  /* ---------- upload ---------- */
  async function upload(link, files, onDone) {
    if (LB3.isDemo()) { LB3.toast(LB3.t('ارفع مستندات من حسابك — الديمو مش متصل بالسحابة')); return; }
    var uid = LB3.me();
    for (var i = 0; i < files.length; i++) {
      var f = files[i];
      if (f.size > MAX) { LB3.toast(LB3.t('الحد الأقصى') + ' 10 MB: ' + f.name); continue; }
      var path = uid + '/' + link.id + '/' + Date.now() + '-' + LB3.uid() + '-' + safeName(f.name);
      LB3.toast(LB3.t('بيرفع') + ': ' + f.name);
      var up = await LB3.sb().storage.from('documents').upload(path, f, { upsert: false, contentType: f.type || 'application/octet-stream' });
      if (up.error) { LB3.toast(LB3.t('فشل الرفع') + ': ' + up.error.message); continue; }
      var ins = await LB3.sb().from('attachments').insert({
        user_id: uid, link_id: link.id, page_id: link.page_id, name: f.name, mime: f.type || '', size: f.size, path: path
      }).select().single();
      if (ins.error) {
        await LB3.sb().storage.from('documents').remove([path]);
        LB3.toast(LB3.t('فشل الحفظ') + ': ' + ins.error.message);
        continue;
      }
      (cache[link.id] = cache[link.id] || []).push(ins.data);
    }
    LB3.toast(LB3.t('تم الرفع'));
    if (onDone) onDone();
    UI.render();
  }

  async function del(att) {
    var ok = true;
    if (!LB3.isDemo()) {
      var rm = await LB3.sb().storage.from('documents').remove([att.path]);
      if (rm.error) ok = false;
      var r = await LB3.sb().from('attachments').delete().eq('id', att.id);
      if (r.error) ok = false;
    }
    if (!ok) { LB3.toast(LB3.t('مش قادر أحذف الملف')); return false; }
    cache[att.link_id] = (cache[att.link_id] || []).filter(function (a) { return a.id !== att.id; });
    LB3.toast(LB3.t('اتحذف'));
    UI.render();
    return true;
  }

  /* ---------- dialog ---------- */
  function docsDialog(link) {
    var body = '<div class="lb3-docs"><div id="lb3-doc-list"></div>' +
      '<label class="lb3-drop" id="lb3-drop"><input type="file" id="lb3-file" multiple>' +
      LB3.esc(LB3.t('اسحب ملف هنا أو اضغط للاختيار')) + '<br><small>' + LB3.esc(LB3.t('PDF أو صورة أو أي ملف — أقصى حجم 10 ميجا')) + '</small></label></div>';

    UI.modal({
      icon: 'note',
      title: LB3.t('مستندات') + ': ' + (link.title || ''),
      body: body,
      noCancel: true,
      actions: [{ label: LB3.t('إغلاق'), cls: 'ghost', action: function () {} }],
      onOpen: function (card) {
        var list = card.querySelector('#lb3-doc-list');
        var input = card.querySelector('#lb3-file');
        var drop = card.querySelector('#lb3-drop');

        function paint() {
          var rows = cache[link.id] || [];
          list.innerHTML = rows.length ? rows.map(function (a) {
            return '<div class="lb3-doc" data-id="' + a.id + '">' + LB3.icon(isImage(a.mime) ? 'image' : (isPdf(a.mime) ? 'note' : 'cloud')) +
              '<div class="meta"><div class="nm" title="' + LB3.esc(a.name) + '">' + LB3.esc(a.name) + '</div>' +
              '<div class="sz">' + fmtSize(a.size) + ' · ' + new Date(a.created_at).toLocaleDateString() + '</div></div>' +
              '<div class="acts"><button class="btn sm" data-act="view">' + LB3.esc(LB3.t('عرض')) + '</button>' +
              '<button class="btn sm ghost" data-act="dl" title="' + LB3.esc(LB3.t('تنزيل')) + '">' + LB3.icon('download', 'sm') + '</button>' +
              '<button class="btn sm danger" data-act="del" title="' + LB3.esc(LB3.t('حذف')) + '">' + LB3.icon('trash', 'sm') + '</button></div></div>';
          }).join('') : '<p class="hint">' + LB3.esc(LB3.t('مفيش مستندات على الرابط ده لسه.')) + '</p>';

          list.querySelectorAll('.lb3-doc').forEach(function (row) {
            var att = (cache[link.id] || []).filter(function (a) { return a.id === row.dataset.id; })[0];
            if (!att) return;
            row.querySelector('[data-act="view"]').onclick = async function () {
              try { var u = await signed(att.path); window.open(u, '_blank', 'noopener'); }
              catch (e) { LB3.toast(LB3.t('مش قادر أفتح الملف') + ': ' + (e.message || e)); }
            };
            row.querySelector('[data-act="dl"]').onclick = async function () {
              try { var u = await signed(att.path, att.name); var a = document.createElement('a'); a.href = u; a.download = att.name; a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); }
              catch (e) { LB3.toast(LB3.t('مش قادر أنزّل الملف') + ': ' + (e.message || e)); }
            };
            row.querySelector('[data-act="del"]').onclick = async function () {
              var yes = confirm(LB3.t('تحذف الملف ده؟') + '\n' + att.name);
              if (!yes) return;
              if (await del(att)) paint();
            };
          });
        }

        function take(files) {
          if (!files || !files.length) return;
          upload(link, files, paint);
        }

        input.onchange = function () { take(input.files); input.value = ''; };
        drop.ondragover = function (e) { e.preventDefault(); drop.classList.add('over'); };
        drop.ondragleave = function () { drop.classList.remove('over'); };
        drop.ondrop = function (e) {
          e.preventDefault(); drop.classList.remove('over');
          take(e.dataTransfer.files);
        };
        paint();
      }
    });
  }

  /* ---------- card buttons ---------- */
  function paintCards() {
    LB3.$$('#content .card[data-id]').forEach(function (cardEl) {
      var id = cardEl.dataset.id;
      var meta = cardEl.querySelector('.card-meta');
      if (!meta || meta.querySelector('.lb3-docbtn')) return;
      var n = countFor(id);
      var b = LB3.el('<button class="lb3-docbtn" title="' + LB3.esc(LB3.t('مستندات')) + '" data-lb3-docs="' + id + '">' +
        LB3.icon('note', 'sm') + (n ? '<span class="n">' + n + '</span>' : '') + '</button>');
      b.onclick = function (e) {
        e.stopPropagation(); e.preventDefault();
        var link = DB.byId('links', id);
        if (link) docsDialog(link);
      };
      meta.insertBefore(b, meta.firstChild);
    });
  }

  LB3.register('docs', {
    init: function () {
      LB3.hook(function () {
        if (DB.S.route !== 'page') return;
        paintCards();
        loadForPage().then(paintCards).catch(function () {});
      });
      LB3.addSection({
        id: 'docs', label: 'المستندات', icon: 'note',
        render: function (box) {
          var total = 0, size = 0;
          Object.keys(cache).forEach(function (k) { (cache[k] || []).forEach(function (a) { total++; size += Number(a.size) || 0; }); });
          box.innerHTML = '<div class="lb3-row"><div><b>' + LB3.esc(LB3.t('مستندات الصفحة')) + '</b>' +
            '<p class="hint">' + LB3.esc(LB3.t('ملفاتك محفوظة في مخزن خاص بحسابك، ومحدش غيرك يشوفها.')) + '</p></div>' +
            '<span class="badge">' + total + ' · ' + fmtSize(size) + '</span></div>' +
            '<div class="lb3-row"><div><b>' + LB3.esc(LB3.t('الحد الأقصى للملف')) + '</b>' +
            '<p class="hint">' + LB3.esc(LB3.t('المخزن المجاني في Supabase 1 جيجا — امتداد للحد الأقصى 10 ميجا للملف.')) + '</p></div>' +
            '<span class="badge">10 MB</span></div>';
        }
      });
    },
    MAX: MAX,
    docsDialog: docsDialog,
    countFor: countFor
  });
})();
