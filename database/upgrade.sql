-- Adds per-record payments, profile photos and realtime for payments to an existing schema.
-- Runs as one transaction, only adds objects, and is safe to run more than once.
-- app.backfill suppresses the audit trigger while existing paid records are backfilled.
begin;

create table if not exists public.record_payments (
  id          bigserial primary key,
  record_id   uuid not null references public.payments(id) on delete cascade,
  paid_on     date not null,
  amount      numeric(14,2) not null check (amount > 0),
  created_by  uuid default auth.uid() references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists record_payments_record_idx on public.record_payments(record_id);
create index if not exists record_payments_paid_on_idx on public.record_payments(paid_on);

alter table public.record_payments enable row level security;

drop policy if exists "record_payments_select" on public.record_payments;
create policy "record_payments_select" on public.record_payments
  for select to authenticated using (true);
drop policy if exists "record_payments_insert" on public.record_payments;
create policy "record_payments_insert" on public.record_payments
  for insert to authenticated with check (not (select public.is_viewer()));
drop policy if exists "record_payments_update" on public.record_payments;
create policy "record_payments_update" on public.record_payments
  for update to authenticated using (not (select public.is_viewer())) with check (not (select public.is_viewer()));
drop policy if exists "record_payments_delete" on public.record_payments;
create policy "record_payments_delete" on public.record_payments
  for delete to authenticated using (not (select public.is_viewer()));

grant select, insert, update, delete on public.record_payments to authenticated;
grant usage, select on sequence public.record_payments_id_seq to authenticated;
grant all on public.record_payments to service_role;
grant all on sequence public.record_payments_id_seq to service_role;

create or replace function public.log_record_payment()
returns trigger language plpgsql security definer set search_path = public as $$
declare em text; o text; n text; rid uuid;
begin
  if current_setting('app.backfill', true) = 'on' then
    return null;
  end if;
  select email into em from auth.users where id = auth.uid();
  if tg_op = 'INSERT' then
    rid := new.record_id; n := new.paid_on::text || ' · ' || new.amount::text;
  elsif tg_op = 'DELETE' then
    rid := old.record_id; o := old.paid_on::text || ' · ' || old.amount::text;
  else
    rid := new.record_id;
    o := old.paid_on::text || ' · ' || old.amount::text;
    n := new.paid_on::text || ' · ' || new.amount::text;
    if o = n then
      return null;
    end if;
  end if;
  insert into public.audit_log(payment_id, action, field, old_value, new_value, actor_email)
  values (rid, 'update', 'دفعة', o, n, em);
  return null;
end;
$$;

drop trigger if exists trg_log_record_payment on public.record_payments;
create trigger trg_log_record_payment
  after insert or update or delete on public.record_payments
  for each row execute function public.log_record_payment();

create table if not exists maint.record_payments (
  id          bigserial primary key,
  record_id   uuid not null references maint.maintenance(id) on delete cascade,
  paid_on     date not null,
  amount      numeric(14,2) not null check (amount > 0),
  created_by  uuid default auth.uid() references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists record_payments_record_idx on maint.record_payments(record_id);
create index if not exists record_payments_paid_on_idx on maint.record_payments(paid_on);

alter table maint.record_payments enable row level security;

drop policy if exists "record_payments_select" on maint.record_payments;
create policy "record_payments_select" on maint.record_payments
  for select to authenticated using (true);
drop policy if exists "record_payments_insert" on maint.record_payments;
create policy "record_payments_insert" on maint.record_payments
  for insert to authenticated with check (not (select public.is_viewer()));
drop policy if exists "record_payments_update" on maint.record_payments;
create policy "record_payments_update" on maint.record_payments
  for update to authenticated using (not (select public.is_viewer())) with check (not (select public.is_viewer()));
drop policy if exists "record_payments_delete" on maint.record_payments;
create policy "record_payments_delete" on maint.record_payments
  for delete to authenticated using (not (select public.is_viewer()));

grant select, insert, update, delete on maint.record_payments to authenticated;
grant usage, select on sequence maint.record_payments_id_seq to authenticated;
grant all on maint.record_payments to service_role;
grant all on sequence maint.record_payments_id_seq to service_role;

create or replace function maint.log_record_payment()
returns trigger language plpgsql security definer set search_path = maint, public as $$
declare em text; o text; n text; rid uuid;
begin
  if current_setting('app.backfill', true) = 'on' then
    return null;
  end if;
  select email into em from auth.users where id = auth.uid();
  if tg_op = 'INSERT' then
    rid := new.record_id; n := new.paid_on::text || ' · ' || new.amount::text;
  elsif tg_op = 'DELETE' then
    rid := old.record_id; o := old.paid_on::text || ' · ' || old.amount::text;
  else
    rid := new.record_id;
    o := old.paid_on::text || ' · ' || old.amount::text;
    n := new.paid_on::text || ' · ' || new.amount::text;
    if o = n then
      return null;
    end if;
  end if;
  insert into maint.audit_log(record_id, action, field, old_value, new_value, actor_email)
  values (rid, 'update', 'دفعة', o, n, em);
  return null;
end;
$$;

drop trigger if exists trg_log_record_payment on maint.record_payments;
create trigger trg_log_record_payment
  after insert or update or delete on maint.record_payments
  for each row execute function maint.log_record_payment();

alter table public.profiles add column if not exists avatar_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists "avatars_read" on storage.objects;
create policy "avatars_read" on storage.objects
  for select to authenticated using (bucket_id = 'avatars');
drop policy if exists "avatars_insert_own" on storage.objects;
create policy "avatars_insert_own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "avatars_update_own" on storage.objects;
create policy "avatars_update_own" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "avatars_delete_own" on storage.objects;
create policy "avatars_delete_own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create or replace function public.set_my_avatar(p_path text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  if p_path is not null and p_path not like auth.uid()::text || '/%' then
    raise exception 'the photo must be in your own folder';
  end if;
  update public.profiles set avatar_path = p_path where id = auth.uid();
end;
$$;

revoke all on function public.set_my_avatar(text) from public;
grant execute on function public.set_my_avatar(text) to authenticated, service_role;

alter table public.record_payments replica identity full;
alter table maint.record_payments replica identity full;

do $$
declare r record;
begin
  for r in
    select * from (values
      ('public','record_payments'), ('maint','record_payments')
    ) as t(s, n)
  loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = r.s and tablename = r.n
    ) then
      execute format('alter publication supabase_realtime add table %I.%I', r.s, r.n);
    end if;
  end loop;
end $$;

select set_config('app.backfill', 'on', true);

insert into public.record_payments (record_id, paid_on, amount, created_by)
select p.id, p.pay_date, round(p.amount, 2) - coalesce(s.paid, 0), p.created_by
from public.payments p
left join (
  select record_id, sum(amount) as paid from public.record_payments group by record_id
) s on s.record_id = p.id
where p.pay_status = 'تم السداد'
  and round(p.amount, 2) - coalesce(s.paid, 0) > 0;

insert into maint.record_payments (record_id, paid_on, amount, created_by)
select m.id, coalesce(m.work_date, m.created_at::date), round(m.total_after, 2) - coalesce(s.paid, 0), m.created_by
from maint.maintenance m
left join (
  select record_id, sum(amount) as paid from maint.record_payments group by record_id
) s on s.record_id = m.id
where m.pay_status = 'تم السداد'
  and round(m.total_after, 2) - coalesce(s.paid, 0) > 0;

select set_config('app.backfill', 'off', true);

commit;
