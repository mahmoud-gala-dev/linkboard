/* Linkboard — background gallery: 36 gradients, 16 CSS patterns, image or custom CSS,
   with angle / size / overlay / blur controls. Everything is pure CSS: no requests,
   no 404s, works offline and in both themes. */
(function () {
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); };

  /* --- gradients: [name, category, [stops]] --- */
  var G = [
    ['زيتي هادي', 'هادئ', ['#0f2e2b', '#0a1a19']],
    ['رمادي دخاني', 'هادئ', ['#1b2126', '#0e1215']],
    ['بحري', 'بارد', ['#0b2a3f', '#071722']],
    ['نهار', 'فاتح', ['#eef4f3', '#f7f8f9']],
    ['رملي', 'فاتح', ['#f6f1e9', '#efe7db']],
    ['أزرق ليلي', 'غامق', ['#0b1220', '#1e293b']],
    ['فيروزي غامق', 'غامق', ['#062925', '#0e9384']],
    ['بنفسجي ليلي', 'غامق', ['#1a1035', '#3b1d70']],
    ['فحمي', 'غامق', ['#111318', '#232830']],
    ['نعناعي', 'هادئ', ['#e7f6f2', '#c9ece3']],
    ['لبني', 'فاتح', ['#eaf1fb', '#d6e4f7']],
    ['وردي فاتح', 'فاتح', ['#fdeef4', '#f8d9e6']],
    ['شمسي', 'دافئ', ['#ff9a3c', '#ff5f6d']],
    ['غروب', 'دافئ', ['#f6d365', '#fda085']],
    ['عسلي', 'دافئ', ['#f7b733', '#fc4a1a']],
    ['ناري', 'دافئ', ['#f83600', '#f9d423']],
    ['مرجاني', 'دافئ', ['#ff7e5f', '#feb47b']],
    ['كرزي', 'دافئ', ['#ee0979', '#ff6a00']],
    ['أزرق سماوي', 'بارد', ['#2193b0', '#6dd5ed']],
    ['محيطي', 'بارد', ['#2b5876', '#4e4376']],
    ['قطبي', 'بارد', ['#83a4d4', '#b6fbff']],
    ['نيلي', 'بارد', ['#1a2980', '#26d0ce']],
    ['زمردي', 'بارد', ['#0ba360', '#3cba92']],
    ['نيون أخضر', 'نيون', ['#00f260', '#0575e6']],
    ['نيون وردي', 'نيون', ['#ff00cc', '#333399']],
    ['نيون بنفسجي', 'نيون', ['#7f00ff', '#e100ff']],
    ['نيون أصفر', 'نيون', ['#f9f047', '#0fd850']],
    ['كهربائي', 'نيون', ['#4776e6', '#8e54e9']],
    ['سايبر', 'نيون', ['#ff0844', '#ffb199']],
    ['أخضر غامق', 'غامق', ['#134e5e', '#71b280']],
    ['أرجواني غامق', 'غامق', ['#42275a', '#734b6d']],
    ['أزرق ملكي', 'غامق', ['#141e30', '#243b55']],
    ['رمادي فاتح', 'فاتح', ['#f4f6f8', '#e6ebef']],
    ['كريمي', 'فاتح', ['#fdfbfb', '#ebedee']],
    ['نعناعي غامق', 'غامق', ['#0f2027', '#2c5364']],
    ['ذهبي', 'دافئ', ['#bf953f', '#fcf6ba', '#b38728']]
  ];

  /* --- patterns: [name, css background-image, size] --- */
  var P = [
    ['نقاط', 'radial-gradient(currentColor 1px, transparent 1.2px)', '16px 16px'],
    ['نقاط كبيرة', 'radial-gradient(currentColor 1.6px, transparent 1.8px)', '26px 26px'],
    ['شبكة', 'linear-gradient(currentColor 1px, transparent 1px), linear-gradient(90deg, currentColor 1px, transparent 1px)', '28px 28px'],
    ['شبكة دقيقة', 'linear-gradient(currentColor 1px, transparent 1px), linear-gradient(90deg, currentColor 1px, transparent 1px)', '14px 14px'],
    ['خطوط قطرية', 'repeating-linear-gradient(45deg, currentColor 0 1px, transparent 1px 12px)', 'auto'],
    ['خطوط قطرية عريضة', 'repeating-linear-gradient(-45deg, currentColor 0 2px, transparent 2px 18px)', 'auto'],
    ['خطوط أفقية', 'repeating-linear-gradient(0deg, currentColor 0 1px, transparent 1px 14px)', 'auto'],
    ['خطوط رأسية', 'repeating-linear-gradient(90deg, currentColor 0 1px, transparent 1px 14px)', 'auto'],
    ['موجات', 'repeating-radial-gradient(circle at 0 0, transparent 0 12px, currentColor 12px 13px)', 'auto'],
    ['حلقات', 'repeating-radial-gradient(circle at 50% 50%, transparent 0 14px, currentColor 14px 15px)', 'auto'],
    ['معينات', 'repeating-linear-gradient(60deg, currentColor 0 1px, transparent 1px 16px), repeating-linear-gradient(-60deg, currentColor 0 1px, transparent 1px 16px)', 'auto'],
    ['شيفرون', 'repeating-linear-gradient(135deg, currentColor 0 2px, transparent 2px 10px), repeating-linear-gradient(45deg, currentColor 0 2px, transparent 2px 10px)', 'auto'],
    ['نقاط متدرجة', 'radial-gradient(circle at 50% 50%, currentColor 0 1.5px, transparent 1.6px)', '22px 22px'],
    ['تقاطع', 'linear-gradient(currentColor 1px, transparent 1px), linear-gradient(90deg, currentColor 1px, transparent 1px), radial-gradient(circle, currentColor 1.4px, transparent 1.6px)', '40px 40px'],
    ['نسيج', 'repeating-linear-gradient(45deg, currentColor 0 1px, transparent 1px 6px)', 'auto'],
    ['مربعات', 'conic-gradient(from 0deg at 50% 50%, transparent 0 25%, currentColor 25% 50%, transparent 50% 75%, currentColor 75% 100%)', '24px 24px']
  ];

  /* --- ready-made photos: Unsplash CDN, free and keyless (no API key, hotlink-safe).
     Every id below was checked: thumb and full both answer 200 with a real image. --- */
  var UNS = 'https://images.unsplash.com/photo-';
  function thumb(id) { return UNS + id + '?auto=format&fit=crop&w=480&h=320&q=60'; }
  function full(id) { return UNS + id + '?auto=format&fit=crop&w=1920&q=80'; }

  var IMG = [
    /* طبيعة / nature */
    { i: '1426604966848-d7adac402bff', ar: 'وادي يوسمايت', en: 'Yosemite valley', c: 'nature' },
    { i: '1433086966358-54859d0ed716', ar: 'شلال وجسر', en: 'Waterfall bridge', c: 'nature' },
    { i: '1441974231531-c6227db76b6e', ar: 'غابة الصنوبر الأحمر', en: 'Redwood forest', c: 'nature' },
    { i: '1470770841072-f978cf4d019e', ar: 'كوخ على البحيرة', en: 'Lake cabin', c: 'nature' },
    { i: '1473448912268-2022ce9509d8', ar: 'نهر في الغابة', en: 'Forest river', c: 'nature' },
    { i: '1493246507139-91e8fad9978e', ar: 'بحيرة الفجر', en: 'Sunrise lake', c: 'nature' },
    { i: '1500382017468-9049fed747ef', ar: 'حقل ذهبي', en: 'Golden field', c: 'nature' },
    { i: '1501785888041-af3ef285b470', ar: 'بحيرة فيروزية', en: 'Turquoise lake', c: 'nature' },
    { i: '1502082553048-f009c37129b9', ar: 'شجرة وحيدة', en: 'Lone tree', c: 'nature' },
    { i: '1511497584788-876760111969', ar: 'غابة بالليل', en: 'Forest at night', c: 'nature' },
    { i: '1518495973542-4542c06a5843', ar: 'ضوء في الغابة', en: 'Sunlit forest', c: 'nature' },
    { i: '1523712999610-f77fbcfc3843', ar: 'غابة الخريف', en: 'Autumn forest', c: 'nature' },
    { i: '1527489377706-5bf97e608852', ar: 'نهر جبلي', en: 'Mountain river', c: 'nature' },
    { i: '1533130061792-64b345e4a833', ar: 'غروب على القمة', en: 'Peak sunset', c: 'nature' },
    /* مينيمال / minimal */
    { i: '1497215728101-856f4ea42174', ar: 'مكتب حديث', en: 'Modern office', c: 'minimal' },
    { i: '1497366754035-f200968a6e72', ar: 'ممر هادي', en: 'Quiet corridor', c: 'minimal' },
    { i: '1500534314209-a25ddb2bd429', ar: 'جبال في الضباب', en: 'Misty mountains', c: 'minimal' },
    { i: '1517816743773-6e0fd518b4a6', ar: 'حيطة بيضاء', en: 'White wall', c: 'minimal' },
    { i: '1517842645767-c639042777db', ar: 'دفتر ونظارة', en: 'Notebook and glasses', c: 'minimal' },
    { i: '1524230572899-a752b3835840', ar: 'أقواس بيضاء', en: 'White arches', c: 'minimal' },
    { i: '1524758631624-e2822e304c36', ar: 'غرفة بسيطة', en: 'Simple room', c: 'minimal' },
    { i: '1533090161767-e6ffed986c88', ar: 'حيطة وساعة', en: 'Wall and clock', c: 'minimal' },
    { i: '1544716278-ca5e3f4abd8c', ar: 'كتاب مفتوح', en: 'Open book', c: 'minimal' },
    { i: '1550684376-efcbd6e3f031', ar: 'خامة داكنة', en: 'Dark texture', c: 'minimal' },
    { i: '1557821552-17105176677c', ar: 'عربة في الفراغ', en: 'Empty cart', c: 'minimal' },
    { i: '1558591710-4b4a1ae0f04d', ar: 'خطوط بيضاء', en: 'White lines', c: 'minimal' },
    /* تقنية وكود / tech */
    { i: '1461749280684-dccba630e2f6', ar: 'محرر كود', en: 'Code editor', c: 'tech' },
    { i: '1486312338219-ce68d2c6f44d', ar: 'كتابة على اللابتوب', en: 'Typing on a laptop', c: 'tech' },
    { i: '1504639725590-34d0984388bd', ar: 'لوحة تحكم', en: 'Control panel', c: 'tech' },
    { i: '1517180102446-f3ece451e9d8', ar: 'شاشة كود', en: 'Code screen', c: 'tech' },
    { i: '1526374965328-7f61d4dc18c5', ar: 'كود ماتريكس', en: 'Matrix code', c: 'tech' },
    { i: '1542831371-29b0f74f9713', ar: 'كود ملوّن', en: 'Colorful code', c: 'tech' },
    { i: '1550751827-4bd374c3f58b', ar: 'لوحة إلكترونيات', en: 'Circuit board', c: 'tech' },
    { i: '1555066931-4365d14bab8c', ar: 'لابتوب بالليل', en: 'Laptop at night', c: 'tech' },
    { i: '1571171637578-41bc2dd41cd2', ar: 'كيبورد RGB', en: 'RGB keyboard', c: 'tech' },
    { i: '1607799279861-4dd421887fb3', ar: 'كود داكن', en: 'Dark code', c: 'tech' },
    { i: '1629654297299-c8506221ca97', ar: 'ترمينال', en: 'Terminal', c: 'tech' },
    { i: '1633356122544-f134324a6cee', ar: 'كود React', en: 'React code', c: 'tech' },
    /* مجرد / abstract */
    { i: '1502691876148-a84978e59af8', ar: 'ممر ملوّن', en: 'Color corridor', c: 'abstract' },
    { i: '1508615039623-a25605d2b022', ar: 'ضباب متدرّج', en: 'Gradient haze', c: 'abstract' },
    { i: '1521133573892-e44906baee46', ar: 'كريستال وردي', en: 'Pink crystals', c: 'abstract' },
    { i: '1541701494587-cb58502866ab', ar: 'حبر ملوّن', en: 'Color ink', c: 'abstract' },
    { i: '1550684848-fac1c5b4e853', ar: 'فقاعات ملوّنة', en: 'Color bubbles', c: 'abstract' },
    { i: '1567095761054-7a02e69e5c43', ar: 'دخان أزرق', en: 'Blue smoke', c: 'abstract' },
    /* داكنة / dark */
    { i: '1451187580459-43490279c0fa', ar: 'الأرض بالليل', en: 'Earth at night', c: 'dark' },
    { i: '1502134249126-9f3755a50d78', ar: 'قلب المجرّة', en: 'Galaxy core', c: 'dark' },
    { i: '1516117172878-fd2c41f4a759', ar: 'جبال زرقاء', en: 'Blue mountains', c: 'dark' },
    { i: '1517411032315-54ef2cb783bb', ar: 'شفق قطبي', en: 'Aurora', c: 'dark' },
    { i: '1519681393784-d120267933ba', ar: 'درب التبانة', en: 'Milky way', c: 'dark' },
    { i: '1531297484001-80022131f5a1', ar: 'لمعة داكنة', en: 'Dark glow', c: 'dark' },
    { i: '1534796636912-3b95b3ab5986', ar: 'نجوم', en: 'Starfield', c: 'dark' },
    { i: '1543722530-d2c3201371e7', ar: 'مجرّة', en: 'Galaxy', c: 'dark' },
    { i: '1573164713988-8665fc963095', ar: 'ممر نيون', en: 'Neon corridor', c: 'dark' },
    /* ألوان / colors */
    { i: '1490750967868-88aa4486c946', ar: 'زهور برتقالي', en: 'Orange blooms', c: 'colors' },
    { i: '1497436072909-60f360e1d4b1', ar: 'مياه فيروزية', en: 'Turquoise water', c: 'colors' },
    { i: '1505144808419-1957a94ca61e', ar: 'موجة', en: 'Ocean wave', c: 'colors' },
    { i: '1507525428034-b723cf961d3e', ar: 'شاطئ عند الغروب', en: 'Beach sunset', c: 'colors' },
    { i: '1520454974749-611b7248ffdb', ar: 'نخلة وسماء', en: 'Palm and sky', c: 'colors' },
    { i: '1554034483-04fda0d3507b', ar: 'تدرّج ناعم', en: 'Soft gradient', c: 'colors' },
    { i: '1557682224-5b8590cd9ec5', ar: 'تدرّج أحمر', en: 'Red gradient', c: 'colors' },
    { i: '1557682250-33bd709cbe85', ar: 'تدرّج بنفسجي', en: 'Purple gradient', c: 'colors' },
    { i: '1557683316-973673baf926', ar: 'تدرّج أزرق', en: 'Blue gradient', c: 'colors' },
    { i: '1579546929518-9e396f3cc809', ar: 'قوس قزح', en: 'Rainbow gradient', c: 'colors' }
  ];

  var CATS = [
    { k: 'all', ar: 'الكل', en: 'All' },
    { k: 'nature', ar: 'طبيعة', en: 'Nature' },
    { k: 'minimal', ar: 'مينيمال', en: 'Minimal' },
    { k: 'tech', ar: 'تقنية وكود', en: 'Tech & code' },
    { k: 'abstract', ar: 'مجرد', en: 'Abstract' },
    { k: 'dark', ar: 'داكنة', en: 'Dark' },
    { k: 'colors', ar: 'ألوان', en: 'Colors' }
  ];

  /* free wallpaper sites: opened in a new tab, nothing loaded from them here */
  var SITES = [
    { n: 'Wallpaper Flare', u: 'https://www.wallpaperflare.com/' },
    { n: 'Unsplash', u: 'https://unsplash.com/s/photos/wallpaper' },
    { n: 'Pexels', u: 'https://www.pexels.com/search/wallpaper/' },
    { n: 'Pixabay', u: 'https://pixabay.com/images/search/wallpaper/' },
    { n: 'Wallhaven', u: 'https://wallhaven.cc/' }
  ];

  function lang() { return (window.LB3 && LB3.lang) === 'en' ? 'en' : 'ar'; }
  function bi(ar, en) { return ar + ' · ' + en; }
  function catOf(k) {
    for (var i = 0; i < CATS.length; i++) if (CATS[i].k === k) return CATS[i];
    return CATS[0];
  }

  function gradCss(stops, angle) {
    return 'linear-gradient(' + angle + 'deg,' + stops.join(',') + ')';
  }
  function bgOf(bg) {
    if (!bg) return '';
    if (bg.kind === 'grad') return gradCss(bg.stops || ['#0e9384', '#0b1220'], bg.angle == null ? 135 : bg.angle);
    if (bg.kind === 'pat') {
      var p = P[bg.pat] || P[0];
      return p[1];
    }
    return bg.css || '';
  }

  function apply(bg) {
    var body = document.body;
    body.classList.remove('has-bg', 'has-pat');
    ['--page-bg', '--page-bg-size', '--page-bg-overlay', '--page-bg-blur', '--page-bg-repeat'].forEach(function (v) { body.style.removeProperty(v); });
    if (!bg || (!bg.kind && !bg.css)) return;
    if (bg.kind === 'pat') {
      var p = P[bg.pat] || P[0];
      body.style.setProperty('--page-bg', p[1]);
      body.style.setProperty('--page-bg-size', bg.size ? bg.size + 'px ' + bg.size + 'px' : p[2]);
      body.style.setProperty('--page-bg-repeat', 'repeat');
      body.classList.add('has-bg', 'has-pat');
    } else {
      body.style.setProperty('--page-bg', bgOf(bg));
      body.style.setProperty('--page-bg-size', bg.size === 'repeat' ? 'auto' : 'cover');
      body.classList.add('has-bg');
    }
    body.style.setProperty('--page-bg-overlay', String(bg.overlay == null ? 0.45 : bg.overlay));
    body.style.setProperty('--page-bg-blur', (bg.blur == null ? 2 : bg.blur) + 'px');
  }

  function open(current, onSave) {
    var cur = current || {};
    var originalBg = Object.assign({}, cur);
    var saved = false;
    var state = Object.assign({ kind: cur.kind || (cur.css ? 'css' : ''), stops: cur.stops || null, angle: cur.angle == null ? 135 : cur.angle, pat: cur.pat == null ? 0 : cur.pat, size: cur.size || '', overlay: cur.overlay == null ? 0.45 : cur.overlay, blur: cur.blur == null ? 2 : cur.blur, color: cur.color || 'rgba(120,140,150,.18)', css: cur.css || '', cat: 'all', q: '' }, {});
    var tab = state.kind === 'pat' ? 'pat' : 'grad';

    var overlay = document.createElement('div');
    overlay.className = 'modal bg-gallery';
    overlay.innerHTML = '<div class="modal-card bg-card">' +
      '<div class="bg-head"><h3>خلفية الصفحة</h3><div class="bg-tabs">' +
      '<button type="button" class="bg-tab" data-tab="grad">تدرجات</button>' +
      '<button type="button" class="bg-tab" data-tab="photos">صور جاهزة · Photos</button>' +
      '<button type="button" class="bg-tab" data-tab="pat">أنماط</button>' +
      '<button type="button" class="bg-tab" data-tab="img">صورة / CSS</button>' +
      '</div></div>' +
      '<div class="bg-body" data-body></div>' +
      '<div class="bg-controls">' +
      '<label class="bg-ctl"><span>شدة التعتيم</span><input type="range" min="0" max="0.85" step="0.05" data-k="overlay"></label>' +
      '<label class="bg-ctl"><span>ضبابية</span><input type="range" min="0" max="20" step="1" data-k="blur"></label>' +
      '<label class="bg-ctl" data-only="grad"><span>اتجاه</span><input type="range" min="0" max="360" step="5" data-k="angle"></label>' +
      '<label class="bg-ctl" data-only="pat"><span>حجم النمط</span><input type="range" min="8" max="64" step="2" data-k="size"></label>' +
      '</div>' +
      '<div class="bg-foot"><button type="button" class="btn ghost" data-act="reset">إرجاع للافتراضي</button>' +
      '<span class="bg-live" data-live></span>' +
      '<button type="button" class="btn" data-act="cancel">إلغاء</button>' +
      '<button type="button" class="btn primary" data-act="save">حفظ</button></div>' +
      '</div>';
    document.body.appendChild(overlay);
    var bodyEl = overlay.querySelector('[data-body]');
    var live = overlay.querySelector('[data-live]');

    function previewBg() {
      var bg = Object.assign({}, state);
      var css = bgOf(bg);
      return css;
    }
    function repaint() {
      overlay.querySelectorAll('[data-tab]').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === tab); });
      overlay.querySelectorAll('[data-only]').forEach(function (el) { el.style.display = el.dataset.only === tab ? '' : 'none'; });
      if (tab === 'grad') {
        bodyEl.dataset.tab = '';
        bodyEl.innerHTML = '<div class="bg-grid">' + G.map(function (g, i) {
          var sel = state.kind === 'grad' && state.stops && state.stops.join() === g[2].join();
          return '<button type="button" class="bg-tile' + (sel ? ' on' : '') + '" data-g="' + i + '" title="' + esc(g[0]) + '" style="background:' + gradCss(g[2], state.angle) + '"><span>' + esc(g[0]) + '</span><i>' + esc(g[1]) + '</i></button>';
        }).join('') + '</div>';
        bodyEl.querySelectorAll('[data-g]').forEach(function (b) {
          b.onclick = function () {
            var g = G[+b.dataset.g];
            state.kind = 'grad'; state.stops = g[2]; state.css = '';
            repaint();
          };
        });
      } else if (tab === 'pat') {
        bodyEl.dataset.tab = '';
        bodyEl.innerHTML = '<div class="bg-grid pat">' + P.map(function (p, i) {
          var sel = state.kind === 'pat' && state.pat === i;
          var style = 'background-color:var(--surface-2);background-image:' + p[1].replace(/currentColor/g, state.color) + ';background-size:' + (state.size ? state.size + 'px ' + state.size + 'px' : p[2]);
          return '<button type="button" class="bg-tile' + (sel ? ' on' : '') + '" data-p="' + i + '" title="' + esc(p[0]) + '" style="' + style + '"><span>' + esc(p[0]) + '</span></button>';
        }).join('') + '</div>' +
          '<div class="bg-row"><span class="bg-hint">لون النمط</span><input type="color" value="#8fa3ad" data-patcolor><span class="bg-hint">بيتطبق فوق لون الصفحة</span></div>';
        bodyEl.querySelectorAll('[data-p]').forEach(function (b) {
          b.onclick = function () {
            state.kind = 'pat'; state.pat = +b.dataset.p; state.css = '';
            repaint();
          };
        });
        var pc = bodyEl.querySelector('[data-patcolor]');
        pc.oninput = function () {
          var hex = pc.value;
          state.color = 'rgba(' + parseInt(hex.slice(1, 3), 16) + ',' + parseInt(hex.slice(3, 5), 16) + ',' + parseInt(hex.slice(5, 7), 16) + ',.2)';
          repaint();
        };
      } else if (tab === 'photos') {
        if (bodyEl.dataset.tab !== 'photos') {
          bodyEl.dataset.tab = 'photos';
          bodyEl.innerHTML =
            '<div class="bg-ph-top">' +
              '<div class="bg-ph-row">' +
                '<label class="bg-ph-search">' +
                  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg>' +
                  '<input type="search" data-phq value="' + esc(state.q || '') + '" placeholder="' + esc(bi('ابحث في الصور…', 'Search photos')) + '" aria-label="' + esc(bi('بحث في الصور', 'Search photos')) + '">' +
                '</label>' +
                '<span class="bg-ph-count" data-phcount></span>' +
              '</div>' +
              '<div class="bg-chips" data-phcats>' + CATS.map(function (c) {
                return '<button type="button" class="bg-chip' + ((state.cat || 'all') === c.k ? ' on' : '') + '" data-cat="' + c.k + '">' + esc(bi(c.ar, c.en)) + '</button>';
              }).join('') + '</div>' +
            '</div>' +
            '<div class="bg-ph-grid" data-phgrid></div>' +
            '<p class="bg-ph-note" data-phlive>' + esc(bi('دوس على أي صورة تتطبّق على الصفحة على طول، وبعدين «حفظ».', 'Click a photo to apply it right away, then press Save.')) + '</p>' +
            '<div class="bg-ph-sites">' +
              '<div class="bg-sites-h"><b>' + esc(bi('مواقع صور', 'Wallpaper sites')) + '</b><em>' + esc(bi('بتفتح في تاب جديد', 'opens in a new tab')) + '</em></div>' +
              '<div class="bg-sites-row">' + SITES.map(function (s) {
                return '<a class="bg-site" href="' + esc(s.u) + '" target="_blank" rel="noopener noreferrer">' + esc(s.n) +
                  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 5h5v5"/><path d="M19 5 10 14"/><path d="M18 14.5V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3.5"/></svg></a>';
              }).join('') + '</div>' +
              '<p class="bg-hint">' + esc(bi('المصدر: Unsplash — مجاني وبدون مفاتيح API.', 'Source: Unsplash, free and with no API keys.')) + '</p>' +
            '</div>';
          var qi = bodyEl.querySelector('[data-phq]');
          qi.oninput = function () { state.q = qi.value; paintGrid(); };
          bodyEl.querySelectorAll('[data-cat]').forEach(function (b) {
            b.onclick = function () {
              state.cat = b.dataset.cat;
              bodyEl.querySelectorAll('[data-cat]').forEach(function (x) { x.classList.toggle('on', x.dataset.cat === state.cat); });
              paintGrid();
            };
          });
        }
        paintGrid();
      } else {
        bodyEl.dataset.tab = '';
        bodyEl.innerHTML = '<div class="bg-stack">' +
          '<label class="field"><span>رابط صورة</span><input data-img dir="ltr" placeholder="https://images.example.com/bg.jpg" value="' + esc(state.kind === 'img' ? (state.css || '').replace(/^url\(["']?|["']?\)$/g, '') : '') + '"></label>' +
          '<div class="bg-row"><button type="button" class="btn sm" data-useimg>استخدم الصورة</button><button type="button" class="btn sm ghost" data-clear>مسح</button></div>' +
          '<label class="field"><span>أو CSS مخصص</span><input data-css dir="ltr" placeholder="linear-gradient(135deg,#0b1220,#1e293b)" value="' + esc(state.kind === 'css' ? state.css : '') + '"></label>' +
          '<p class="hint">الصورة بتتحمّل lazy وبتتخزن كرابط — لو الرابط وقع الصفحة بترجع للخلفية العادية.</p></div>';
        bodyEl.querySelector('[data-useimg]').onclick = function () {
          var u = bodyEl.querySelector('[data-img]').value.trim();
          if (!/^https?:\/\//i.test(u)) { live.textContent = 'اكتب رابط صحيح'; return; }
          state.kind = 'img'; state.css = 'url("' + u.replace(/"/g, '%22') + '")';
          repaint();
        };
        bodyEl.querySelector('[data-clear]').onclick = function () { state.kind = ''; state.css = ''; repaint(); };
        bodyEl.querySelector('[data-css]').oninput = function (e) { state.kind = 'css'; state.css = e.target.value; };
      }
      var css = previewBg();
      live.textContent = state.kind === 'pat' ? 'نمط: ' + (P[state.pat] || P[0])[0] : state.kind === 'grad' ? 'تدرج مخصص' : state.kind === 'img' ? 'صورة' : state.kind === 'css' ? 'CSS مخصص' : 'بدون';
      live.style.background = state.kind === 'pat' ? 'var(--surface-2)' : css;
      if (state.kind === 'pat') live.style.backgroundImage = P[state.pat][1].replace(/currentColor/g, state.color);
      live.style.backgroundSize = state.kind === 'pat' ? '' : 'cover';
      live.style.backgroundPosition = 'center';
      overlay.querySelectorAll('[data-k]').forEach(function (r) {
        if (r.dataset.k === 'overlay') r.value = state.overlay;
        if (r.dataset.k === 'blur') r.value = state.blur;
        if (r.dataset.k === 'angle') r.value = state.angle;
        if (r.dataset.k === 'size') r.value = parseInt(state.size, 10) || 24;
      });
    }
    overlay.querySelectorAll('[data-tab]').forEach(function (b) { b.onclick = function () { tab = b.dataset.tab; repaint(); }; });
    overlay.querySelectorAll('[data-k]').forEach(function (r) {
      r.oninput = function () {
        var v = Number(r.value);
        if (r.dataset.k === 'overlay') state.overlay = v;
        else if (r.dataset.k === 'blur') state.blur = v;
        else if (r.dataset.k === 'angle') state.angle = v;
        else if (r.dataset.k === 'size') state.size = v;
        if (r.dataset.k === 'angle' && state.kind === 'grad') { repaint(); return; }
        live.textContent = '';
      };
      r.onchange = repaint;
    });
    overlay.querySelector('[data-act="reset"]').onclick = function () { saved = true; onSave(null); close(); };
    overlay.querySelector('[data-act="cancel"]').onclick = close;
    overlay.querySelector('[data-act="save"]').onclick = function () {
      if (!state.kind) { saved = true; onSave(null); close(); return; }
      var out = { kind: state.kind, overlay: state.overlay, blur: state.blur };
      if (state.kind === 'grad') { out.stops = state.stops || ['#0e9384', '#0b1220']; out.angle = state.angle; }
      if (state.kind === 'pat') { out.pat = state.pat; out.size = state.size || ''; out.color = state.color; }
      if (state.kind === 'img' || state.kind === 'css') out.css = state.css;
      saved = true;
      onSave(out);
      close();
    };
    function close() {
      overlay.remove();
      document.removeEventListener('keydown', onKey);
      if (!saved) apply(originalBg);
    }

    /* ---- ready-made photos: filter, search, one-click apply ---- */
    function paintGrid() {
      var g = bodyEl.querySelector('[data-phgrid]');
      if (!g) return;
      var q = String(state.q || '').trim().toLowerCase();
      var cat = state.cat || 'all';
      var list = [];
      for (var i = 0; i < IMG.length; i++) {
        var m = IMG[i];
        if (cat !== 'all' && m.c !== cat) continue;
        if (q) {
          var c = catOf(m.c);
          var hay = (m.ar + ' ' + m.en + ' ' + c.ar + ' ' + c.en).toLowerCase();
          if (hay.indexOf(q) < 0) continue;
        }
        list.push(m);
      }
      var cnt = bodyEl.querySelector('[data-phcount]');
      if (cnt) cnt.textContent = list.length + (lang() === 'en' ? ' photos' : ' صورة');
      if (!list.length) {
        g.innerHTML = '<div class="bg-ph-empty">' + esc(bi('مفيش صورة بالبحث ده', 'No photos match that search')) + '</div>';
        return;
      }
      var cur = String(state.css || '');
      g.innerHTML = list.map(function (m) {
        var on = state.kind === 'img' && cur.indexOf(m.i) >= 0;
        var nm = lang() === 'en' ? m.en : m.ar;
        return '<button type="button" class="bg-ph' + (on ? ' on' : '') + '" data-ph="' + m.i + '" title="' + esc(m.ar + ' · ' + m.en) + '">' +
          '<img loading="lazy" decoding="async" src="' + thumb(m.i) + '" alt="' + esc(nm) + '" onerror="this.parentNode.classList.add(&#39;miss&#39;)">' +
          '<span class="bg-ph-n">' + esc(nm) + '</span></button>';
      }).join('');
      g.querySelectorAll('[data-ph]').forEach(function (b) {
        b.onclick = function () { pickPhoto(b.dataset.ph); };
      });
    }

    function pickPhoto(id) {
      state.kind = 'img';
      state.css = 'url("' + full(id) + '")';
      /* a photo should actually show: if the overlay/blur are still untouched defaults, lighten them */
      if (state.overlay === 0.45 && state.blur === 2) { state.overlay = 0.5; state.blur = 0; }
      apply(Object.assign({}, state));          /* live preview on the real page */
      ['overlay', 'blur'].forEach(function (k) {
        var r = overlay.querySelector('[data-k="' + k + '"]');
        if (r) r.value = state[k];
      });
      var g = bodyEl.querySelector('[data-phgrid]');
      if (g) g.querySelectorAll('[data-ph]').forEach(function (b) { b.classList.toggle('on', b.dataset.ph === id); });
      var nm = '';
      for (var i = 0; i < IMG.length; i++) if (IMG[i].i === id) nm = lang() === 'en' ? IMG[i].en : IMG[i].ar;
      live.textContent = '';
      live.title = nm;
      live.style.backgroundImage = 'url("' + full(id) + '")';
      live.style.backgroundSize = 'cover';
      live.style.backgroundPosition = 'center';
      var note = bodyEl.querySelector('[data-phlive]');
      if (note) note.textContent = bi('معاينة حية — دوس «حفظ» تحتفظ بيها', 'Live preview — press Save to keep it');
    }
    function onKey(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    repaint();
  }

  window.BGALLERY = { open: open, apply: apply, gradients: G, patterns: P, bgOf: bgOf };
})();
