-- 009: Daily agency expenses summary + payables ("agency owes someone") ledger. Additive.
create table public.payable_parties(id uuid primary key default gen_random_uuid(), name text not null check(length(trim(name)) between 2 and 150), phone text not null default '' check(length(phone)<=40), notes text not null default '' check(length(notes)<=500), archived_at timestamptz, created_by uuid not null references public.profiles, created_at timestamptz not null default now());
create table public.payable_entries(id uuid primary key default gen_random_uuid(), party_id uuid not null references public.payable_parties, kind text not null check(kind in ('owed','paid')), amount bigint not null check(amount between 1 and 9000000000000), entry_date date not null check(entry_date>=date '2000-01-01'), description text not null check(length(trim(description)) between 2 and 300), method text check(method in ('cash','bank_transfer','jazzcash','easypaisa','card')), reference text not null default '' check(length(reference)<=100), in_profit boolean not null default true, reversed_at timestamptz, reversal_reason text, created_by uuid not null references public.profiles, created_at timestamptz not null default now(), check((kind='paid')=(method is not null)));
create index payable_entry_party on public.payable_entries(party_id,entry_date);
alter table public.payable_parties enable row level security; alter table public.payable_entries enable row level security;
revoke all on public.payable_parties,public.payable_entries from anon,authenticated;
grant select on public.payable_parties,public.payable_entries to authenticated;
create policy payable_party_read on public.payable_parties for select to authenticated using(private.has_role(array['super_admin','admin','accounts_staff']));
create policy payable_entry_read on public.payable_entries for select to authenticated using(private.has_role(array['super_admin','admin','accounts_staff']));

create view public.payable_overview with(security_invoker=true) as
 select p.id,p.name,p.phone,p.notes,p.archived_at,p.created_at,
  coalesce(sum(e.amount) filter(where e.kind='owed'),0)::bigint owed,
  coalesce(sum(e.amount) filter(where e.kind='paid'),0)::bigint paid,
  (coalesce(sum(e.amount) filter(where e.kind='owed'),0)-coalesce(sum(e.amount) filter(where e.kind='paid'),0))::bigint remaining,
  max(e.entry_date) last_entry
 from public.payable_parties p left join public.payable_entries e on e.party_id=p.id and e.reversed_at is null group by p.id;
grant select on public.payable_overview to authenticated;

-- Money the agency pays out to parties (when marked as a business cost) joins the profit journal.
create or replace view public.financial_journal with(security_invoker=true) as
 select id,booking_id,'payments'::text kind,paid_at posted_on,receipt_number reference,amount,created_at from public.payments
 union all select id,booking_id,'payments', (reversed_at at time zone 'Asia/Karachi')::date,receipt_number,-amount,reversed_at from public.payments where reversed_at is not null
 union all select id,booking_id,'refunds',paid_at,number,amount,created_at from public.refunds where status='completed'
 union all select id,booking_id,kind,paid_at,description,amount,created_at from public.expenses
 union all select id,booking_id,kind,(reversed_at at time zone 'Asia/Karachi')::date,description,-amount,reversed_at from public.expenses where reversed_at is not null
 union all select id,null::uuid,'party_paid'::text,entry_date,description,amount,created_at from public.payable_entries where kind='paid' and in_profit
 union all select id,null::uuid,'party_paid'::text,(reversed_at at time zone 'Asia/Karachi')::date,description,-amount,reversed_at from public.payable_entries where kind='paid' and in_profit and reversed_at is not null;
create or replace function public.finance_report(filters jsonb default '{}',page integer default 1) returns jsonb language plpgsql stable security invoker set search_path='' as $$declare result jsonb; begin
 if not private.has_role(array['super_admin','admin','accounts_staff']) then raise exception 'Permission denied'; end if;
 with chosen as (select f.*,b.number booking_number,b.customer_name,b.service_name from public.financial_journal f left join public.booking_overview b on b.id=f.booking_id where f.posted_on>=coalesce(nullif(filters->>'from','')::date,date_trunc('month',now() at time zone 'Asia/Karachi')::date) and f.posted_on<=coalesce(nullif(filters->>'to','')::date,(now() at time zone 'Asia/Karachi')::date) and (nullif(filters->>'kind','') is null or f.kind=filters->>'kind') and (nullif(filters->>'customer_id','') is null or b.customer_id=(filters->>'customer_id')::uuid) and (nullif(filters->>'service_id','') is null or b.service_id=(filters->>'service_id')::uuid) and (nullif(filters->>'package_id','') is null or b.package_id=(filters->>'package_id')::uuid) and (nullif(filters->>'status','') is null or b.status=filters->>'status'))
 select jsonb_build_object('rows',coalesce((select jsonb_agg(to_jsonb(x)) from(select * from chosen order by posted_on desc,created_at desc,id limit 100 offset(greatest(1,least(page,100000))-1)*100)x),'[]'::jsonb),'total',count(*),'payments',coalesce(sum(amount) filter(where kind='payments'),0),'refunds',coalesce(sum(amount) filter(where kind='refunds'),0),'supplier_cost',coalesce(sum(amount) filter(where kind='supplier_cost'),0),'agency_expense',coalesce(sum(amount) filter(where kind='agency_expense'),0),'party_paid',coalesce(sum(amount) filter(where kind='party_paid'),0),'net_profit',coalesce(sum(case when kind='payments' then amount else -amount end),0)) into result from chosen;
 return result;
end$$;

create or replace function public.agency_dashboard() returns jsonb language sql stable security invoker set search_path='' as $$select jsonb_build_object('customers',(select count(*) from public.customers),'bookings',(select count(*) from public.bookings),'today_bookings',(select count(*) from public.bookings where (created_at at time zone 'Asia/Karachi')::date=(now() at time zone 'Asia/Karachi')::date),'inquiries',(select count(*) from public.bookings where status='inquiry'),'outstanding',(select coalesce(sum(greatest(balance,0)),0) from public.booking_overview where invoice_number is not null),'pending_documents',(select count(*) from public.documents where status='pending'),'unread',(select count(*) from public.notifications where read_at is null and resolved_at is null),'departures',(select count(*) from public.booking_overview where urgency is not null),'recent',public.agency_list('bookings','{}',1,5),'finance',case when private.has_role(array['super_admin','admin','accounts_staff']) then public.finance_report('{}',1) else null end,'today_sales',case when private.has_role(array['super_admin','admin','accounts_staff']) then (select coalesce(sum(amount),0) from public.financial_journal where kind='payments' and posted_on=(now() at time zone 'Asia/Karachi')::date) else null end,'expenses_today',case when private.has_role(array['super_admin','admin','accounts_staff']) then (select coalesce(sum(amount),0) from public.expenses where kind='agency_expense' and reversed_at is null and paid_at=(now() at time zone 'Asia/Karachi')::date) else null end,'payables_remaining',case when private.has_role(array['super_admin','admin','accounts_staff']) then (select coalesce(sum(greatest(remaining,0)),0) from public.payable_overview) else null end)$$;

create function public.daily_expense_summary() returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare today date:=(now() at time zone 'Asia/Karachi')::date; m date:=date_trunc('month',now() at time zone 'Asia/Karachi')::date;
begin
 if not private.has_role(array['super_admin','admin','accounts_staff']) then raise exception 'Permission denied'; end if;
 return jsonb_build_object('today',(select coalesce(sum(amount),0) from public.expenses where kind='agency_expense' and reversed_at is null and paid_at=today),
  'week',(select coalesce(sum(amount),0) from public.expenses where kind='agency_expense' and reversed_at is null and paid_at>today-6 and paid_at<=today),
  'month',(select coalesce(sum(amount),0) from public.expenses where kind='agency_expense' and reversed_at is null and paid_at>=m and paid_at<=today),
  'categories',coalesce((select jsonb_agg(jsonb_build_object('category',category,'total',total) order by total desc) from (select category,sum(amount)::bigint total from public.expenses where kind='agency_expense' and reversed_at is null and paid_at>=m and paid_at<=today group by category) c),'[]'::jsonb));
end$$;

create function public.payables_list(search text default '', archived boolean default false, page integer default 1) returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare result jsonb;
begin
 if not private.has_role(array['super_admin','admin','accounts_staff']) then raise exception 'Permission denied'; end if;
 with chosen as(select * from public.payable_overview o where ((archived and o.archived_at is not null) or (not archived and o.archived_at is null)) and (coalesce(trim(search),'')='' or o.name ilike '%'||replace(replace(trim(search),'%','\%'),'_','\_')||'%'))
 select jsonb_build_object('rows',coalesce((select jsonb_agg(to_jsonb(x)) from(select * from chosen order by remaining desc,name limit 50 offset(greatest(1,least(page,100000))-1)*50)x),'[]'::jsonb),'total',count(*),
  'total_remaining',coalesce((select sum(remaining) from chosen where remaining>0),0)) into result from chosen;
 return result;
end$$;

create function public.payable_statement(party_id uuid, filters jsonb default '{}', page integer default 1, page_size integer default 100) returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare result jsonb; d_from date:=coalesce(nullif(filters->>'from','')::date,date '2000-01-01'); d_to date:=coalesce(nullif(filters->>'to','')::date,(now() at time zone 'Asia/Karachi')::date); size integer:=greatest(1,least(page_size,500));
begin
 if not private.has_role(array['super_admin','admin','accounts_staff']) then raise exception 'Permission denied'; end if;
 with all_rows as(select e.id,e.kind,e.entry_date,e.description,e.method,e.reference,e.in_profit,e.created_at,case when e.kind='owed' then e.amount else 0 end owed,case when e.kind='paid' then e.amount else 0 end paid,
   sum(case when e.kind='owed' then e.amount else -e.amount end) over(order by e.entry_date,e.created_at,e.id) remaining
  from public.payable_entries e where e.party_id=payable_statement.party_id and e.reversed_at is null),
 chosen as(select * from all_rows where entry_date>=d_from and entry_date<=d_to)
 select jsonb_build_object('rows',coalesce((select jsonb_agg(to_jsonb(x)) from(select * from chosen order by entry_date,created_at,id limit size offset(greatest(1,least(page,100000))-1)*size)x),'[]'::jsonb),'total',(select count(*) from chosen),
  'opening',coalesce((select sum(owed-paid) from all_rows where entry_date<d_from),0),'closing',coalesce((select sum(owed-paid) from all_rows where entry_date<=d_to),0),
  'total_owed',coalesce((select sum(owed) from chosen),0),'total_paid',coalesce((select sum(paid) from chosen),0)) into result;
 return result||jsonb_build_object('party',(select to_jsonb(o) from public.payable_overview o where o.id=payable_statement.party_id));
end$$;

create function public.payables_command(action text, data jsonb, request_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); r text:=private.role(); fingerprint text:=md5(action||data::text||coalesce(private.role(),'')); old_result private.requests%rowtype; result jsonb;
 today date:=(now() at time zone 'Asia/Karachi')::date; pid uuid; eid uuid; k text; amt bigint; d date; m text; ref text; ent public.payable_entries%rowtype; before_row jsonb;
begin
 if actor is null or r is null then raise exception 'Sign in with an active account'; end if;
 if request_id is null then raise exception 'Request ID required'; end if;
 if octet_length(data::text)>20000 then raise exception 'Request too large'; end if;
 if not private.has_role(array['super_admin','admin','accounts_staff']) then raise exception 'Permission denied'; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text||request_id::text,0));
 select * into old_result from private.requests q where q.actor_id=actor and q.request_id=payables_command.request_id;
 if found then if old_result.fingerprint<>fingerprint then raise exception 'This request was already used. Refresh before making a different change.'; end if; return old_result.result; end if;
 if action='party_save' then
  pid:=nullif(data->>'id','')::uuid;
  if length(trim(coalesce(data->>'name','')))<2 then raise exception 'Enter the name of the person or company'; end if;
  if pid is null then insert into public.payable_parties(name,phone,notes,created_by) values(trim(data->>'name'),left(trim(coalesce(data->>'phone','')),40),left(trim(coalesce(data->>'notes','')),500),actor) returning id into pid;
  else update public.payable_parties set name=trim(data->>'name'),phone=left(trim(coalesce(data->>'phone','')),40),notes=left(trim(coalesce(data->>'notes','')),500) where id=pid; if not found then raise exception 'Not found'; end if; end if;
  result:=jsonb_build_object('id',pid); perform private.audit(action,'payable_party',pid,null,null,result);
 elsif action='entry_create' then
  pid:=nullif(data->>'party_id','')::uuid; if not exists(select 1 from public.payable_parties where id=pid and archived_at is null) then raise exception 'Choose the person or company'; end if;
  k:=data->>'kind'; if k not in ('owed','paid') then raise exception 'Choose We Owe or We Paid'; end if;
  amt:=nullif(data->>'amount','')::bigint; if amt is null or amt<=0 then raise exception 'Enter the amount'; end if;
  d:=coalesce(nullif(data->>'entry_date','')::date,today); if d>today or d<date '2000-01-01' then raise exception 'Date must be between 2000 and today'; end if;
  if length(trim(coalesce(data->>'description','')))<2 then raise exception 'Write the reason (what is it for?)'; end if;
  m:=case when k='paid' then coalesce(nullif(data->>'method',''),'cash') else null end; ref:=left(trim(coalesce(data->>'reference','')),100);
  if k='paid' and m not in ('cash','bank_transfer','jazzcash','easypaisa','card') then raise exception 'Choose how it was paid'; end if;
  if k='paid' and m<>'cash' and length(ref)<2 then raise exception 'Transaction reference required'; end if;
  insert into public.payable_entries(party_id,kind,amount,entry_date,description,method,reference,in_profit,created_by) values(pid,k,amt,d,left(trim(data->>'description'),300),m,ref,coalesce((data->>'in_profit')::boolean,true),actor) returning id into eid;
  result:=jsonb_build_object('id',eid,'party_id',pid); perform private.audit(action,'payable_entry',eid,null,null,jsonb_build_object('kind',k,'amount',amt,'party_id',pid));
 elsif action='entry_reverse' then
  if not private.admin() then raise exception 'Only an administrator can cancel an entry'; end if;
  select * into ent from public.payable_entries where id=nullif(data->>'id','')::uuid and reversed_at is null for update;
  if not found then raise exception 'Entry not found'; end if;
  before_row:=to_jsonb(ent); update public.payable_entries set reversed_at=now(),reversal_reason=left(coalesce(nullif(trim(data->>'reason'),''),'Wrong entry'),300) where id=ent.id;
  result:=jsonb_build_object('id',ent.id,'reversed',true); perform private.audit(action,'payable_entry',ent.id,null,before_row,result);
 elsif action='party_remove' then
  if not private.admin() then raise exception 'Only an administrator can delete or hide a person'; end if;
  pid:=nullif(data->>'party_id','')::uuid; if not exists(select 1 from public.payable_parties where id=pid) then raise exception 'Not found'; end if;
  if coalesce(data->>'mode','')='delete' then
   if exists(select 1 from public.payable_entries where party_id=pid and reversed_at is null) then raise exception 'This person has entries. Cancel those entries first, or use Hide.'; end if;
   delete from public.payable_entries where party_id=pid; delete from public.payable_parties where id=pid; result:=jsonb_build_object('id',pid,'deleted',true);
  elsif data->>'mode'='archive' then update public.payable_parties set archived_at=now() where id=pid; result:=jsonb_build_object('id',pid,'archived',true);
  elsif data->>'mode'='restore' then update public.payable_parties set archived_at=null where id=pid; result:=jsonb_build_object('id',pid,'archived',false);
  else raise exception 'Choose delete or hide'; end if;
  perform private.audit(action,'payable_party',pid,null,null,result);
 else raise exception 'Unknown action'; end if;
 insert into private.requests values(actor,request_id,fingerprint,result,now());
 return result;
end$$;
revoke all on function public.payables_command(text,jsonb,uuid),public.payables_list(text,boolean,integer),public.payable_statement(uuid,jsonb,integer,integer),public.daily_expense_summary() from public,anon;
grant execute on function public.payables_command(text,jsonb,uuid),public.payables_list(text,boolean,integer),public.payable_statement(uuid,jsonb,integer,integer),public.daily_expense_summary() to authenticated;
