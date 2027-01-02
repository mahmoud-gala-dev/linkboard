/* Linkboard — developer widgets (part 1: registry + code, markdown, JSON, regex, base64, hash)
   Everything runs offline in the browser: no keys, no network, no server. */
(function () {
  var REG = {};
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); };
  var ICONS = {
    code: '<path d="m8 6-5 6 5 6"/><path d="m16 6 5 6-5 6"/>',
    markdown: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M6.5 15V9l2.5 3 2.5-3v6"/><path d="M15 9v4.5"/><path d="m13 12 2 2 2-2"/>',
    braces: '<path d="M9 4c-2 0-2 2-2 3.5S6.5 11 5 11c1.5 0 2 1 2 3.5S7 20 9 20"/><path d="M15 4c2 0 2 2 2 3.5S17.5 11 19 11c-1.5 0-2 1-2 3.5S17 20 15 20"/>',
    regex: '<path d="M4 16v-8"/><path d="M4 12h5"/><circle cx="14" cy="8" r="2"/><path d="m12 14 4 4"/><path d="m16 14-4 4"/>',
    binary: '<path d="M8 5v14"/><path d="M16 5v14"/><path d="M5 9h6M13 15h6"/>',
    shield: '<path d="M12 3.5 5 6.5v5c0 4 3 7 7 9 4-2 7-5 7-9v-5L12 3.5Z"/><path d="m9 12 2 2 4-4"/>',
    key: '<circle cx="8" cy="15" r="3.5"/><path d="m10.5 12.5 8-8"/><path d="m15 5 3 3"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4.5l3 2"/>',
    palette: '<path d="M12 3.5a8.5 8.5 0 0 0 0 17c1.4 0 2-.8 2-1.8 0-1.6-1.5-2-1.5-3.2 0-1 .8-1.7 1.9-1.7H16a4.5 4.5 0 0 0 4.5-4.5c0-3.3-3.8-5.8-8.5-5.8Z"/><circle cx="8" cy="9" r="1"/><circle cx="12" cy="7.5" r="1"/><circle cx="7" cy="13" r="1"/>',
    diff: '<path d="M6 4v16"/><path d="M12 8h7M12 12h7M12 16h5"/><path d="M3 7h6"/>',
    send: '<path d="M21 4 3 11l7 2 2 7 9-16Z"/>',
    pencil: '<path d="M4 20h4l10-10-4-4L4 16v4Z"/><path d="m14 6 4 4"/>',
    list: '<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
    server: '<rect x="3.5" y="4" width="17" height="6" rx="2"/><rect x="3.5" y="14" width="17" height="6" rx="2"/><path d="M7 7h.01M7 17h.01"/>'
  };
  function icon(n, cls) {
    return '<svg class="ic ' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[n] || ICONS.code) + '</svg>';
  }
  function store(id, field) { return 'lb-dev-' + id + '-' + field; }
  function get(id, field, dflt) {
    try { var v = localStorage.getItem(store(id, field)); return v == null ? dflt : v; } catch (e) { return dflt; }
  }
  function set(id, field, v) { try { localStorage.setItem(store(id, field), v); } catch (e) {} }

  function head(w, title, ic) {
    return '<h4>' + icon(ic || 'code') + '<span>' + esc(title) + '</span>' +
      '<span class="w-edit" data-edit="' + w.id + '" title="تعديل">' +
      '<svg class="ic sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="6" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="12" cy="18" r="1.3"/></svg></span></h4>';
  }
  function bar(buttons) {
    return '<div class="dv-bar">' + buttons.map(function (b) {
      return '<button type="button" class="dv-btn' + (b.primary ? ' primary' : '') + '" data-act="' + b.act + '">' + (b.label || '') + '</button>';
    }).join('') + '</div>';
  }
  function copy(text, node) {
    var done = function () {
      if (node) { node.classList.add('ok'); setTimeout(function () { node.classList.remove('ok'); }, 900); }
      if (window.UI && UI.toast) UI.toast('اتنسخ');
    };
    try { navigator.clipboard.writeText(text).then(done, done); } catch (e) { done(); }
  }

  /* ---------------- highlighting ---------------- */
  var KEYWORDS = {
    js: 'const let var function return if else for while class new await async import from export default try catch throw typeof instanceof of in this null undefined true false switch case break continue do delete void yield static get set extends super',
    json: 'true false null',
    html: '', css: '', sql: 'select from where insert into values update set delete create table alter drop join left right inner outer group by order limit offset and or not null primary key foreign references index on as distinct count sum avg min max',
    python: 'def class return if elif else for while import from as try except finally raise with lambda yield None True False and or not in is pass break continue global nonlocal assert del',
    bash: 'if then else elif fi for while do done case esac function return export local echo cd ls cat grep sed awk'
  };
  function highlight(code, lang) {
    var kw = new Set((KEYWORDS[lang] || '').split(' ').filter(Boolean));
    var out = '', i = 0, n = code.length;
    var isWord = function (c) { return /[A-Za-z0-9_$]/.test(c); };
    while (i < n) {
      var c = code[i];
      /* comments */
      if ((lang === 'js' || lang === 'json' || lang === 'python' || lang === 'sql' || lang === 'css') && c === '/' && code[i + 1] === '/') {
        var e = code.indexOf('\n', i); if (e < 0) e = n;
        out += '<i class="c">' + esc(code.slice(i, e)) + '</i>'; i = e; continue;
      }
      if ((lang === 'python' || lang === 'bash') && c === '#') {
        var e2 = code.indexOf('\n', i); if (e2 < 0) e2 = n;
        out += '<i class="c">' + esc(code.slice(i, e2)) + '</i>'; i = e2; continue;
      }
      if (lang === 'html' && code.slice(i, i + 4) === '<!--') {
        var e3 = code.indexOf('-->', i); e3 = e3 < 0 ? n : e3 + 3;
        out += '<i class="c">' + esc(code.slice(i, e3)) + '</i>'; i = e3; continue;
      }
      /* strings */
      if (c === '"' || c === "'" || c === '`') {
        var j = i + 1, q = c;
        while (j < n) { if (code[j] === '\\') { j += 2; continue; } if (code[j] === q) { j++; break; } if (q !== '`' && code[j] === '\n') break; j++; }
        out += '<i class="s">' + esc(code.slice(i, j)) + '</i>'; i = j; continue;
      }
      /* numbers */
      if (/[0-9]/.test(c) && !isWord(code[i - 1] || '')) {
        var k = i; while (k < n && /[0-9a-fx._]/i.test(code[k])) k++;
        out += '<i class="n">' + esc(code.slice(i, k)) + '</i>'; i = k; continue;
      }
      /* words */
      if (isWord(c)) {
        var m = i; while (m < n && isWord(code[m])) m++;
        var wd = code.slice(i, m);
        if (kw.has(wd)) out += '<i class="k">' + esc(wd) + '</i>';
        else if (lang === 'html' && /^[a-z][a-z0-9-]*$/i.test(wd) && /[<\s]/.test(code[i - 1] || ' ')) out += '<i class="t">' + esc(wd) + '</i>';
        else out += esc(wd);
        i = m; continue;
      }
      out += esc(c); i++;
    }
    return out + '\n';
  }

  /* ---------------- tools ---------------- */
  REG['dev-code'] = {
    name: 'محرر كود + معاينة', icon: 'code', size: 'wide',
    body: function (w) {
      var lang = get(w.id, 'lang', 'html');
      return '<div class="dv-code">' +
        '<div class="dv-bar">' +
        '<select class="dv-sel" data-f="lang">' + ['html', 'css', 'js', 'json', 'sql', 'python', 'bash'].map(function (l) { return '<option value="' + l + '"' + (l === lang ? ' selected' : '') + '>' + l + '</option>'; }).join('') + '</select>' +
        '<button type="button" class="dv-btn" data-act="run">معاينة</button>' +
        '<button type="button" class="dv-btn" data-act="copy">نسخ</button>' +
        '<button type="button" class="dv-btn" data-act="dl">تنزيل</button>' +
        '</div>' +
        '<div class="dv-edit"><pre class="dv-hl" data-hl aria-hidden="true"></pre>' +
        '<textarea class="dv-ta" data-ta spellcheck="false" dir="ltr" placeholder="اكتب HTML/CSS/JS…"></textarea></div>' +
        '<div class="dv-preview" data-prev hidden><div class="dv-prev-head"><span>معاينة</span><button type="button" class="dv-btn" data-act="close">إغلاق</button></div><iframe data-frame sandbox="allow-scripts allow-modals allow-forms" title="معاينة"></iframe></div>' +
        '</div>';
    },
    wire: function (w, node) {
      var ta = node.querySelector('[data-ta]'), hl = node.querySelector('[data-hl]');
      var langSel = node.querySelector('[data-f="lang"]');
      var frame = node.querySelector('[data-frame]'), prev = node.querySelector('[data-prev]');
      ta.value = get(w.id, 'code', '<!doctype html>\n<html dir="rtl">\n<head><meta charset="utf-8"><style>body{font-family:system-ui;padding:16px}</style></head>\n<body>\n  <h1>أهلاً</h1>\n  <button onclick="alert(\'تم\')">اضغط</button>\n</body>\n</html>');
      var paint = function () {
        hl.innerHTML = highlight(ta.value, langSel.value);
        hl.scrollTop = ta.scrollTop; hl.scrollLeft = ta.scrollLeft;
      };
      paint();
      ta.addEventListener('input', function () { set(w.id, 'code', ta.value); paint(); });
      ta.addEventListener('scroll', function () { hl.scrollTop = ta.scrollTop; hl.scrollLeft = ta.scrollLeft; });
      langSel.addEventListener('change', function () { set(w.id, 'lang', langSel.value); paint(); });
      var run = function () {
        var v = ta.value, l = langSel.value;
        var doc = v;
        if (l === 'css') doc = '<style>' + v + '</style><div class="x">نموذج</div>';
        else if (l === 'js') doc = '<pre id="o"></pre><script>try{var r=(function(){' + v + '})();document.getElementById("o").textContent=typeof r==="undefined"?"تم التنفيذ":String(r)}catch(e){document.getElementById("o").textContent="خطأ: "+e.message}</' + 'script>';
        else if (l !== 'html') doc = '<pre>' + v.replace(/[&<>]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]; }) + '</pre>';
        frame.srcdoc = doc;
        prev.hidden = false;
      };
      node.querySelectorAll('[data-act]').forEach(function (b) {
        b.onclick = function () {
          var a = b.dataset.act;
          if (a === 'run') run();
          else if (a === 'copy') copy(ta.value, b);
          else if (a === 'close') prev.hidden = true;
          else if (a === 'dl') {
            var blob = new Blob([ta.value], { type: 'text/plain' });
            var u = URL.createObjectURL(blob), link = document.createElement('a');
            link.href = u; link.download = 'snippet.' + langSel.value; link.click();
            setTimeout(function () { URL.revokeObjectURL(u); }, 3000);
          }
        };
      });
      ta.addEventListener('keydown', function (e) {
        if (e.key === 'Tab') {
          e.preventDefault();
          var s = ta.selectionStart, en = ta.selectionEnd;
          ta.value = ta.value.slice(0, s) + '  ' + ta.value.slice(en);
          ta.selectionStart = ta.selectionEnd = s + 2; set(w.id, 'code', ta.value); paint();
        }
      });
    }
  };

  REG['dev-md'] = {
    name: 'ملاحظات Markdown', icon: 'markdown', size: 'wide',
    body: function (w) {
      return '<div class="dv-md">' +
        '<div class="dv-bar"><button type="button" class="dv-btn" data-act="prev">معاينة</button><button type="button" class="dv-btn" data-act="copy">نسخ</button><span class="dv-hint" data-hint>بيتحفظ تلقائي</span></div>' +
        '<div class="dv-split"><textarea class="dv-ta" data-ta spellcheck="false" placeholder="# عنوان&#10;- نقطة"></textarea><div class="dv-out" data-out dir="auto"></div></div>' +
        '</div>';
    },
    wire: function (w, node) {
      var ta = node.querySelector('[data-ta]'), out = node.querySelector('[data-out]');
      ta.value = get(w.id, 'md', '# ملاحظاتي\n\n- بند أول\n- بند تاني\n\n**نص مهم** و`كود` و[رابط](https://example.com)');
      var paint = function () { out.innerHTML = mdToHtml(ta.value); };
      paint();
      ta.addEventListener('input', function () { set(w.id, 'md', ta.value); paint(); });
      node.querySelector('[data-act="prev"]').onclick = function () { node.querySelector('.dv-split').classList.toggle('only-out'); };
      node.querySelector('[data-act="copy"]').onclick = function (e) { copy(ta.value, e.currentTarget); };
    }
  };

  function mdToHtml(src) {
    var lines = String(src || '').split('\n'), out = [], inCode = false, inList = false;
    var inline = function (t) {
      return esc(t)
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>')
        .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
        .replace(/(^|\s)(https?:\/\/[^\s<]+)/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>');
    };
    lines.forEach(function (l) {
      if (/^```/.test(l)) { inCode = !inCode; out.push(inCode ? '<pre class="dv-codeblock">' : '</pre>'); return; }
      if (inCode) { out.push(esc(l) + '\n'); return; }
      var m;
      if ((m = l.match(/^(#{1,6})\s+(.*)$/))) { out.push('<h' + m[1].length + '>' + inline(m[2]) + '</h' + m[1].length + '>'); return; }
      if (/^\s*[-*+]\s+/.test(l)) { if (!inList) { out.push('<ul>'); inList = true; } out.push('<li>' + inline(l.replace(/^\s*[-*+]\s+/, '')) + '</li>'); return; }
      if (inList && !/^\s*[-*+]\s+/.test(l)) { out.push('</ul>'); inList = false; }
      if (/^>\s?/.test(l)) { out.push('<blockquote>' + inline(l.replace(/^>\s?/, '')) + '</blockquote>'); return; }
      if (/^\s*(---|\*\*\*)\s*$/.test(l)) { out.push('<hr>'); return; }
      if (!l.trim()) { out.push(''); return; }
      out.push('<p>' + inline(l) + '</p>');
    });
    if (inList) out.push('</ul>');
    if (inCode) out.push('</pre>');
    return out.join('\n');
  }

  REG['dev-json'] = {
    name: 'JSON تنسيق وفحص', icon: 'braces', size: 'wide',
    body: function () {
      return '<div class="dv-stack">' +
        '<div class="dv-bar"><button type="button" class="dv-btn primary" data-act="fmt">تنسيق</button><button type="button" class="dv-btn" data-act="min">ضغط</button><button type="button" class="dv-btn" data-act="copy">نسخ</button><button type="button" class="dv-btn" data-act="clear">تفريغ</button></div>' +
        '<textarea class="dv-ta" data-ta dir="ltr" spellcheck="false" placeholder=\'{"key":"value"}\'></textarea>' +
        '<div class="dv-msg" data-msg></div></div>';
    },
    wire: function (w, node) {
      var ta = node.querySelector('[data-ta]'), msg = node.querySelector('[data-msg]');
      ta.value = get(w.id, 'json', '');
      var say = function (t, bad) { msg.textContent = t; msg.className = 'dv-msg' + (bad ? ' bad' : ' ok'); };
      var run = function (min) {
        try {
          var o = JSON.parse(ta.value);
          ta.value = min ? JSON.stringify(o) : JSON.stringify(o, null, 2);
          set(w.id, 'json', ta.value);
          say('صح ✓ ' + (Array.isArray(o) ? 'مصفوفة' : typeof o === 'object' ? Object.keys(o).length + ' مفتاح' : typeof o));
        } catch (e) {
          var pos = String(e.message).match(/position (\d+)/);
          say('خطأ: ' + e.message, true);
          if (pos) { var i = +pos[1]; ta.focus(); ta.setSelectionRange(i, i + 1); }
        }
      };
      node.querySelector('[data-act="fmt"]').onclick = function () { run(false); };
      node.querySelector('[data-act="min"]').onclick = function () { run(true); };
      node.querySelector('[data-act="copy"]').onclick = function (e) { copy(ta.value, e.currentTarget); };
      node.querySelector('[data-act="clear"]').onclick = function () { ta.value = ''; set(w.id, 'json', ''); say(''); };
      ta.addEventListener('change', function () { set(w.id, 'json', ta.value); });
    }
  };

  REG['dev-regex'] = {
    name: 'Regex tester', icon: 'regex', size: 'wide',
    body: function () {
      return '<div class="dv-stack">' +
        '<div class="dv-bar"><span class="dv-hint">/</span><input class="dv-in" data-pat dir="ltr" placeholder="pattern"><span class="dv-hint">/</span><input class="dv-in tiny" data-flags dir="ltr" value="g"></div>' +
        '<textarea class="dv-ta sm" data-txt dir="auto" placeholder="النص اللي عايز تجرب عليه"></textarea>' +
        '<div class="dv-out" data-out></div></div>';
    },
    wire: function (w, node) {
      var pat = node.querySelector('[data-pat]'), flags = node.querySelector('[data-flags]');
      var txt = node.querySelector('[data-txt]'), out = node.querySelector('[data-out]');
      pat.value = get(w.id, 'pat', '\\b\\w+@\\w+\\.\\w{2,}\\b');
      txt.value = get(w.id, 'txt', 'mail me at hello@example.com or test@linkboard.app');
      var run = function () {
        set(w.id, 'pat', pat.value); set(w.id, 'txt', txt.value);
        var re;
        try { re = new RegExp(pat.value, flags.value.replace(/[^gimsuy]/g, '')); }
        catch (e) { out.innerHTML = '<div class="dv-msg bad">خطأ في التعبير: ' + esc(e.message) + '</div>'; return; }
        var src = txt.value, html = '', last = 0, count = 0, rows = [];
        var safe = re.global ? re : new RegExp(re.source, re.flags + 'g');
        var m;
        while ((m = safe.exec(src)) && count < 200) {
          count++;
          html += esc(src.slice(last, m.index)) + '<mark>' + esc(m[0]) + '</mark>';
          last = m.index + m[0].length;
          if (m[0] === '') safe.lastIndex++;
          rows.push('<li><code>' + esc(m[0]) + '</code>' + (m.length > 1 ? ' <span class="dv-hint">' + m.slice(1).map(function (g, i) { return '$' + (i + 1) + '=' + esc(g == null ? '' : g); }).join(' ') + '</span>' : '') + '</li>');
        }
        html += esc(src.slice(last));
        out.innerHTML = '<div class="dv-count">' + count + ' نتيجة</div><div class="dv-mark">' + html + '</div>' +
          (rows.length ? '<ol class="dv-matches">' + rows.slice(0, 20).join('') + '</ol>' : '');
      };
      [pat, flags, txt].forEach(function (el) { el.addEventListener('input', run); });
      run();
    }
  };

  REG['dev-b64'] = {
    name: 'Base64 / URL', icon: 'binary',
    body: function () {
      return '<div class="dv-stack">' +
        '<div class="dv-bar"><button type="button" class="dv-btn primary" data-act="b64e">Base64 ←</button><button type="button" class="dv-btn" data-act="b64d">→ Base64</button>' +
        '<button type="button" class="dv-btn" data-act="urle">URL ←</button><button type="button" class="dv-btn" data-act="urld">→ URL</button></div>' +
        '<textarea class="dv-ta" data-a dir="auto" placeholder="النص الأصلي"></textarea>' +
        '<textarea class="dv-ta" data-b dir="ltr" placeholder="الناتج"></textarea></div>';
    },
    wire: function (w, node) {
      var a = node.querySelector('[data-a]'), b = node.querySelector('[data-b]');
      var act = {
        b64e: function () { b.value = btoa(unescape(encodeURIComponent(a.value))); },
        b64d: function () { try { a.value = decodeURIComponent(escape(atob(b.value.trim()))); } catch (e) { b.value = 'مش Base64 صحيح'; } },
        urle: function () { b.value = encodeURIComponent(a.value); },
        urld: function () { try { a.value = decodeURIComponent(b.value.trim()); } catch (e) { b.value = 'مش ترميز URL صحيح'; } }
      };
      node.querySelectorAll('[data-act]').forEach(function (btn) {
        btn.onclick = function () { act[btn.dataset.act](); set(w.id, 'a', a.value); set(w.id, 'b', b.value); };
      });
      a.value = get(w.id, 'a', ''); b.value = get(w.id, 'b', '');
      [a, b].forEach(function (el) { el.addEventListener('change', function () { set(w.id, 'a', a.value); set(w.id, 'b', b.value); }); });
    }
  };

  /* MD5 (small, public-domain style implementation) */
  function md5(str) {
    function rl(n, c) { return (n << c) | (n >>> (32 - c)); }
    function au(x, y) { var l = (x & 0xFFFF) + (y & 0xFFFF); return (((x >> 16) + (y >> 16) + (l >> 16)) << 16) | (l & 0xFFFF); }
    function cmn(q, a, b, x, s, t) { return au(rl(au(au(a, q), au(x, t)), s), b); }
    function ff(a, b, c, d, x, s, t) { return cmn((b & c) | (~b & d), a, b, x, s, t); }
    function gg(a, b, c, d, x, s, t) { return cmn((b & d) | (c & ~d), a, b, x, s, t); }
    function hh(a, b, c, d, x, s, t) { return cmn(b ^ c ^ d, a, b, x, s, t); }
    function ii(a, b, c, d, x, s, t) { return cmn(c ^ (b | ~d), a, b, x, s, t); }
    function sb(s) {
      var i, nblk = ((s.length + 8) >> 6) + 1, blks = new Array(nblk * 16).fill(0);
      for (i = 0; i < s.length; i++) blks[i >> 2] |= s.charCodeAt(i) << ((i % 4) * 8);
      blks[i >> 2] |= 0x80 << ((i % 4) * 8);
      blks[nblk * 16 - 2] = s.length * 8;
      return blks;
    }
    var x = sb(unescape(encodeURIComponent(str))), a = 1732584193, b = -271733879, c = -1732584194, d = 271733878, i;
    for (i = 0; i < x.length; i += 16) {
      var oa = a, ob = b, oc = c, od = d;
      a = ff(a, b, c, d, x[i], 7, -680876936); d = ff(d, a, b, c, x[i + 1], 12, -389564586);
      c = ff(c, d, a, b, x[i + 2], 17, 606105819); b = ff(b, c, d, a, x[i + 3], 22, -1044525330);
      a = ff(a, b, c, d, x[i + 4], 7, -176418897); d = ff(d, a, b, c, x[i + 5], 12, 1200080426);
      c = ff(c, d, a, b, x[i + 6], 17, -1473231341); b = ff(b, c, d, a, x[i + 7], 22, -45705983);
      a = ff(a, b, c, d, x[i + 8], 7, 1770035416); d = ff(d, a, b, c, x[i + 9], 12, -1958414417);
      c = ff(c, d, a, b, x[i + 10], 17, -42063); b = ff(b, c, d, a, x[i + 11], 22, -1990404162);
      a = ff(a, b, c, d, x[i + 12], 7, 1804603682); d = ff(d, a, b, c, x[i + 13], 12, -40341101);
      c = ff(c, d, a, b, x[i + 14], 17, -1502002290); b = ff(b, c, d, a, x[i + 15], 22, 1236535329);
      a = gg(a, b, c, d, x[i + 1], 5, -165796510); d = gg(d, a, b, c, x[i + 6], 9, -1069501632);
      c = gg(c, d, a, b, x[i + 11], 14, 643717713); b = gg(b, c, d, a, x[i], 20, -373897302);
      a = gg(a, b, c, d, x[i + 5], 5, -701558691); d = gg(d, a, b, c, x[i + 10], 9, 38016083);
      c = gg(c, d, a, b, x[i + 15], 14, -660478335); b = gg(b, c, d, a, x[i + 4], 20, -405537848);
      a = gg(a, b, c, d, x[i + 9], 5, 568446438); d = gg(d, a, b, c, x[i + 14], 9, -1019803690);
      c = gg(c, d, a, b, x[i + 3], 14, -187363961); b = gg(b, c, d, a, x[i + 8], 20, 1163531501);
      a = gg(a, b, c, d, x[i + 13], 5, -1444681467); d = gg(d, a, b, c, x[i + 2], 9, -51403784);
      c = gg(c, d, a, b, x[i + 7], 14, 1735328473); b = gg(b, c, d, a, x[i + 12], 20, -1926607734);
      a = hh(a, b, c, d, x[i + 5], 4, -378558); d = hh(d, a, b, c, x[i + 8], 11, -2022574463);
      c = hh(c, d, a, b, x[i + 11], 16, 1839030562); b = hh(b, c, d, a, x[i + 14], 23, -35309556);
      a = hh(a, b, c, d, x[i + 1], 4, -1530992060); d = hh(d, a, b, c, x[i + 4], 11, 1272893353);
      c = hh(c, d, a, b, x[i + 7], 16, -155497632); b = hh(b, c, d, a, x[i + 10], 23, -1094730640);
      a = hh(a, b, c, d, x[i + 13], 4, 681279174); d = hh(d, a, b, c, x[i], 11, -358537222);
      c = hh(c, d, a, b, x[i + 3], 16, -722521979); b = hh(b, c, d, a, x[i + 6], 23, 76029189);
      a = hh(a, b, c, d, x[i + 9], 4, -640364487); d = hh(d, a, b, c, x[i + 12], 11, -421815835);
      c = hh(c, d, a, b, x[i + 15], 16, 530742520); b = hh(b, c, d, a, x[i + 2], 23, -995338651);
      a = ii(a, b, c, d, x[i], 6, -198630844); d = ii(d, a, b, c, x[i + 7], 10, 1126891415);
      c = ii(c, d, a, b, x[i + 14], 15, -1416354905); b = ii(b, c, d, a, x[i + 5], 21, -57434055);
      a = ii(a, b, c, d, x[i + 12], 6, 1700485571); d = ii(d, a, b, c, x[i + 3], 10, -1894986606);
      c = ii(c, d, a, b, x[i + 10], 15, -1051523); b = ii(b, c, d, a, x[i + 1], 21, -2054922799);
      a = ii(a, b, c, d, x[i + 8], 6, 1873313359); d = ii(d, a, b, c, x[i + 15], 10, -30611744);
      c = ii(c, d, a, b, x[i + 6], 15, -1560198380); b = ii(b, c, d, a, x[i + 13], 21, 1309151649);
      a = ii(a, b, c, d, x[i + 4], 6, -145523070); d = ii(d, a, b, c, x[i + 11], 10, -1120210379);
      c = ii(c, d, a, b, x[i + 2], 15, 718787259); b = ii(b, c, d, a, x[i + 9], 21, -343485551);
      a = au(a, oa); b = au(b, ob); c = au(c, oc); d = au(d, od);
    }
    var hex = '';
    [a, b, c, d].forEach(function (n) {
      for (var j = 0; j < 4; j++) hex += ('0' + ((n >> (j * 8)) & 255).toString(16)).slice(-2);
    });
    return hex;
  }

  REG['dev-hash'] = {
    name: 'Hash (MD5/SHA)', icon: 'shield', size: 'wide',
    body: function () {
      return '<div class="dv-stack">' +
        '<textarea class="dv-ta sm" data-ta dir="auto" placeholder="النص"></textarea>' +
        '<div class="dv-bar"><select class="dv-sel" data-alg><option>MD5</option><option>SHA-1</option><option>SHA-256</option><option>SHA-512</option></select><button type="button" class="dv-btn primary" data-act="go">احسب</button><button type="button" class="dv-btn" data-act="copy">نسخ</button></div>' +
        '<div class="dv-out mono" data-out></div></div>';
    },
    wire: function (w, node) {
      var ta = node.querySelector('[data-ta]'), alg = node.querySelector('[data-alg]'), out = node.querySelector('[data-out]');
      ta.value = get(w.id, 'hash-in', '');
      var go = function () {
        var v = ta.value;
        set(w.id, 'hash-in', v);
        if (alg.value === 'MD5') { out.textContent = md5(v); return; }
        out.textContent = 'بيحسب…';
        crypto.subtle.digest(alg.value, new TextEncoder().encode(v)).then(function (buf) {
          out.textContent = Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
        }, function () { out.textContent = 'مش قادر أحسب'; });
      };
      node.querySelector('[data-act="go"]').onclick = go;
      node.querySelector('[data-act="copy"]').onclick = function (e) { copy(out.textContent, e.currentTarget); };
      alg.onchange = go;
      ta.addEventListener('change', function () { set(w.id, 'hash-in', ta.value); });
    }
  };

  window.DEVTOOLS = {
    reg: REG,
    icon: icon,
    esc: esc,
    get: get, set: set,
    copy: copy, head: head, bar: bar,
    highlight: highlight, mdToHtml: mdToHtml, md5: md5,
    has: function (k) { return !!REG[k]; },
    list: function () { return Object.keys(REG).map(function (k) { return [k, REG[k].name]; }); },
    size: function (k) { return (REG[k] && REG[k].size) || ''; },
    inner: function (w) {
      var t = REG[w.config.kind];
      return head(w, (w.config && w.config.title) || t.name, t.icon) + '<div class="dv" data-dv>' + t.body(w) + '</div>';
    },
    wire: function (w, node) {
      var t = REG[w.config.kind];
      if (!t) return;
      if (t.size === 'wide') node.classList.add('wide');
      var edit = node.querySelector('[data-edit]');
      if (edit) edit.onclick = function () { window.Widgets.widgetDialog(w); };
      t.wire(w, node);
    }
  };
})();
