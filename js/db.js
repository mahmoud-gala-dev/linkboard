/* Linkboard — data layer (Supabase + local state + realtime) */
(function () {
  const sb = window.supabase.createClient(CONFIG.url, CONFIG.key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });

  const S = {
    user: null,
    workspaces: [], pages: [], links: [], groups: [], groupLinks: [],
    tags: [], linkTags: [], widgets: [], shares: [], clicks: [],
    wsId: null, pageId: null,
    search: '', tag: null, route: 'page',
    ready: false
  };

  const listeners = [];
  function onChange(fn) { listeners.push(fn); }
  function notify(what) { listeners.forEach(function (f) { try { f(what); } catch (e) { console.error(e); } }); }

  const TABLES = ['workspaces', 'pages', 'links', 'groups', 'group_links', 'tags', 'link_tags', 'widgets', 'shares'];

  const KEY = { group_links: 'groupLinks', link_tags: 'linkTags' };
  function keyOf(t) { return KEY[t] || t; }
  function arr(name) { return S[keyOf(name)]; }
  function byId(name, id) { return (S[keyOf(name)] || []).find(function (r) { return r.id === id; }) || null; }

  function push(name, row) {
    const list = S[keyOf(name)];
    const i = list.findIndex(function (r) { return r.id === row.id; });
    if (i >= 0) list[i] = Object.assign({}, list[i], row); else list.push(row);
    sortTable(name);
  }
  function drop(name, id) {
    const k = keyOf(name);
    S[k] = S[k].filter(function (r) { return r.id !== id; });
  }
  function sortTable(name) {
    const k = keyOf(name);
    if (!S[k]) return;
    if (k === 'tags') S[k].sort(function (a, b) { return (a.name || '').localeCompare(b.name || ''); });
    else if (name === 'group_links' || name === 'link_tags') { /* keep */ }
    else if (k !== 'linkTags') S[k].sort(function (a, b) { return (a.position || 0) - (b.position || 0); });
  }

  /* ---------- auth ---------- */
  async function init() {
    const res = await sb.auth.getSession();
    S.user = res.data.session ? res.data.session.user : null;
    if (S.user) await load();
    return S.user;
  }

  async function signIn(email, password) {
    const r = await sb.auth.signInWithPassword({ email: email, password: password });
    if (r.error) throw r.error;
    S.user = r.data.user;
    await load();
    return S.user;
  }

  async function signUp(email, password) {
    const r = await sb.auth.signUp({ email: email, password: password });
    if (r.error) throw r.error;
    if (r.data.session) {
      S.user = r.data.session.user;
      await load();
      return { user: S.user, needsConfirm: false };
    }
    return { user: r.data.user, needsConfirm: true };
  }

  async function signOut() {
    await sb.auth.signOut();
    S.user = null; S.ready = false;
    TABLES.forEach(function (t) { S[t] = []; });
    S.wsId = null; S.pageId = null;
  }

  /* ---------- load ---------- */
  async function load() {
    const q = [
      sb.from('workspaces').select('*').order('position'),
      sb.from('pages').select('*').order('position'),
      sb.from('links').select('*').order('position'),
      sb.from('groups').select('*').order('position'),
      sb.from('group_links').select('*').order('position'),
      sb.from('tags').select('*'),
      sb.from('link_tags').select('*'),
      sb.from('widgets').select('*').order('position'),
      sb.from('shares').select('*'),
      sb.from('clicks').select('link_id,clicked_at').order('clicked_at', { ascending: false }).limit(1000)
    ];
    const res = await Promise.all(q);
    for (const r of res) if (r.error) throw r.error;
    S.workspaces = res[0].data || [];
    S.pages = res[1].data || [];
    S.links = res[2].data || [];
    S.groups = res[3].data || [];
    S.groupLinks = res[4].data || [];
    S.tags = res[5].data || [];
    S.linkTags = res[6].data || [];
    S.widgets = res[7].data || [];
    S.shares = res[8].data || [];
    S.clicks = (res[9] && res[9].data) || [];
    TABLES.forEach(sortTable);
    await bootstrap();
    if (!S.wsId || !byId('workspaces', S.wsId)) S.wsId = S.workspaces[0] ? S.workspaces[0].id : null;
    const pages = pagesOf(S.wsId);
    if (!S.pageId || !byId('pages', S.pageId)) S.pageId = pages[0] ? pages[0].id : null;
    S.ready = true;
    return S;
  }

  async function bootstrap() {
    if (S.workspaces.length) return;
    const w = await insert('workspaces', { name: 'مساحتي', icon: '🗂️', position: 0 });
    S.wsId = w.id;
    const p = await insert('pages', { workspace_id: w.id, title: 'الرئيسية', icon: '🏠', position: 0, view_mode: 'grid' });
    S.pageId = p.id;
  }

  function pagesOf(wsId) { return S.pages.filter(function (p) { return p.workspace_id === wsId; }); }
  function groupsOf(pageId) { return S.groups.filter(function (g) { return g.page_id === pageId; }); }
  function linksOf(pageId, includeDeleted) {
    return S.links.filter(function (l) { return l.page_id === pageId && (includeDeleted || !l.is_deleted); });
  }
  function deletedLinks() { return S.links.filter(function (l) { return l.is_deleted; }); }
  function groupLinkIds(groupId) {
    return S.groupLinks.filter(function (x) { return x.group_id === groupId; }).map(function (x) { return x.link_id; });
  }
  function tagsOfLink(linkId) {
    const ids = S.linkTags.filter(function (x) { return x.link_id === linkId; }).map(function (x) { return x.tag_id; });
    return S.tags.filter(function (t) { return ids.indexOf(t.id) >= 0; });
  }
  function currentPage() { return byId('pages', S.pageId); }

  /* ---------- generic crud ---------- */
  let demoSeq = 0;
  function demoId(prefix) { demoSeq++; return 'demo-' + prefix + '-' + demoSeq; }

  async function insert(table, row) {
    if (!row.user_id && table !== 'group_links' && table !== 'link_tags') row.user_id = S.user.id;
    if (S.demo) {
      const local = Object.assign({}, row, { id: demoId(table), created_at: now() });
      push(table, local); notify(table); return local;
    }
    const r = await sb.from(table).insert(row).select().single();
    if (r.error) throw r.error;
    push(table, r.data);
    notify(table);
    return r.data;
  }
  async function update(table, id, changes) {
    if (S.demo) {
      const local = Object.assign({}, byId(table, id) || {}, changes, { id: id });
      push(table, local); notify(table); return local;
    }
    const r = await sb.from(table).update(changes).eq('id', id).select().single();
    if (r.error) throw r.error;
    push(table, r.data);
    notify(table);
    return r.data;
  }
  async function remove(table, id) {
    if (!S.demo) {
      const r = await sb.from(table).delete().eq('id', id);
      if (r.error) throw r.error;
    }
    drop(table, id);
    if (table === 'links') {
      S.groupLinks = S.groupLinks.filter(function (x) { return x.link_id !== id; });
      S.linkTags = S.linkTags.filter(function (x) { return x.link_id !== id; });
    }
    if (table === 'groups') S.groupLinks = S.groupLinks.filter(function (x) { return x.group_id !== id; });
    if (table === 'pages') {
      S.links = S.links.filter(function (l) { return l.page_id !== id; });
      S.groups = S.groups.filter(function (g) { return g.page_id !== id; });
      S.widgets = S.widgets.filter(function (w) { return w.page_id !== id; });
    }
    notify(table);
    return true;
  }

  /* ---------- domain helpers ---------- */
  const now = function () { return new Date().toISOString(); };

  async function addLink(pageId, data) {
    const pos = linksOf(pageId).length;
    return insert('links', Object.assign({
      page_id: pageId, title: data.title || data.url, url: data.url,
      description: data.description || null, icon: data.icon || null,
      color: data.color || null, position: pos
    }, data));
  }
  async function trashLink(id) { return update('links', id, { is_deleted: true, deleted_at: now() }); }
  async function restoreLink(id) { return update('links', id, { is_deleted: false, deleted_at: null }); }

  async function addGroup(pageId, data) {
    const pos = groupsOf(pageId).length;
    return insert('groups', Object.assign({ page_id: pageId, name: data.name || 'مجموعة', position: pos }, data));
  }
  async function setLinkGroup(linkId, groupId) {
    const existing = S.groupLinks.filter(function (x) { return x.link_id === linkId; });
    for (const e of existing) await remove('group_links', e.id);
    if (groupId) await insert('group_links', { group_id: groupId, link_id: linkId, position: 0 });
  }

  async function ensureTag(name) {
    const clean = String(name || '').trim();
    if (!clean) return null;
    const found = S.tags.find(function (t) { return t.name.toLowerCase() === clean.toLowerCase(); });
    if (found) return found;
    return insert('tags', { name: clean, color: '#0ea5e9' });
  }
  async function addLinkTag(linkId, tagName) {
    const tag = await ensureTag(tagName);
    if (!tag) return null;
    if (S.linkTags.some(function (x) { return x.link_id === linkId && x.tag_id === tag.id; })) return tag;
    if (S.demo) {
      S.linkTags.push({ link_id: linkId, tag_id: tag.id });
      notify('link_tags');
      return tag;
    }
    const r = await sb.from('link_tags').insert({ link_id: linkId, tag_id: tag.id });
    if (r.error) throw r.error;
    S.linkTags.push({ link_id: linkId, tag_id: tag.id });
    notify('link_tags');
    return tag;
  }
  async function removeLinkTag(linkId, tagId) {
    if (!S.demo) {
      const r = await sb.from('link_tags').delete().eq('link_id', linkId).eq('tag_id', tagId);
      if (r.error) throw r.error;
    }
    S.linkTags = S.linkTags.filter(function (x) { return !(x.link_id === linkId && x.tag_id === tagId); });
    notify('link_tags');
  }

  async function recordClick(linkId) {
    if (!S.demo) { try { await sb.rpc('record_click', { p_link_id: linkId }); } catch (e) { /* ignore */ } }
    const l = byId('links', linkId);
    if (l) { l.click_count = (l.click_count || 0) + 1; l.last_clicked_at = now(); }
  }

  async function setCheck(linkId, status) {
    return update('links', linkId, { check_status: status, checked_at: now() });
  }

  /* reorder a page's links to the given id order */
  async function reorderLinks(pageId, orderedIds) {
    const rows = orderedIds.map(function (id, i) { return { id: id, position: i }; });
    rows.forEach(function (r) {
      const l = byId('links', r.id);
      if (l) l.position = r.position;
    });
    sortTable('links');
    if (S.demo) { notify('links'); return true; }
    const results = await Promise.all(rows.map(function (r) {
      return sb.from('links').update({ position: r.position }).eq('id', r.id);
    }));
    for (const r of results) if (r.error) throw r.error;
    notify('links');
    return true;
  }

  async function createShare(pageId, mode, allowCopy, passHash) {
    const existing = S.shares.find(function (s) { return s.page_id === pageId; });
    if (existing) {
      const patch = { mode: mode, allow_copy: !!allowCopy };
      if (passHash !== undefined) patch.pass_hash = passHash;
      return update('shares', existing.id, patch);
    }
    return insert('shares', { page_id: pageId, mode: mode, allow_copy: !!allowCopy, pass_hash: passHash || null });
  }
  async function revokeShare(pageId) {
    const existing = S.shares.find(function (s) { return s.page_id === pageId; });
    if (existing) await remove('shares', existing.id);
  }

  async function getSharedPage(token, passHash) {
    const r = await sb.rpc('get_shared_page', { p_token: token, p_pass: passHash || null });
    if (r.error) throw r.error;
    return r.data;
  }
  async function importSharedPage(token) {
    const r = await sb.rpc('import_shared_page', { p_token: token });
    if (r.error) throw r.error;
    await load();
    return r.data;
  }

  /* ---------- realtime ---------- */
  let channel = null;
  function startRealtime() {
    if (channel) return;
    channel = sb.channel('lb-' + S.user.id);
    TABLES.forEach(function (t) {
      const opts = { event: '*', schema: 'public', table: t };
      if (t !== 'group_links' && t !== 'link_tags') opts.filter = 'user_id=eq.' + S.user.id;
      channel.on('postgres_changes', opts, function (payload) {
        const row = payload.new && Object.keys(payload.new).length ? payload.new : null;
        const old = payload.old || {};
        if (payload.eventType === 'DELETE') {
          if (old && old.id) drop(t, old.id);
        } else if (row) {
          push(t, row);
        }
        notify('realtime:' + t);
      });
    });
    channel.subscribe();
  }
  function stopRealtime() { if (channel) { sb.removeChannel(channel); channel = null; } }

  /* ---------- demo mode: full app, no backend ---------- */
  function initDemo(seed) {
    S.user = { id: 'demo-user', email: 'demo@linkboard.app' };
    TABLES.forEach(function (t) { S[t] = []; });
    seed(S);
    TABLES.forEach(sortTable);
    S.wsId = S.workspaces[0] ? S.workspaces[0].id : null;
    S.pageId = S.pages[0] ? S.pages[0].id : null;
    S.demo = true;
    S.ready = true;
    return S.user;
  }

  window.DB = {
    sb: sb, S: S, onChange: onChange, notify: notify, initDemo: initDemo,
    init: init, signIn: signIn, signUp: signUp, signOut: signOut, load: load,
    pagesOf: pagesOf, groupsOf: groupsOf, linksOf: linksOf, deletedLinks: deletedLinks,
    groupLinkIds: groupLinkIds, tagsOfLink: tagsOfLink, currentPage: currentPage, byId: byId,
    insert: insert, update: update, remove: remove,
    addLink: addLink, trashLink: trashLink, restoreLink: restoreLink,
    addGroup: addGroup, setLinkGroup: setLinkGroup,
    ensureTag: ensureTag, addLinkTag: addLinkTag, removeLinkTag: removeLinkTag,
    recordClick: recordClick, setCheck: setCheck, reorderLinks: reorderLinks,
    createShare: createShare, revokeShare: revokeShare,
    getSharedPage: getSharedPage, importSharedPage: importSharedPage,
    startRealtime: startRealtime, stopRealtime: stopRealtime
  };
})();
