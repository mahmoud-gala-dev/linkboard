-- ================= linkboard schema =================
create extension if not exists pgcrypto;

-- ---------- profiles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  prefs jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists profiles_self on public.profiles;
create policy profiles_self on public.profiles for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, display_name)
  values (new.id, new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name',
             split_part(coalesce(new.email,''), '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- workspaces ----------
create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  icon text default '🗂️',
  color text default '#2563eb',
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists workspaces_user_idx on public.workspaces(user_id, position);
alter table public.workspaces enable row level security;
drop policy if exists workspaces_owner on public.workspaces;
create policy workspaces_owner on public.workspaces for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- pages ----------
create table if not exists public.pages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  title text not null,
  icon text default '📄',
  position int not null default 0,
  view_mode text not null default 'grid' check (view_mode in ('grid','list','table','icons')),
  card_scale real not null default 1,
  font_scale real not null default 1,
  background jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists pages_user_idx on public.pages(user_id, workspace_id, position);
alter table public.pages enable row level security;
drop policy if exists pages_owner on public.pages;
create policy pages_owner on public.pages for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- links ----------
create table if not exists public.links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  page_id uuid not null references public.pages(id) on delete cascade,
  title text not null,
  url text not null,
  description text,
  icon text,
  color text,
  position int not null default 0,
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  click_count int not null default 0,
  last_clicked_at timestamptz,
  check_status text default 'unknown' check (check_status in ('unknown','ok','broken','slow')),
  checked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists links_user_idx on public.links(user_id, page_id, position);
create index if not exists links_url_idx on public.links(user_id, url);
alter table public.links enable row level security;
drop policy if exists links_owner on public.links;
create policy links_owner on public.links for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- groups ----------
create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  page_id uuid not null references public.pages(id) on delete cascade,
  name text not null,
  icon text default '📁',
  color text default '#7c3aed',
  position int not null default 0,
  open_mode text not null default 'tabs' check (open_mode in ('tabs','window')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists groups_user_idx on public.groups(user_id, page_id, position);
alter table public.groups enable row level security;
drop policy if exists groups_owner on public.groups;
create policy groups_owner on public.groups for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- group_links ----------
create table if not exists public.group_links (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  link_id uuid not null references public.links(id) on delete cascade,
  position int not null default 0,
  unique (group_id, link_id)
);
alter table public.group_links enable row level security;
drop policy if exists group_links_owner on public.group_links;
create policy group_links_owner on public.group_links for all to authenticated
  using (exists (select 1 from public.groups g where g.id = group_id and g.user_id = auth.uid()))
  with check (exists (select 1 from public.groups g where g.id = group_id and g.user_id = auth.uid()));

-- ---------- tags ----------
create table if not exists public.tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  color text default '#0ea5e9',
  created_at timestamptz not null default now(),
  unique (user_id, name)
);
alter table public.tags enable row level security;
drop policy if exists tags_owner on public.tags;
create policy tags_owner on public.tags for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists public.link_tags (
  link_id uuid not null references public.links(id) on delete cascade,
  tag_id uuid not null references public.tags(id) on delete cascade,
  primary key (link_id, tag_id)
);
alter table public.link_tags enable row level security;
drop policy if exists link_tags_owner on public.link_tags;
create policy link_tags_owner on public.link_tags for all to authenticated
  using (exists (select 1 from public.links l where l.id = link_id and l.user_id = auth.uid()))
  with check (exists (select 1 from public.links l where l.id = link_id and l.user_id = auth.uid()));

-- ---------- widgets ----------
create table if not exists public.widgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  page_id uuid not null references public.pages(id) on delete cascade,
  type text not null check (type in ('clock','weather','notes','tasks','rss')),
  config jsonb not null default '{}'::jsonb,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.widgets enable row level security;
drop policy if exists widgets_owner on public.widgets;
create policy widgets_owner on public.widgets for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- clicks ----------
create table if not exists public.clicks (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  link_id uuid not null references public.links(id) on delete cascade,
  source text default 'app',
  clicked_at timestamptz not null default now()
);
create index if not exists clicks_user_idx on public.clicks(user_id, clicked_at desc);
alter table public.clicks enable row level security;
drop policy if exists clicks_owner on public.clicks;
create policy clicks_owner on public.clicks for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- shares ----------
create table if not exists public.shares (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  page_id uuid not null references public.pages(id) on delete cascade,
  mode text not null default 'read' check (mode in ('read','public')),
  token text not null unique default encode(gen_random_bytes(12), 'hex'),
  allow_copy boolean not null default false,
  view_count int not null default 0,
  created_at timestamptz not null default now(),
  expires_at timestamptz
);
create index if not exists shares_page_idx on public.shares(page_id);
alter table public.shares enable row level security;
drop policy if exists shares_owner on public.shares;
create policy shares_owner on public.shares for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- shared read RPC ----------
create or replace function public.get_shared_page(p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.shares; res jsonb;
begin
  select * into s from public.shares where token = p_token limit 1;
  if s.id is null then return jsonb_build_object('error','not_found'); end if;
  if s.expires_at is not null and s.expires_at < now() then return jsonb_build_object('error','expired'); end if;
  update public.shares set view_count = view_count + 1 where id = s.id;
  select jsonb_build_object(
    'mode', s.mode,
    'allow_copy', s.allow_copy,
    'page', (select to_jsonb(p) - 'user_id' from public.pages p where p.id = s.page_id),
    'links', coalesce((select jsonb_agg(to_jsonb(l) - 'user_id' order by l.position)
                       from public.links l where l.page_id = s.page_id and not l.is_deleted), '[]'::jsonb),
    'groups', coalesce((select jsonb_agg(to_jsonb(g) - 'user_id' order by g.position)
                        from public.groups g where g.page_id = s.page_id), '[]'::jsonb),
    'group_links', coalesce((select jsonb_agg(to_jsonb(gl))
                        from public.group_links gl join public.groups g on g.id = gl.group_id
                        where g.page_id = s.page_id), '[]'::jsonb),
    'widgets', coalesce((select jsonb_agg(to_jsonb(w) - 'user_id' order by w.position)
                        from public.widgets w where w.page_id = s.page_id), '[]'::jsonb)
  ) into res;
  return res;
end $$;
grant execute on function public.get_shared_page(text) to anon, authenticated;

-- ---------- copy a public page into my account ----------
create or replace function public.import_shared_page(p_token text)
returns uuid language plpgsql security definer set search_path = public as $$
declare s public.shares; ws uuid; newpage uuid; src record; newlink uuid;
begin
  if auth.uid() is null then raise exception 'auth required'; end if;
  select * into s from public.shares where token = p_token limit 1;
  if s.id is null then raise exception 'share not found'; end if;
  if s.mode <> 'public' or not s.allow_copy then raise exception 'copy not allowed'; end if;
  select id into ws from public.workspaces where user_id = auth.uid() order by position limit 1;
  if ws is null then
    insert into public.workspaces(user_id, name, position) values (auth.uid(), 'مساحات مشتركة', 0) returning id into ws;
  end if;
  insert into public.pages(user_id, workspace_id, title, icon, position, view_mode, background)
  select auth.uid(), ws, coalesce(p.title,'صفحة مشتركة'), coalesce(p.icon,'📄'),
         coalesce((select max(position)+1 from public.pages where workspace_id = ws), 0),
         coalesce(p.view_mode,'grid'), coalesce(p.background,'{}'::jsonb)
  from public.pages p where p.id = s.page_id returning id into newpage;
  for src in select * from public.links where page_id = s.page_id and not is_deleted order by position loop
    insert into public.links(user_id, page_id, title, url, description, icon, color, position)
    values (auth.uid(), newpage, src.title, src.url, src.description, src.icon, src.color, src.position)
    returning id into newlink;
  end loop;
  return newpage;
end $$;
grant execute on function public.import_shared_page(text) to authenticated;

-- ---------- click counter ----------
create or replace function public.record_click(p_link_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  select user_id into uid from public.links where id = p_link_id;
  if uid is null then return; end if;
  insert into public.clicks(user_id, link_id) values (uid, p_link_id);
  update public.links set click_count = click_count + 1, last_clicked_at = now() where id = p_link_id;
end $$;
grant execute on function public.record_click(uuid) to anon, authenticated;

-- ---------- realtime ----------
do $$
declare t text;
begin
  foreach t in array array['workspaces','pages','links','groups','group_links','tags','link_tags','widgets','shares']
  loop
    if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
alter table public.links replica identity full;
alter table public.pages replica identity full;
alter table public.groups replica identity full;
alter table public.widgets replica identity full;
alter table public.workspaces replica identity full;

-- ================= v2 additions =================
-- per-page layout (columns / card shape)
alter table public.pages add column if not exists layout jsonb not null default '{}'::jsonb;

-- page password on shares (sha-256 hex of the visitor's password)
alter table public.shares add column if not exists pass_hash text;

-- extra widget kinds
alter table public.widgets drop constraint if exists widgets_type_check;
alter table public.widgets add constraint widgets_type_check check (type in (
  'clock','weather','notes','tasks','rss',
  'worldclock','countdown','pomodoro','habit','calculator','embed','search','gallery','currency'
));

-- shared read with optional password
create or replace function public.get_shared_page(p_token text, p_pass text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.shares; res jsonb;
begin
  select * into s from public.shares where token = p_token limit 1;
  if s.id is null then return jsonb_build_object('error','not_found'); end if;
  if s.expires_at is not null and s.expires_at < now() then return jsonb_build_object('error','expired'); end if;
  if s.pass_hash is not null and coalesce(p_pass,'') <> s.pass_hash then
    return jsonb_build_object('error','password_required');
  end if;
  update public.shares set view_count = view_count + 1 where id = s.id;
  select jsonb_build_object(
    'mode', s.mode,
    'allow_copy', s.allow_copy,
    'page', (select to_jsonb(p) - 'user_id' from public.pages p where p.id = s.page_id),
    'links', coalesce((select jsonb_agg(to_jsonb(l) - 'user_id' order by l.position)
                       from public.links l where l.page_id = s.page_id and not l.is_deleted), '[]'::jsonb),
    'groups', coalesce((select jsonb_agg(to_jsonb(g) - 'user_id' order by g.position)
                        from public.groups g where g.page_id = s.page_id), '[]'::jsonb),
    'group_links', coalesce((select jsonb_agg(to_jsonb(gl))
                        from public.group_links gl join public.groups g on g.id = gl.group_id
                        where g.page_id = s.page_id), '[]'::jsonb),
    'widgets', coalesce((select jsonb_agg(to_jsonb(w) - 'user_id' order by w.position)
                        from public.widgets w where w.page_id = s.page_id), '[]'::jsonb)
  ) into res;
  return res;
end $$;
grant execute on function public.get_shared_page(text, text) to anon, authenticated;

-- public pages directory
create or replace function public.list_public_pages(p_limit int default 60)
returns jsonb language plpgsql security definer set search_path = public as $$
declare res jsonb;
begin
  select coalesce(jsonb_agg(row_to_json(x)::jsonb), '[]'::jsonb) into res from (
    select s.token,
           coalesce(p.title,'صفحة') as title,
           coalesce((select count(*) from public.links l where l.page_id = s.page_id and not l.is_deleted),0) as link_count,
           coalesce(pr.display_name, split_part(coalesce(pr.email,''),'@',1)) as owner
    from public.shares s
    join public.pages p on p.id = s.page_id
    left join public.profiles pr on pr.id = s.user_id
    where s.mode = 'public'
      and s.pass_hash is null
      and (s.expires_at is null or s.expires_at > now())
    order by s.created_at desc
    limit greatest(1, least(p_limit, 200))
  ) x;
  return res;
end $$;
grant execute on function public.list_public_pages(int) to anon, authenticated;
