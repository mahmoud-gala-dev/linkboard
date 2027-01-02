/* Linkboard — accounts & hosting widget.
   Rows live in the widget config (no schema change). Passwords are never stored in plain text:
   either a note saying where the password lives, or AES-GCM ciphertext with a key derived from
   the user's passphrase (PBKDF2-SHA256, 150k iterations, per-row salt). The passphrase is kept
   in memory for the session only. */
(function () {
  if (!window.DEVTOOLS) return;
  var D = window.DEVTOOLS, esc = D.esc, get = D.get, set = D.set, copy = D.copy;
  var TYPES = [['host', 'استضافة'], ['domain', 'دومين'], ['mail', 'إيميل'], ['account', 'حساب'], ['api', 'API'], ['other', 'أخرى']];
  var STATUS = [['on', 'شغال'], ['expired', 'منتهي'], ['paused', 'متوقف']];
  var TYPE_LABEL = {}, STATUS_LABEL = {};
  TYPES.forEach(function (t) { TYPE_LABEL[t[0]] = t[1]; });
  STATUS.forEach(function (t) { STATUS_LABEL[t[0]] = t[1]; });

  function daysLeft(date) {
    if (!date) return null;
    var d = new Date(date + 'T00:00:00');
    if (isNaN(d)) return null;
    return Math.ceil((d.getTime() - Date.now()) / 864e5);
  }
  function dueClass(n) {
    if (n == null) return 'none';
    if (n < 0) return 'bad';
    if (n <= 14) return 'warn';
    if (n <= 45) return 'soon';
    return 'ok';
  }
  function b64(buf) {
    var b = new Uint8Array(buf), s = '';
    for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return btoa(s);
  }
  function unb64(s) {
    var raw = atob(s), out = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }
  async function derive(pass, salt) {
    var base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt, iterations: 150000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function encrypt(pass, plain) {
    var salt = crypto.getRandomValues(new Uint8Array(16));
    var iv = crypto.getRandomValues(new Uint8Array(12));
    var key = await derive(pass, salt);
    var ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, new TextEncoder().encode(plain));
    return { v: 1, salt: b64(salt), iv: b64(iv), ct: b64(ct) };
  }
  async function decrypt(pass, blob) {
    var key = await derive(pass, unb64(blob.salt));
    var pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(blob.iv) }, key, unb64(blob.ct));
    return new TextDecoder().decode(pt);
  }

  var SESSION = { pass: '', revealed: {} };

  function rows(w) { return (w.config && w.config.rows) || []; }
  async function saveRows(w, list) {
    var cfg = Object.assign({}, w.config || {}, { rows: list });
    await window.DB.update('widgets', w.id, { config: cfg });
    w.config = cfg;
  }

  function body(w) {
    return '<div class="ac" data-ac>' +
      '<div class="ac-bar"><input class="ac-search" type="search" placeholder="ابحث…" aria-label="بحث"><select class="ac-sel" data-f="type"><option value="">كل الأنواع</option>' +
      TYPES.map(function (t) { return '<option value="' + t[0] + '">' + t[1] + '</option>'; }).join('') + '</select>' +
      '<select class="ac-sel" data-f="status"><option value="">كل الحالات</option>' +
      STATUS.map(function (t) { return '<option value="' + t[0] + '">' + t[1] + '</option>'; }).join('') + '</select>' +
      '<button type="button" class="dv-btn primary" data-act="add">+ إضافة</button></div>' +
      '<div class="ac-list" data-list></div>' +
      '<div class="ac-lock" data-lock hidden><span>كلمة المرور مشفّرة — اكتب عبارة المرور:</span><input type="password" class="ac-pass" data-pass dir="ltr" placeholder="عبارة المرور"><button type="button" class="dv-btn" data-act="unlock">فتح</button></div>' +
      '<div class="ac-hint" data-hint></div>' +
      '</div>';
  }

  function wire(w, node) {
    var box = node.querySelector('[data-ac]');
    var listEl = node.querySelector('[data-list]');
    var hint = node.querySelector('[data-hint]');
    var lockBox = node.querySelector('[data-lock]');
    var q = '', fType = '', fStatus = '';

    function paint() {
      var all = rows(w);
      var list = all.filter(function (r) {
        if (fType && r.type !== fType) return false;
        if (fStatus && (r.status || 'on') !== fStatus) return false;
        if (q) {
          var hay = [r.name, r.url, r.user, r.note, r.tag, TYPE_LABEL[r.type]].join(' ').toLowerCase();
          if (hay.indexOf(q.toLowerCase()) < 0) return false;
        }
        return true;
      }).sort(function (a, b) {
        var da = daysLeft(a.renew), db = daysLeft(b.renew);
        return (da == null ? 9999 : da) - (db == null ? 9999 : db);
      });
      if (!all.length) {
        listEl.innerHTML = '<div class="ac-empty">مفيش حسابات لسه — اضغط «إضافة» وسجّل أول استضافة أو دومين.</div>';
        return;
      }
      if (!list.length) { listEl.innerHTML = '<div class="ac-empty">مفيش نتائج للفلتر ده.</div>'; return; }
      listEl.innerHTML = list.map(function (r) {
        var n = daysLeft(r.renew), dc = dueClass(n);
        var pwd = r.pwd && r.pwd.ct ? (SESSION.revealed[r.id] ? '<code class="ac-pw">' + esc(SESSION.revealed[r.id]) + '</code>' : '<span class="ac-pw locked">••••••</span><button type="button" class="ac-mini" data-reveal="' + r.id + '">إظهار</button>') :
          (r.pwdRef ? '<span class="ac-hint">🔑 ' + esc(r.pwdRef) + '</span>' : '');
        return '<div class="ac-row" data-id="' + r.id + '">' +
          '<div class="ac-main"><div class="ac-title"><b>' + esc(r.name || 'بدون اسم') + '</b>' +
          '<span class="ac-tag">' + esc(TYPE_LABEL[r.type] || 'أخرى') + '</span>' +
          (r.tag ? '<span class="ac-tag soft">' + esc(r.tag) + '</span>' : '') +
          '<span class="ac-st ' + (r.status || 'on') + '">' + esc(STATUS_LABEL[r.status || 'on']) + '</span></div>' +
          '<div class="ac-meta">' + (r.user ? '<span dir="ltr">' + esc(r.user) + '</span>' : '') +
          (r.cost ? '<span>' + esc(r.cost) + ' /سنة</span>' : '') + pwd + '</div>' +
          (r.note ? '<div class="ac-note">' + esc(r.note) + '</div>' : '') + '</div>' +
          '<div class="ac-side">' +
          (n != null ? '<span class="ac-due ' + dc + '">' + (n < 0 ? 'فات ' + Math.abs(n) + ' يوم' : n === 0 ? 'النهارده' : 'فاضل ' + n + ' يوم') + '</span>' : '') +
          '<div class="ac-acts">' +
          (r.url ? '<a class="ac-mini" href="' + esc(r.url) + '" target="_blank" rel="noopener">افتح اللوحة</a>' : '') +
          (r.user ? '<button type="button" class="ac-mini" data-copy="' + esc(r.user) + '">نسخ المستخدم</button>' : '') +
          '<button type="button" class="ac-mini" data-edit="' + r.id + '">تعديل</button>' +
          '<button type="button" class="ac-mini danger" data-del="' + r.id + '">حذف</button>' +
          '</div></div></div>';
      }).join('');

      listEl.querySelectorAll('[data-copy]').forEach(function (b) { b.onclick = function () { copy(b.dataset.copy, b); }; });
      listEl.querySelectorAll('[data-del]').forEach(function (b) {
        b.onclick = async function () {
          if (!confirm('تحذف الصف؟')) return;
          await saveRows(w, rows(w).filter(function (x) { return x.id !== b.dataset.del; }));
          window.UI.render();
        };
      });
      listEl.querySelectorAll('[data-edit]').forEach(function (b) {
        b.onclick = function () { editRow(w, rows(w).filter(function (x) { return x.id === b.dataset.edit; })[0]); };
      });
      listEl.querySelectorAll('[data-reveal]').forEach(function (b) {
        b.onclick = async function () {
          var r = rows(w).filter(function (x) { return x.id === b.dataset.reveal; })[0];
          if (!r || !r.pwd) return;
          if (!SESSION.pass) { lockBox.hidden = false; node.querySelector('[data-pass]').focus(); hint.textContent = 'العبارة مش محفوظة — اكتبها مرة واحدة في الجلسة.'; return; }
          try {
            SESSION.revealed[r.id] = await decrypt(SESSION.pass, r.pwd);
            paint();
          } catch (e) { hint.textContent = 'عبارة المرور غلط.'; }
        };
      });
    }

    node.querySelector('[data-act="add"]').onclick = function () { editRow(w, null); };
    node.querySelector('[data-act="unlock"]').onclick = function () {
      SESSION.pass = node.querySelector('[data-pass]').value;
      lockBox.hidden = true;
      paint();
      hint.textContent = 'العبارة في الذاكرة للجلسة دي بس.';
    };
    var search = node.querySelector('.ac-search');
    var t = null;
    search.addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { q = search.value; paint(); }, 120); });
    node.querySelectorAll('[data-f]').forEach(function (s) {
      s.onchange = function () {
        if (s.dataset.f === 'type') fType = s.value; else fStatus = s.value;
        paint();
      };
    });
    paint();
  }

  function editRow(w, row) {
    var isEdit = !!row;
    var r = row || { id: 'r' + Date.now().toString(36), type: 'host', status: 'on' };
    var mode = r.pwd && r.pwd.ct ? 'enc' : (r.pwdRef ? 'ref' : 'ref');
    window.UI.modal({
      icon: 'server',
      title: isEdit ? 'تعديل الحساب' : 'حساب / استضافة جديدة',
      body: '<div class="form-grid">' +
        '<div class="row2"><label class="field"><span>اسم الخدمة</span><input id="a-name" value="' + esc(r.name || '') + '" placeholder="Hostinger / دومين الموقع"></label>' +
        '<label class="field"><span>النوع</span><select id="a-type">' + TYPES.map(function (t) { return '<option value="' + t[0] + '"' + (r.type === t[0] ? ' selected' : '') + '>' + t[1] + '</option>'; }).join('') + '</select></label></div>' +
        '<label class="field"><span>رابط لوحة التحكم</span><input id="a-url" dir="ltr" placeholder="https://panel.example.com" value="' + esc(r.url || '') + '"></label>' +
        '<div class="row2"><label class="field"><span>اسم المستخدم</span><input id="a-user" dir="ltr" value="' + esc(r.user || '') + '"></label>' +
        '<label class="field"><span>تاج</span><input id="a-tag" value="' + esc(r.tag || '') + '" placeholder="شغل / شخصي"></label></div>' +
        '<div class="row2"><label class="field"><span>تاريخ التجديد</span><input id="a-renew" type="date" value="' + esc(r.renew || '') + '"></label>' +
        '<label class="field"><span>التكلفة السنوية</span><input id="a-cost" dir="ltr" value="' + esc(r.cost || '') + '" placeholder="1200 EGP"></label></div>' +
        '<label class="field"><span>الحالة</span><select id="a-status">' + STATUS.map(function (t) { return '<option value="' + t[0] + '"' + ((r.status || 'on') === t[0] ? ' selected' : '') + '>' + t[1] + '</option>'; }).join('') + '</select></label>' +
        '<label class="field"><span>ملاحظات</span><textarea id="a-note" rows="2">' + esc(r.note || '') + '</textarea></label>' +
        '<div class="field"><span>كلمة المرور</span><div class="ac-pwbox">' +
        '<label class="ac-radio"><input type="radio" name="pwmode" value="ref"' + (mode === 'ref' ? ' checked' : '') + '> في الخزنة بتاعتي (أحفظ مكانها بس)</label>' +
        '<input id="a-ref" placeholder="مثال: 1Password / Bitwarden — عنصر Hostinger" value="' + esc(r.pwdRef || '') + '">' +
        '<label class="ac-radio"><input type="radio" name="pwmode" value="enc"' + (mode === 'enc' ? ' checked' : '') + '> تشفير هنا (AES-GCM بعبارة مرور)</label>' +
        '<input id="a-pw" type="password" dir="ltr" placeholder="' + (mode === 'enc' ? 'كلمة السر (تتشفّر قبل الحفظ)' : '') + '">' +
        '<input id="a-phrase" type="password" dir="ltr" placeholder="عبارة المرور للتشفير">' +
        '<p class="hint">لو نسيت عبارة المرور، كلمة السر المشفّرة مش هتتفتح تاني. مفيش سر بيتخزن في الكود.</p>' +
        '</div></div></div>',
      actions: [{
        label: isEdit ? 'حفظ' : 'إضافة', cls: 'primary', action: async function (card) {
          var name = card.querySelector('#a-name').value.trim();
          if (!name) { window.UI.toast('اكتب اسم الخدمة'); return false; }
          var out = Object.assign({}, r, {
            name: name,
            type: card.querySelector('#a-type').value,
            url: card.querySelector('#a-url').value.trim(),
            user: card.querySelector('#a-user').value.trim(),
            tag: card.querySelector('#a-tag').value.trim(),
            renew: card.querySelector('#a-renew').value,
            cost: card.querySelector('#a-cost').value.trim(),
            status: card.querySelector('#a-status').value,
            note: card.querySelector('#a-note').value.trim()
          });
          var m = card.querySelector('input[name="pwmode"]:checked').value;
          var pw = card.querySelector('#a-pw').value;
          var phrase = card.querySelector('#a-phrase').value;
          if (m === 'enc') {
            out.pwdRef = '';
            if (pw) {
              if (phrase.length < 8) { window.UI.toast('عبارة المرور لازم ٨ حروف على الأقل'); return false; }
              out.pwd = await encrypt(phrase, pw);
              SESSION.pass = phrase;
            }
          } else {
            out.pwd = null;
            out.pwdRef = card.querySelector('#a-ref').value.trim();
          }
          var list = rows(w).slice();
          var i = list.findIndex(function (x) { return x.id === out.id; });
          if (i >= 0) list[i] = out; else list.push(out);
          await saveRows(w, list);
          window.UI.render();
        }
      }],
      onOpen: function (card) {
        var sync = function () {
          var m = card.querySelector('input[name="pwmode"]:checked').value;
          card.querySelector('#a-pw').hidden = m !== 'enc';
          card.querySelector('#a-phrase').hidden = m !== 'enc';
          card.querySelector('#a-ref').hidden = m === 'enc';
        };
        card.querySelectorAll('input[name="pwmode"]').forEach(function (x) { x.onchange = sync; });
        sync();
      }
    });
  }

  D.reg['acct'] = {
    name: 'الحسابات والاستضافات', icon: 'server', size: 'wide',
    body: body,
    wire: wire
  };
})();
