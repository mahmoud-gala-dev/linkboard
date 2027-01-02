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
    var state = Object.assign({ kind: cur.kind || (cur.css ? 'css' : ''), stops: cur.stops || null, angle: cur.angle == null ? 135 : cur.angle, pat: cur.pat == null ? 0 : cur.pat, size: cur.size || '', overlay: cur.overlay == null ? 0.45 : cur.overlay, blur: cur.blur == null ? 2 : cur.blur, color: cur.color || 'rgba(120,140,150,.18)', css: cur.css || '' }, {});
    var tab = state.kind === 'pat' ? 'pat' : 'grad';

    var overlay = document.createElement('div');
    overlay.className = 'modal bg-gallery';
    overlay.innerHTML = '<div class="modal-card bg-card">' +
      '<div class="bg-head"><h3>خلفية الصفحة</h3><div class="bg-tabs">' +
      '<button type="button" class="bg-tab" data-tab="grad">تدرجات</button>' +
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
      } else {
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
      live.style.backgroundImage = state.kind === 'pat' ? P[state.pat][1].replace(/currentColor/g, state.color) : '';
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
    overlay.querySelector('[data-act="reset"]').onclick = function () { onSave(null); close(); };
    overlay.querySelector('[data-act="cancel"]').onclick = close;
    overlay.querySelector('[data-act="save"]').onclick = function () {
      if (!state.kind) return onSave(null), close();
      var out = { kind: state.kind, overlay: state.overlay, blur: state.blur };
      if (state.kind === 'grad') { out.stops = state.stops || ['#0e9384', '#0b1220']; out.angle = state.angle; }
      if (state.kind === 'pat') { out.pat = state.pat; out.size = state.size || ''; out.color = state.color; }
      if (state.kind === 'img' || state.kind === 'css') out.css = state.css;
      onSave(out);
      close();
    };
    function close() { overlay.remove(); document.removeEventListener('keydown', onKey); }
    function onKey(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    repaint();
  }

  window.BGALLERY = { open: open, apply: apply, gradients: G, patterns: P, bgOf: bgOf };
})();
