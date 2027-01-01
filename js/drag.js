/* Linkboard v3 — drag to sort: links inside a page or a group, and the groups themselves,
   with the mouse and with touch. Order is saved to Postgres (position column). */
(function () {
  LB3.css(
    '.lb3-handle{cursor:grab;color:var(--muted);border:0;background:transparent;padding:2px;border-radius:6px;touch-action:none;display:inline-flex}' +
    '.lb3-handle:hover{color:var(--accent);background:var(--surface-2)}' +
    '.lb3-dragging{opacity:.45;outline:2px dashed var(--accent);outline-offset:2px}' +
    '.group .group-head .lb3-ghandle{cursor:grab;color:var(--muted);border:0;background:transparent;padding:4px;border-radius:6px;touch-action:none}' +
    '.group.lb3-gdrag{opacity:.6;outline:2px dashed var(--accent)}' +
    '.lb3-dropzone{outline:2px dashed var(--accent);outline-offset:3px;border-radius:12px}'
  );

  var state = null;

  function containers() {
    /* every grid that can hold links, in DOM order */
    return LB3.$$('#content .lb-grid, #content .lb-table-wrap tbody');
  }

  function cardsIn(container) {
    return LB3.$$('.card[data-id], tr[data-id]', container);
  }

  function startDrag(e, kind, node) {
    if (e.button && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    var rect = node.getBoundingClientRect();
    state = {
      kind: kind, node: node,
      offsetX: e.clientX - rect.left, offsetY: e.clientY - rect.top,
      id: node.dataset.id || node.dataset.group,
      container: kind === 'link' ? node.closest('.lb-grid, tbody') : null
    };
    node.classList.add(kind === 'link' ? 'lb3-dragging' : 'lb3-gdrag');
    document.body.style.userSelect = 'none';
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }

  function onMove(e) {
    if (!state) return;
    e.preventDefault();
    if (state.kind === 'link') {
      var el = document.elementFromPoint(e.clientX, e.clientY);
      if (!el) return;
      var target = el.closest('.card[data-id], tr[data-id]');
      if (target && target !== state.node && !target.classList.contains('lb3-dragging')) {
        var r = target.getBoundingClientRect();
        var after = (e.clientY - r.top) > r.height / 2 || (Math.abs(e.clientY - (r.top + r.height / 2)) < r.height / 4 && (e.clientX - r.left) > r.width / 2);
        target.parentNode.insertBefore(state.node, after ? target.nextSibling : target);
      }
      var zone = el.closest('.lb-grid, tbody');
      LB3.$$('.lb3-dropzone').forEach(function (z) { if (z !== zone) z.classList.remove('lb3-dropzone'); });
      if (zone && zone !== state.node.parentNode) zone.classList.add('lb3-dropzone');
      if (zone) state.dropZone = zone;
    } else {
      var el2 = document.elementFromPoint(e.clientX, e.clientY);
      var sec = el2 && el2.closest('.group[data-group]');
      if (sec && sec !== state.node) {
        var r2 = sec.getBoundingClientRect();
        var afterG = (e.clientY - r2.top) > r2.height / 2;
        sec.parentNode.insertBefore(state.node, afterG ? sec.nextSibling : sec);
      }
    }
  }

  async function onUp() {
    if (!state) return;
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    document.body.style.userSelect = '';
    var s = state;
    state = null;
    s.node.classList.remove('lb3-dragging', 'lb3-gdrag');
    LB3.$$('.lb3-dropzone').forEach(function (z) { z.classList.remove('lb3-dropzone'); });

    try {
      if (s.kind === 'link') {
        var container = s.node.closest('.lb-grid, tbody');
        var section = s.node.closest('.group[data-group]');
        var targetGroup = section ? section.dataset.group : null;
        var link = DB.byId('links', s.id);
        if (!link) return;
        var cur = DB.S.groupLinks.filter(function (x) { return x.link_id === s.id; })[0];
        var curGroup = cur ? cur.group_id : null;
        if (targetGroup !== curGroup) {
          await DB.setLinkGroup(s.id, targetGroup);
        }
        var ids = cardsIn(container).map(function (c) { return c.dataset.id; });
        /* keep links that are filtered out of this container at the end of their own order */
        var all = DB.linksOf(link.page_id).map(function (l) { return l.id; });
        var ordered = ids.concat(all.filter(function (id) { return ids.indexOf(id) < 0; }));
        await DB.reorderLinks(link.page_id, ordered);
        LB3.toast(LB3.t('اتحفظ الترتيب'));
      } else {
        var page = DB.currentPage();
        if (!page) return;
        var sections = LB3.$$('#content .group[data-group]');
        var order = sections.map(function (x, i) { return { id: x.dataset.group, position: i }; });
        for (var i = 0; i < order.length; i++) {
          await DB.update('groups', order[i].id, { position: order[i].position });
        }
        LB3.toast(LB3.t('اتحفظ ترتيب المجموعات'));
      }
    } catch (e) {
      LB3.toast(LB3.t('مش قادر أحفظ الترتيب') + ': ' + (e.message || e));
      UI.render();
    }
  }

  function paint() {
    if (DB.S.route !== 'page') return;
    LB3.$$('#content .card[data-id]').forEach(function (card) {
      var meta = card.querySelector('.card-meta');
      if (!meta || meta.querySelector('.lb3-handle')) return;
      var h = LB3.el('<button class="lb3-handle" title="' + LB3.esc(LB3.t('اسحب للترتيب')) + '">' + LB3.icon('dots', 'sm') + '</button>');
      h.addEventListener('pointerdown', function (e) { startDrag(e, 'link', card); });
      h.addEventListener('click', function (e) { e.stopPropagation(); e.preventDefault(); });
      meta.appendChild(h);
    });
    LB3.$$('#content .group[data-group] .group-head').forEach(function (head) {
      if (head.querySelector('.lb3-ghandle')) return;
      var sec = head.closest('.group[data-group]');
      var h = LB3.el('<button class="lb3-ghandle" title="' + LB3.esc(LB3.t('اسحب لترتيب المجموعات')) + '">' + LB3.icon('dots', 'sm') + '</button>');
      h.addEventListener('pointerdown', function (e) { startDrag(e, 'group', sec); });
      h.addEventListener('click', function (e) { e.stopPropagation(); e.preventDefault(); });
      head.insertBefore(h, head.firstChild);
    });
  }

  LB3.register('drag', {
    init: function () {
      LB3.hook(paint);
      LB3.addSection({
        id: 'sorting', label: 'الترتيب', icon: 'list',
        render: function (box) {
          box.innerHTML = '<div class="lb3-row"><div><b>' + LB3.esc(LB3.t('سحب للترتيب')) + '</b>' +
            '<p class="hint">' + LB3.esc(LB3.t('من مقبض السحب في الكارت (⋮) رتّب الروابط، ومن مقبض المجموعة رتّب المجموعات. بيشتغل باللمس والماوس، والترتيب بيتحفظ في الداتابيز.')) + '</p></div></div>' +
            '<div class="lb3-row"><div><b>' + LB3.esc(LB3.t('نقل لمجموعة')) + '</b>' +
            '<p class="hint">' + LB3.esc(LB3.t('اسحب الكارت لحد مجموعة تانية وهو هيتنقل لها.')) + '</p></div></div>';
        }
      });
    }
  });
})();
