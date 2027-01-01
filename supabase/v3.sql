-- ================= Linkboard v3: documents, snapshots, teams, AI settings =================
create extension if not exists pgcrypto;

-- ---------- page members ----------
create table if not exists public.page_members (
  page_id uuid not null references public.pages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'viewer' check (role in ('viewer','editor','owner')),
  created_at timestamptz not null default now(),
  primary key (page_id, user_id)
);
create index if not exists page_members_user_idx on public.page_members(user_id);
alter table public.page_members enable row level security;
drop policy if exists page_members_read on public.page_members;
create policy page_members_read on public.page_members for select to authenticated
  using (user_id = auth.uid() or exists (select 1 from public.page_members m2 where m2.page_id = page_members.page_id and m2.user_id = auth.uid()));
drop policy if exists page_members_owner_write on public.page_members;
create policy page_members_owner_write on public.page_members for all to authenticated
  using (exists (select 1 from public.pages p where p.id = page_members.page_id and p.user_id = auth.uid()))
  with check (exists (select 1 from public.pages p where p.id = page_members.page_id and p.user_id = auth.uid()));

-- ---------- membership helpers (security definer: no RLS recursion) ----------
create or replace function public.page_role(p_page uuid)
returns text language sql security definer stable set search_path = public as $$
  select m.role from public.page_members m where m.page_id = p_page and m.user_id = auth.uid() limit 1;
$$;
grant execute on function public.page_role(uuid) to authenticated;

-- ---------- invites ----------
create table if not exists public.invites (
  token text primary key default encode(gen_random_bytes(12),'hex'),
  page_id uuid not null references public.pages(id) on delete cascade,
  role text not null default 'viewer' check (role in ('viewer','editor')),
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  uses int not null default 0,
  max_uses int not null default 0
);
create index if not exists invites_page_idx on public.invites(page_id);
alter table public.invites enable row level security;
drop policy if exists invites_owner on public.invites;
create policy invites_owner on public.invites for all to authenticated
  using (created_by = auth.uid() or exists (select 1 from public.pages p where p.id = invites.page_id and p.user_id = auth.uid()))
  with check (exists (select 1 from public.pages p where p.id = invites.page_id and p.user_id = auth.uid()));

-- ---------- member-aware RLS on existing tables ----------
-- pages: owner full; members read; editors may not change the page row itself
drop policy if exists pages_owner on public.pages;
drop policy if exists pages_read on public.pages;
create policy pages_read on public.pages for select to authenticated
  using (user_id = auth.uid() or public.page_role(id) is not null);
create policy pages_owner on public.pages for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- links
drop policy if exists links_owner on public.links;
drop policy if exists links_read on public.links;
create policy links_read on public.links for select to authenticated
  using (user_id = auth.uid() or public.page_role(page_id) is not null);
create policy links_owner on public.links for all to authenticated
  using (user_id = auth.uid() or public.page_role(page_id) in ('owner','editor'))
  with check (user_id = auth.uid() or public.page_role(page_id) in ('owner','editor'));

-- groups
drop policy if exists groups_owner on public.groups;
drop policy if exists groups_read on public.groups;
create policy groups_read on public.groups for select to authenticated
  using (user_id = auth.uid() or public.page_role(page_id) is not null);
create policy groups_owner on public.groups for all to authenticated
  using (user_id = auth.uid() or public.page_role(page_id) in ('owner','editor'))
  with check (user_id = auth.uid() or public.page_role(page_id) in ('owner','editor'));

-- group_links
drop policy if exists group_links_owner on public.group_links;
create policy group_links_owner on public.group_links for all to authenticated
  using (exists (select 1 from public.groups g where g.id = group_links.group_id
                 and (g.user_id = auth.uid() or public.page_role(g.page_id) in ('owner','editor'))))
  with check (exists (select 1 from public.groups g where g.id = group_links.group_id
                 and (g.user_id = auth.uid() or public.page_role(g.page_id) in ('owner','editor'))));

-- link_tags (members can read tags of shared links)
drop policy if exists link_tags_owner on public.link_tags;
create policy link_tags_owner on public.link_tags for all to authenticated
  using (exists (select 1 from public.links l where l.id = link_tags.link_id
                 and (l.user_id = auth.uid() or public.page_role(l.page_id) is not null)))
  with check (exists (select 1 from public.links l where l.id = link_tags.link_id
                 and (l.user_id = auth.uid() or public.page_role(l.page_id) in ('owner','editor'))));

-- widgets
drop policy if exists widgets_owner on public.widgets;
drop policy if exists widgets_read on public.widgets;
create policy widgets_read on public.widgets for select to authenticated
  using (user_id = auth.uid() or public.page_role(page_id) is not null);
create policy widgets_owner on public.widgets for all to authenticated
  using (user_id = auth.uid() or public.page_role(page_id) in ('owner','editor'))
  with check (user_id = auth.uid() or public.page_role(page_id) in ('owner','editor'));

-- tags: a member needs to see tags of shared links (read only, own writes)
drop policy if exists tags_owner on public.tags;
drop policy if exists tags_read on public.tags;
create policy tags_read on public.tags for select to authenticated
  using (user_id = auth.uid() or exists (select 1 from public.link_tags lt join public.links l on l.id = lt.link_id
          where lt.tag_id = tags.id and public.page_role(l.page_id) is not null));
create policy tags_owner on public.tags for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- documents (attachments) ----------
create table if not exists public.attachments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  link_id uuid references public.links(id) on delete cascade,
  page_id uuid references public.pages(id) on delete cascade,
  name text not null,
  mime text,
  size bigint not null default 0,
  path text not null unique,
  created_at timestamptz not null default now()
);
create index if not exists attachments_link_idx on public.attachments(link_id);
create index if not exists attachments_page_idx on public.attachments(page_id);
alter table public.attachments enable row level security;
drop policy if exists attachments_read on public.attachments;
create policy attachments_read on public.attachments for select to authenticated
  using (user_id = auth.uid()
         or (link_id is not null and public.page_role((select l.page_id from public.links l where l.id = link_id)) is not null)
         or (page_id is not null and public.page_role(page_id) is not null));
drop policy if exists attachments_write on public.attachments;
create policy attachments_write on public.attachments for all to authenticated
  using (user_id = auth.uid()
         or (link_id is not null and public.page_role((select l.page_id from public.links l where l.id = link_id)) in ('owner','editor'))
         or (page_id is not null and public.page_role(page_id) in ('owner','editor')))
  with check (user_id = auth.uid()
         or (link_id is not null and public.page_role((select l.page_id from public.links l where l.id = link_id)) in ('owner','editor'))
         or (page_id is not null and public.page_role(page_id) in ('owner','editor')));

-- private storage bucket (10 MB per file)
insert into storage.buckets (id, name, public, file_size_limit)
values ('documents','documents', false, 10485760)
on conflict (id) do update set public = false, file_size_limit = 10485760;

drop policy if exists lb_docs_read on storage.objects;
create policy lb_docs_read on storage.objects for select to authenticated
  using (bucket_id = 'documents' and (
    (storage.foldername(name))[1] = auth.uid()::text
    or exists (select 1 from public.attachments a
               where a.path = storage.objects.name
                 and ((a.link_id is not null and public.page_role((select l.page_id from public.links l where l.id = a.link_id)) is not null)
                      or (a.page_id is not null and public.page_role(a.page_id) is not null)))
  ));
drop policy if exists lb_docs_insert on storage.objects;
create policy lb_docs_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists lb_docs_update on storage.objects;
create policy lb_docs_update on storage.objects for update to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists lb_docs_delete on storage.objects;
create policy lb_docs_delete on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- link snapshots (last known version) ----------
create table if not exists public.link_snapshots (
  link_id uuid primary key references public.links(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text, description text, image text, site_name text,
  ok boolean not null default true,
  error text,
  fetched_at timestamptz not null default now()
);
alter table public.link_snapshots enable row level security;
drop policy if exists snapshots_read on public.link_snapshots;
create policy snapshots_read on public.link_snapshots for select to authenticated
  using (user_id = auth.uid() or public.page_role((select l.page_id from public.links l where l.id = link_id)) is not null);
drop policy if exists snapshots_write on public.link_snapshots;
create policy snapshots_write on public.link_snapshots for all to authenticated
  using (user_id = auth.uid() or public.page_role((select l.page_id from public.links l where l.id = link_id)) in ('owner','editor'))
  with check (user_id = auth.uid() or public.page_role((select l.page_id from public.links l where l.id = link_id)) in ('owner','editor'));

-- ---------- per-user settings (AI key, language) ----------
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  ai_provider text,
  ai_key text,
  lang text not null default 'ar',
  extra jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.user_settings enable row level security;
drop policy if exists user_settings_self on public.user_settings;
create policy user_settings_self on public.user_settings for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- RPCs ----------
create or replace function public.accept_invite(p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare inv public.invites; p public.pages;
begin
  if auth.uid() is null then raise exception 'auth required'; end if;
  select * into inv from public.invites where token = p_token limit 1;
  if inv.token is null then return jsonb_build_object('error','not_found'); end if;
  if inv.expires_at is not null and inv.expires_at < now() then return jsonb_build_object('error','expired'); end if;
  if inv.max_uses > 0 and inv.uses >= inv.max_uses then return jsonb_build_object('error','used_up'); end if;
  select * into p from public.pages where id = inv.page_id;
  if p.id is null then return jsonb_build_object('error','not_found'); end if;
  if p.user_id = auth.uid() then return jsonb_build_object('page_id', p.id, 'role', 'owner', 'title', p.title); end if;
  insert into public.page_members(page_id, user_id, role) values (inv.page_id, auth.uid(), inv.role)
    on conflict (page_id, user_id) do update set role = excluded.role;
  update public.invites set uses = uses + 1 where token = inv.token;
  return jsonb_build_object('page_id', p.id, 'role', inv.role, 'title', p.title);
end $$;
grant execute on function public.accept_invite(text) to authenticated;

create or replace function public.my_shared_pages()
returns jsonb language sql security definer stable set search_path = public as $$
  select coalesce(jsonb_agg(x), '[]'::jsonb) from (
    select p.id, p.title, p.icon, p.workspace_id, m.role,
           coalesce(pr.display_name, split_part(coalesce(pr.email,''),'@',1)) as owner_name,
           pr.email as owner_email,
           (select count(*) from public.links l where l.page_id = p.id and not l.is_deleted) as link_count
    from public.page_members m
    join public.pages p on p.id = m.page_id
    left join public.profiles pr on pr.id = p.user_id
    where m.user_id = auth.uid()
    order by m.created_at desc
  ) x;
$$;
grant execute on function public.my_shared_pages() to authenticated;

create or replace function public.page_members_list(p_page uuid)
returns jsonb language sql security definer stable set search_path = public as $$
  select coalesce(jsonb_agg(x), '[]'::jsonb) from (
    select m.user_id, m.role,
           coalesce(pr.display_name, split_part(coalesce(pr.email,''),'@',1)) as name,
           pr.email
    from public.page_members m
    left join public.profiles pr on pr.id = m.user_id
    where m.page_id = p_page and (exists (select 1 from public.pages p where p.id = p_page and p.user_id = auth.uid()) or m.user_id = auth.uid())
    order by m.created_at
  ) x;
$$;
grant execute on function public.page_members_list(uuid) to authenticated;

create or replace function public.set_member_role(p_page uuid, p_user uuid, p_role text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.pages p where p.id = p_page and p.user_id = auth.uid()) then raise exception 'not owner'; end if;
  if p_role not in ('viewer','editor') then raise exception 'bad role'; end if;
  update public.page_members set role = p_role where page_id = p_page and user_id = p_user;
  return true;
end $$;
grant execute on function public.set_member_role(uuid, uuid, text) to authenticated;

create or replace function public.remove_member(p_page uuid, p_user uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.pages p where p.id = p_page and p.user_id = auth.uid()) and p_user <> auth.uid() then
    raise exception 'not allowed';
  end if;
  delete from public.page_members where page_id = p_page and user_id = p_user;
  return true;
end $$;
grant execute on function public.remove_member(uuid, uuid) to authenticated;

-- realtime for new tables
do $$
declare t text;
begin
  foreach t in array array['attachments','page_members','link_snapshots','user_settings']
  loop
    if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
