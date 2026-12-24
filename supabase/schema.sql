-- SmartVhod: storage for the shared data.
-- Paste the whole file in the Supabase SQL Editor and press Run. Running it again is safe and keeps the data.
--
-- Browsers cannot read or change these tables. Only the "api" Edge Function can. It checks who is asking,
-- runs the rules from src/lib/operations.ts and returns only what that person may see.

create table if not exists public.records (
  seq  bigint generated always as identity,
  kind text  not null,
  id   text  not null,
  data jsonb not null,
  primary key (kind, id)
);

-- Uploaded files are kept apart, so they are read only when someone downloads them
create table if not exists public.files (
  document_id text primary key,
  content     text not null
);

-- Goes up by one with every change. Open pages watch it to know when to refresh.
create table if not exists public.data_version (
  id      boolean primary key default true check (id),
  version bigint  not null default 0
);
insert into public.data_version default values on conflict do nothing;

alter table public.records      enable row level security;
alter table public.files        enable row level security;
alter table public.data_version enable row level security;

revoke all on public.records, public.files, public.data_version from anon, authenticated;
grant select, insert, update, delete on public.records, public.files, public.data_version to service_role;

-- The version is only a counter, so signed-in people may read it
grant select on public.data_version to authenticated;
drop policy if exists "signed-in users read the version" on public.data_version;
create policy "signed-in users read the version" on public.data_version for select to authenticated using (true);

create or replace function public.load_state() returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'version', (select version from public.data_version),
    'rows', coalesce(
      (select jsonb_object_agg(kind, rows)
         from (select kind, jsonb_agg(data order by seq) as rows from public.records group by kind) grouped),
      '{}'::jsonb)
  )
$$;

-- Saves one operation completely or not at all. Returns false when someone else saved first;
-- the caller then reads the new data and runs the operation again, so no change is overwritten.
create or replace function public.commit_changes(expected bigint, upserts jsonb, removals jsonb, new_files jsonb)
returns boolean language plpgsql set search_path = '' as $$
begin
  update public.data_version set version = version + 1 where version = expected;
  if not found then
    return false;
  end if;

  delete from public.records r
    using jsonb_to_recordset(removals) as x(kind text, id text)
    where r.kind = x.kind and r.id = x.id;

  insert into public.records (kind, id, data)
    select x.kind, x.data ->> 'id', x.data
      from jsonb_array_elements(upserts) with ordinality as e(value, position),
           jsonb_to_record(e.value) as x(kind text, data jsonb)
      order by e.position
    on conflict (kind, id) do update set data = excluded.data;

  insert into public.files (document_id, content)
    select x.id, x.content from jsonb_to_recordset(new_files) as x(id text, content text)
    on conflict (document_id) do update set content = excluded.content;

  delete from public.files f
    where not exists (select 1 from public.records r where r.kind = 'documents' and r.id = f.document_id);

  return true;
end
$$;

revoke execute on function public.load_state() from public, anon, authenticated;
revoke execute on function public.commit_changes(bigint, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.load_state() to service_role;
grant execute on function public.commit_changes(bigint, jsonb, jsonb, jsonb) to service_role;
