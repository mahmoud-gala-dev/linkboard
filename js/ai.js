/* Linkboard v3 — AI helpers with the user's own key (Gemini or OpenRouter).
   The key is stored per user in Postgres (RLS: self only) and calls go straight
   from the browser to the provider. Without a key every action says so. */
(function () {
  var busy = false;

  LB3.css(
    '.lb3-aibtn{border:0;background:transparent;color:var(--muted);cursor:pointer;padding:2px;border-radius:6px}' +
    '.lb3-aibtn:hover{color:var(--accent);background:var(--surface-2)}' +
    '.lb3-ai-out{border:1px solid var(--border);border-radius:10px;padding:10px;font-size:13px;line-height:1.7;max-height:240px;overflow:auto;white-space:pre-wrap}' +
    '.lb3-ai{display:flex;flex-direction:column;gap:10px;min-width:440px;max-width:600px}' +
    '@media(max-width:640px){.lb3-ai{min-width:0;width:100%}}'
  );

  function key() { return (LB3.settings && LB3.settings.ai_key) || ''; }
  function provider() { return (LB3.settings && LB3.settings.ai_provider) || 'gemini'; }

  async function callAI(prompt, opts) {
    opts = opts || {};
    if (!key()) { var e = new Error('NO_KEY'); e.code = 'NO_KEY'; throw e; }
    if (busy) throw new Error('BUSY');
    busy = true;
    try {
      if (provider() === 'openrouter') {
        var r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key() },
          body: JSON.stringify({
            model: opts.model || 'google/gemini-2.0-flash-001',
            messages: [{ role: 'user', content: prompt }],
            temperature: 0.3
          })
        });
        var j = await r.json();
        if (!r.ok) throw new Error((j.error && j.error.message) || ('HTTP ' + r.status));
        return (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
      }
      var g = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + (opts.model || 'gemini-2.0-flash') + ':generateContent?key=' + encodeURIComponent(key()), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.3 } })
      });
      var gj = await g.json();
      if (!g.ok) throw new Error((gj.error && gj.error.message) || ('HTTP ' + g.status));
      var c = gj.candidates && gj.candidates[0];
      return (c && c.content && c.content.parts && c.content.parts.map(function (p) { return p.text || ''; }).join('')) || '';
    } finally { busy = false; }
  }

  function noKeyToast() {
    LB3.toast(LB3.t('محتاج مفتاح AI الأول — ضيفه من الإعدادات'), LB3.t('الإعدادات'), function () { LB3.openSettings('ai'); });
  }

  async function pageText(url) {
    var r = await fetch('https://api.allorigins.win/raw?url=' + encodeURIComponent(url));
    if (!r.ok) throw new Error('HTTP ' + r.status);
    var html = (await r.text()).slice(0, 500000);
    var m = html.match(/<article[\s\S]*?<\/article>/i) || html.match(/<main[\s\S]*?<\/main>/i) || html.match(/<body[\s\S]*?<\/body>/i);
    var text = (m ? m[0] : html)
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return text.slice(0, 7000);
  }

  /* ---------- actions ---------- */
  async function suggestTags(link) {
    var out = await callAI('اقترح من 3 إلى 5 وسوم قصيرة (كلمة أو كلمتين لكل وسم) بالعربية أو الإنجليزية حسب لغة الصفحة، للرابط التالي. اكتب الوسوم بس مفصولة بفواصل ومن غير أي شرح.\nالعنوان: ' + (link.title || '') + '\nالرابط: ' + link.url + (link.description ? '\nالوصف: ' + link.description : ''));
    var names = String(out).split(/[,،\n]/).map(function (s) { return s.replace(/^[-*\d.\s]+/, '').trim(); }).filter(Boolean).slice(0, 6);
    if (!names.length) { LB3.toast(LB3.t('مفيش اقتراحات')); return; }
    for (var i = 0; i < names.length; i++) {
      try { await DB.addLinkTag(link.id, names[i]); } catch (e) { /* ignore */ }
    }
    LB3.toast(LB3.t('اتضافت وسوم') + ': ' + names.join('، '));
    UI.render();
  }

  async function summarize(link) {
    var text = '';
    try { text = await pageText(link.url); } catch (e) { text = ''; }
    var prompt = text ?
      'لخّص الصفحة التالية في 3 إلى 5 نقط قصيرة بالعربية، واذكر أهم فكرة. اعتمد على النص فقط.\n\n' + text :
      'لخّص الرابط التالي في 3 إلى 5 نقط قصيرة بالعربية اعتمادًا على العنوان والوصف.\nالعنوان: ' + (link.title || '') + '\nالرابط: ' + link.url + '\nالوصف: ' + (link.description || '');
    return await callAI(prompt);
  }

  async function translateTitle(link) {
    var out = await callAI('ترجم عنوان الصفحة التالي إلى العربية في سطر واحد فقط، من غير أي شرح. لو كان عربي أصلاً اكتبه زي ما هو.\nالعنوان: ' + (link.title || '') + '\nالرابط: ' + link.url);
    var t = String(out).trim().split('\n')[0].replace(/^["'«»]|["'«»]$/g, '').trim();
    if (!t) { LB3.toast(LB3.t('مفيش ترجمة')); return; }
    await DB.update('links', link.id, { title: t });
    LB3.toast(LB3.t('اتترجم العنوان'));
    UI.render();
  }

  async function extractLinks(text) {
    var out = await callAI('استخرج كل الروابط من النص التالي. رجّع JSON فقط بالشكل: [{"title":"عنوان قصير","url":"https://..."}]. لو مفيش روابط رجّع [].\n\n' + text.slice(0, 6000));
    var json = String(out).match(/\[[\s\S]*\]/);
    if (!json) return [];
    try {
      var arr = JSON.parse(json[0]);
      return (arr || []).filter(function (x) { return x && x.url && /^https?:\/\//i.test(x.url); });
    } catch (e) { return []; }
  }

  /* ---------- dialogs ---------- */
  function aiMenu(link, x, y) {
    UI.openMenu(x, y, [
      { iconName: 'tag', label: LB3.t('اقتراح وسوم'), action: function () { run(suggestTags, link, LB3.t('بيجيب وسوم…')); } },
      { iconName: 'note', label: LB3.t('تلخيص الصفحة'), action: function () { run(summarize, link, LB3.t('بيلخّص…'), true); } },
      { iconName: 'globe', label: LB3.t('ترجمة العنوان'), action: function () { run(translateTitle, link, LB3.t('بيترجم…')); } },
      { sep: true },
      { iconName: 'sparkles', label: LB3.t('استيراد روابط من نص'), action: importDialog }
    ]);
  }

  async function run(fn, link, msg, showText) {
    if (!key()) { noKeyToast(); return; }
    LB3.toast(msg);
    try {
      var res = await fn(link);
      if (showText && res) {
        UI.modal({
          icon: 'sparkles',
          title: LB3.t('تلخيص') + ': ' + (link.title || ''),
          body: '<div class="lb3-ai"><div class="lb3-ai-out">' + LB3.esc(res) + '</div></div>',
          actions: [
            { label: LB3.t('حفظ كوصف'), cls: '', action: async function () {
              await DB.update('links', link.id, { description: String(res).slice(0, 500) });
              UI.render(); LB3.toast(LB3.t('اتحفظ'));
            } },
            { label: LB3.t('إغلاق'), cls: 'ghost', action: function () {} }
          ]
        });
      }
    } catch (e) {
      if (e.code === 'NO_KEY') return noKeyToast();
      LB3.toast(LB3.t('خطأ في الذكاء الاصطناعي') + ': ' + (e.message || e));
    }
  }

  function importDialog() {
    if (!key()) return noKeyToast();
    UI.modal({
      icon: 'sparkles',
      title: LB3.t('استيراد روابط من نص'),
      body: '<div class="lb3-ai"><p class="hint">' + LB3.esc(LB3.t('الصق نص فيه روابط (إيميل، محادثة، مقال) والذكاء الاصطناعي هيطلّع الروابط بعناوينها.')) + '</p>' +
        '<textarea id="lb3-ai-text" rows="7" style="width:100%" placeholder="https://…"></textarea>' +
        '<div id="lb3-ai-prev" class="hint"></div></div>',
      actions: [
        { label: LB3.t('استخرج وأضف'), cls: 'primary', action: async function (card) {
          var text = card.querySelector('#lb3-ai-text').value.trim();
          if (!text) return false;
          var box = card.querySelector('#lb3-ai-prev');
          box.textContent = LB3.t('بيستخرج…');
          var list = [];
          try { list = await extractLinks(text); } catch (e) { box.textContent = e.message || String(e); return false; }
          if (!list.length) { box.textContent = LB3.t('مفيش روابط'); return false; }
          var pageId = DB.S.pageId;
          for (var i = 0; i < list.length; i++) {
            await DB.addLink(pageId, { url: list[i].url, title: list[i].title || LB3.host(list[i].url) });
          }
          LB3.toast(LB3.t('اتضاف') + ' ' + list.length + ' ' + LB3.t('رابط'));
          UI.render();
        } }
      ]
    });
  }

  /* ---------- settings section ---------- */
  function settingsSection(box) {
    var prov = provider();
    box.innerHTML = '<div class="lb3-row"><div><b>' + LB3.esc(LB3.t('مزوّد الذكاء الاصطناعي')) + '</b>' +
      '<p class="hint">' + LB3.esc(LB3.t('المفتاح بيتخزن في حسابك على Supabase ومحدش غيرك يقدر يقراه. الاستدعاء من المتصفح مباشرة.')) + '</p></div>' +
      '<select id="lb3-ai-prov"><option value="gemini"' + (prov === 'gemini' ? ' selected' : '') + '>Google Gemini</option>' +
      '<option value="openrouter"' + (prov === 'openrouter' ? ' selected' : '') + '>OpenRouter</option></select></div>' +
      '<div class="lb3-row"><div style="flex:1"><b>' + LB3.esc(LB3.t('المفتاح')) + '</b>' +
      '<p class="hint">' + (key() ? LB3.esc(LB3.t('محفوظ') + ' · ' + key().slice(0, 4) + '…' + key().slice(-4)) : LB3.esc(LB3.t('مفيش مفتاح محفوظ — الميزات معطلة.'))) + '</p>' +
      '<input id="lb3-ai-key" type="password" dir="ltr" placeholder="AIza… / sk-or-…" style="width:100%;margin-top:6px"></div></div>' +
      '<div class="lb3-row"><div><b>' + LB3.esc(LB3.t('اختبار')) + '</b><p class="hint">' + LB3.esc(LB3.t('بيجرّب المفتاح بسؤال صغير.')) + '</p></div>' +
      '<div class="lb3-seg"><button class="btn sm" id="lb3-ai-test">' + LB3.esc(LB3.t('اختبر')) + '</button>' +
      '<button class="btn sm primary" id="lb3-ai-save">' + LB3.esc(LB3.t('حفظ')) + '</button>' +
      (key() ? '<button class="btn sm danger" id="lb3-ai-clear">' + LB3.esc(LB3.t('مسح')) + '</button>' : '') + '</div></div>' +
      '<p class="hint" style="margin-top:10px">' + LB3.esc(LB3.t('مفتاح Gemini المجاني من aistudio.google.com — و OpenRouter عنده موديلات مجانية.')) + '</p>';

    var save = box.querySelector('#lb3-ai-save');
    save.onclick = async function () {
      var v = box.querySelector('#lb3-ai-key').value.trim();
      var p = box.querySelector('#lb3-ai-prov').value;
      var patch = { ai_provider: p };
      if (v) patch.ai_key = v;
      try { await LB3.saveSettings(patch); LB3.toast(LB3.t('اتحفظ المفتاح')); LB3.openSettings('ai'); }
      catch (e) { LB3.toast(LB3.t('مش قادر أحفظ') + ': ' + (e.message || e)); }
    };
    var test = box.querySelector('#lb3-ai-test');
    test.onclick = async function () {
      var v = box.querySelector('#lb3-ai-key').value.trim();
      if (v) { await LB3.saveSettings({ ai_key: v, ai_provider: box.querySelector('#lb3-ai-prov').value }); }
      test.disabled = true; test.textContent = '…';
      try {
        var out = await callAI('اكتب كلمة: تمام');
        LB3.toast(LB3.t('شغال') + ': ' + String(out).slice(0, 40));
      } catch (e) {
        LB3.toast(LB3.t('المفتاح مش شغال') + ': ' + (e.message || e));
      } finally { test.disabled = false; test.textContent = LB3.t('اختبر'); }
    };
    var clr = box.querySelector('#lb3-ai-clear');
    if (clr) clr.onclick = async function () {
      await LB3.saveSettings({ ai_key: null });
      LB3.toast(LB3.t('اتمسح'));
      LB3.openSettings('ai');
    };
  }

  /* ---------- card button ---------- */
  function paintCards() {
    LB3.$$('#content .card[data-id]').forEach(function (cardEl) {
      var meta = cardEl.querySelector('.card-meta');
      if (!meta || meta.querySelector('[data-lb3-ai]')) return;
      var b = LB3.el('<button class="lb3-aibtn" data-lb3-ai="' + cardEl.dataset.id + '" title="' + LB3.esc(LB3.t('ذكاء اصطناعي')) + '">' + LB3.icon('sparkles', 'sm') + '</button>');
      b.onclick = function (e) {
        e.stopPropagation(); e.preventDefault();
        var link = DB.byId('links', cardEl.dataset.id);
        if (!link) return;
        var r = b.getBoundingClientRect();
        aiMenu(link, r.left - 150, r.bottom + 6);
      };
      meta.insertBefore(b, meta.firstChild);
    });
  }

  LB3.register('ai', {
    init: function () {
      LB3.addSection({ id: 'ai', label: 'الذكاء الاصطناعي', icon: 'sparkles', render: settingsSection });
      LB3.hook(function () { if (DB.S.route === 'page') paintCards(); });
      LB3.loadSettings().catch(function () {});
    },
    call: callAI,
    hasKey: function () { return !!key(); }
  });
})();
