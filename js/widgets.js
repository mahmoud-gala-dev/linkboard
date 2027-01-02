/* Linkboard — widgets (v2: +countdown, pomodoro, habit, calculator, embed, search,
   gallery, world clock, currency, weather forecast, RSS read tracking) + link checker */
(function () {
  const U = window.UI, esc = U.esc, $ = U.$;
  const I = function (n, cls) { return window.ICON(n, cls); };
  /* UI language: ar is the source, LB3.t() maps it to the active language. */
  const T = function (s) { return (window.LB3 && window.LB3.t) ? window.LB3.t(s) : s; };
  function freshWidget(w) {
    return (DB.S.widgets || []).find(function (x) { return x.id === w.id; }) || w;
  }
  /* one checkbox = one row update: save the row, restyle that row, no re-render */
  function wireTaskRow(li, w, node) {
    const cb = li.querySelector('input');
    if (!cb) return;
    cb.onchange = function () {
      const i = Number(li.dataset.i);
      const fresh = freshWidget(w);
      const items = ((fresh.config || {}).items || []).slice();
      if (!items[i]) return;
      items[i] = Object.assign({}, items[i], { done: cb.checked });
      DB.update('widgets', w.id, { config: Object.assign({}, fresh.config, { items: items }) });
      li.classList.toggle('done', cb.checked);
    };
  }

  const PROXIES = [
    function (u) { return 'https://api.allorigins.win/raw?url=' + encodeURIComponent(u); },
    function (u) { return 'https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(u); }
  ];

  async function fetchWithTimeout(url, ms) {
    const ctrl = new AbortController();
    const t = setTimeout(function () { ctrl.abort(); }, ms || 9000);
    try { return await fetch(url, { signal: ctrl.signal, redirect: 'follow' }); }
    finally { clearTimeout(t); }
  }

  /* ---------------- link checker ---------------- */
  async function checkUrl(url) {
    for (const p of PROXIES) {
      try {
        const r = await fetchWithTimeout(p(url), 9000);
        if (r.status >= 400) return 'broken';
        if (r.ok) return 'ok';
      } catch (e) { /* try next */ }
    }
    return 'slow';
  }

  async function checkOne(link) {
    U.toast('بيفحص ' + link.title + '…');
    const status = await checkUrl(link.url);
    await DB.setCheck(link.id, status);
    U.render();
    U.toast(status === 'ok' ? 'الرابط شغال' : status === 'broken' ? 'الرابط مكسور' : 'مش قادر أتأكد');
  }

  async function checkAll() {
    const page = DB.currentPage();
    if (!page) return;
    const links = DB.linksOf(page.id);
    if (!links.length) return U.toast('مفيش روابط');
    U.toast('بيفحص ' + links.length + ' رابط…');
    let i = 0;
    for (const l of links) {
      const status = await checkUrl(l.url);
      await DB.setCheck(l.id, status);
      i++;
      if (i % 3 === 0) U.render();
    }
    U.render();
    const broken = DB.linksOf(page.id).filter(function (l) { return l.check_status === 'broken'; }).length;
    U.toast('خلص الفحص — ' + broken + ' رابط مكسور');
  }

  /* ---------------- widget metadata ---------------- */
  function widgetsOfPage() {
    return DB.S.widgets.filter(function (w) { return w.page_id === DB.S.pageId; });
  }

  const META = {
    clock: { icon: 'clock', title: 'الساعة' },
    worldclock: { icon: 'globe', title: 'ساعات العالم' },
    countdown: { icon: 'clock', title: 'عدّاد تنازلي' },
    pomodoro: { icon: 'check-circle', title: 'بومودورو' },
    habit: { icon: 'check', title: 'تتبّع العادات' },
    calculator: { icon: 'sliders', title: 'آلة حاسبة' },
    embed: { icon: 'window', title: 'تضمين' },
    search: { icon: 'search', title: 'بحث سريع' },
    gallery: { icon: 'image', title: 'معرض صور' },
    currency: { icon: 'chart', title: 'محوّل عملات' },
    weather: { icon: 'cloud', title: 'الطقس' },
    notes: { icon: 'note', title: 'ملاحظات' },
    tasks: { icon: 'check-circle', title: 'مهام' },
    rss: { icon: 'rss', title: 'آخر الأخبار' }
  };

  /* widgets table allows a fixed type list; keep a safe fallback */
  const BASE = { worldclock: 'clock', countdown: 'clock', pomodoro: 'clock', habit: 'tasks', calculator: 'notes', embed: 'notes', search: 'notes', gallery: 'notes', currency: 'notes' };
  function safeType(kind) { return BASE[kind] || kind; }
  function kindOf(w) { return (w.config && w.config.kind) || w.type; }

  const timers = {};
  function clearTimer(id) { if (timers[id]) { clearInterval(timers[id]); delete timers[id]; } }

  /* Widgets are rendered by reconciliation, not by replacing the whole grid.
     A widget whose config did not change is left completely alone (no new DOM,
     no re-fetch of weather/RSS, no restart of the checkbox animation), and a
     widget whose config changed is patched in place when we know how to
     (tasks list, notes) so the row you clicked keeps its node, its focus and
     its exact geometry. */
  function sigOf(w) {
    try { return (w.type || '') + '|' + JSON.stringify(w.config || {}); } catch (e) { return (w.type || '') + '|' + Math.random(); }
  }

  function buildWidget(w) {
    const node = document.createElement('section');
    node.className = 'widget';
    node.dataset.w = w.id;
    node.dataset.sig = sigOf(w);
    node.innerHTML = widgetInner(w);
    node.oncontextmenu = function (e) {
      e.preventDefault();
      U.openMenu(e.clientX, e.clientY, [
        { iconName: 'edit', label: 'تعديل الودجة', action: function () { widgetDialog(w); } },
        { sep: true },
        { iconName: 'trash', label: 'حذف الودجة', danger: true, action: async function () { clearTimer(w.id); await DB.remove('widgets', w.id); U.render(); } }
      ]);
    };
    wire(w, node);
    return node;
  }

  function renderWidgets() {
    const box = $('#widgets');
    if (!box) return;
    if (DB.S.route !== 'page') { box.innerHTML = ''; Object.keys(timers).forEach(clearTimer); return; }
    const list = widgetsOfPage();
    Object.keys(timers).forEach(function (id) { if (!list.some(function (w) { return w.id === id; })) clearTimer(id); });
    const sameSet = box.children.length === list.length && list.every(function (w, i) {
      return box.children[i] && box.children[i].dataset.w === w.id;
    });
    if (!sameSet) {
      box.innerHTML = '';
      list.forEach(function (w) { box.appendChild(buildWidget(w)); });
      return;
    }
    list.forEach(function (w, i) {
      const node = box.children[i];
      if (!node || node.dataset.sig === sigOf(w)) return;
      const kind = kindOf(w);
      let patched = false;
      if (kind === 'tasks') patched = patchTasks(w, node);
      else if (kind === 'notes') patched = patchNotes(w, node);
      if (patched) { node.dataset.sig = sigOf(w); return; }
      const fresh = buildWidget(w);
      box.replaceChild(fresh, node);
    });
  }

  function patchNotes(w, node) {
    const ta = node.querySelector('[data-notes]');
    if (!ta) return false;
    const text = (w.config || {}).text || '';
    if (document.activeElement !== ta && ta.value !== text) ta.value = text;
    return true;
  }

  /* tasks: update the existing rows in place — never re-create them */
  function patchTasks(w, node) {
    const ul = node.querySelector('[data-tasks]');
    if (!ul) return false;
    const items = (w.config && w.config.items) || [];
    if (!items.length) {
      if (!ul.querySelector('.w-empty')) {
        ul.innerHTML = '<li class="w-empty">' + esc(T('مفيش مهام — أضف واحدة تحت')) + '</li>';
      }
      return true;
    }
    const empty = ul.querySelector('.w-empty');
    if (empty) empty.remove();
    let rows = Array.prototype.slice.call(ul.querySelectorAll('li[data-i]'));
    while (rows.length > items.length) { rows.pop().remove(); }
    while (rows.length < items.length) {
      const i = rows.length;
      const li = document.createElement('li');
      li.dataset.i = i;
      li.innerHTML = '<input type="checkbox"><span></span>';
      ul.appendChild(li);
      wireTaskRow(li, w, node);
      rows.push(li);
    }
    items.forEach(function (it, i) {
      const li = rows[i];
      if (!li) return;
      const done = !!it.done;
      if (li.classList.contains('done') !== done) li.classList.toggle('done', done);
      const cb = li.querySelector('input');
      if (cb && cb.checked !== done) cb.checked = done;
      const span = li.querySelector('span');
      if (span && span.textContent !== (it.text || '')) span.textContent = it.text || '';
    });
    return true;
  }

  function head(w, title) {
    const m = META[kindOf(w)] || { icon: 'sparkles' };
    return '<h4>' + I(m.icon) + '<span>' + esc(title || m.title) + '</span><span class="w-edit" data-edit="' + w.id + '" title="تعديل">' + I('more', 'sm') + '</span></h4>';
  }

  /* ---------------- widget bodies ---------------- */
  function widgetInner(w) {
    const c = w.config || {};
    const kind = kindOf(w);
    if (kind === 'clock') return head(w) + '<div class="big" data-clock>--:--</div><div class="small" data-date></div>';
    if (kind === 'worldclock') {
      const zones = c.zones || ['Africa/Cairo', 'Europe/London', 'America/New_York'];
      return head(w) + '<div data-world>' + zones.map(function (z) {
        return '<div class="wrow"><span class="wrow-l">' + esc(z.split('/').pop().replace(/_/g, ' ')) + '</span><b data-zone="' + esc(z) + '">--:--</b></div>';
      }).join('') + '</div>';
    }
    if (kind === 'countdown') {
      return head(w, c.title || 'عدّاد تنازلي') + '<div class="big" data-cd>--</div><div class="small" data-cdsub></div>';
    }
    if (kind === 'pomodoro') {
      return head(w) + '<div class="big" data-pomo>25:00</div><div class="small" data-pomolabel>وقت الشغل</div>' +
        '<div class="w-actions"><button class="btn sm" data-pomostart>ابدأ</button><button class="btn sm ghost" data-pomoreset>تصفير</button></div>';
    }
    if (kind === 'habit') {
      const items = c.items || [];
      const days = ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'];
      return head(w) + '<div class="habit">' + (items.length ? items.map(function (it, i) {
        return '<div class="habit-row" data-h="' + i + '"><span class="habit-name">' + esc(it.name) + '</span>' +
          '<span class="habit-days">' + days.map(function (d, di) {
            return '<button class="habit-d' + (it.days && it.days[di] ? ' on' : '') + '" data-hd="' + i + ':' + di + '">' + d + '</button>';
          }).join('') + '</span></div>';
      }).join('') : '<div class="w-empty">أضف عادة من التعديل</div>') + '</div>';
    }
    if (kind === 'calculator') {
      const keys = ['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', '.', '=', '+'];
      return head(w) + '<div class="calc-display" data-calc>0</div><div class="calc-keys">' +
        keys.map(function (k) { return '<button class="calc-k' + (k === '=' ? ' eq' : '') + '" data-k="' + k + '">' + k + '</button>'; }).join('') +
        '</div>';
    }
    if (kind === 'embed') {
      if (!c.url) return head(w) + '<div class="w-empty">حدد رابط التضمين من التعديل</div>';
      return head(w, c.title || 'تضمين') + '<div class="embed"><iframe src="' + esc(c.url) + '" loading="lazy" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-popups allow-forms"></iframe></div>';
    }
    if (kind === 'search') {
      const engines = { google: 'https://www.google.com/search?q=', bing: 'https://www.bing.com/search?q=', ddg: 'https://duckduckgo.com/?q=', youtube: 'https://www.youtube.com/results?search_query=', wikipedia: 'https://ar.wikipedia.org/w/index.php?search=' };
      return head(w) + '<form class="wsearch" data-search><input placeholder="ابحث…" aria-label="بحث"><select data-engine>' +
        Object.keys(engines).map(function (k) { return '<option value="' + k + '"' + ((c.engine || 'google') === k ? ' selected' : '') + '>' + k + '</option>'; }).join('') +
        '</select><button class="btn sm" type="submit">' + I('search', 'sm') + '</button></form>';
    }
    if (kind === 'gallery') {
      const imgs = (c.images || []).filter(Boolean);
      return head(w, c.title || 'معرض صور') + (imgs.length ?
        '<div class="gal">' + imgs.map(function (u) { return '<a href="' + esc(u) + '" target="_blank" rel="noopener"><img src="' + esc(u) + '" alt="" loading="lazy"></a>'; }).join('') + '</div>' :
        '<div class="w-empty">أضف روابط صور من التعديل</div>');
    }
    if (kind === 'currency') {
      return head(w) + '<div class="cur" data-cur><div class="w-empty">بيحمّل…</div></div>';
    }
    if (kind === 'weather') return head(w) + '<div data-weather><div class="w-empty">' + I('clock', 'sm') + 'بيحمّل…</div></div>';
    if (kind === 'notes') return head(w) + '<textarea data-notes placeholder="اكتب أي حاجة…">' + esc(c.text || '') + '</textarea>';
    if (kind === 'tasks') {
      const items = c.items || [];
      return head(w) + '<ul data-tasks>' + (items.length ? items.map(function (it, i) {
        return '<li class="' + (it.done ? 'done' : '') + '" data-i="' + i + '"><input type="checkbox"' + (it.done ? ' checked' : '') + '><span>' + esc(it.text) + '</span></li>';
      }).join('') : '<li class="w-empty">مفيش مهام — أضف واحدة تحت</li>') + '</ul>' +
        '<div class="w-addtask"><input data-newtask placeholder="مهمة جديدة"><button class="btn sm" data-addtask>' + I('plus', 'sm') + '</button></div>';
    }
    if (kind === 'rss') return head(w, c.title || 'آخر الأخبار') + '<div data-rss><div class="w-empty">بيحمّل…</div></div>';
    if (window.DEVTOOLS && window.DEVTOOLS.has(kind)) return window.DEVTOOLS.inner(w);
    return head(w, 'ودجة');
  }

  /* ---------------- wiring ---------------- */
  function wire(w, node) {
    const kind = kindOf(w);
    const c = w.config || {};
    if (window.DEVTOOLS && window.DEVTOOLS.has(kind)) { window.DEVTOOLS.wire(w, node); return; }
    const edit = node.querySelector('[data-edit]');
    if (edit) edit.onclick = function () { widgetDialog(w); };

    if (kind === 'clock') {
      const tick = function () {
        const now = new Date();
        const t = node.querySelector('[data-clock]'), d = node.querySelector('[data-date]');
        if (!t) return;
        t.textContent = now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
        d.textContent = now.toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' });
      };
      tick();
      clearTimer(w.id);
      timers[w.id] = setInterval(tick, 15000);
    }

    if (kind === 'worldclock') {
      const tick = function () {
        node.querySelectorAll('[data-zone]').forEach(function (el) {
          try {
            el.textContent = new Date().toLocaleTimeString('ar-EG', { timeZone: el.dataset.zone, hour: '2-digit', minute: '2-digit' });
          } catch (e) { el.textContent = '—'; }
        });
      };
      tick();
      clearTimer(w.id);
      timers[w.id] = setInterval(tick, 20000);
    }

    if (kind === 'countdown') {
      const paint = function () {
        const box = node.querySelector('[data-cd]'), sub = node.querySelector('[data-cdsub]');
        if (!box) return;
        if (!c.date) { box.textContent = '—'; sub.textContent = 'حدد التاريخ من التعديل'; return; }
        const diff = new Date(c.date).getTime() - Date.now();
        if (diff <= 0) { box.textContent = 'خلص'; sub.textContent = new Date(c.date).toLocaleDateString('ar-EG'); return; }
        const d = Math.floor(diff / 86400000), h = Math.floor((diff % 86400000) / 3600000), m = Math.floor((diff % 3600000) / 60000);
        box.textContent = d > 0 ? (d + ' يوم') : (h + ' س');
        sub.textContent = d > 0 ? (h + ' ساعة · ' + m + ' دقيقة') : (m + ' دقيقة');
      };
      paint();
      clearTimer(w.id);
      timers[w.id] = setInterval(paint, 30000);
    }

    if (kind === 'pomodoro') {
      const work = Number(c.work) || 25, brk = Number(c.brk) || 5;
      let left = work * 60, running = false, mode = 'work';
      const out = node.querySelector('[data-pomo]'), label = node.querySelector('[data-pomolabel]');
      const paint = function () {
        const m = Math.floor(left / 60), s = left % 60;
        if (out) out.textContent = (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
        if (label) label.textContent = mode === 'work' ? 'وقت الشغل' : 'وقت الراحة';
      };
      paint();
      clearTimer(w.id);
      timers[w.id] = setInterval(function () {
        if (!running) return;
        left--;
        if (left <= 0) {
          mode = mode === 'work' ? 'brk' : 'work';
          left = (mode === 'work' ? work : brk) * 60;
          U.toast(mode === 'brk' ? 'خلصت جلسة — خد بريك' : 'البريك خلص — ابدأ تاني');
        }
        paint();
      }, 1000);
      node.querySelector('[data-pomostart]').onclick = function (e) {
        running = !running;
        e.target.textContent = running ? 'إيقاف' : 'ابدأ';
      };
      node.querySelector('[data-pomoreset]').onclick = function () { running = false; mode = 'work'; left = work * 60; paint(); node.querySelector('[data-pomostart]').textContent = 'ابدأ'; };
    }

    if (kind === 'habit') {
      node.querySelectorAll('[data-hd]').forEach(function (b) {
        b.onclick = async function () {
          const parts = b.dataset.hd.split(':');
          const items = (w.config.items || []).map(function (x) { return Object.assign({}, x); });
          const it = items[Number(parts[0])];
          if (!it) return;
          it.days = (it.days || [false, false, false, false, false, false, false]).slice();
          it.days[Number(parts[1])] = !it.days[Number(parts[1])];
          await DB.update('widgets', w.id, { config: Object.assign({}, w.config, { items: items }) });
          b.classList.toggle('on', it.days[Number(parts[1])]);
        };
      });
    }

    if (kind === 'calculator') {
      let expr = '';
      const out = node.querySelector('[data-calc]');
      node.querySelectorAll('[data-k]').forEach(function (b) {
        b.onclick = function () {
          const k = b.dataset.k;
          if (k === '=') {
            try {
              const safe = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/[^0-9+\-*/.() ]/g, '');
              const val = Function('"use strict";return (' + (safe || '0') + ')')();
              out.textContent = String(Math.round(val * 1e10) / 1e10);
              expr = String(val);
              return;
            } catch (e) { out.textContent = 'خطأ'; expr = ''; return; }
          }
          expr += k;
          out.textContent = expr;
        };
      });
    }

    if (kind === 'search') {
      const form = node.querySelector('[data-search]');
      if (form) form.onsubmit = function (e) {
        e.preventDefault();
        const q = form.querySelector('input').value.trim();
        if (!q) return;
        const engines = { google: 'https://www.google.com/search?q=', bing: 'https://www.bing.com/search?q=', ddg: 'https://duckduckgo.com/?q=', youtube: 'https://www.youtube.com/results?search_query=', wikipedia: 'https://ar.wikipedia.org/w/index.php?search=' };
        const en = form.querySelector('[data-engine]').value;
        window.open((engines[en] || engines.google) + encodeURIComponent(q), '_blank', 'noopener');
      };
    }

    if (kind === 'currency') loadCurrency(w, node);
    if (kind === 'weather') loadWeather(w, node);
    if (kind === 'rss') loadRss(w, node);

    if (kind === 'notes') {
      const ta = node.querySelector('[data-notes]');
      let timer = null;
      ta.oninput = function () {
        clearTimeout(timer);
        timer = setTimeout(function () {
          DB.update('widgets', w.id, { config: Object.assign({}, w.config, { text: ta.value }) });
        }, 800);
      };
    }

    if (kind === 'tasks') {
      node.querySelectorAll('[data-tasks] li[data-i]').forEach(function (li) { wireTaskRow(li, w, node); });
      const add = function () {
        const inp = node.querySelector('[data-newtask]');
        const text = inp.value.trim();
        if (!text) return;
        const fresh = freshWidget(w);
        const items = ((fresh.config || {}).items || []).slice();
        items.push({ text: text, done: false });
        inp.value = '';
        DB.update('widgets', w.id, { config: Object.assign({}, fresh.config, { items: items }) });
      };
      node.querySelector('[data-addtask]').onclick = add;
      node.querySelector('[data-newtask]').onkeydown = function (e) { if (e.key === 'Enter') add(); };
    }
  }

  /* ---------------- weather (current + 5 days) ---------------- */
  async function loadWeather(w, node) {
    const box = node.querySelector('[data-weather]');
    const c = w.config || {};
    const lat = c.lat != null ? c.lat : 30.7885;
    const lon = c.lon != null ? c.lon : 31.0019;
    const city = c.city || 'طنطا';
    const key = 'lb-weather-' + lat + ',' + lon;
    const cached = JSON.parse(localStorage.getItem(key) || 'null');
    if (cached && Date.now() - cached.at < 15 * 60 * 1000) { paintWeather(box, cached.data, cached.daily, city); return; }
    try {
      const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=' + lat + '&longitude=' + lon + '&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min&forecast_days=5&timezone=auto');
      const j = await r.json();
      localStorage.setItem(key, JSON.stringify({ at: Date.now(), data: j.current, daily: j.daily }));
      paintWeather(box, j.current, j.daily, city);
    } catch (e) {
      box.innerHTML = '<div class="w-empty">' + I('alert', 'sm') + 'مش قادر أجيب الطقس</div>';
    }
  }

  const WMO = { 0: 'صافي', 1: 'صافي غالبًا', 2: 'غيوم خفيفة', 3: 'غائم', 45: 'شبورة', 48: 'شبورة متجمدة', 51: 'رذاذ خفيف', 53: 'رذاذ', 55: 'رذاذ كثيف', 61: 'مطر خفيف', 63: 'مطر', 65: 'مطر غزير', 71: 'ثلج خفيف', 73: 'ثلج', 75: 'ثلج كثيف', 80: 'زخات مطر', 81: 'زخات', 82: 'زخات قوية', 95: 'عاصفة رعدية', 96: 'عاصفة برد', 99: 'عاصفة قوية' };

  function paintWeather(box, cur, daily, city) {
    if (!cur) { box.innerHTML = '<div class="w-empty">مفيش بيانات</div>'; return; }
    let html = '<div class="big">' + Math.round(cur.temperature_2m) + '°</div>' +
      '<div class="small">' + esc(city) + ' · ' + (WMO[cur.weather_code] || '') + '</div>' +
      '<div class="small">رطوبة ' + cur.relative_humidity_2m + '% · رياح ' + Math.round(cur.wind_speed_10m) + ' كم/س</div>';
    if (daily && daily.time) {
      html += '<div class="wforecast">' + daily.time.slice(0, 5).map(function (t, i) {
        const d = new Date(t + 'T00:00:00');
        return '<div class="wf-day"><span>' + d.toLocaleDateString('ar-EG', { weekday: 'short' }) + '</span>' +
          '<b>' + Math.round(daily.temperature_2m_max[i]) + '°</b><small>' + Math.round(daily.temperature_2m_min[i]) + '°</small></div>';
      }).join('') + '</div>';
    }
    box.innerHTML = html;
  }

  /* ---------------- currency ---------------- */
  async function loadCurrency(w, node) {
    const box = node.querySelector('[data-cur]');
    const c = w.config || {};
    const from = (c.from || 'USD').toUpperCase(), to = (c.to || 'EGP').toUpperCase();
    const amount = Number(c.amount) || 1;
    const key = 'lb-cur-' + from + '-' + to;
    const cached = JSON.parse(localStorage.getItem(key) || 'null');
    const paint = function (rate) {
      box.innerHTML = '<div class="big">' + (Math.round(rate * amount * 100) / 100).toLocaleString('ar-EG') + '</div>' +
        '<div class="small">' + amount + ' ' + esc(from) + ' = ' + esc(to) + '</div>' +
        '<div class="small">1 ' + esc(from) + ' = ' + (Math.round(rate * 1000) / 1000) + ' ' + esc(to) + '</div>';
    };
    if (cached && Date.now() - cached.at < 30 * 60 * 1000) { paint(cached.rate); return; }
    const sources = [
      'https://open.er-api.com/v6/latest/' + encodeURIComponent(from),
      'https://api.frankfurter.dev/v1/latest?base=' + encodeURIComponent(from)
    ];
    let rate = null;
    for (const url of sources) {
      try {
        const r = await fetch(url);
        if (!r.ok) continue;
        const j = await r.json();
        const table = (j && (j.rates || j.rates)) || null;
        if (table && table[to]) { rate = table[to]; break; }
      } catch (e) { /* next source */ }
    }
    if (!rate) {
      box.innerHTML = '<div class="w-empty">' + I('alert', 'sm') + 'مش قادر أجيب السعر</div>';
      return;
    }
    localStorage.setItem(key, JSON.stringify({ at: Date.now(), rate: rate }));
    paint(rate);
  }

  /* ---------------- rss with read tracking ---------------- */
  function rssReadSet(id) {
    try { return new Set(JSON.parse(localStorage.getItem('lb-rss-read-' + id) || '[]')); }
    catch (e) { return new Set(); }
  }
  function rssMark(id, url) {
    const s = rssReadSet(id); s.add(url);
    localStorage.setItem('lb-rss-read-' + id, JSON.stringify(Array.from(s).slice(-300)));
  }

  async function loadRss(w, node) {
    const box = node.querySelector('[data-rss]');
    const c = w.config || {};
    if (!c.url) { box.innerHTML = '<div class="w-empty">حدد رابط RSS من التعديل</div>'; return; }
    const cacheKey = 'lb-rss-' + c.url;
    const cached = JSON.parse(localStorage.getItem(cacheKey) || 'null');
    if (cached && Date.now() - cached.at < 10 * 60 * 1000) return paintRss(box, cached.items, w);
    try {
      let text = null;
      for (const p of PROXIES) {
        try {
          const r = await fetchWithTimeout(p(c.url), 9000);
          if (r.ok) { text = await r.text(); break; }
        } catch (e) { /* next */ }
      }
      if (!text) throw new Error('fetch failed');
      const doc = new DOMParser().parseFromString(text, 'text/xml');
      const items = Array.prototype.slice.call(doc.querySelectorAll('item, entry')).slice(0, c.count || 8).map(function (it) {
        const t = it.querySelector('title');
        const l = it.querySelector('link');
        return { title: t ? t.textContent : '', url: l ? (l.getAttribute('href') || l.textContent) : '#' };
      });
      localStorage.setItem(cacheKey, JSON.stringify({ at: Date.now(), items: items }));
      paintRss(box, items, w);
    } catch (e) {
      box.innerHTML = '<div class="w-empty">' + I('alert', 'sm') + 'مش قادر أقرأ الفيد</div>';
    }
  }

  function paintRss(box, items, w) {
    if (!items || !items.length) { box.innerHTML = '<div class="w-empty">مفيش عناصر</div>'; return; }
    const read = rssReadSet(w.id);
    const unread = items.filter(function (it) { return !read.has(it.url); }).length;
    box.innerHTML = '<div class="rss-head"><span class="small">' + unread + ' جديد</span>' +
      '<button class="btn sm ghost" data-rssread>تعليم الكل مقروء</button></div>' +
      items.map(function (it) {
        return '<a class="rss-item' + (read.has(it.url) ? ' read' : '') + '" href="' + esc(it.url) + '" target="_blank" rel="noopener" data-rssurl="' + esc(it.url) + '">' + esc(it.title) + '</a>';
      }).join('');
    box.querySelectorAll('[data-rssurl]').forEach(function (a) {
      a.onclick = function () { rssMark(w.id, a.dataset.rssurl); a.classList.add('read'); };
    });
    const all = box.querySelector('[data-rssread]');
    if (all) all.onclick = function () {
      items.forEach(function (it) { rssMark(w.id, it.url); });
      box.querySelectorAll('[data-rssurl]').forEach(function (a) { a.classList.add('read'); });
      const n = box.querySelector('.rss-head .small'); if (n) n.textContent = '0 جديد';
    };
  }

  /* ---------------- widget dialog ---------------- */
  const BASE_TYPES = [
    ['clock', 'ساعة رقمية'], ['worldclock', 'ساعات العالم'], ['countdown', 'عدّاد تنازلي'],
    ['pomodoro', 'بومودورو'], ['habit', 'تتبّع العادات'], ['calculator', 'آلة حاسبة'],
    ['search', 'بحث سريع'], ['embed', 'تضمين صفحة/فيديو'], ['gallery', 'معرض صور'],
    ['currency', 'محوّل عملات'], ['weather', 'الطقس'], ['notes', 'ملاحظات'],
    ['tasks', 'مهام'], ['rss', 'RSS']
  ];
  /* read the dev/accounts modules at dialog time: they load after this file */
  function widgetTypes() {
    var extra = window.DEVTOOLS ? window.DEVTOOLS.list() : [];
    return BASE_TYPES.concat(extra);
  }

  function widgetDialog(w) {
    const TYPES = widgetTypes();
    const isEdit = !!w;
    const cur = w || { type: 'clock', config: {} };
    const curKind = kindOf(cur);
    U.modal({
      icon: 'sparkles',
      title: isEdit ? 'تعديل الودجة' : 'ودجة جديدة',
      body: '<div class="form-grid">' +
        '<label class="field"><span>النوع</span><select id="w-type">' + TYPES.map(function (t) {
          return '<option value="' + t[0] + '"' + (curKind === t[0] ? ' selected' : '') + '>' + t[1] + '</option>';
        }).join('') + '</select></label>' +
        '<div id="w-extra"></div></div>',
      actions: [{ label: 'حفظ', cls: 'primary', action: async function (card) {
        const kind = $('#w-type', card).value;
        const config = Object.assign({}, cur.config || {});
        config.kind = kind;
        const val = function (id) { const e = $('#' + id, card); return e ? e.value : ''; };
        if (kind === 'weather') {
          config.city = val('w-city') || 'طنطا';
          config.lat = parseFloat(val('w-lat')) || 30.7885;
          config.lon = parseFloat(val('w-lon')) || 31.0019;
        }
        if (kind === 'rss') {
          config.url = val('w-url');
          config.title = val('w-title') || 'آخر الأخبار';
          config.count = 8;
        }
        if (kind === 'countdown') { config.title = val('w-cdtitle') || 'عدّاد'; config.date = val('w-cddate'); }
        if (kind === 'worldclock') config.zones = val('w-zones').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
        if (kind === 'pomodoro') { config.work = Number(val('w-work')) || 25; config.brk = Number(val('w-brk')) || 5; }
        if (kind === 'habit') config.items = val('w-habits').split('\n').map(function (s) { return s.trim(); }).filter(Boolean)
          .map(function (name) { return { name: name, days: [false, false, false, false, false, false, false] }; });
        if (kind === 'embed') { config.url = val('w-embed'); config.title = val('w-embedtitle') || 'تضمين'; }
        if (kind === 'gallery') { config.images = val('w-images').split('\n').map(function (s) { return s.trim(); }).filter(Boolean); config.title = val('w-galtitle') || 'معرض صور'; }
        if (kind === 'currency') { config.from = (val('w-from') || 'USD').toUpperCase(); config.to = (val('w-to') || 'EGP').toUpperCase(); config.amount = Number(val('w-amount')) || 1; }
        if (kind === 'search') config.engine = val('w-engine') || 'google';
        if (kind === 'notes' && config.text === undefined) config.text = '';
        if (kind === 'tasks' && !config.items) config.items = [];
        try {
          if (isEdit) await DB.update('widgets', w.id, { type: safeType(kind), config: config });
          else await DB.insert('widgets', { page_id: DB.S.pageId, type: safeType(kind), config: config, position: widgetsOfPage().length });
          U.render();
        } catch (e) { U.toast('خطأ: ' + (e.message || e)); return false; }
      } }],
      onOpen: function (card) {
        const paint = function () {
          const kind = $('#w-type', card).value;
          const extra = $('#w-extra', card);
          const c = cur.config || {};
          if (kind === 'weather') {
            extra.innerHTML = '<div class="row2"><label class="field"><span>المدينة</span><input id="w-city" value="' + esc(c.city || 'طنطا') + '"></label>' +
              '<label class="field"><span>خط العرض</span><input id="w-lat" dir="ltr" value="' + esc(c.lat || 30.7885) + '"></label></div>' +
              '<label class="field"><span>خط الطول</span><input id="w-lon" dir="ltr" value="' + esc(c.lon || 31.0019) + '"></label>';
          } else if (kind === 'rss') {
            extra.innerHTML = '<label class="field"><span>رابط الفيد</span><input id="w-url" dir="ltr" placeholder="https://example.com/rss" value="' + esc(c.url || '') + '"></label>' +
              '<label class="field"><span>اسم الودجة</span><input id="w-title" value="' + esc(c.title || 'آخر الأخبار') + '"></label>';
          } else if (kind === 'countdown') {
            extra.innerHTML = '<label class="field"><span>العنوان</span><input id="w-cdtitle" value="' + esc(c.title || 'عدّاد') + '"></label>' +
              '<label class="field"><span>التاريخ والوقت</span><input id="w-cddate" type="datetime-local" value="' + esc(c.date || '') + '"></label>';
          } else if (kind === 'worldclock') {
            extra.innerHTML = '<label class="field"><span>المناطق (فاصلة)</span><input id="w-zones" dir="ltr" value="' + esc((c.zones || ['Africa/Cairo', 'Europe/London', 'America/New_York']).join(', ')) + '"></label>' +
              '<p class="hint">أمثلة: Africa/Cairo, Europe/London, America/New_York, Asia/Dubai</p>';
          } else if (kind === 'pomodoro') {
            extra.innerHTML = '<div class="row2"><label class="field"><span>دقايق الشغل</span><input id="w-work" type="number" min="1" max="120" value="' + (c.work || 25) + '"></label>' +
              '<label class="field"><span>دقايق البريك</span><input id="w-brk" type="number" min="1" max="60" value="' + (c.brk || 5) + '"></label></div>';
          } else if (kind === 'habit') {
            extra.innerHTML = '<label class="field"><span>العادات (كل واحدة في سطر)</span><textarea id="w-habits" rows="4">' + esc((c.items || []).map(function (x) { return x.name; }).join('\n')) + '</textarea></label>';
          } else if (kind === 'embed') {
            extra.innerHTML = '<label class="field"><span>الرابط</span><input id="w-embed" dir="ltr" placeholder="https://www.youtube.com/embed/…" value="' + esc(c.url || '') + '"></label>' +
              '<label class="field"><span>العنوان</span><input id="w-embedtitle" value="' + esc(c.title || 'تضمين') + '"></label>' +
              '<p class="hint">بعض المواقع بتمنع التضمين — لو ظهر فاضي جرّب رابط embed الرسمي.</p>';
          } else if (kind === 'gallery') {
            extra.innerHTML = '<label class="field"><span>روابط الصور (كل واحدة في سطر)</span><textarea id="w-images" rows="4" dir="ltr">' + esc((c.images || []).join('\n')) + '</textarea></label>' +
              '<label class="field"><span>العنوان</span><input id="w-galtitle" value="' + esc(c.title || 'معرض صور') + '"></label>';
          } else if (kind === 'currency') {
            extra.innerHTML = '<div class="row2"><label class="field"><span>من</span><input id="w-from" dir="ltr" value="' + esc(c.from || 'USD') + '"></label>' +
              '<label class="field"><span>إلى</span><input id="w-to" dir="ltr" value="' + esc(c.to || 'EGP') + '"></label></div>' +
              '<label class="field"><span>المبلغ</span><input id="w-amount" type="number" value="' + (c.amount || 1) + '"></label>';
          } else if (kind === 'search') {
            extra.innerHTML = '<label class="field"><span>محرك البحث</span><select id="w-engine">' +
              ['google', 'bing', 'ddg', 'youtube', 'wikipedia'].map(function (k) { return '<option value="' + k + '"' + ((c.engine || 'google') === k ? ' selected' : '') + '>' + k + '</option>'; }).join('') +
              '</select></label>';
          } else extra.innerHTML = '';
        };
        $('#w-type', card).onchange = paint;
        paint();
      }
    });
  }

  window.Widgets = { renderWidgets: renderWidgets, widgetDialog: widgetDialog, checkOne: checkOne, checkAll: checkAll, checkUrl: checkUrl };
})();
