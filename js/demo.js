/* Linkboard — demo data (preview mode: index.html?demo=1). Local only, never touches the account. */
(function () {
  window.DEMO_SEED = function (S) {
    const ws1 = { id: 'ws-work', name: 'الشغل', icon: '💼', position: 0 };
    const ws2 = { id: 'ws-personal', name: 'شخصي', icon: '🏠', position: 1 };
    S.workspaces = [ws1, ws2];

    S.pages = [
      { id: 'pg-home', workspace_id: 'ws-work', title: 'الرئيسية', icon: '🏠', position: 0, view_mode: 'grid', card_scale: 1, font_scale: 1, background: {} },
      { id: 'pg-design', workspace_id: 'ws-work', title: 'التصميم', icon: '🎨', position: 1, view_mode: 'grid', card_scale: 1, font_scale: 1, background: {} },
      { id: 'pg-learn', workspace_id: 'ws-work', title: 'التعلّم', icon: '📚', position: 2, view_mode: 'list', card_scale: 1, font_scale: 1, background: {} },
      { id: 'pg-tools', workspace_id: 'ws-work', title: 'أدوات يومية', icon: '🧰', position: 3, view_mode: 'grid', card_scale: 1, font_scale: 1, background: {} },
      { id: 'pg-me', workspace_id: 'ws-personal', title: 'روابطي', icon: '⭐', position: 0, view_mode: 'grid', card_scale: 1, font_scale: 1, background: {} },
      { id: 'pg-new', workspace_id: 'ws-work', title: 'مشروع جديد', icon: '✨', position: 4, view_mode: 'grid', card_scale: 1, font_scale: 1, background: {} }
    ];

    const L = function (id, page, title, url, desc, icon, clicks, status) {
      return { id: id, page_id: page, title: title, url: url, description: desc || null, icon: icon || null, position: 0, click_count: clicks || 0, check_status: status || 'ok', is_deleted: false, created_at: '2026-12-20T10:00:00Z' };
    };

    S.links = [
      /* الرئيسية */
      L('l1', 'pg-home', 'GitHub', 'https://github.com', 'المستودعات والكود والمشاريع', null, 128, 'ok'),
      L('l2', 'pg-home', 'Figma', 'https://www.figma.com', 'تصميم الواجهات والتعاون', null, 96, 'ok'),
      L('l3', 'pg-home', 'Notion', 'https://www.notion.so', 'المستندات وتنظيم الشغل', null, 74, 'ok'),
      L('l4', 'pg-home', 'Vercel', 'https://vercel.com', 'نشر الواجهات والمراجعات', null, 41, 'ok'),
      L('l5', 'pg-home', 'Supabase', 'https://supabase.com', 'قاعدة البيانات والمصادقة', null, 63, 'ok'),
      L('l6', 'pg-home', 'Cloudflare', 'https://dash.cloudflare.com', 'النطاقات والعاملين والتحليلات', null, 22, 'ok'),
      L('l7', 'pg-home', 'Lovable', 'https://lovable.dev', 'بناء تطبيقات بالذكاء الاصطناعي', null, 55, 'ok'),
      L('l8', 'pg-home', 'خطوط جوجل', 'https://fonts.google.com', 'خطوط عربية ولاتينية مجانية', null, 18, 'ok'),

      /* التصميم */
      L('l9', 'pg-design', 'Dribbble', 'https://dribbble.com', 'أفكار واجهات ومكوّنات', null, 34, 'ok'),
      L('l10', 'pg-design', 'Mobbin', 'https://mobbin.com', 'لقطات شاشة من تطبيقات حقيقية', null, 27, 'ok'),
      L('l11', 'pg-design', 'Refactoring UI', 'https://www.refactoringui.com', 'قواعد تصميم الواجهات', null, 12, 'ok'),
      L('l12', 'pg-design', 'Radix Icons', 'https://www.radix-ui.com/icons', 'أيقونات SVG موحّدة', null, 9, 'ok'),
      L('l13', 'pg-design', 'Coolors', 'https://coolors.co', 'توليد باليتات ألوان', null, 15, 'ok'),
      L('l14', 'pg-design', 'Google Stitch', 'https://stitch.withgoogle.com', 'توليد تصاميم من وصف', null, 21, 'ok'),

      /* التعلم */
      L('l15', 'pg-learn', 'MDN Web Docs', 'https://developer.mozilla.org', 'مرجع الويب الأساسي', null, 88, 'ok'),
      L('l16', 'pg-learn', 'web.dev', 'https://web.dev', 'أداء وتجربة المستخدم', null, 30, 'ok'),
      L('l17', 'pg-learn', 'JavaScript.info', 'https://javascript.info', 'شرح جافاسكربت من الصفر', null, 46, 'ok'),
      L('l18', 'pg-learn', 'CSS Tricks', 'https://css-tricks.com', 'حلول ووصفات CSS', null, 19, 'slow'),

      /* أدوات */
      L('l19', 'pg-tools', 'ChatGPT', 'https://chatgpt.com', 'مساعد المحادثة', null, 210, 'ok'),
      L('l20', 'pg-tools', 'Claude', 'https://claude.ai', 'مساعد للكتابة والكود', null, 175, 'ok'),
      L('l21', 'pg-tools', 'TinyPNG', 'https://tinypng.com', 'ضغط الصور', null, 24, 'ok'),
      L('l22', 'pg-tools', 'Squoosh', 'https://squoosh.app', 'تحويل وضغط الصور محليًا', null, 11, 'ok'),
      L('l23', 'pg-tools', 'JSON Formatter', 'https://jsonformatter.org', 'تنسيق وفحص JSON', null, 17, 'ok'),

      /* شخصي */
      L('l24', 'pg-me', 'YouTube', 'https://youtube.com', 'دروس ومقاطع محفوظة', null, 64, 'ok'),
      L('l25', 'pg-me', 'Gmail', 'https://mail.google.com', 'البريد', null, 92, 'ok'),
      L('l26', 'pg-me', 'Google Drive', 'https://drive.google.com', 'الملفات والمستندات', null, 38, 'ok'),
      L('l27', 'pg-me', 'Khamsat', 'https://khamsat.com', 'طلبات العمل الحر', null, 7, 'broken')
    ];
    S.links.forEach(function (l, i) { l.position = i; });

    S.groups = [
      { id: 'g-dev', page_id: 'pg-home', name: 'تطوير', icon: '💻', position: 0, open_mode: 'tabs' },
      { id: 'g-daily', page_id: 'pg-home', name: 'يومي', icon: '📌', position: 1, open_mode: 'tabs' },
      { id: 'g-ui', page_id: 'pg-design', name: 'مراجع واجهات', icon: '🎨', position: 0, open_mode: 'tabs' },
      { id: 'g-ai', page_id: 'pg-tools', name: 'ذكاء اصطناعي', icon: '✨', position: 0, open_mode: 'tabs' }
    ];

    S.groupLinks = [
      { group_id: 'g-dev', link_id: 'l1', position: 0 },
      { group_id: 'g-dev', link_id: 'l4', position: 1 },
      { group_id: 'g-dev', link_id: 'l5', position: 2 },
      { group_id: 'g-dev', link_id: 'l7', position: 3 },
      { group_id: 'g-daily', link_id: 'l2', position: 0 },
      { group_id: 'g-daily', link_id: 'l3', position: 1 },
      { group_id: 'g-daily', link_id: 'l6', position: 2 },
      { group_id: 'g-ui', link_id: 'l9', position: 0 },
      { group_id: 'g-ui', link_id: 'l10', position: 1 },
      { group_id: 'g-ui', link_id: 'l12', position: 2 },
      { group_id: 'g-ui', link_id: 'l13', position: 3 },
      { group_id: 'g-ai', link_id: 'l19', position: 0 },
      { group_id: 'g-ai', link_id: 'l20', position: 1 }
    ];

    S.tags = [
      { id: 't-design', name: 'تصميم', color: '#0E9384' },
      { id: 't-code', name: 'برمجة', color: '#2563EB' },
      { id: 't-ai', name: 'ذكاء اصطناعي', color: '#7C3AED' },
      { id: 't-learn', name: 'تعلّم', color: '#B45309' },
      { id: 't-work', name: 'شغل', color: '#0F766E' }
    ];

    const lt = [
      ['l1', 't-code'], ['l2', 't-design'], ['l3', 't-work'], ['l4', 't-code'], ['l5', 't-code'],
      ['l7', 't-ai'], ['l9', 't-design'], ['l10', 't-design'], ['l11', 't-design'], ['l12', 't-design'],
      ['l13', 't-design'], ['l14', 't-design'], ['l15', 't-learn'], ['l16', 't-learn'], ['l17', 't-learn'],
      ['l18', 't-learn'], ['l19', 't-ai'], ['l20', 't-ai'], ['l21', 't-design'], ['l27', 't-work']
    ];
    S.linkTags = lt.map(function (x) { return { link_id: x[0], tag_id: x[1] }; });

    S.widgets = [
      { id: 'w1', page_id: 'pg-home', type: 'clock', config: {}, position: 0 },
      { id: 'w2', page_id: 'pg-home', type: 'weather', config: { city: 'طنطا', lat: 30.7885, lon: 31.0019 }, position: 1 },
      { id: 'w3', page_id: 'pg-home', type: 'tasks', config: { items: [ { text: 'مراجعة تصميم الصفحة الرئيسية', done: true }, { text: 'تجهيز نسخة الموبايل', done: false }, { text: 'كتابة تقرير التحسينات', done: false } ] }, position: 2 },
      { id: 'w4', page_id: 'pg-home', type: 'notes', config: { text: 'أفكار سريعة:\n• شريط جانبي أهدى\n• خط عربي أوضح\n• حالات فاضية محترمة' }, position: 3 }
    ];

    S.shares = [{ id: 'sh1', page_id: 'pg-design', mode: 'read', allow_copy: false, token: 'demo-token' }];
  };
})();
