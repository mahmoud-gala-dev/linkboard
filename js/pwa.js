/* Linkboard v3 — PWA: install prompt, offline banner, update notice, iOS instructions.
   The manifest (icons, share target, standalone) and the service worker already ship. */
(function () {
  var deferred = null;
  var installed = false;

  LB3.css(
    '.lb3-offline{position:fixed;inset-inline:0;top:0;z-index:9999;background:var(--danger);color:#fff;text-align:center;font-size:12px;padding:6px}' +
    '.lb3-bm{display:inline-block;padding:8px 12px;border-radius:10px;background:var(--accent);color:#fff;text-decoration:none;font-size:13px}'
  );

  function banner(on) {
    var el = document.getElementById('lb3-offline');
    if (on && !el) {
      el = LB3.el('<div class="lb3-offline" id="lb3-offline">' + LB3.esc(LB3.t('مفيش نت — بتشوف آخر نسخة محفوظة، والتعديلات هتستنى النت')) + '</div>');
      document.body.appendChild(el);
    } else if (!on && el) el.remove();
  }

  function instructions() {
    var ua = navigator.userAgent || '';
    var ios = /iPad|iPhone|iPod/.test(ua);
    UI.modal({
      icon: 'download',
      title: LB3.t('تثبيت Linkboard'),
      body: '<div style="max-width:460px;line-height:1.8;font-size:14px">' +
        (ios ?
          '<p>' + LB3.esc(LB3.t('على iPhone/iPad: افتح الصفحة في Safari، اضغط زر المشاركة، وبعدها «إضافة إلى الشاشة الرئيسية».')) + '</p>'
          : '<p>' + LB3.esc(LB3.t('من قائمة المتصفح (⋮) اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».')) + '</p>') +
        '<p class="hint">' + LB3.esc(LB3.t('التطبيق بيفتح لوحده من غير شريط المتصفح، وبيشتغل أوفلاين بعد أول زيارة، وبيقبل مشاركة الروابط من أي تطبيق.')) + '</p>' +
        '</div>',
      actions: [{ label: LB3.t('إغلاق'), cls: 'ghost', action: function () {} }]
    });
  }

  function install() {
    if (deferred) {
      deferred.prompt();
      deferred.userChoice.then(function (r) {
        if (r && r.outcome === 'accepted') { LB3.toast(LB3.t('اتثبّت')); installed = true; }
        deferred = null;
      });
      return;
    }
    instructions();
  }

  LB3.register('pwa', {
    init: function () {
      window.LB3PWA = { install: install, installed: function () { return installed; } };
      window.addEventListener('beforeinstallprompt', function (e) {
        e.preventDefault();
        deferred = e;
      });
      window.addEventListener('appinstalled', function () { installed = true; deferred = null; LB3.toast(LB3.t('اتثبّت')); });

      window.addEventListener('offline', function () { banner(true); });
      window.addEventListener('online', function () {
        banner(false);
        LB3.toast(LB3.t('رجعت الشبكة'));
        if (DB.S.ready) DB.load().then(function () { UI.render(); }).catch(function () {});
      });
      if (!navigator.onLine) banner(true);

      /* service worker update notice */
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.ready.then(function (reg) {
          if (reg.waiting) LB3.toast(LB3.t('فيه نسخة جديدة'), LB3.t('حدّث'), function () { reg.waiting.postMessage({ type: 'SKIP_WAITING' }); location.reload(); });
          reg.addEventListener('updatefound', function () {
            var sw = reg.installing;
            if (!sw) return;
            sw.addEventListener('statechange', function () {
              if (sw.state === 'installed' && navigator.serviceWorker.controller) {
                LB3.toast(LB3.t('فيه نسخة جديدة'), LB3.t('حدّث'), function () { location.reload(); });
              }
            });
          });
        }).catch(function () {});
      }

      LB3.addSection({
        id: 'app', label: 'التطبيق', icon: 'download',
        render: function (box) {
          box.innerHTML = '<div class="lb3-row"><div><b>' + LB3.esc(LB3.t('تثبيت على الجهاز')) + '</b>' +
            '<p class="hint">' + LB3.esc(LB3.t('شغّله كتطبيق مستقل على الموبايل أو الكمبيوتر.')) + '</p></div>' +
            '<button class="btn sm primary" id="lb3-pwa-install">' + LB3.esc(LB3.t('تثبيت')) + '</button></div>' +
            '<div class="lb3-row"><div><b>' + LB3.esc(LB3.t('مشاركة من تطبيق تاني')) + '</b>' +
            '<p class="hint">' + LB3.esc(LB3.t('بعد التثبيت، أي رابط بتشاركه من متصفح أو تطبيق هيتفتح في Linkboard ويتضاف على طول.')) + '</p></div></div>' +
            '<div class="lb3-row"><div><b>' + LB3.esc(LB3.t('الحالة')) + '</b>' +
            '<p class="hint">' + LB3.esc(navigator.onLine ? LB3.t('متصل') : LB3.t('أوفلاين — آخر نسخة محفوظة')) + '</p></div>' +
            '<span class="badge">' + (installed ? LB3.t('مثبّت') : LB3.t('متصفح')) + '</span></div>';
          box.querySelector('#lb3-pwa-install').onclick = install;
        }
      });
    }
  });
})();
