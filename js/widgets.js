/* Linkboard — widgets + link checker */
(function () {
  const U = window.UI, esc = U.esc, $ = U.$;
  const I = function (n, cls) { return window.ICON(n, cls); };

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

  /* ---------------- widget rendering ---------------- */
  function widgetsOfPage() {
    return DB.S.widgets.filter(function (w) { return w.page_id === DB.S.pageId; });
  }

  const META = {
    clock: { icon: 'clock', title: 'الساعة' },
    weather: { icon: 'cloud', title: 'الطقس' },
    notes: { icon: 'note', title: 'ملاحظات' },
    tasks: { icon: 'check-circle', title: 'مهام' },
    rss: { icon: 'rss', title: 'آخر الأخبار' }
  };

  function renderWidgets() {
    const box = $('#widgets');
    if (!box) return;
    if (DB.S.route !== 'page') { box.innerHTML = ''; return; }
    const list = widgetsOfPage();
    box.innerHTML = list.map(function (w) { return '<section class="widget" data-w="' + w.id + '">' + widgetInner(w) + '</section>'; }).join('');
    list.forEach(function (w) {
      const node = box.querySelector('[data-w="' + w.id + '"]');
      if (!node) return;
      node.oncontextmenu = function (e) {
        e.preventDefault();
        U.openMenu(e.clientX, e.clientY, [
          { iconName: 'edit', label: 'تعديل الودجة', action: function () { widgetDialog(w); } },
          { sep: true },
          { iconName: 'trash', label: 'حذف الودجة', danger: true, action: async function () { await DB.remove('widgets', w.id); U.render(); } }
        ]);
      };
      wire(w, node);
    });
  }

  function head(w, title) {
    const m = META[w.type] || { icon: 'sparkles' };
    return '<h4>' + I(m.icon) + '<span>' + esc(title || m.title) + '</span><span class="w-edit" data-edit="' + w.id + '" title="تعديل">' + I('more', 'sm') + '</span></h4>';
  }

  function widgetInner(w) {
    const c = w.config || {};
    if (w.type === 'clock') {
      return head(w) + '<div class="big" data-clock>--:--</div><div class="small" data-date></div>';
    }
    if (w.type === 'weather') {
      return head(w) + '<div data-weather><div class="w-empty">' + I('clock', 'sm') + 'بيحمّل…</div></div>';
    }
    if (w.type === 'notes') {
      return head(w) + '<textarea data-notes placeholder="اكتب أي حاجة…">' + esc(c.text || '') + '</textarea>';
    }
    if (w.type === 'tasks') {
      const items = c.items || [];
      return head(w) + '<ul data-tasks>' + (items.length ? items.map(function (it, i) {
        return '<li class="' + (it.done ? 'done' : '') + '" data-i="' + i + '"><input type="checkbox"' + (it.done ? ' checked' : '') + '><span>' + esc(it.text) + '</span></li>';
      }).join('') : '<li class="w-empty">مفيش مهام — أضف واحدة تحت</li>') + '</ul>' +
        '<div class="w-addtask"><input data-newtask placeholder="مهمة جديدة"><button class="btn sm" data-addtask>' + I('plus', 'sm') + '</button></div>';
    }
    if (w.type === 'rss') {
      return head(w, c.title || 'آخر الأخبار') + '<div data-rss><div class="w-empty">بيحمّل…</div></div>';
    }
    return head(w, 'ودجة');
  }

  function wire(w, node) {
    const edit = node.querySelector('[data-edit]');
    if (edit) edit.onclick = function () { widgetDialog(w); };

    if (w.type === 'clock') {
      const tick = function () {
        const now = new Date();
        const t = node.querySelector('[data-clock]'), d = node.querySelector('[data-date]');
        if (!t) return;
        t.textContent = now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
        d.textContent = now.toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' });
      };
      tick();
      if (w._t) clearInterval(w._t);
      w._t = setInterval(tick, 15000);
    }

    if (w.type === 'weather') loadWeather(w, node);
    if (w.type === 'rss') loadRss(w, node);

    if (w.type === 'notes') {
      const ta = node.querySelector('[data-notes]');
      let timer = null;
      ta.oninput = function () {
        clearTimeout(timer);
        timer = setTimeout(function () {
          DB.update('widgets', w.id, { config: Object.assign({}, w.config, { text: ta.value }) });
        }, 800);
      };
    }

    if (w.type === 'tasks') {
      const save = function (items) {
        DB.update('widgets', w.id, { config: Object.assign({}, w.config, { items: items }) });
      };
      node.querySelectorAll('[data-tasks] li input').forEach(function (cb) {
        cb.onchange = function () {
          const i = Number(cb.closest('li').dataset.i);
          const items = (w.config.items || []).slice();
          items[i].done = cb.checked;
          save(items);
          cb.closest('li').classList.toggle('done', cb.checked);
        };
      });
      const add = function () {
        const inp = node.querySelector('[data-newtask]');
        const text = inp.value.trim();
        if (!text) return;
        const items = (w.config.items || []).slice();
        items.push({ text: text, done: false });
        save(items);
        inp.value = '';
        U.render();
      };
      node.querySelector('[data-addtask]').onclick = add;
      node.querySelector('[data-newtask]').onkeydown = function (e) { if (e.key === 'Enter') add(); };
    }
  }

  async function loadWeather(w, node) {
    const box = node.querySelector('[data-weather]');
    const c = w.config || {};
    const lat = c.lat != null ? c.lat : 30.7885;
    const lon = c.lon != null ? c.lon : 31.0019;
    const city = c.city || 'طنطا';
    const key = 'lb-weather-' + lat + ',' + lon;
    const cached = JSON.parse(localStorage.getItem(key) || 'null');
    if (cached && Date.now() - cached.at < 15 * 60 * 1000) { paintWeather(box, cached.data, city); return; }
    try {
      const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=' + lat + '&longitude=' + lon + '&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&timezone=auto');
      const j = await r.json();
      localStorage.setItem(key, JSON.stringify({ at: Date.now(), data: j.current }));
      paintWeather(box, j.current, city);
    } catch (e) {
      box.innerHTML = '<div class="w-empty">' + I('alert', 'sm') + 'مش قادر أجيب الطقس</div>';
    }
  }

  const WMO = { 0: 'صافي', 1: 'صافي غالبًا', 2: 'غيوم خفيفة', 3: 'غائم', 45: 'شبورة', 48: 'شبورة متجمدة', 51: 'رذاذ خفيف', 53: 'رذاذ', 55: 'رذاذ كثيف', 61: 'مطر خفيف', 63: 'مطر', 65: 'مطر غزير', 71: 'ثلج خفيف', 73: 'ثلج', 75: 'ثلج كثيف', 80: 'زخات مطر', 81: 'زخات', 82: 'زخات قوية', 95: 'عاصفة رعدية', 96: 'عاصفة برد', 99: 'عاصفة قوية' };

  function paintWeather(box, cur, city) {
    if (!cur) { box.innerHTML = '<div class="w-empty">مفيش بيانات</div>'; return; }
    box.innerHTML = '<div class="big">' + Math.round(cur.temperature_2m) + '°</div>' +
      '<div class="small">' + esc(city) + ' · ' + (WMO[cur.weather_code] || '') + '</div>' +
      '<div class="small">رطوبة ' + cur.relative_humidity_2m + '% · رياح ' + Math.round(cur.wind_speed_10m) + ' كم/س</div>';
  }

  async function loadRss(w, node) {
    const box = node.querySelector('[data-rss]');
    const c = w.config || {};
    if (!c.url) { box.innerHTML = '<div class="w-empty">حدد رابط RSS من التعديل</div>'; return; }
    const cacheKey = 'lb-rss-' + c.url;
    const cached = JSON.parse(localStorage.getItem(cacheKey) || 'null');
    if (cached && Date.now() - cached.at < 10 * 60 * 1000) return paintRss(box, cached.items);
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
      const items = Array.prototype.slice.call(doc.querySelectorAll('item, entry')).slice(0, c.count || 6).map(function (it) {
        const t = it.querySelector('title');
        const l = it.querySelector('link');
        return { title: t ? t.textContent : '', url: l ? (l.getAttribute('href') || l.textContent) : '#' };
      });
      localStorage.setItem(cacheKey, JSON.stringify({ at: Date.now(), items: items }));
      paintRss(box, items);
    } catch (e) {
      box.innerHTML = '<div class="w-empty">' + I('alert', 'sm') + 'مش قادر أقرأ الفيد</div>';
    }
  }

  function paintRss(box, items) {
    if (!items || !items.length) { box.innerHTML = '<div class="w-empty">مفيش عناصر</div>'; return; }
    box.innerHTML = items.map(function (it) {
      return '<a class="rss-item" href="' + esc(it.url) + '" target="_blank" rel="noopener">' + esc(it.title) + '</a>';
    }).join('');
  }

  /* ---------------- widget dialog ---------------- */
  function widgetDialog(w) {
    const isEdit = !!w;
    const cur = w || { type: 'clock', config: {} };
    const types = [['clock', 'ساعة'], ['weather', 'طقس'], ['notes', 'ملاحظات'], ['tasks', 'مهام'], ['rss', 'RSS']];
    U.modal({
      icon: 'sparkles',
      title: isEdit ? 'تعديل الودجة' : 'ودجة جديدة',
      body: '<div class="form-grid">' +
        '<label class="field"><span>النوع</span><select id="w-type">' + types.map(function (t) {
          return '<option value="' + t[0] + '"' + (cur.type === t[0] ? ' selected' : '') + '>' + t[1] + '</option>';
        }).join('') + '</select></label>' +
        '<div id="w-extra"></div></div>',
      actions: [{ label: 'حفظ', cls: 'primary', action: async function (card) {
        const type = $('#w-type', card).value;
        const config = {};
        if (type === 'weather') {
          config.city = ($('#w-city', card) || {}).value || 'طنطا';
          config.lat = parseFloat(($('#w-lat', card) || {}).value) || 30.7885;
          config.lon = parseFloat(($('#w-lon', card) || {}).value) || 31.0019;
        }
        if (type === 'rss') {
          config.url = ($('#w-url', card) || {}).value || '';
          config.title = ($('#w-title', card) || {}).value || 'آخر الأخبار';
          config.count = 6;
        }
        if (type === 'notes') config.text = (cur.config && cur.config.text) || '';
        if (type === 'tasks') config.items = (cur.config && cur.config.items) || [];
        if (isEdit) await DB.update('widgets', w.id, { type: type, config: config });
        else await DB.insert('widgets', { page_id: DB.S.pageId, type: type, config: config, position: widgetsOfPage().length });
        U.render();
      } }],
      onOpen: function (card) {
        const paint = function () {
          const type = $('#w-type', card).value;
          const extra = $('#w-extra', card);
          const c = (cur.config || {});
          if (type === 'weather') {
            extra.innerHTML = '<div class="row2"><label class="field"><span>المدينة</span><input id="w-city" value="' + esc(c.city || 'طنطا') + '"></label>' +
              '<label class="field"><span>خط العرض</span><input id="w-lat" dir="ltr" value="' + esc(c.lat || 30.7885) + '"></label></div>' +
              '<label class="field"><span>خط الطول</span><input id="w-lon" dir="ltr" value="' + esc(c.lon || 31.0019) + '"></label>';
          } else if (type === 'rss') {
            extra.innerHTML = '<label class="field"><span>رابط الفيد</span><input id="w-url" dir="ltr" placeholder="https://example.com/rss" value="' + esc(c.url || '') + '"></label>' +
              '<label class="field"><span>اسم الودجة</span><input id="w-title" value="' + esc(c.title || 'آخر الأخبار') + '"></label>';
          } else extra.innerHTML = '';
        };
        $('#w-type', card).onchange = paint;
        paint();
      }
    });
  }

  window.Widgets = { renderWidgets: renderWidgets, widgetDialog: widgetDialog, checkOne: checkOne, checkAll: checkAll, checkUrl: checkUrl };
})();
