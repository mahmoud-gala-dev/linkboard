/* Linkboard — icon library (Lucide + Simple Icons brands), Arabic/English search,
   per-link and per-group icon + color, plus a custom image (paste URL or upload).
   Data is lazy-loaded once per session from js/icon-data/*.json (no external CDN). */
(function () {
  var DATA = { lu: null, si: null };
  var loading = {};
  var AR = {
    'برمجة': 'code terminal git branch braces bug', 'كود': 'code braces terminal',
    'تصميم': 'palette pen brush layout figma framer', 'ألوان': 'palette paint swatch',
    'مالية': 'wallet credit-card banknote dollar coins receipt', 'فلوس': 'wallet banknote coins dollar',
    'تواصل': 'message mail phone chat send at-sign', 'بريد': 'mail inbox send',
    'ملفات': 'file folder drive archive paperclip', 'مجلد': 'folder',
    'وسائط': 'play video music image camera film', 'صور': 'image camera photo',
    'أمان': 'shield lock key fingerprint', 'حماية': 'shield lock',
    'شبكة': 'globe wifi cloud server network', 'سحابة': 'cloud upload',
    'تسوق': 'shopping-cart bag tag store credit-card', 'شراء': 'shopping-cart bag',
    'تعليم': 'book graduation-cap school library notebook', 'كتب': 'book library',
    'صحة': 'heart activity stethoscope pill', 'رياضة': 'dumbbell activity bike',
    'سفر': 'plane map hotel luggage car compass', 'طيران': 'plane',
    'وقت': 'clock calendar timer alarm', 'تقويم': 'calendar',
    'أدوات': 'wrench settings sliders tool hammer', 'إعدادات': 'settings sliders gear',
    'بيانات': 'database table chart bar-chart', 'إحصاء': 'chart bar-chart trending-up',
    'أخبار': 'rss newspaper news', 'طقس': 'cloud-sun sun cloud',
    'جوجل': 'google', 'فيسبوك': 'facebook', 'يوتيوب': 'youtube', 'تويتر': 'x twitter',
    'انستجرام': 'instagram', 'لينكد': 'linkedin', 'جيتهاب': 'github', 'جيت هاب': 'github',
    'فيجما': 'figma', 'نوشن': 'notion', 'سلاك': 'slack', 'ديسكورد': 'discord',
    'تيليجرام': 'telegram', 'واتساب': 'whatsapp', 'امازون': 'amazon', 'نتفليكس': 'netflix',
    'سبوتيفاي': 'spotify', 'دروببوكس': 'dropbox', 'جيميل': 'gmail', 'درايف': 'googledrive',
    'مايكروسوفت': 'microsoft', 'ابل': 'apple', 'شات': 'openai chatgpt', 'كلاودفلير': 'cloudflare',
    'سوبابيز': 'supabase', 'فيرسل': 'vercel', 'لينير': 'linear', 'نتبالي': 'netlify',
    'بوستجريس': 'postgresql', 'دوكر': 'docker', 'بايثون': 'python', 'جافاسكريبت': 'javascript',
    'رياكت': 'react', 'نود': 'nodedotjs', 'جوجل كروم': 'googlechrome', 'فايرفوكس': 'firefox',
    'ويندوز': 'windows', 'لينكس': 'linux', 'اوبر': 'uber', 'طلبات': 'talabat', 'نون': 'noon'
  };
  function norm(s) {
    return String(s || '').toLowerCase()
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim();
  }
  function arWords(q) {
    var n = norm(q), out = [];
    Object.keys(AR).forEach(function (k) { if (norm(k).indexOf(n) >= 0 || n.indexOf(norm(k)) >= 0) out = out.concat(AR[k].split(' ')); });
    return out;
  }

  function load(set) {
    if (DATA[set]) return Promise.resolve(DATA[set]);
    if (loading[set]) return loading[set];
    loading[set] = fetch('js/icon-data/' + (set === 'lu' ? 'lucide' : 'brands') + '.json')
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) {
        var map = {};
        for (var i = 0; i < j.n.length; i++) map[j.n[i]] = j.d[i];
        DATA[set] = map; return map;
      });
    return loading[set];
  }

  function svg(set, name, color) {
    var d = DATA[set] && DATA[set][name];
    if (!d) return '';
    var style = color ? ' style="color:' + esc(color) + '"' : '';
    if (set === 'si') return '<svg class="lb-ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"' + style + '>' + d + '</svg>';
    return '<svg class="lb-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + style + '>' + d + '</svg>';
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }

  /* value formats: lu:<name> | si:<name> | lu:<name>#rrggbb | si:<name>#rrggbb | http(s)://… | data:… | emoji */
  function parse(v) {
    if (!v) return null;
    var m = /^(lu|si):([a-z0-9-]+)(?:#([0-9a-f]{6}))?$/i.exec(v);
    if (m) return { set: m[1], name: m[2], color: m[3] || '' };
    return null;
  }
  function isCustom(v) { return !!v && /^(https?:|data:)/.test(v); }

  function render(v, cls) {
    var p = parse(v);
    if (p) {
      var s = svg(p.set, p.name, p.color);
      if (s) return s;
    }
    return '';
  }

  /* ---------------- picker ---------------- */
  function open(opts) {
    opts = opts || {};
    var value = opts.value || '';
    var onPick = opts.onPick || function () {};
    var set = parse(value) ? parse(value).set : 'lu';
    var color = parse(value) ? parse(value).color : '';
    var query = '';
    var host = document.createElement('div');
    host.className = 'lb-il-pick';
    host.innerHTML =
      '<div class="il-top">' +
      '<div class="il-tabs"><button type="button" class="il-tab" data-set="lu">أيقونات</button><button type="button" class="il-tab" data-set="si">براندات</button></div>' +
      '<input class="il-search" type="search" placeholder="ابحث بالعربي أو الإنجليزي…" aria-label="بحث الأيقونات">' +
      '</div>' +
      '<div class="il-body"><div class="il-grid" data-grid></div></div>' +
      '<div class="il-foot">' +
      '<div class="il-colors" data-colors></div>' +
      '<div class="il-custom"><button type="button" class="btn sm" data-paste>لصق رابط صورة</button><button type="button" class="btn sm" data-upload>رفع صورة</button><button type="button" class="btn sm ghost" data-none>بدون أيقونة</button></div>' +
      '<input type="file" accept="image/*" hidden data-file>' +
      '</div>';
    var grid = host.querySelector('[data-grid]');
    var search = host.querySelector('.il-search');
    var colorsBox = host.querySelector('[data-colors]');
    var COLS = ['', '#0e9384', '#2563eb', '#7c3aed', '#db2777', '#dc2626', '#ea580c', '#ca8a04', '#16a34a', '#0891b2', '#475569'];
    colorsBox.innerHTML = COLS.map(function (c) {
      return '<button type="button" class="il-c' + (c === color ? ' on' : '') + '" data-c="' + c + '" title="' + (c || 'افتراضي') + '" style="' + (c ? 'background:' + c : '') + '">' + (c ? '' : '×') + '</button>';
    }).join('');

    function paint() {
      grid.innerHTML = '<div class="il-load">بيحمّل الأيقونات…</div>';
      load(set).then(function (map) {
        var names = Object.keys(map);
        var q = norm(query);
        var terms = q ? [q].concat(arWords(q)) : [];
        var list = names.filter(function (n) {
          if (!q) return true;
          if (norm(n).indexOf(q) >= 0) return true;
          return terms.some(function (t) { return t && norm(n).indexOf(norm(t)) >= 0; });
        });
        if (!list.length) { grid.innerHTML = '<div class="il-empty">مفيش نتائج — جرّب كلمة تانية</div>'; return; }
        var shown = list.slice(0, 320);
        grid.innerHTML = shown.map(function (n) {
          var v = set + ':' + n + (color ? '#' + color.replace('#', '') : '');
          return '<button type="button" class="il-i" data-v="' + esc(v) + '" title="' + esc(n) + '">' + svg(set, n, color) + '</button>';
        }).join('') + (list.length > shown.length ? '<div class="il-more">+ ' + (list.length - shown.length) + ' كمان — اكتب بحث أدق</div>' : '');
        grid.querySelectorAll('[data-v]').forEach(function (b) {
          b.onclick = function () { pick(b.dataset.v); };
        });
      }).catch(function () {
        grid.innerHTML = '<div class="il-empty">مش قادر أحمّل مكتبة الأيقونات</div>';
      });
    }
    function pick(v) {
      onPick(v);
      close();
    }
    var overlay = document.createElement('div');
    overlay.className = 'modal lb-il-modal';
    overlay.innerHTML = '<div class="modal-card il-card"></div>';
    overlay.querySelector('.il-card').appendChild(host);
    document.body.appendChild(overlay);
    function close() { overlay.remove(); document.removeEventListener('keydown', onKey); }
    function onKey(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    host.querySelectorAll('[data-set]').forEach(function (b) {
      b.classList.toggle('on', b.dataset.set === set);
      b.onclick = function () {
        set = b.dataset.set; query = ''; search.value = '';
        host.querySelectorAll('[data-set]').forEach(function (x) { x.classList.toggle('on', x === b); });
        paint();
      };
    });
    var t = null;
    search.addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { query = search.value; paint(); }, 140); });
    colorsBox.addEventListener('click', function (e) {
      var b = e.target.closest('[data-c]');
      if (!b) return;
      color = b.dataset.c;
      colorsBox.querySelectorAll('[data-c]').forEach(function (x) { x.classList.toggle('on', x === b); });
      paint();
    });
    host.querySelector('[data-none]').onclick = function () { pick(''); };
    host.querySelector('[data-paste]').onclick = function () {
      var u = prompt('الصق رابط صورة الأيقونة (PNG/JPG/SVG):', '');
      if (u && /^https?:\/\//i.test(u.trim())) pick(u.trim());
    };
    var file = host.querySelector('[data-file]');
    host.querySelector('[data-upload]').onclick = function () { file.click(); };
    file.onchange = function () {
      var f = file.files && file.files[0];
      if (!f) return;
      var img = new Image(), fr = new FileReader();
      fr.onload = function () {
        img.onload = function () {
          var s = 64, c = document.createElement('canvas');
          c.width = c.height = s;
          var ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0, s, s);
          pick(c.toDataURL('image/png'));
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(f);
    };
    paint();
    setTimeout(function () { search.focus(); }, 60);
    return { close: close };
  }

  window.ICONLIB = { open: open, render: render, parse: parse, isCustom: isCustom, load: load, esc: esc };
})();
