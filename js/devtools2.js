/* Linkboard — developer widgets (part 2: uuid, timestamp, cron, color, JWT, diff, API tester, scratchpad) */
(function () {
  if (!window.DEVTOOLS) return;
  var D = window.DEVTOOLS, REG = D.reg, esc = D.esc, icon = D.icon, head = D.head, get = D.get, set = D.set, copy = D.copy;

  REG['dev-uuid'] = {
    name: 'UUID / ULID', icon: 'key',
    body: function () {
      return '<div class="dv-stack">' +
        '<div class="dv-bar"><select class="dv-sel" data-t><option value="v4">UUID v4</option><option value="ulid">ULID</option><option value="short">قصير (nano)</option></select>' +
        '<input class="dv-in tiny" data-n type="number" min="1" max="50" value="3" aria-label="عدد"><button type="button" class="dv-btn primary" data-act="go">توليد</button></div>' +
        '<div class="dv-out mono" data-out></div></div>';
    },
    wire: function (w, node) {
      var out = node.querySelector('[data-out]'), t = node.querySelector('[data-t]'), n = node.querySelector('[data-n]');
      function uuid4() {
        if (crypto.randomUUID) return crypto.randomUUID();
        var b = crypto.getRandomValues(new Uint8Array(16));
        b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
        var h = Array.prototype.map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
        return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
      }
      var B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
      function ulid() {
        var time = Date.now(), t = '';
        for (var i = 0; i < 10; i++) { t = B32[time % 32] + t; time = Math.floor(time / 32); }
        var r = crypto.getRandomValues(new Uint8Array(16)), s = '';
        for (var j = 0; j < 16; j++) s += B32[r[j] % 32];
        return t + s;
      }
      function nano() {
        var a = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_', r = crypto.getRandomValues(new Uint8Array(21)), s = '';
        for (var i = 0; i < 21; i++) s += a[r[i] & 63];
        return s;
      }
      var go = function () {
        var count = Math.max(1, Math.min(50, +n.value || 1)), f = t.value, arr = [];
        for (var i = 0; i < count; i++) arr.push(f === 'v4' ? uuid4() : f === 'ulid' ? ulid() : nano());
        out.innerHTML = arr.map(function (v) { return '<div class="dv-line"><code>' + esc(v) + '</code><button type="button" class="dv-btn xs" data-c="' + esc(v) + '">نسخ</button></div>'; }).join('');
        out.querySelectorAll('[data-c]').forEach(function (b) { b.onclick = function () { copy(b.dataset.c, b); }; });
      };
      node.querySelector('[data-act="go"]').onclick = go;
      go();
    }
  };

  REG['dev-time'] = {
    name: 'Unix timestamp', icon: 'clock',
    body: function () {
      return '<div class="dv-stack">' +
        '<div class="dv-line"><span class="dv-hint">دلوقتي</span><code data-now>—</code><button type="button" class="dv-btn xs" data-act="copyn">نسخ</button></div>' +
        '<div class="dv-bar"><input class="dv-in" data-ts dir="ltr" placeholder="1700000000 أو 1700000000000"><button type="button" class="dv-btn" data-act="fromts">→ تاريخ</button></div>' +
        '<div class="dv-bar"><input class="dv-in" data-dt type="datetime-local"><button type="button" class="dv-btn" data-act="tots">→ timestamp</button></div>' +
        '<div class="dv-out" data-out></div></div>';
    },
    wire: function (w, node) {
      var now = node.querySelector('[data-now]'), out = node.querySelector('[data-out]');
      var ts = node.querySelector('[data-ts]'), dt = node.querySelector('[data-dt]');
      var tick = function () {
        var s = Math.floor(Date.now() / 1000);
        now.textContent = s + ' (' + new Date().toISOString() + ')';
      };
      tick();
      var timer = setInterval(tick, 1000);
      node.addEventListener('lb-dispose', function () { clearInterval(timer); });
      node.querySelector('[data-act="copyn"]').onclick = function (e) { copy(String(Math.floor(Date.now() / 1000)), e.currentTarget); };
      node.querySelector('[data-act="fromts"]').onclick = function () {
        var v = ts.value.trim().replace(/[^0-9]/g, '');
        if (!v) { out.textContent = 'اكتب رقم'; return; }
        var ms = v.length > 10 ? +v : +v * 1000, d = new Date(ms);
        if (isNaN(d)) { out.textContent = 'رقم مش صحيح'; return; }
        out.innerHTML = '<div class="dv-line"><span>محلي</span><code>' + esc(d.toLocaleString('ar-EG')) + '</code></div>' +
          '<div class="dv-line"><span>ISO</span><code>' + esc(d.toISOString()) + '</code></div>' +
          '<div class="dv-line"><span>UTC</span><code>' + esc(d.toUTCString()) + '</code></div>' +
          '<div class="dv-line"><span>من دلوقتي</span><code>' + esc(rel(d.getTime() - Date.now())) + '</code></div>';
      };
      node.querySelector('[data-act="tots"]').onclick = function () {
        if (!dt.value) { out.textContent = 'اختار تاريخ'; return; }
        var d = new Date(dt.value);
        out.innerHTML = '<div class="dv-line"><span>ثواني</span><code>' + Math.floor(d.getTime() / 1000) + '</code></div>' +
          '<div class="dv-line"><span>مللي</span><code>' + d.getTime() + '</code></div>';
      };
      function rel(diff) {
        var a = Math.abs(diff), d = Math.floor(a / 864e5), h = Math.floor((a % 864e5) / 36e5), m = Math.floor((a % 36e5) / 6e4);
        var s = d ? d + ' يوم ' : h ? h + ' ساعة ' : m + ' دقيقة ';
        return diff >= 0 ? 'بعد ' + s : 'من ' + s + ' فات';
      }
    }
  };

  REG['dev-cron'] = {
    name: 'Cron parser', icon: 'clock', size: 'wide',
    body: function () {
      return '<div class="dv-stack">' +
        '<div class="dv-bar"><input class="dv-in" data-expr dir="ltr" value="*/15 9-17 * * 1-5"><button type="button" class="dv-btn primary" data-act="go">اشرح</button></div>' +
        '<div class="dv-out" data-out></div>' +
        '<div class="dv-hint">الشكل: دقيقة ساعة يوم-الشهر شهر يوم-الأسبوع</div></div>';
    },
    wire: function (w, node) {
      var expr = node.querySelector('[data-expr]'), out = node.querySelector('[data-out]');
      expr.value = get(w.id, 'cron', '*/15 9-17 * * 1-5');
      var DOW = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
      var MON = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
      function parseField(f, min, max) {
        var set = new Set(), parts = String(f).split(',');
        for (var i = 0; i < parts.length; i++) {
          var p = parts[i].trim();
          var step = 1, range = p;
          if (p.indexOf('/') >= 0) { var sp = p.split('/'); range = sp[0]; step = +sp[1] || 1; }
          var lo, hi;
          if (range === '*' || range === '') { lo = min; hi = max; }
          else if (range.indexOf('-') > 0) { var rr = range.split('-'); lo = +rr[0]; hi = +rr[1]; }
          else { lo = hi = +range; }
          if (isNaN(lo) || isNaN(hi) || lo < min || hi > max || lo > hi) throw new Error('قيمة خارج المدى: ' + p);
          for (var v = lo; v <= hi; v += step) set.add(v);
        }
        return set;
      }
      function run() {
        set(w.id, 'cron', expr.value);
        var f = expr.value.trim().split(/\s+/);
        if (f.length < 5) { out.innerHTML = '<div class="dv-msg bad">محتاج ٥ خانات على الأقل</div>'; return; }
        var mins, hrs, dom, mon, dow;
        try {
          mins = parseField(f[0], 0, 59); hrs = parseField(f[1], 0, 23);
          dom = parseField(f[2], 1, 31); mon = parseField(f[3], 1, 12); dow = parseField(f[4], 0, 7);
          if (dow.has(7)) dow.add(0);
        } catch (e) { out.innerHTML = '<div class="dv-msg bad">' + esc(e.message) + '</div>'; return; }
        var everyMin = mins.size === 60, everyHr = hrs.size === 24;
        var bits = [];
        bits.push(everyMin && everyHr ? 'كل دقيقة' : everyMin ? 'كل دقيقة في الساعات ' + [...hrs].sort(function (a, b) { return a - b; }).join('،')
          : 'الدقيقة ' + [...mins].sort(function (a, b) { return a - b; }).slice(0, 8).join('،') + (mins.size > 8 ? '…' : '') + ' في الساعة ' + [...hrs].sort(function (a, b) { return a - b; }).slice(0, 8).join('،') + (hrs.size > 8 ? '…' : ''));
        if (dom.size !== 31) bits.push('يوم ' + [...dom].sort(function (a, b) { return a - b; }).join('،') + ' من الشهر');
        if (mon.size !== 12) bits.push('شهر ' + [...mon].sort(function (a, b) { return a - b; }).map(function (m) { return MON[m - 1]; }).join('،'));
        if (dow.size !== 7) bits.push('أيام ' + [...dow].sort(function (a, b) { return a - b; }).map(function (d) { return DOW[d]; }).join('،'));
        /* next runs */
        var next = [], d = new Date();
        d.setSeconds(0, 0); d.setMinutes(d.getMinutes() + 1);
        for (var guard = 0; guard < 200000 && next.length < 5; guard++) {
          if (mins.has(d.getMinutes()) && hrs.has(d.getHours()) && mon.has(d.getMonth() + 1) &&
            (dom.size === 31 || dom.has(d.getDate())) && (dow.size === 7 || dow.has(d.getDay()))) {
            next.push(new Date(d));
          }
          d = new Date(d.getTime() + 60000);
        }
        out.innerHTML = '<div class="dv-count">' + esc(bits.join(' · ')) + '</div>' +
          '<ol class="dv-matches">' + next.map(function (x) { return '<li><code>' + esc(x.toLocaleString('ar-EG', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })) + '</code></li>'; }).join('') + '</ol>';
      }
      node.querySelector('[data-act="go"]').onclick = run;
      expr.addEventListener('keydown', function (e) { if (e.key === 'Enter') run(); });
      run();
    }
  };

  REG['dev-color'] = {
    name: 'لون + تباين', icon: 'palette',
    body: function () {
      return '<div class="dv-stack">' +
        '<div class="dv-bar"><input type="color" class="dv-color" data-c value="#0e9384"><input class="dv-in" data-hex dir="ltr" value="#0e9384"><button type="button" class="dv-btn" data-act="copy">نسخ</button></div>' +
        '<div class="dv-out" data-out></div></div>';
    },
    wire: function (w, node) {
      var c = node.querySelector('[data-c]'), hex = node.querySelector('[data-hex]'), out = node.querySelector('[data-out]');
      var saved = get(w.id, 'color', '#0e9384');
      c.value = saved; hex.value = saved;
      function lum(h) {
        var m = h.replace('#', '').match(/../g) || ['00', '00', '00'];
        var v = m.map(function (x) { var s = parseInt(x, 16) / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); });
        return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
      }
      function ratio(a, b) { var l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); }
      function paint() {
        var h = /^#[0-9a-f]{6}$/i.test(hex.value) ? hex.value : '#000000';
        c.value = h; set(w.id, 'color', h);
        var r = parseInt(h.slice(1, 3), 16), g = parseInt(h.slice(3, 5), 16), b = parseInt(h.slice(5, 7), 16);
        var mx = Math.max(r, g, b) / 255, mn = Math.min(r, g, b) / 255, l = (mx + mn) / 2, s = 0, hue = 0;
        if (mx !== mn) {
          s = l > 0.5 ? (mx - mn) / (2 - mx - mn) : (mx - mn) / (mx + mn);
          var d = mx - mn;
          hue = mx === r / 255 ? ((g - b) / 255) / d + (g < b ? 6 : 0) : mx === g / 255 ? ((b - r) / 255) / d + 2 : ((r - g) / 255) / d + 4;
          hue *= 60;
        }
        var onW = ratio(h, '#ffffff'), onB = ratio(h, '#0b0f12');
        var badge = function (x) { return x >= 7 ? 'AAA' : x >= 4.5 ? 'AA' : x >= 3 ? 'AA كبير' : 'ضعيف'; };
        out.innerHTML = '<div class="dv-swatches"><span style="background:' + h + '"></span><span style="background:' + h + ';color:#fff">نص أبيض</span><span style="background:' + h + ';color:#0b0f12">نص أسود</span></div>' +
          '<div class="dv-line"><span>RGB</span><code>' + r + ', ' + g + ', ' + b + '</code></div>' +
          '<div class="dv-line"><span>HSL</span><code>' + Math.round(hue) + '°, ' + Math.round(s * 100) + '%, ' + Math.round(l * 100) + '%</code></div>' +
          '<div class="dv-line"><span>على أبيض</span><code>' + onW.toFixed(2) + ':1 — ' + badge(onW) + '</code></div>' +
          '<div class="dv-line"><span>على أسود</span><code>' + onB.toFixed(2) + ':1 — ' + badge(onB) + '</code></div>';
      }
      c.addEventListener('input', function () { hex.value = c.value; paint(); });
      hex.addEventListener('input', paint);
      node.querySelector('[data-act="copy"]').onclick = function (e) { copy(hex.value, e.currentTarget); };
      paint();
    }
  };

  REG['dev-jwt'] = {
    name: 'JWT decoder', icon: 'key', size: 'wide',
    body: function () {
      return '<div class="dv-stack"><textarea class="dv-ta sm" data-ta dir="ltr" spellcheck="false" placeholder="eyJhbGciOi…"></textarea>' +
        '<div class="dv-bar"><button type="button" class="dv-btn primary" data-act="go">فك</button><span class="dv-hint">فك محلي فقط — التوقيع مش بيتحقق</span></div>' +
        '<div class="dv-out" data-out></div></div>';
    },
    wire: function (w, node) {
      var ta = node.querySelector('[data-ta]'), out = node.querySelector('[data-out]');
      ta.value = get(w.id, 'jwt', '');
      var go = function () {
        set(w.id, 'jwt', ta.value);
        var parts = ta.value.trim().split('.');
        if (parts.length < 2) { out.innerHTML = '<div class="dv-msg bad">مش JWT (محتاج نقطتين)</div>'; return; }
        var dec = function (s) {
          s = s.replace(/-/g, '+').replace(/_/g, '/');
          while (s.length % 4) s += '=';
          return decodeURIComponent(escape(atob(s)));
        };
        try {
          var h = JSON.parse(dec(parts[0])), p = JSON.parse(dec(parts[1]));
          var exp = p.exp ? new Date(p.exp * 1000) : null;
          out.innerHTML = '<div class="dv-line"><span>الخوارزمية</span><code>' + esc(h.alg || '—') + '</code></div>' +
            (exp ? '<div class="dv-line"><span>الانتهاء</span><code>' + esc(exp.toLocaleString('ar-EG')) + (exp.getTime() < Date.now() ? ' — منتهي' : ' — ساري') + '</code></div>' : '') +
            '<div class="dv-block"><div class="dv-hint">Header</div><pre>' + esc(JSON.stringify(h, null, 2)) + '</pre></div>' +
            '<div class="dv-block"><div class="dv-hint">Payload</div><pre>' + esc(JSON.stringify(p, null, 2)) + '</pre></div>';
        } catch (e) { out.innerHTML = '<div class="dv-msg bad">مش قادر أفك: ' + esc(e.message) + '</div>'; }
      };
      node.querySelector('[data-act="go"]').onclick = go;
      if (ta.value) go();
    }
  };

  REG['dev-diff'] = {
    name: 'مقارنة نصين', icon: 'diff', size: 'wide',
    body: function () {
      return '<div class="dv-stack"><div class="dv-split"><textarea class="dv-ta sm" data-a dir="auto" placeholder="النص القديم"></textarea>' +
        '<textarea class="dv-ta sm" data-b dir="auto" placeholder="النص الجديد"></textarea></div>' +
        '<div class="dv-bar"><button type="button" class="dv-btn primary" data-act="go">قارن</button><span class="dv-hint" data-hint></span></div>' +
        '<div class="dv-out mono" data-out></div></div>';
    },
    wire: function (w, node) {
      var a = node.querySelector('[data-a]'), b = node.querySelector('[data-b]'), out = node.querySelector('[data-out]'), hint = node.querySelector('[data-hint]');
      a.value = get(w.id, 'diff-a', ''); b.value = get(w.id, 'diff-b', '');
      var go = function () {
        set(w.id, 'diff-a', a.value); set(w.id, 'diff-b', b.value);
        var A = a.value.split('\n'), B = b.value.split('\n');
        var n = A.length, m = B.length;
        if (n * m > 250000) { out.innerHTML = '<div class="dv-msg bad">النصين كبار أوي للمقارنة</div>'; return; }
        var dp = [];
        for (var i = 0; i <= n; i++) { dp.push(new Array(m + 1).fill(0)); }
        for (i = n - 1; i >= 0; i--) for (var j = m - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
        var html = '', adds = 0, dels = 0, i2 = 0, j2 = 0;
        while (i2 < n && j2 < m) {
          if (A[i2] === B[j2]) { html += '<div class="dl same">  ' + esc(A[i2]) + '</div>'; i2++; j2++; }
          else if (dp[i2 + 1][j2] >= dp[i2][j2 + 1]) { html += '<div class="dl del">- ' + esc(A[i2]) + '</div>'; dels++; i2++; }
          else { html += '<div class="dl add">+ ' + esc(B[j2]) + '</div>'; adds++; j2++; }
        }
        while (i2 < n) { html += '<div class="dl del">- ' + esc(A[i2]) + '</div>'; dels++; i2++; }
        while (j2 < m) { html += '<div class="dl add">+ ' + esc(B[j2]) + '</div>'; adds++; j2++; }
        hint.textContent = '+' + adds + ' / -' + dels;
        out.innerHTML = html || '<div class="dv-hint">مفيش فروق</div>';
      };
      node.querySelector('[data-act="go"]').onclick = go;
      if (a.value || b.value) go();
    }
  };

  REG['dev-api'] = {
    name: 'API tester', icon: 'send', size: 'wide',
    body: function () {
      return '<div class="dv-stack">' +
        '<div class="dv-bar"><select class="dv-sel" data-m><option>GET</option><option>POST</option><option>PUT</option><option>PATCH</option><option>DELETE</option></select>' +
        '<input class="dv-in" data-url dir="ltr" placeholder="https://api.example.com/items"><button type="button" class="dv-btn primary" data-act="go">إرسال</button></div>' +
        '<textarea class="dv-ta sm" data-headers dir="ltr" placeholder=\'{"Accept":"application/json"}\'></textarea>' +
        '<textarea class="dv-ta sm" data-body dir="ltr" placeholder="body (JSON)"></textarea>' +
        '<div class="dv-out" data-out></div>' +
        '<div class="dv-hint">بيشتغل مع الـAPIs اللي بتسمح بـCORS من المتصفح. لو الطلب اتفشل، جرّب من Terminus أو استخدم endpoint بيسمح.</div></div>';
    },
    wire: function (w, node) {
      var m = node.querySelector('[data-m]'), url = node.querySelector('[data-url]');
      var headers = node.querySelector('[data-headers]'), body = node.querySelector('[data-body]'), out = node.querySelector('[data-out]');
      url.value = get(w.id, 'api-url', ''); headers.value = get(w.id, 'api-h', '{"Accept":"application/json"}');
      body.value = get(w.id, 'api-b', ''); m.value = get(w.id, 'api-m', 'GET');
      var go = function () {
        set(w.id, 'api-url', url.value); set(w.id, 'api-h', headers.value); set(w.id, 'api-b', body.value); set(w.id, 'api-m', m.value);
        var h = {};
        try { h = headers.value.trim() ? JSON.parse(headers.value) : {}; } catch (e) { out.innerHTML = '<div class="dv-msg bad">الهيدرز مش JSON</div>'; return; }
        var opt = { method: m.value, headers: h };
        if (m.value !== 'GET' && m.value !== 'DELETE' && body.value.trim()) opt.body = body.value;
        var t0 = performance.now();
        out.innerHTML = '<div class="dv-hint">بيشتغل…</div>';
        fetch(url.value, opt).then(function (r) {
          return r.text().then(function (txt) {
            var ms = Math.round(performance.now() - t0);
            var pretty = txt;
            try { pretty = JSON.stringify(JSON.parse(txt), null, 2); } catch (e) {}
            out.innerHTML = '<div class="dv-line"><span>الحالة</span><code class="' + (r.ok ? 'g' : 'r') + '">' + r.status + ' ' + esc(r.statusText) + ' · ' + ms + 'ms</code></div>' +
              '<pre class="dv-resp">' + esc(pretty.slice(0, 20000)) + '</pre>';
          });
        }).catch(function (e) {
          out.innerHTML = '<div class="dv-msg bad">الطلب فشل: ' + esc(e.message) + ' (غالبًا CORS أو الرابط غلط)</div>';
        });
      };
      node.querySelector('[data-act="go"]').onclick = go;
    }
  };

  REG['dev-scratch'] = {
    name: 'Scratchpad', icon: 'pencil', size: 'wide',
    body: function () {
      return '<div class="dv-stack"><div class="dv-bar"><button type="button" class="dv-btn" data-act="copy">نسخ</button><button type="button" class="dv-btn" data-act="dl">تنزيل</button><span class="dv-hint" data-hint>بيتحفظ تلقائي</span></div>' +
        '<textarea class="dv-ta" data-ta dir="auto" placeholder="مسودة سريعة…"></textarea></div>';
    },
    wire: function (w, node) {
      var ta = node.querySelector('[data-ta]'), hint = node.querySelector('[data-hint]');
      ta.value = get(w.id, 'scratch', '');
      var t;
      ta.addEventListener('input', function () {
        clearTimeout(t);
        t = setTimeout(function () { set(w.id, 'scratch', ta.value); hint.textContent = 'اتحفظ ' + new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }); }, 400);
      });
      node.querySelector('[data-act="copy"]').onclick = function (e) { copy(ta.value, e.currentTarget); };
      node.querySelector('[data-act="dl"]').onclick = function () {
        var u = URL.createObjectURL(new Blob([ta.value], { type: 'text/plain' })), a = document.createElement('a');
        a.href = u; a.download = 'scratchpad.txt'; a.click(); setTimeout(function () { URL.revokeObjectURL(u); }, 3000);
      };
    }
  };
})();
