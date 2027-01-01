/* Linkboard v3 — connected widgets without OAuth: calendar/tasks over a secret ICS link,
   a Trello board over its public JSON, and market tickers over a public CSV feed.
   Stored as normal widgets (type 'embed', config.kind) and painted by this module. */
(function () {
  var KINDS = { ics: 1, todoist: 1, trello: 1, stocks: 1 };
  var cache = {};   /* widget id -> {at, html} */
  var PROXY = function (u) { return 'https://api.allorigins.win/raw?url=' + encodeURIComponent(u); };

  LB3.css(
    '.lb3-w{display:flex;flex-direction:column;gap:6px;font-size:13px}' +
    '.lb3-w .ev{display:flex;gap:8px;align-items:flex-start;padding:4px 0;border-bottom:1px dashed var(--border)}' +
    '.lb3-w .ev:last-child{border-bottom:0}.lb3-w .when{color:var(--accent);font-size:11px;flex:none;min-width:64px}' +
    '.lb3-w .what{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}' +
    '.lb3-w .row{display:flex;justify-content:space-between;gap:8px;padding:3px 0}' +
    '.lb3-w .up{color:var(--success)}.lb3-w .down{color:var(--danger)}' +
    '.lb3-w .wacts{display:flex;gap:4px;justify-content:flex-end;margin-top:4px}' +
    '.lb3-ww{display:flex;flex-direction:column;gap:10px;min-width:420px;max-width:560px}' +
    '@media(max-width:640px){.lb3-ww{min-width:0;width:100%}}'
  );

  async function get(url, ttl) {
    var k = 'lb3-c-' + url;
    try {
      var c = JSON.parse(localStorage.getItem(k) || 'null');
      if (c && Date.now() - c.at < (ttl || 900e3)) return c.text;
    } catch (e) {}
    var text = '';
    try {
      var r = await fetch(url);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      text = await r.text();
    } catch (e) {
      var r2 = await fetch(PROXY(url));
      if (!r2.ok) throw new Error('HTTP ' + r2.status);
      text = await r2.text();
    }
    try { localStorage.setItem(k, JSON.stringify({ at: Date.now(), text: text })); } catch (e) {}
    return text;
  }

  /* ---------- ICS ---------- */
  function parseICS(txt) {
    txt = String(txt || '').replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '');
    var out = [];
    txt.split('BEGIN:VEVENT').slice(1).forEach(function (b) {
      function get(k) {
        var m = b.match(new RegExp('^' + k + '[^:\\n]*:(.*)$', 'm'));
        return m ? m[1].trim() : '';
      }
      var dt = get('DTSTART');
      var start = parseICSDate(dt);
      if (!start) return;
      out.push({ summary: (get('SUMMARY') || '').replace(/\\,/g, ',').replace(/\\n/g, ' '), start: start, location: get('LOCATION'), allDay: /^\d{8}$/.test(dt) });
    });
    out.sort(function (a, b) { return a.start - b.start; });
    return out;
  }

  function parseICSDate(v) {
    if (!v) return null;
    var m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/);
    if (!m) return null;
    var y = +m[1], mo = +m[2] - 1, d = +m[3], h = +(m[4] || 0), mi = +(m[5] || 0);
    return m[7] ? new Date(Date.UTC(y, mo, d, h, mi)) : new Date(y, mo, d, h, mi);
  }

  async function renderICS(w, node, body) {
    var c = w.config || {};
    var days = Number(c.days) || 30;
    var txt = await get(c.url, 600e3);
    var events = parseICS(txt);
    var now = Date.now(), until = now + days * 864e5;
    var next = events.filter(function (e) { return e.start.getTime() >= now - 3600e3 && e.start.getTime() <= until; }).slice(0, 6);
    var fmt = function (d) {
      var today = new Date();
      var same = d.toDateString() === today.toDateString();
      return (same ? LB3.t('النهارده') : d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' })) + ' ' +
        (d.getHours() || d.getMinutes() ? d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }) : '');
    };
    body.innerHTML = next.length ? next.map(function (e) {
      return '<div class="ev"><span class="when">' + LB3.esc(fmt(e.start)) + '</span><span class="what" title="' + LB3.esc(e.location || '') + '">' + LB3.esc(e.summary || '—') + '</span></div>';
    }).join('') : '<p class="hint" style="margin:0">' + LB3.esc(LB3.t('مفيش مواعيد قريبة')) + '</p>';
  }

  /* ---------- Trello ---------- */
  async function renderTrello(w, node, body) {
    var c = w.config || {};
    var txt = await get(c.url, 600e3);
    var j = JSON.parse(txt);
    var lists = (j.lists || []).slice().sort(function (a, b) { return (a.pos || 0) - (b.pos || 0); });
    var cards = j.cards || [];
    var byList = {};
    cards.forEach(function (cd) { byList[cd.idList] = (byList[cd.idList] || 0) + 1; });
    var due = cards.filter(function (cd) { return cd.due && !cd.dueComplete; }).sort(function (a, b) { return new Date(a.due) - new Date(b.due); }).slice(0, 4);
    var html = '<div style="font-weight:700">' + LB3.esc(j.name || '') + '</div>' +
      lists.map(function (l) {
        return '<div class="row"><span>' + LB3.esc(l.name) + '</span><b>' + (byList[l.id] || 0) + '</b></div>';
      }).join('');
    if (due.length) {
      html += '<div style="margin-top:6px;font-size:11px;color:var(--muted)">' + LB3.esc(LB3.t('المستحق')) + '</div>' +
        due.map(function (cd) {
          return '<div class="ev"><span class="when">' + new Date(cd.due).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' }) + '</span>' +
            '<span class="what">' + LB3.esc(cd.name) + '</span></div>';
        }).join('');
    }
    body.innerHTML = html;
  }

  /* ---------- stocks ---------- */
  async function renderStocks(w, node, body) {
    var c = w.config || {};
    var syms = String(c.symbols || 'AAPL,MSFT').split(',').map(function (s) { return s.trim().toLowerCase(); }).filter(Boolean);
    var q = syms.map(function (s) { return /\./.test(s) ? s : s + '.us'; }).join(',');
    var txt = await get('https://stooq.com/q/l/?s=' + encodeURIComponent(q) + '&f=sd2t2ohlcv&h&e=csv', 300e3);
    var rows = txt.trim().split('\n').slice(1).map(function (line) {
      var p = line.split(',');
      return { sym: p[0], open: +p[3], close: +p[6], high: +p[4], low: +p[5] };
    }).filter(function (r) { return r.sym && isFinite(r.close); });
    if (!rows.length) { body.innerHTML = '<p class="hint" style="margin:0">' + LB3.esc(LB3.t('مفيش أسعار')) + '</p>'; return; }
    body.innerHTML = rows.map(function (r) {
      var chg = r.open ? ((r.close - r.open) / r.open) * 100 : 0;
      return '<div class="row"><b>' + LB3.esc(r.sym.toUpperCase().replace(/\.US$/, '')) + '</b>' +
        '<span>' + r.close.toFixed(2) + ' <small class="' + (chg >= 0 ? 'up' : 'down') + '">' + (chg >= 0 ? '▲' : '▼') + Math.abs(chg).toFixed(2) + '%</small></span></div>';
    }).join('');
  }

  var RENDERERS = { ics: renderICS, todoist: renderICS, trello: renderTrello, stocks: renderStocks };
  var TITLES = { ics: 'تقويم (ICS)', todoist: 'مهام (ICS)', trello: 'لوحة Trello', stocks: 'أسهم' };
  var ICONS = { ics: 'clock', todoist: 'check-circle', trello: 'layers', stocks: 'chart' };

  function kindOf(w) { return (w.config && w.config.kind) || ''; }

  function paint() {
    var list = (DB.S.widgets || []).filter(function (w) { return KINDS[kindOf(w)]; });
    list.forEach(function (w) {
      var node = document.querySelector('#widgets [data-w="' + w.id + '"]');
      if (!node || node.dataset.lb3done === '1') return;
      node.dataset.lb3done = '1';
      var c = w.config || {};
      node.innerHTML = '<h4>' + LB3.icon(ICONS[kindOf(w)]) + '<span>' + LB3.esc(c.title || LB3.t(TITLES[kindOf(w)])) + '</span>' +
        '<span class="w-edit" data-lb3-refresh="' + w.id + '" title="' + LB3.esc(LB3.t('تحديث')) + '">' + LB3.icon('refresh', 'sm') + '</span></h4>' +
        '<div class="lb3-w" data-body><p class="hint" style="margin:0">' + LB3.esc(LB3.t('بيحمّل…')) + '</p></div>' +
        '<div class="wacts"><button class="btn sm ghost" data-lb3-edit="' + w.id + '">' + LB3.esc(LB3.t('تعديل')) + '</button></div>';
      var body = node.querySelector('[data-body]');
      var run = function () {
        body.innerHTML = '<p class="hint" style="margin:0">' + LB3.esc(LB3.t('بيحمّل…')) + '</p>';
        RENDERERS[kindOf(w)](w, node, body).catch(function (e) {
          body.innerHTML = '<p class="hint" style="margin:0">' + LB3.icon('alert', 'sm') + ' ' + LB3.esc((e && e.message) || LB3.t('مش قادر أجيب البيانات')) + '</p>';
        });
      };
      run();
      node.querySelector('[data-lb3-refresh]').onclick = function (e) { e.stopPropagation(); try { localStorage.removeItem('lb3-c-' + c.url); } catch (err) {} run(); };
      node.querySelector('[data-lb3-edit]').onclick = function (e) { e.stopPropagation(); widgetDialog(w); };
      node.oncontextmenu = function (e) {
        e.preventDefault();
        UI.openMenu(e.clientX, e.clientY, [
          { iconName: 'edit', label: LB3.t('تعديل الودجة'), action: function () { widgetDialog(w); } },
          { iconName: 'trash', label: LB3.t('حذف الودجة'), danger: true, action: async function () { await DB.remove('widgets', w.id); UI.render(); } }
        ]);
      };
    });
  }

  /* ---------- add / edit dialog ---------- */
  function widgetDialog(w) {
    var isEdit = !!w;
    var c = (w && w.config) || {};
    var kind = c.kind || 'ics';
    var body = '<div class="lb3-ww">' +
      '<label class="field"><span>' + LB3.esc(LB3.t('النوع')) + '</span><select id="lb3-w-kind">' +
      ['ics', 'todoist', 'trello', 'stocks'].map(function (k) {
        return '<option value="' + k + '"' + (kind === k ? ' selected' : '') + '>' + LB3.esc(LB3.t(TITLES[k])) + '</option>';
      }).join('') + '</select></label>' +
      '<label class="field"><span>' + LB3.esc(LB3.t('العنوان')) + '</span><input id="lb3-w-title" value="' + LB3.esc(c.title || '') + '" placeholder="' + LB3.esc(LB3.t('اختياري')) + '"></label>' +
      '<label class="field" data-for="ics todoist"><span>' + LB3.esc(LB3.t('رابط ICS')) + '</span><input id="lb3-w-url" dir="ltr" value="' + LB3.esc(c.url || '') + '" placeholder="https://calendar.google.com/calendar/ical/…/basic.ics"></label>' +
      '<label class="field" data-for="ics todoist"><span>' + LB3.esc(LB3.t('عدد الأيام')) + '</span><input id="lb3-w-days" type="number" min="1" max="365" value="' + (c.days || 30) + '"></label>' +
      '<label class="field" data-for="trello"><span>' + LB3.esc(LB3.t('رابط اللوحة JSON')) + '</span><input id="lb3-w-turl" dir="ltr" value="' + LB3.esc(c.url || '') + '" placeholder="https://trello.com/b/XXXX/board.json"></label>' +
      '<label class="field" data-for="stocks"><span>' + LB3.esc(LB3.t('التيكرات')) + '</span><input id="lb3-w-syms" dir="ltr" value="' + LB3.esc(c.symbols || '') + '" placeholder="AAPL,MSFT,COMI.CA"></label>' +
      '<p class="hint">' + LB3.esc(LB3.t('من غير OAuth: بتلصق رابط تقويم سري (ICS) أو رابط لوحة Trello العام أو تيكرات، والودجة بتقرأ من المصدر العام.')) + '</p>' +
      '</div>';

    UI.modal({
      icon: 'sparkles',
      title: isEdit ? LB3.t('تعديل ودجة متصلة') : LB3.t('ودجة متصلة'),
      body: body,
      actions: [
        { label: isEdit ? LB3.t('حفظ') : LB3.t('إضافة'), cls: 'primary', action: async function (card) {
          var k = card.querySelector('#lb3-w-kind').value;
          var conf = { kind: k, title: card.querySelector('#lb3-w-title').value.trim() || '' };
          if (k === 'ics' || k === 'todoist') {
            conf.url = card.querySelector('#lb3-w-url').value.trim();
            conf.days = Number(card.querySelector('#lb3-w-days').value) || 30;
            if (!conf.url) { LB3.toast(LB3.t('محتاج رابط ICS')); return false; }
          } else if (k === 'trello') {
            conf.url = card.querySelector('#lb3-w-turl').value.trim();
            if (!conf.url) { LB3.toast(LB3.t('محتاج رابط اللوحة')); return false; }
          } else {
            conf.symbols = card.querySelector('#lb3-w-syms').value.trim();
            if (!conf.symbols) { LB3.toast(LB3.t('اكتب تيكر واحد على الأقل')); return false; }
          }
          if (isEdit) await DB.update('widgets', w.id, { config: conf });
          else await DB.insert('widgets', { page_id: DB.S.pageId, type: 'embed', config: conf, position: (DB.S.widgets || []).filter(function (x) { return x.page_id === DB.S.pageId; }).length });
          try { localStorage.removeItem('lb3-c-' + conf.url); } catch (e) {}
          UI.render();
          LB3.toast(isEdit ? LB3.t('اتحفظت') : LB3.t('اتضافت الودجة'));
        } }
      ],
      onOpen: function (card) {
        function sync() {
          var k = card.querySelector('#lb3-w-kind').value;
          card.querySelectorAll('[data-for]').forEach(function (el) {
            el.style.display = el.dataset.for.split(' ').indexOf(k) >= 0 ? '' : 'none';
          });
        }
        card.querySelector('#lb3-w-kind').onchange = sync;
        sync();
      }
    });
  }

  function paintHeadButton() {
    var actions = document.querySelector('.ph-actions');
    if (!actions || actions.querySelector('#lb3-widget-btn')) return;
    var b = LB3.el('<button class="btn" id="lb3-widget-btn">' + LB3.icon('sparkles') + LB3.esc(LB3.t('ودجة متصلة')) + '</button>');
    actions.insertBefore(b, actions.querySelector('#head-add') || null);
    b.onclick = function () { widgetDialog(); };
  }

  LB3.register('widgets3', {
    init: function () {
      LB3.hook(function () {
        if (DB.S.route !== 'page') return;
        paint();
        paintHeadButton();
      });
      LB3.addSection({
        id: 'connected', label: 'ودجات متصلة', icon: 'sparkles',
        render: function (box) {
          var n = (DB.S.widgets || []).filter(function (w) { return KINDS[kindOf(w)]; }).length;
          box.innerHTML = '<div class="lb3-row"><div><b>' + LB3.esc(LB3.t('الودجات المتصلة')) + '</b>' +
            '<p class="hint">' + LB3.esc(LB3.t('تقويم ومهام عبر رابط ICS، لوحة Trello، وأسهم — كلها من مصادر عامة بدون ربط حسابات.')) + '</p></div>' +
            '<span class="badge">' + n + '</span></div>' +
            '<div class="lb3-row"><div><b>' + LB3.esc(LB3.t('إضافة')) + '</b></div>' +
            '<button class="btn sm primary" id="lb3-add-connected">' + LB3.esc(LB3.t('ودجة جديدة')) + '</button></div>';
          box.querySelector('#lb3-add-connected').onclick = function () { UI.closeModal(); widgetDialog(); };
        }
      });
    },
    dialog: widgetDialog
  });
})();
