/* Linkboard v3 — link snapshots: title / description / image saved when a link is added,
   so a dead link still shows its last known version. No server needed: public reader
   services are called from the browser and the result is cached in Postgres. */
(function () {
  var snaps = {};          /* link_id -> snapshot row */
  var tried = {};          /* link_id -> timestamp of this session's attempt */
  var queue = [];
  var running = false;
  var lastPage = null;

  LB3.css(
    '.lb3-snapchip{display:inline-flex;align-items:center;gap:3px;border:0;background:transparent;color:var(--muted);cursor:pointer;font-size:11px;padding:2px;border-radius:6px}' +
    '.lb3-snapchip:hover{color:var(--accent);background:var(--surface-2)}' +
    '.lb3-snapchip.warn{color:var(--danger)}' +
    '.lb3-snap{display:flex;flex-direction:column;gap:10px;min-width:420px;max-width:600px}' +
    '.lb3-snap img{width:100%;max-height:260px;object-fit:cover;border-radius:10px;border:1px solid var(--border)}' +
    '.lb3-snap .t{font-size:15px;font-weight:700}.lb3-snap .d{font-size:13px;color:var(--muted);line-height:1.6}' +
    '.lb3-snap .f{font-size:11px;color:var(--muted)}' +
    '@media(max-width:640px){.lb3-snap{min-width:0;width:100%}}'
  );

  function metaOf(html) {
    function pick(re) { var m = html.match(re); return m ? m[1] : null; }
    function dec(s) { if (!s) return null; try { var d = document.createElement('textarea'); d.innerHTML = s; return d.value; } catch (e) { return s; } }
    var title = pick(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
      pick(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i) ||
      pick(/<title[^>]*>([\s\S]{1,200}?)<\/title>/i);
    var desc = pick(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']*)["']/i) ||
      pick(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i);
    var img = pick(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i);
    var site = pick(/<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)["']/i);
    return { title: dec(title), description: dec(desc), image: img, site_name: dec(site) };
  }

  async function viaMicrolink(url) {
    var r = await fetch('https://api.microlink.io/?url=' + encodeURIComponent(url) + '&meta=true', { headers: { accept: 'application/json' } });
    if (!r.ok) throw new Error('microlink ' + r.status);
    var j = await r.json();
    if (j.status !== 'success' || !j.data) throw new Error('microlink empty');
    return {
      title: j.data.title || null,
      description: j.data.description || null,
      image: (j.data.image && j.data.image.url) || null,
      site_name: j.data.publisher || null
    };
  }

  async function viaProxy(url) {
    var r = await fetch('https://api.allorigins.win/raw?url=' + encodeURIComponent(url));
    if (!r.ok) throw new Error('proxy ' + r.status);
    var html = (await r.text()).slice(0, 400000);
    var m = metaOf(html);
    if (!m.title && !m.description && !m.image) throw new Error('no meta');
    return m;
  }

  async function fetchSnap(link) {
    var out = { link_id: link.id, user_id: LB3.me() };
    try {
      var m;
      try { m = await viaMicrolink(link.url); } catch (e) { m = await viaProxy(link.url); }
      out.title = m.title; out.description = m.description; out.image = m.image; out.site_name = m.site_name;
      out.ok = true; out.error = null;
    } catch (e) {
      out.ok = false; out.error = String(e.message || e).slice(0, 200);
      out.title = null; out.description = null; out.image = null; out.site_name = null;
    }
    out.fetched_at = new Date().toISOString();
    if (!LB3.isDemo()) {
      var r = await LB3.sb().from('link_snapshots').upsert(out, { onConflict: 'link_id' }).select().maybeSingle();
      if (r.error) { console.warn('[lb3 snap]', r.error.message); return null; }
      out = r.data || out;
    }
    snaps[link.id] = out;
    return out;
  }

  async function loadForPage() {
    if (LB3.isDemo() || !LB3.me()) return;
    var p = DB.currentPage();
    if (!p || DB.S.route !== 'page') return;
    if (lastPage === p.id) return;
    lastPage = p.id;
    var ids = DB.linksOf(p.id).map(function (l) { return l.id; });
    if (!ids.length) return;
    var r = await LB3.sb().from('link_snapshots').select('*').in('link_id', ids);
    if (r.error) { console.warn('[lb3 snap]', r.error.message); return; }
    (r.data || []).forEach(function (s) { snaps[s.link_id] = s; });
    enqueue(p);
  }

  function enqueue(p) {
    var now = Date.now();
    DB.linksOf(p.id).forEach(function (l) {
      var s = snaps[l.id];
      var age = s ? (now - new Date(s.fetched_at).getTime()) : Infinity;
      if (s && s.ok && age < 7 * 864e5) return;         /* fresh enough */
      if (s && !s.ok && age < 6 * 3600e3) return;        /* retried recently */
      if (tried[l.id] && now - tried[l.id] < 3600e3) return;
      queue.push(l);
    });
    drain();
  }

  async function drain() {
    if (running) return;
    running = true;
    var n = 0;
    while (queue.length && n < 2) {
      var l = queue.shift();
      if (!l || !l.url) continue;
      tried[l.id] = Date.now();
      n++;
      try { await fetchSnap(l); } catch (e) { /* ignore */ }
      if (window.UI) UI.render();
      await new Promise(function (r) { setTimeout(r, 700); });
    }
    running = false;
  }

  function snapFor(id) { return snaps[id]; }

  function chipHtml(link) {
    var s = snaps[link.id];
    var broken = (link.check_status === 'broken') || (s && s.ok === false);
    if (!s && !broken) return '';
    var label = broken ? LB3.t('الرابط وقع — آخر نسخة') : LB3.t('آخر نسخة');
    return '<button class="lb3-snapchip' + (broken ? ' warn' : '') + '" data-lb3-snap="' + link.id + '" title="' + LB3.esc(label) + '">' +
      LB3.icon(broken ? 'alert' : 'clock', 'sm') + '</button>';
  }

  function snapDialog(link) {
    var s = snaps[link.id];
    var body = '<div class="lb3-snap" id="lb3-snap-body">' +
      (s && s.image ? '<img src="' + LB3.esc(s.image) + '" alt="" onerror="this.remove()">' : '') +
      '<div class="t">' + LB3.esc((s && s.title) || link.title || '') + '</div>' +
      '<div class="d">' + LB3.esc((s && s.description) || link.description || LB3.t('مفيش وصف محفوظ.')) + '</div>' +
      '<div class="f">' + (s ? (s.ok ? LB3.t('اتحفظت') + ' ' + new Date(s.fetched_at).toLocaleString() : LB3.t('آخر محاولة فشلت') + ': ' + LB3.esc(s.error || '')) : LB3.t('لسه مفيش نسخة محفوظة')) + '</div>' +
      '</div>';
    UI.modal({
      icon: 'clock',
      title: LB3.t('آخر نسخة معروفة'),
      body: body,
      actions: [
        { label: LB3.t('حدّث النسخة'), cls: '', action: async function (card) {
          var b = card.querySelector('#lb3-snap-body');
          b.innerHTML = '<p class="hint">' + LB3.esc(LB3.t('بيجيب النسخة…')) + '</p>';
          var res = await fetchSnap(link);
          UI.render();
          if (!res || res.ok === false) LB3.toast(LB3.t('مقدرتش أجيب النسخة — جرّب تاني بعدين'));
          else LB3.toast(LB3.t('اتحدّثت'));
          return false;
        } },
        { label: LB3.t('افتح في Wayback'), cls: 'ghost', action: function () {
          window.open('https://web.archive.org/web/*/' + link.url, '_blank', 'noopener');
        } },
        { label: LB3.t('افتح الرابط'), cls: 'primary', action: function () { window.open(link.url, '_blank', 'noopener'); } }
      ]
    });
  }

  function paintCards() {
    LB3.$$('#content .card[data-id]').forEach(function (cardEl) {
      var id = cardEl.dataset.id;
      var meta = cardEl.querySelector('.card-meta');
      if (!meta || meta.querySelector('[data-lb3-snap]')) return;
      var link = DB.byId('links', id);
      if (!link) return;
      var html = chipHtml(link);
      if (!html) return;
      var b = LB3.el(html);
      b.onclick = function (e) { e.stopPropagation(); e.preventDefault(); snapDialog(link); };
      meta.insertBefore(b, meta.firstChild);
    });
  }

  LB3.register('snapshots', {
    init: function () {
      LB3.hook(function () {
        paintCards();
        loadForPage().catch(function () {});
      });
      LB3.addSection({
        id: 'snapshots', label: 'النسخ المحفوظة', icon: 'clock',
        render: function (box) {
          var list = Object.keys(snaps).map(function (k) { return snaps[k]; });
          var okN = list.filter(function (s) { return s.ok; }).length;
          box.innerHTML = '<div class="lb3-row"><div><b>' + LB3.esc(LB3.t('نسخ الصفحة')) + '</b>' +
            '<p class="hint">' + LB3.esc(LB3.t('بنحفظ عنوان الصفحة ووصفها وصورتها أول ما تضيف الرابط، فلو الرابط وقع بتشوف آخر نسخة.')) + '</p></div>' +
            '<span class="badge">' + okN + '/' + list.length + '</span></div>' +
            '<div class="lb3-row"><div><b>' + LB3.esc(LB3.t('تحديث الكل')) + '</b>' +
            '<p class="hint">' + LB3.esc(LB3.t('بيجيب النسخ الناقصة للصفحة اللي مفتوحة.')) + '</p></div>' +
            '<button class="btn sm" id="lb3-snap-all">' + LB3.esc(LB3.t('حدّث')) + '</button></div>';
          var b = box.querySelector('#lb3-snap-all');
          if (b) b.onclick = async function () {
            b.disabled = true; b.textContent = '…';
            var p = DB.currentPage();
            if (p) { lastPage = null; queue = []; await loadForPage(); queue = []; DB.linksOf(p.id).forEach(function (l) { queue.push(l); }); }
            running = false;
            while (queue.length) { var l = queue.shift(); await fetchSnap(l).catch(function () {}); }
            UI.render(); LB3.toast(LB3.t('اتحدّثت'));
            b.disabled = false; b.textContent = LB3.t('حدّث');
          };
        }
      });
    },
    get: snapFor,
    fetch: fetchSnap
  });
})();
