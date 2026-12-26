-- 007: Khata quick entry, receive-money, safe delete/archive customer, 8-column Khata statement.
-- Additive. Does NOT edit migrations 001-006. The original agency_command (all ledger rules) is moved to the
-- private schema UNCHANGED and the new public.agency_command delegates every old action to it.

alter table public.customers add column archived_at timestamptz;
alter table public.bookings add column pnr text not null default '' check(pnr=upper(pnr) and length(pnr)<=20), add column issue_date date;
update public.bookings set issue_date=(coalesce(invoiced_at,created_at) at time zone 'Asia/Karachi')::date;
alter table public.bookings alter column issue_date set not null, alter column issue_date set default ((now() at time zone 'Asia/Karachi')::date), add check(issue_date>=date '2000-01-01');
create index booking_pnr on public.bookings(pnr) where pnr<>'';
create index customer_active on public.customers(lower(full_name)) where archived_at is null;

-- Recreate the view so it also exposes pnr and issue_date (same definition as 001, b.* now includes the new columns).
drop view public.booking_overview;
create view public.booking_overview with(security_invoker=true) as select b.*,c.full_name customer_name,s.name service_name,s.category,
 ((b.departure_at at time zone 'Asia/Karachi')::date-(now() at time zone 'Asia/Karachi')::date) days_remaining,
 coalesce(p.paid,0)::bigint paid,coalesce(r.refunded,0)::bigint refunded,
 (case when b.status='cancelled' then b.cancellation_fee when b.invoice_number is not null then b.total else 0 end)::bigint effective_total,
 (case when b.status='cancelled' then b.cancellation_fee when b.invoice_number is not null then b.total else 0 end-coalesce(p.paid,0)+coalesce(r.refunded,0))::bigint balance,
 case when b.preparation in ('printed','issued') or b.status in ('inquiry','pending','cancelled','completed') then null when (b.departure_at at time zone 'Asia/Karachi')::date < (now() at time zone 'Asia/Karachi')::date then 'overdue' when (b.departure_at at time zone 'Asia/Karachi')::date-(now() at time zone 'Asia/Karachi')::date<=1 then 'critical' when (b.departure_at at time zone 'Asia/Karachi')::date-(now() at time zone 'Asia/Karachi')::date<=3 then 'urgent' when (b.departure_at at time zone 'Asia/Karachi')::date-(now() at time zone 'Asia/Karachi')::date<=7 then 'upcoming' else null end urgency
 from public.bookings b join public.customers c on c.id=b.customer_id join public.services s on s.id=b.service_id
 left join lateral(select sum(amount) paid from public.payments where booking_id=b.id and reversed_at is null)p on true
 left join lateral(select sum(amount) refunded from public.refunds where booking_id=b.id and status='completed')r on true;
revoke all on public.booking_overview from anon;
grant select on public.booking_overview to authenticated;

-- Customer lists hide archived customers unless filters.archived='true'.
create or replace function public.agency_list(resource text, filters jsonb default '{}', page integer default 1, page_size integer default 25) returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare relation_name text; predicate text:='true'; ordering text:='t.created_at desc'; count_rows bigint; rows jsonb; k text; datefield text:='created_at';
begin
 if private.role() is null then raise exception 'Active account required'; end if;
 if resource not in ('bookings','customers','services','packages','payments','refunds','expenses','documents','notifications','reviews','gallery','staff','audit') then raise exception 'Unknown list'; end if;
 relation_name:=case resource when 'bookings' then 'booking_overview' when 'staff' then 'profiles' when 'audit' then 'audit_logs' else resource end;
 if resource='customers' then predicate:=predicate||case when filters->>'archived'='true' then ' and t.archived_at is not null' else ' and t.archived_at is null' end; end if;
 if resource='notifications' then predicate:=predicate||' and t.resolved_at is null'; end if;
 if nullif(filters->>'search','') is not null then predicate:=predicate||' and (to_jsonb(t)::text ilike ''%''||left($1->>''search'',100)||''%'')'; end if;
 foreach k in array array['status','customer_id','service_id','package_id','booking_id','kind'] loop
  if nullif(filters->>k,'') is not null then predicate:=predicate||format(' and to_jsonb(t)->>%L=$1->>%L',k,k); end if;
 end loop;
 if resource='bookings' and filters->>'departures'='true' then predicate:=predicate||' and t.urgency is not null'; datefield:='departure_at'; ordering:='t.departure_at asc'; end if;
 if resource='bookings' and filters->>'outstanding'='true' then predicate:=predicate||' and t.invoice_number is not null and t.balance>0'; end if;
 if nullif(filters->>'from','') is not null then predicate:=predicate||format(' and t.%I >= (($1->>''from'')::date::timestamp at time zone ''Asia/Karachi'')',datefield); end if;
 if nullif(filters->>'to','') is not null then predicate:=predicate||format(' and t.%I < (((($1->>''to'')::date+1)::timestamp) at time zone ''Asia/Karachi'')',datefield); end if;
 execute format('select count(*) from public.%I t where %s',relation_name,predicate) using filters into count_rows;
 execute format('select coalesce(jsonb_agg(to_jsonb(x)),''[]''::jsonb) from(select t.* from public.%I t where %s order by %s,t.id limit $2 offset $3)x',relation_name,predicate,ordering) using filters,greatest(1,least(page_size,100)),(greatest(1,least(page,100000))-1)*greatest(1,least(page_size,100)) into rows;
 return jsonb_build_object('rows',rows,'total',count_rows);
end$$;

-- Move the proven command function out of the API schema, unchanged and unreachable by browsers.
alter function public.agency_command(text,jsonb,uuid) set schema private;
revoke all on function private.agency_command(text,jsonb,uuid) from public,anon,authenticated;

create function public.agency_command(action text, data jsonb, request_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); r text:=private.role(); fingerprint text:=md5(action||data::text||coalesce(private.role(),'')); old_result private.requests%rowtype; result jsonb;
 today date:=(now() at time zone 'Asia/Karachi')::date; cid uuid; bid uuid; sid uuid; cust public.customers%rowtype; b public.bookings%rowtype;
 price bigint; disc bigint; init bigint; amount bigint; rest bigint; due bigint; part bigint; dep timestamptz; ret date; issue date; pnr_v text; step jsonb; pays jsonb:='[]'::jsonb; ob record; mode text; paid_on date; method_v text; ref_v text; before_row jsonb;
begin
 if action not in ('quick_booking_create','customer_payment_create','customer_delete_or_archive') then return private.agency_command(action,data,request_id); end if;
 if actor is null or r is null then raise exception 'Sign in with an active account'; end if;
 if request_id is null then raise exception 'Request ID required'; end if;
 if octet_length(data::text)>100000 then raise exception 'Request too large'; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text||request_id::text,0));
 select * into old_result from private.requests q where q.actor_id=actor and q.request_id=agency_command.request_id;
 if found then if old_result.fingerprint<>fingerprint then raise exception 'This request was already used. Refresh before making a different change.'; end if; return old_result.result; end if;
 if action='quick_booking_create' then
  if not private.has_role(array['super_admin','admin','booking_staff']) then raise exception 'Permission denied'; end if;
  cid:=nullif(data->>'customer_id','')::uuid; select * into cust from public.customers where id=cid;
  if not found then raise exception 'Choose a customer'; end if;
  if cust.archived_at is not null then raise exception 'This customer is archived. Restore the customer first.'; end if;
  price:=coalesce(nullif(data->>'base_amount','')::bigint,0); disc:=coalesce(nullif(data->>'discount','')::bigint,0); init:=coalesce(nullif(data->>'initial_payment_amount','')::bigint,0);
  if price<0 or price>9000000000000 or disc<0 or disc>price then raise exception 'Discount cannot be more than the price'; end if;
  if init<0 or init>price-disc then raise exception 'Money received cannot be more than the net total'; end if;
  if init>0 and not private.has_role(array['super_admin','admin','accounts_staff']) then raise exception 'Only an administrator or accounts staff can record money received'; end if;
  method_v:=nullif(data->>'method',''); ref_v:=left(trim(coalesce(data->>'reference','')),100);
  if init>0 and (method_v is null or method_v not in ('cash','bank_transfer','jazzcash','easypaisa','card')) then raise exception 'Choose how the money was received'; end if;
  issue:=coalesce(nullif(data->>'issue_date','')::date,today); if issue>today or issue<date '2000-01-01' then raise exception 'Issue date must be between 2000 and today'; end if;
  paid_on:=coalesce(nullif(data->>'paid_at','')::date,today);
  pnr_v:=upper(regexp_replace(coalesce(data->>'pnr',''),'\s','','g')); if pnr_v !~ '^[A-Z0-9]{0,20}$' then raise exception 'PNR can only contain letters and numbers'; end if;
  if nullif(trim(coalesce(data->>'destination','')),'') is null then raise exception 'Enter the destination (sector)'; end if;
  if nullif(data->>'departure_at','') is null then raise exception 'Enter the flight date'; end if;
  dep:=case when length(data->>'departure_at')=10 then ((data->>'departure_at')::date)::timestamp at time zone 'Asia/Karachi' else (data->>'departure_at')::timestamptz end;
  ret:=nullif(data->>'return_date','')::date;
  if ret is not null and ret<(dep at time zone 'Asia/Karachi')::date then raise exception 'Return date cannot be before the flight date'; end if;
  if jsonb_typeof(data->'travelers')<>'array' or jsonb_array_length(data->'travelers') not between 1 and 30 then raise exception 'Add at least one passenger name'; end if;
  sid:=nullif(data->>'service_id','')::uuid;
  if sid is null then select id into sid from public.services where category='flight' and active order by name limit 1; end if;
  if sid is null then raise exception 'Choose a service'; end if;
  step:=private.agency_command('booking_create',jsonb_build_object('customer_id',cid,'service_id',sid,'origin',left(trim(coalesce(data->>'origin','')),60),'destination',left(trim(data->>'destination'),80),'departure_at',dep,'return_date',ret,'travelers',data->'travelers','notes',left(coalesce(data->>'notes',''),3000)),md5(request_id::text||':create')::uuid);
  bid:=(step->>'id')::uuid;
  update public.bookings set pnr=pnr_v,issue_date=issue where id=bid;
  if price>0 then
   select departure_at into dep from public.bookings where id=bid;
   perform private.agency_command('booking_update',jsonb_build_object('booking_id',bid,'status','confirmed','base_amount',price,'discount',disc,'departure_at',dep,'due_date',nullif(data->>'due_date',''),'notes',left(coalesce(data->>'notes',''),3000)),md5(request_id::text||':confirm')::uuid);
  end if;
  if init>0 then
   step:=private.agency_command('payment_create',jsonb_build_object('booking_id',bid,'amount',init,'method',method_v,'reference',ref_v,'paid_at',paid_on,'notes','Received with ticket entry'),md5(request_id::text||':pay')::uuid);
   pays:=jsonb_build_array(step);
  end if;
  select * into b from public.bookings where id=bid;
  result:=jsonb_build_object('id',bid,'booking_id',bid,'number',b.number,'invoice_number',b.invoice_number,'payments',pays);
  perform private.audit(action,'booking',bid,bid,null,jsonb_build_object('pnr',pnr_v,'issue_date',issue,'base_amount',price,'discount',disc,'initial_payment',init));
 elsif action='customer_payment_create' then
  if not private.has_role(array['super_admin','admin','accounts_staff']) then raise exception 'Permission denied'; end if;
  cid:=nullif(data->>'customer_id','')::uuid; if not exists(select 1 from public.customers where id=cid) then raise exception 'Choose a customer'; end if;
  amount:=nullif(data->>'amount','')::bigint; if amount is null or amount<=0 then raise exception 'Enter the amount received'; end if;
  paid_on:=coalesce(nullif(data->>'paid_at','')::date,today);
  method_v:=nullif(data->>'method',''); if method_v is null or method_v not in ('cash','bank_transfer','jazzcash','easypaisa','card') then raise exception 'Choose how the money was received'; end if;
  ref_v:=left(trim(coalesce(data->>'reference','')),100);
  if nullif(data->>'booking_id','') is not null then
   bid:=(data->>'booking_id')::uuid;
   if not exists(select 1 from public.bookings where id=bid and customer_id=cid) then raise exception 'That booking belongs to a different customer'; end if;
   step:=private.agency_command('payment_create',jsonb_build_object('booking_id',bid,'amount',amount,'method',method_v,'reference',ref_v,'paid_at',paid_on,'notes',left(coalesce(data->>'notes',''),500)),md5(request_id::text||':p:'||bid::text)::uuid);
   pays:=jsonb_build_array(step);
  else
   select coalesce(sum(balance),0) into due from public.booking_overview where customer_id=cid and invoice_number is not null and balance>0;
   if amount>due then raise exception 'Amount is more than the remaining balance (PKR %). Enter the exact amount received.',to_char(due/100.0,'FM999,999,999,990.00'); end if;
   rest:=amount;
   for ob in select id,balance from public.booking_overview where customer_id=cid and invoice_number is not null and balance>0 order by issue_date,created_at,id loop
    exit when rest<=0;
    part:=least(rest,ob.balance);
    step:=private.agency_command('payment_create',jsonb_build_object('booking_id',ob.id,'amount',part,'method',method_v,'reference',ref_v,'paid_at',paid_on,'notes',left(coalesce(data->>'notes',''),500)||' (applied to account balance)'),md5(request_id::text||':p:'||ob.id::text)::uuid);
    pays:=pays||jsonb_build_array(step); rest:=rest-part;
   end loop;
  end if;
  result:=jsonb_build_object('id',(pays->0->>'id')::uuid,'customer_id',cid,'amount',amount,'payments',pays);
  perform private.audit(action,'customer',cid,null,null,jsonb_build_object('amount',amount,'method',method_v,'receipts',jsonb_array_length(pays)));
 elsif action='customer_delete_or_archive' then
  if not private.admin() then raise exception 'Only an administrator can delete or archive a customer'; end if;
  cid:=nullif(data->>'customer_id','')::uuid; mode:=coalesce(data->>'mode','');
  select * into cust from public.customers where id=cid for update; if not found then raise exception 'Customer not found'; end if;
  before_row:=to_jsonb(cust);
  if mode='archive' then update public.customers set archived_at=coalesce(archived_at,now()) where id=cid; result:=jsonb_build_object('id',cid,'archived',true);
  elsif mode='restore' then update public.customers set archived_at=null where id=cid; result:=jsonb_build_object('id',cid,'archived',false);
  elsif mode='delete' then
   if exists(select 1 from public.account_entries where customer_id=cid) or exists(select 1 from public.bookings x join public.payments p on p.booking_id=x.id where x.customer_id=cid) then raise exception 'Cannot delete a customer with recorded payments or invoices. Reverse payments or archive the customer instead.'; end if;
   if cust.user_id is not null then raise exception 'This customer has a portal login. Use Archive / Hide Wrong Entry instead.'; end if;
   if exists(select 1 from public.bookings where customer_id=cid) or exists(select 1 from public.documents where customer_id=cid) or exists(select 1 from public.reviews where customer_id=cid) then raise exception 'This customer already has booking or document records that must stay in the audit trail. Use Archive / Hide Wrong Entry instead.'; end if;
   delete from public.customers where id=cid; result:=jsonb_build_object('id',cid,'deleted',true);
  else raise exception 'Choose delete or archive'; end if;
  perform private.audit(action,'customer',cid,null,before_row,result);
 end if;
 insert into private.requests values(actor,request_id,fingerprint,result,now());
 return result;
end$$;
revoke all on function public.agency_command(text,jsonb,uuid) from public,anon;
grant execute on function public.agency_command(text,jsonb,uuid) to authenticated;

-- 8-column Khata statement built DIRECTLY on the ledger (account_entries), so closing balance == ledger balance.
create function public.khata_statement(customer_id uuid, filters jsonb default '{}', page integer default 1, page_size integer default 100) returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare result jsonb; today date:=(now() at time zone 'Asia/Karachi')::date; d_from date:=coalesce(nullif(filters->>'from','')::date,date '2000-01-01'); d_to date:=coalesce(nullif(filters->>'to','')::date,(now() at time zone 'Asia/Karachi')::date); size integer:=greatest(1,least(page_size,500));
begin
 if not private.own_customer(customer_id) and not private.has_role(array['super_admin','admin','accounts_staff']) then raise exception 'Permission denied'; end if;
 with base as(select e.id,e.kind,e.reference,e.debit,e.credit,e.booking_id,b.number booking_number,b.pnr,b.origin,b.destination,(b.departure_at at time zone 'Asia/Karachi')::date flight_date,b.base_amount,b.discount,b.issue_date,
   case when e.kind='invoice' then b.issue_date else e.posted_on end row_date,
   coalesce((select string_agg(t.full_name,', ' order by t.full_name) from public.travelers t where t.booking_id=b.id),'') passenger
  from public.account_entries e join public.bookings b on b.id=e.booking_id where e.customer_id=khata_statement.customer_id),
 all_rows as(select base.*,sum(debit-credit) over(order by row_date,id) running_balance from base),
 chosen as(select * from all_rows where row_date>=d_from and row_date<=d_to)
 select jsonb_build_object('rows',coalesce((select jsonb_agg(to_jsonb(x)) from(select row_date,kind,reference,booking_id,booking_number,pnr,origin,destination,passenger,flight_date,case when kind='invoice' then base_amount end price,case when kind='invoice' then discount end discount,debit,credit,running_balance from chosen order by row_date,id limit size offset(greatest(1,least(page,100000))-1)*size)x),'[]'::jsonb),
  'total',(select count(*) from chosen),
  'opening',coalesce((select sum(debit-credit) from all_rows where row_date<d_from),0),
  'closing',coalesce((select sum(debit-credit) from all_rows where row_date<=d_to),0),
  'total_price',coalesce((select sum(base_amount) from chosen where kind='invoice'),0),'total_discount',coalesce((select sum(discount) from chosen where kind='invoice'),0),
  'total_received',coalesce((select sum(credit) from chosen where kind='payment'),0)) into result;
 return result || jsonb_build_object('customer',(select jsonb_build_object('full_name',c.full_name,'phone',c.phone,'email',c.email) from public.customers c where c.id=khata_statement.customer_id));
end$$;
revoke all on function public.khata_statement(uuid,jsonb,integer,integer) from public,anon;
grant execute on function public.khata_statement(uuid,jsonb,integer,integer) to authenticated;
