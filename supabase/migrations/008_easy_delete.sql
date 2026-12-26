-- 008: easy, safe delete of bookings and customers.
-- Audit rows must survive the booking they describe: keep the row, drop only the link.
alter table public.audit_logs drop constraint audit_logs_booking_id_fkey;
alter table public.audit_logs add constraint audit_logs_booking_id_fkey foreign key(booking_id) references public.bookings(id) on delete set null;

create function private.delete_booking_rows(bid uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 delete from public.notifications where booking_id=bid;
 delete from public.booking_documents where booking_id=bid;
 delete from public.travelers where booking_id=bid;
 delete from public.account_entries where booking_id=bid;
 delete from public.payments where booking_id=bid;
 delete from public.refunds where booking_id=bid;
 delete from public.bookings where id=bid;
end$$;
revoke all on function private.delete_booking_rows(uuid) from public,anon,authenticated;

create or replace function public.agency_command(action text, data jsonb, request_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); r text:=private.role(); fingerprint text:=md5(action||data::text||coalesce(private.role(),'')); old_result private.requests%rowtype; result jsonb;
 today date:=(now() at time zone 'Asia/Karachi')::date; cid uuid; bid uuid; sid uuid; cust public.customers%rowtype; b public.bookings%rowtype;
 price bigint; disc bigint; init bigint; amount bigint; rest bigint; due bigint; part bigint; dep timestamptz; ret date; issue date; pnr_v text; step jsonb; pays jsonb:='[]'::jsonb; ob record; mode text; paid_on date; method_v text; ref_v text; before_row jsonb; snap jsonb; n_active bigint;
begin
 if action not in ('quick_booking_create','customer_payment_create','customer_delete_or_archive','booking_delete') then return private.agency_command(action,data,request_id); end if;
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
   if exists(select 1 from public.bookings x join public.payments p on p.booking_id=x.id where x.customer_id=cid and p.reversed_at is null) or exists(select 1 from public.bookings x join public.refunds f on f.booking_id=x.id where x.customer_id=cid and f.status<>'rejected') then raise exception 'Cannot delete a customer with received money. Reverse the payments first, or archive the customer instead.'; end if;
   if cust.user_id is not null then raise exception 'This customer has a portal login. Use Archive / Hide Wrong Entry instead.'; end if;
   if exists(select 1 from public.documents where customer_id=cid) or exists(select 1 from public.reviews where customer_id=cid) or exists(select 1 from public.bookings x join public.expenses e on e.booking_id=x.id where x.customer_id=cid) then raise exception 'This customer has documents, reviews or supplier costs that must stay on record. Use Archive / Hide Wrong Entry instead.'; end if;
   for bid in select id from public.bookings where customer_id=cid loop perform private.delete_booking_rows(bid); end loop;
   delete from public.customers where id=cid; result:=jsonb_build_object('id',cid,'deleted',true);
  else raise exception 'Choose delete or archive'; end if;
  perform private.audit(action,'customer',cid,null,before_row,result);
 elsif action='booking_delete' then
  if not private.admin() then raise exception 'Only an administrator can delete a booking'; end if;
  bid:=nullif(data->>'booking_id','')::uuid;
  select * into b from public.bookings where id=bid for update; if not found then raise exception 'Booking not found'; end if;
  if exists(select 1 from public.payments where booking_id=bid and reversed_at is null) or exists(select 1 from public.refunds where booking_id=bid and status<>'rejected') then raise exception 'Cannot delete a booking with received money. Reverse the payments first, or cancel the booking instead.'; end if;
  if exists(select 1 from public.expenses where booking_id=bid) or exists(select 1 from public.reviews where booking_id=bid) then raise exception 'This booking has supplier costs or a customer review that must stay on record. Cancel the booking instead.'; end if;
  snap:=to_jsonb(b)||jsonb_build_object('travelers',(select coalesce(jsonb_agg(jsonb_build_object('full_name',t.full_name)),'[]') from public.travelers t where t.booking_id=bid),'ledger',(select coalesce(jsonb_agg(jsonb_build_object('kind',e.kind,'reference',e.reference,'debit',e.debit,'credit',e.credit,'posted_on',e.posted_on)),'[]') from public.account_entries e where e.booking_id=bid));
  perform private.audit(action,'booking',bid,null,snap,jsonb_build_object('deleted',true,'reason',left(coalesce(data->>'reason',''),300)));
  perform private.delete_booking_rows(bid);
  result:=jsonb_build_object('id',bid,'deleted',true);
 end if;
 insert into private.requests values(actor,request_id,fingerprint,result,now());
 return result;
end$$;
revoke all on function public.agency_command(text,jsonb,uuid) from public,anon;
grant execute on function public.agency_command(text,jsonb,uuid) to authenticated;
