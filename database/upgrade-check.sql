-- Read-only check that every object from upgrade.sql exists.
do $$
begin
  if to_regclass('public.record_payments') is null or to_regclass('maint.record_payments') is null then
    raise exception 'upgrade.sql has not been applied: the payment tables are missing.';
  end if;
end $$;

with checks(n, item, ok) as (
  values
    (1,  'public.record_payments table',
         to_regclass('public.record_payments') is not null),
    (2,  'maint.record_payments table',
         to_regclass('maint.record_payments') is not null),
    (3,  'public.record_payments columns (6)',
         (select count(*) from information_schema.columns
          where table_schema = 'public' and table_name = 'record_payments'
            and column_name in ('id','record_id','paid_on','amount','created_by','created_at')) = 6),
    (4,  'maint.record_payments columns (6)',
         (select count(*) from information_schema.columns
          where table_schema = 'maint' and table_name = 'record_payments'
            and column_name in ('id','record_id','paid_on','amount','created_by','created_at')) = 6),
    (5,  'row level security on public.record_payments',
         coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.record_payments')), false)),
    (6,  'row level security on maint.record_payments',
         coalesce((select relrowsecurity from pg_class where oid = to_regclass('maint.record_payments')), false)),
    (7,  'public.record_payments policies (4)',
         (select count(*) from pg_policies
          where schemaname = 'public' and tablename = 'record_payments'
            and policyname in ('record_payments_select','record_payments_insert','record_payments_update','record_payments_delete')) = 4),
    (8,  'maint.record_payments policies (4)',
         (select count(*) from pg_policies
          where schemaname = 'maint' and tablename = 'record_payments'
            and policyname in ('record_payments_select','record_payments_insert','record_payments_update','record_payments_delete')) = 4),
    (9,  'public.record_payments indexes (2)',
         (select count(*) from pg_indexes
          where schemaname = 'public' and tablename = 'record_payments'
            and indexname in ('record_payments_record_idx','record_payments_paid_on_idx')) = 2),
    (10, 'maint.record_payments indexes (2)',
         (select count(*) from pg_indexes
          where schemaname = 'maint' and tablename = 'record_payments'
            and indexname in ('record_payments_record_idx','record_payments_paid_on_idx')) = 2),
    (11, 'change log trigger on public.record_payments',
         exists (select 1 from pg_trigger
                 where tgrelid = to_regclass('public.record_payments') and tgname = 'trg_log_record_payment' and not tgisinternal)),
    (12, 'change log trigger on maint.record_payments',
         exists (select 1 from pg_trigger
                 where tgrelid = to_regclass('maint.record_payments') and tgname = 'trg_log_record_payment' and not tgisinternal)),
    (13, 'function public.log_record_payment()',
         to_regprocedure('public.log_record_payment()') is not null),
    (14, 'function maint.log_record_payment()',
         to_regprocedure('maint.log_record_payment()') is not null),
    (15, 'authenticated may read and write public.record_payments',
         coalesce(has_table_privilege('authenticated', to_regclass('public.record_payments'), 'select, insert, update, delete'), false)),
    (16, 'authenticated may read and write maint.record_payments',
         coalesce(has_table_privilege('authenticated', to_regclass('maint.record_payments'), 'select, insert, update, delete'), false)),
    (17, 'live updates: public.record_payments in supabase_realtime',
         exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'record_payments')),
    (18, 'live updates: maint.record_payments in supabase_realtime',
         exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'maint' and tablename = 'record_payments')),
    (19, 'replica identity full on both payment tables',
         (select count(*) from pg_class
          where oid in (to_regclass('public.record_payments'), to_regclass('maint.record_payments')) and relreplident = 'f') = 2),
    (20, 'column public.profiles.avatar_path',
         exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'profiles' and column_name = 'avatar_path')),
    (21, 'storage bucket avatars, private',
         exists (select 1 from storage.buckets where id = 'avatars' and public = false)),
    (22, 'storage policies for avatars (4)',
         (select count(*) from pg_policies
          where schemaname = 'storage' and tablename = 'objects'
            and policyname in ('avatars_read','avatars_insert_own','avatars_update_own','avatars_delete_own')) = 4),
    (23, 'function public.set_my_avatar(text), for signed-in users',
         coalesce(has_function_privilege('authenticated', to_regprocedure('public.set_my_avatar(text)'), 'execute'), false)),
    (24, 'procurement: every record with status «تم السداد» has payments',
         not exists (select 1 from public.payments p
                     where p.pay_status = 'تم السداد' and round(p.amount, 2) > 0
                       and not exists (select 1 from public.record_payments x where x.record_id = p.id))),
    (25, 'maintenance: every record with status «تم السداد» has payments',
         not exists (select 1 from maint.maintenance m
                     where m.pay_status = 'تم السداد' and round(m.total_after, 2) > 0
                       and not exists (select 1 from maint.record_payments x where x.record_id = m.id))),
    (26, 'procurement: payments of «تم السداد» records cover the amount',
         not exists (select 1 from public.payments p
                     where p.pay_status = 'تم السداد'
                       and (select coalesce(sum(x.amount), 0) from public.record_payments x where x.record_id = p.id) < round(p.amount, 2))),
    (27, 'maintenance: payments of «تم السداد» records cover the total',
         not exists (select 1 from maint.maintenance m
                     where m.pay_status = 'تم السداد'
                       and (select coalesce(sum(x.amount), 0) from maint.record_payments x where x.record_id = m.id) < round(m.total_after, 2))),
    (28, 'no payment points to a missing record',
         not exists (select 1 from public.record_payments x where not exists (select 1 from public.payments p where p.id = x.record_id))
         and not exists (select 1 from maint.record_payments x where not exists (select 1 from maint.maintenance m where m.id = x.record_id))),
    (29, 'the base tables are still there',
         to_regclass('public.payments') is not null and to_regclass('public.audit_log') is not null
         and to_regclass('public.attachments') is not null and to_regclass('public.app_settings') is not null
         and to_regclass('public.profiles') is not null and to_regclass('maint.maintenance') is not null
         and to_regclass('maint.audit_log') is not null and to_regclass('maint.attachments') is not null
         and to_regclass('maint.app_settings') is not null and to_regclass('maint.admins') is not null)
)
select n, item, case when ok then 'OK' else 'MISSING' end as result
from checks
union all
select 99, 'ALL CHECKS', case when bool_and(ok) then 'OK - everything was added' else 'FAILED - see the rows marked MISSING' end
from checks
union all
select 100, 'procurement payments: rows / total paid', count(*)::text || ' / ' || coalesce(sum(amount), 0)::text
from public.record_payments
union all
select 101, 'maintenance payments: rows / total paid', count(*)::text || ' / ' || coalesce(sum(amount), 0)::text
from maint.record_payments
union all
select 200, 'procurement status «' || p.pay_status || '»: records / with payments',
       count(*)::text || ' / ' || (count(*) filter (where exists (select 1 from public.record_payments x where x.record_id = p.id)))::text
from public.payments p
group by p.pay_status
union all
select 300, 'maintenance status «' || m.pay_status || '»: records / with payments',
       count(*)::text || ' / ' || (count(*) filter (where exists (select 1 from maint.record_payments x where x.record_id = m.id)))::text
from maint.maintenance m
group by m.pay_status
order by 1, 2;
