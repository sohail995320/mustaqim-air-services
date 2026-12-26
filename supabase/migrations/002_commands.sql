create function public.agency_command(action text, data jsonb, request_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); r text:=private.role(); result jsonb; old_result private.requests%rowtype; fingerprint text:=md5(action||data::text||coalesce(private.role(),'')); b public.bookings%rowtype; pkg public.packages%rowtype; pay public.payments%rowtype; ref public.refunds%rowtype; exp public.expenses%rowtype; doc public.documents%rowtype; cid uuid; eid uuid; bid uuid; before_row jsonb; row_data jsonb; item jsonb; amount bigint; paid bigint; reserved bigint; fee bigint; used integer; target text; today date:=(now() at time zone 'Asia/Karachi')::date;
begin
 if actor is null or r is null then raise exception 'Sign in with an active account'; end if;
 if request_id is null then raise exception 'Request ID required'; end if;
 if octet_length(data::text)>100000 then raise exception 'Request too large'; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text||request_id::text,0));
 select * into old_result from private.requests q where q.actor_id=actor and q.request_id=agency_command.request_id;
 if found then if old_result.fingerprint<>fingerprint then raise exception 'This request was already used. Refresh before making a different change.'; end if; return old_result.result; end if;
 if data?'paid_at' and ((data->>'paid_at')::date>today or (data->>'paid_at')::date<date '2000-01-01') then raise exception 'Payment date must be between 2000 and today'; end if;
 if action='profile_save' then
  if length(trim(data->>'full_name')) not between 2 and 150 then raise exception 'Enter a full name'; end if;
  update public.profiles set full_name=trim(data->>'full_name') where id=actor;
  update public.customers set full_name=trim(data->>'full_name'),phone=left(coalesce(data->>'phone',''),40),address=left(coalesce(data->>'address',''),500) where user_id=actor returning id into eid;
 elsif action='customer_save' then
  if not private.has_role(array['super_admin','admin','booking_staff']) then raise exception 'Permission denied'; end if;
  eid:=coalesce(nullif(data->>'id','')::uuid,gen_random_uuid()); select to_jsonb(c) into before_row from public.customers c where id=eid;
  insert into public.customers(id,full_name,phone,email,address) values(eid,trim(data->>'full_name'),left(coalesce(data->>'phone',''),40),left(coalesce(data->>'email',''),200),left(coalesce(data->>'address',''),500)) on conflict(id) do update set full_name=excluded.full_name,phone=excluded.phone,address=excluded.address,email=excluded.email;
 elsif action='service_save' then
  if not private.admin() then raise exception 'Permission denied'; end if;
  eid:=coalesce(nullif(data->>'id','')::uuid,gen_random_uuid()); select to_jsonb(s) into before_row from public.services s where id=eid;
  if before_row is not null and before_row->>'category'<>data->>'category' and exists(select 1 from public.bookings where service_id=eid) then raise exception 'Category is locked because bookings exist'; end if;
  insert into public.services(id,name,name_ur,description,description_ur,category,image,icon,active) values(eid,data->>'name',coalesce(data->>'name_ur',''),coalesce(data->>'description',''),coalesce(data->>'description_ur',''),data->>'category',coalesce(data->>'image',''),coalesce(data->>'icon','Plane'),coalesce((data->>'active')::boolean,true)) on conflict(id) do update set name=excluded.name,name_ur=excluded.name_ur,description=excluded.description,description_ur=excluded.description_ur,category=excluded.category,image=excluded.image,icon=excluded.icon,active=excluded.active;
 elsif action='package_save' then
  if not private.admin() then raise exception 'Permission denied'; end if;
  eid:=coalesce(nullif(data->>'id','')::uuid,gen_random_uuid()); select * into pkg from public.packages where id=eid for update; before_row:=to_jsonb(pkg);
  select coalesce(sum(travelers_count),0) into used from public.bookings where package_id=eid and invoice_number is not null and status<>'cancelled';
  if (data->>'capacity')::integer<used then raise exception 'Capacity cannot be lower than confirmed seats'; end if;
  if used>0 and (pkg.start_date<>(data->>'start_date')::date or pkg.end_date<>(data->>'end_date')::date or pkg.service_id<>(data->>'service_id')::uuid) then raise exception 'Dates and service are locked for confirmed bookings'; end if;
  insert into public.packages(id,service_id,name,name_ur,destination,description,description_ur,start_date,end_date,price,capacity,image,gallery,included,excluded,itinerary,published,archived) values(eid,(data->>'service_id')::uuid,data->>'name',coalesce(data->>'name_ur',''),data->>'destination',coalesce(data->>'description',''),coalesce(data->>'description_ur',''),(data->>'start_date')::date,(data->>'end_date')::date,(data->>'price')::bigint,(data->>'capacity')::integer,coalesce(data->>'image',''),coalesce(data->'gallery','[]'),coalesce(data->>'included',''),coalesce(data->>'excluded',''),coalesce(data->>'itinerary',''),coalesce((data->>'published')::boolean,false),coalesce((data->>'archived')::boolean,false)) on conflict(id) do update set service_id=excluded.service_id,name=excluded.name,name_ur=excluded.name_ur,destination=excluded.destination,description=excluded.description,description_ur=excluded.description_ur,start_date=excluded.start_date,end_date=excluded.end_date,price=excluded.price,capacity=excluded.capacity,image=excluded.image,gallery=excluded.gallery,included=excluded.included,excluded=excluded.excluded,itinerary=excluded.itinerary,published=excluded.published,archived=excluded.archived;
 elsif action='booking_create' then
  if r='customer' then select id into cid from public.customers where user_id=actor;
  elsif private.has_role(array['super_admin','admin','booking_staff']) then cid:=(data->>'customer_id')::uuid;
  else raise exception 'Permission denied'; end if;
  if not exists(select 1 from public.customers where id=cid) then raise exception 'Customer required'; end if;
  if jsonb_typeof(data->'travelers')<>'array' or jsonb_array_length(data->'travelers') not between 1 and 30 then raise exception 'Add 1 to 30 travelers'; end if;
  used:=jsonb_array_length(data->'travelers');
  if nullif(data->>'package_id','') is not null then
   select * into pkg from public.packages where id=(data->>'package_id')::uuid and published and not archived for share;
   if not found or pkg.start_date<today then raise exception 'Package unavailable'; end if;
  end if;
  if not exists(select 1 from public.services where id=coalesce(pkg.service_id,(data->>'service_id')::uuid) and active) then raise exception 'Service unavailable'; end if;
  if r='customer' and coalesce(pkg.start_date,(data->>'departure_at')::timestamptz::date)<today then raise exception 'Choose an upcoming departure'; end if;
  insert into public.bookings(customer_id,service_id,package_id,origin,destination,departure_at,return_date,travelers_count,base_amount,notes,created_by) values(cid,coalesce(pkg.service_id,(data->>'service_id')::uuid),pkg.id,coalesce(data->>'origin',''),coalesce(pkg.destination,data->>'destination'),coalesce(pkg.start_date::timestamp at time zone 'Asia/Karachi',(data->>'departure_at')::timestamptz),coalesce(pkg.end_date,nullif(data->>'return_date','')::date),used,coalesce(pkg.price*used,0),left(coalesce(data->>'notes',''),3000),actor) returning * into b;
  for item in select * from jsonb_array_elements(data->'travelers') loop insert into public.travelers(booking_id,full_name,date_of_birth,nationality,passport_number) values(b.id,trim(item->>'full_name'),nullif(item->>'date_of_birth','')::date,coalesce(item->>'nationality','Pakistan'),left(coalesce(item->>'passport_number',''),50)); end loop;
  bid:=b.id; eid:=b.id; perform private.notify(bid,'booking','New booking request');
 elsif action in ('booking_update','booking_cancel','preparation_update','traveler_update','payment_create','payment_reverse','refund_create','refund_update','document_reserve') then
  bid:=(data->>'booking_id')::uuid;
  select * into b from public.bookings where id=bid for update;
  if not found or not private.can_booking(bid) then raise exception 'Booking not available'; end if;
  eid:=bid; before_row:=to_jsonb(b);
  select coalesce(sum(p.amount),0) into paid from public.payments p where booking_id=bid and reversed_at is null;
  select coalesce(sum(x.amount),0) into reserved from public.refunds x where booking_id=bid and status<>'rejected';
  if action='booking_update' then
   if not private.has_role(array['super_admin','admin','booking_staff']) then raise exception 'Permission denied'; end if;
   target:=data->>'status';
   if b.status in ('cancelled','completed') then raise exception 'Closed booking cannot be edited'; end if;
   if target='cancelled' then raise exception 'Use cancellation workflow'; end if;
   if b.invoice_number is null and target not in ('inquiry','pending','confirmed') then raise exception 'Confirm the quotation first'; end if;
   if b.invoice_number is not null and (target in ('inquiry','pending') or b.base_amount<>(data->>'base_amount')::bigint or b.discount<>(data->>'discount')::bigint or b.departure_at<>(data->>'departure_at')::timestamptz) then raise exception 'Confirmed pricing and travel date are locked; cancel and rebook for corrections'; end if;
   if b.invoice_number is null and target='confirmed' then
    if b.package_id is not null then
     select * into pkg from public.packages where id=b.package_id for update;
     select coalesce(sum(travelers_count),0) into used from public.bookings where package_id=pkg.id and invoice_number is not null and status<>'cancelled';
     if used+b.travelers_count>pkg.capacity or pkg.archived or not pkg.published then raise exception 'Not enough available seats'; end if;
     if (data->>'departure_at')::timestamptz<>b.departure_at then raise exception 'Package departure date is fixed'; end if;
    end if;
    b.invoice_number:='INV-'||lpad(nextval('public.document_number')::text,7,'0'); b.invoiced_at:=now();
   end if;
   update public.bookings set base_amount=(data->>'base_amount')::bigint,discount=(data->>'discount')::bigint,status=target,due_date=nullif(data->>'due_date','')::date,notes=left(coalesce(data->>'notes',''),3000),departure_at=(data->>'departure_at')::timestamptz,invoice_number=b.invoice_number,invoiced_at=b.invoiced_at,updated_at=now() where id=bid returning * into b;
   if before_row->>'invoice_number' is null and b.invoice_number is not null and b.total>0 then insert into public.account_entries(booking_id,customer_id,kind,reference,debit,posted_on) values(bid,b.customer_id,'invoice',b.invoice_number,b.total,today); end if;
   perform private.notify(bid,'booking','Booking status: '||b.status);
  elsif action='traveler_update' then
   if not private.has_role(array['super_admin','admin','booking_staff']) and not (private.own_customer(b.customer_id) and b.invoice_number is null) then raise exception 'Permission denied'; end if;
   if b.status in ('cancelled','completed') then raise exception 'Booking is closed'; end if;
   update public.travelers set full_name=trim(data->>'full_name'),date_of_birth=nullif(data->>'date_of_birth','')::date,nationality=data->>'nationality',passport_number=left(coalesce(data->>'passport_number',''),50) where id=(data->>'id')::uuid and booking_id=bid returning id into eid; if not found then raise exception 'Traveler not found'; end if;
  elsif action='preparation_update' then
   if not private.has_role(array['super_admin','admin','booking_staff','visa_staff']) then raise exception 'Permission denied'; end if;
   if b.invoice_number is null or b.status in ('cancelled','completed') then raise exception 'An active confirmed booking is required'; end if;
   target:=data->>'preparation';
   if b.preparation in ('printed','issued') and target not in ('printed','issued') and (not private.admin() or length(trim(coalesce(data->>'reason','')))<5) then raise exception 'Admin and a reason are required to reopen preparation'; end if;
   if target in ('ready_to_print','printed','issued') and not exists(select 1 from public.booking_documents l join public.documents d on d.id=l.document_id where l.booking_id=bid and d.kind in ('ticket','boarding_pass','voucher') and d.status='approved' and (d.expiry_date is null or d.expiry_date>=today)) then raise exception 'Upload and approve an actual ticket, boarding pass or voucher first'; end if;
   update public.bookings set preparation=target,updated_at=now() where id=bid; perform private.notify(bid,'preparation','Travel preparation: '||target);
  elsif action='payment_create' then
   if not private.has_role(array['super_admin','admin','accounts_staff']) then raise exception 'Permission denied'; end if;
   amount:=(data->>'amount')::bigint;
   if b.invoice_number is null or amount<=0 or amount>(case when b.status='cancelled' then b.cancellation_fee else b.total end)-paid+(select coalesce(sum(completed_refund.amount),0) from public.refunds completed_refund where completed_refund.booking_id=bid and completed_refund.status='completed') then raise exception 'Payment must be positive and no more than the confirmed outstanding balance'; end if;
   if data->>'method'<>'cash' and length(trim(coalesce(data->>'reference','')))<2 then raise exception 'Transaction reference required'; end if;
   insert into public.payments(booking_id,amount,method,reference,paid_at,notes,created_by) values(bid,amount,data->>'method',coalesce(data->>'reference',''),(data->>'paid_at')::date,coalesce(data->>'notes',''),actor) returning * into pay; eid:=pay.id;
   insert into public.account_entries(booking_id,customer_id,kind,reference,credit,posted_on) values(bid,b.customer_id,'payment',pay.receipt_number,amount,pay.paid_at); perform private.notify(bid,'payment','Payment recorded: '||pay.receipt_number);
  elsif action='payment_reverse' then
   if not private.admin() then raise exception 'Only an administrator can reverse payments'; end if;
   select * into pay from public.payments where id=(data->>'id')::uuid and booking_id=bid and reversed_at is null for update;
   if not found or length(trim(coalesce(data->>'reason','')))<5 then raise exception 'Valid payment and correction reason required'; end if;
   if paid-pay.amount<reserved then raise exception 'Payment supports a pending or completed refund and cannot be reversed'; end if;
   update public.payments set reversed_at=now(),reversal_reason=data->>'reason' where id=pay.id; eid:=pay.id;
   insert into public.account_entries(booking_id,customer_id,kind,reference,debit,posted_on) values(bid,b.customer_id,'payment_reversal',pay.receipt_number,pay.amount,today); perform private.notify(bid,'payment','Payment reversed: '||pay.receipt_number);
  elsif action='booking_cancel' then
   if not private.has_role(array['super_admin','admin','booking_staff']) then raise exception 'Permission denied'; end if;
   fee:=(data->>'cancellation_fee')::bigint;
   if b.status in ('cancelled','completed') or length(trim(coalesce(data->>'reason','')))<5 or fee<0 or fee>b.total or (b.invoice_number is null and fee<>0) then raise exception 'Valid open booking, cancellation charge and reason required'; end if;
   if b.package_id is not null then perform 1 from public.packages where id=b.package_id for update; end if;
   update public.bookings set status='cancelled',cancelled_at=now(),cancellation_reason=data->>'reason',cancellation_fee=fee,updated_at=now() where id=bid;
   if b.invoice_number is not null and b.total>fee then insert into public.account_entries(booking_id,customer_id,kind,reference,credit,posted_on) values(bid,b.customer_id,'cancellation_credit','CR-'||b.number,b.total-fee,today); end if;
   perform private.notify(bid,'booking','Booking cancelled; refunds require separate approval');
  elsif action='refund_create' then
   if not private.has_role(array['super_admin','admin','accounts_staff']) then raise exception 'Permission denied'; end if;
   amount:=(data->>'amount')::bigint;
   if b.status<>'cancelled' or amount<=0 or amount>paid-b.cancellation_fee-reserved or length(trim(coalesce(data->>'reason','')))<5 then raise exception 'Refund exceeds available credit or is missing a reason'; end if;
   insert into public.refunds(booking_id,amount,reason,created_by) values(bid,amount,data->>'reason',actor) returning id into eid; perform private.notify(bid,'refund','Refund requested');
  elsif action='refund_update' then
   if not private.has_role(array['super_admin','admin','accounts_staff']) then raise exception 'Permission denied'; end if;
   select * into ref from public.refunds where id=(data->>'id')::uuid and booking_id=bid for update;
   target:=data->>'status';
   if not found or ref.status in ('completed','rejected') or target not in ('approved','processing','completed','rejected') or (ref.status='requested' and target not in ('approved','rejected')) then raise exception 'Invalid refund transition'; end if;
   if target in ('approved','rejected') and not private.admin() then raise exception 'Admin approval is required'; end if;
   if target='completed' and (nullif(data->>'method','') is null or nullif(data->>'paid_at','') is null or (data->>'method'<>'cash' and length(trim(coalesce(data->>'reference','')))<2)) then raise exception 'Record the actual refund method, date and reference'; end if;
   update public.refunds set status=target,method=nullif(data->>'method',''),reference=coalesce(data->>'reference',''),paid_at=case when target='completed' then (data->>'paid_at')::date else null end where id=ref.id;
   if target='completed' then insert into public.account_entries(booking_id,customer_id,kind,reference,debit,posted_on) values(bid,b.customer_id,'refund',ref.number,ref.amount,(data->>'paid_at')::date); end if;
   eid:=ref.id; perform private.notify(bid,'refund','Refund status: '||target);
  elsif action='document_reserve' then
   if not private.own_customer(b.customer_id) and not private.has_role(array['super_admin','admin','booking_staff','visa_staff']) then raise exception 'Permission denied'; end if;
   if b.status in ('cancelled','completed') then raise exception 'Booking is closed'; end if;
   if r='customer' and data->>'kind' in ('ticket','boarding_pass','voucher') then raise exception 'Tickets must be uploaded by staff'; end if;
   perform pg_advisory_xact_lock(hashtextextended(b.customer_id::text,1));
   select * into doc from public.documents where customer_id=b.customer_id and sha256=data->>'sha256' and status<>'purged' for update;
   if found then
    if doc.status in ('archived','purging') then raise exception 'This copy is retained for cleanup; contact staff'; end if;
    if doc.kind<>data->>'kind' then raise exception 'This file already exists under a different document type'; end if;
    if doc.status='uploading' and (doc.uploader_id<>actor or doc.created_at<now()-interval '24 hours') then raise exception 'An earlier upload needs cleanup before retrying'; end if;
   else
    if (select count(*) from public.documents where customer_id=b.customer_id and status not in ('purged','archived','purging'))>=50 then raise exception 'Customer document limit reached; ask staff to archive old documents'; end if;
    eid:=gen_random_uuid();
    insert into public.documents(id,customer_id,uploader_id,kind,original_name,path,mime,size_bytes,sha256,expiry_date) values(eid,b.customer_id,actor,data->>'kind',left(data->>'original_name',200),b.customer_id::text||'/'||eid::text,data->>'mime',(data->>'size_bytes')::integer,data->>'sha256',nullif(data->>'expiry_date','')::date) returning * into doc;
   end if;
   insert into public.booking_documents values(bid,doc.id) on conflict do nothing; eid:=doc.id; result:=to_jsonb(doc);
  end if;
 elsif action='expense_create' then
  if not private.has_role(array['super_admin','admin','accounts_staff']) then raise exception 'Permission denied'; end if;
  if data->>'method'<>'cash' and length(trim(coalesce(data->>'reference','')))<2 then raise exception 'Transaction reference required'; end if;
  bid:=nullif(data->>'booking_id','')::uuid; if bid is not null and not private.can_booking(bid) then raise exception 'Booking unavailable'; end if;
  insert into public.expenses(booking_id,kind,category,description,amount,paid_at,method,reference,created_by) values(bid,data->>'kind',data->>'category',data->>'description',(data->>'amount')::bigint,(data->>'paid_at')::date,data->>'method',coalesce(data->>'reference',''),actor) returning id into eid;
 elsif action='expense_reverse' then
  if not private.admin() then raise exception 'Permission denied'; end if;
  select * into exp from public.expenses where id=(data->>'id')::uuid and reversed_at is null for update;
  if not found or length(trim(coalesce(data->>'reason','')))<5 then raise exception 'Valid expense and reason required'; end if;
  eid:=exp.id; bid:=exp.booking_id; before_row:=to_jsonb(exp); update public.expenses set reversed_at=now(),reversal_reason=data->>'reason' where id=eid;
 elsif action in ('document_review','document_archive') then
  eid:=(data->>'id')::uuid; select * into doc from public.documents where id=eid for update;
  if not found or not private.can_document(eid) then raise exception 'Document unavailable'; end if;
  before_row:=to_jsonb(doc);
  if action='document_review' then
   if not private.has_role(array['super_admin','admin','booking_staff','visa_staff']) or doc.status not in ('pending','approved','rejected') then raise exception 'Permission denied'; end if;
   target:=data->>'status'; if target not in ('approved','rejected') or (target='rejected' and length(trim(coalesce(data->>'reason','')))<5) or (target='approved' and doc.expiry_date<today) then raise exception 'Valid review status and rejection reason required; expired documents cannot be approved'; end if;
   update public.documents set status=target,rejection_reason=case when target='rejected' then data->>'reason' else null end where id=eid;
   for bid in select booking_id from public.booking_documents where document_id=eid loop perform private.notify(bid,'document','Document '||target||': '||doc.kind); end loop;
  else
   if not private.admin() or length(trim(coalesce(data->>'reason','')))<5 or exists(select 1 from public.booking_documents l join public.bookings b2 on b2.id=l.booking_id where l.document_id=eid and b2.status not in ('cancelled','completed')) then raise exception 'Admin, reason and closed linked bookings required'; end if;
   if doc.status not in ('pending','approved','rejected') then raise exception 'Document cannot be archived'; end if;
   update public.documents set status='archived',archived_at=now() where id=eid;
  end if;
 elsif action='notification_read' then
  eid:=(data->>'id')::uuid; update public.notifications set read_at=now() where id=eid and recipient_id=actor and (booking_id is null or private.can_booking(booking_id)); if not found then raise exception 'Notification unavailable'; end if;
 elsif action='staff_save' then
  if r<>'super_admin' then raise exception 'Only Super Admin can manage staff'; end if;
  perform pg_advisory_xact_lock(732099);
  select u.id into eid from auth.users u where lower(u.email)=lower(trim(data->>'email')) and u.email_confirmed_at is not null;
  if eid is null then raise exception 'Register and verify this email first'; end if;
  if eid=actor then raise exception 'You cannot change your own access'; end if;
  select to_jsonb(p) into before_row from public.profiles p where id=eid;
  if before_row->>'role'='super_admin' and (data->>'role'<>'super_admin' or not (data->>'active')::boolean) and (select count(*) from public.profiles where role='super_admin' and active)<=1 then raise exception 'An active Super Admin is required'; end if;
  update public.profiles set role=data->>'role',active=(data->>'active')::boolean where id=eid;
 elsif action='review_save' then
  if nullif(data->>'id','') is not null then
   if not private.admin() then raise exception 'Permission denied'; end if;
   eid:=(data->>'id')::uuid; update public.reviews set published=coalesce((data->>'published')::boolean,false) and consent where id=eid; if not found then raise exception 'Review unavailable'; end if;
  else
   bid:=(data->>'booking_id')::uuid; select * into b from public.bookings where id=bid;
   if not private.own_customer(b.customer_id) or b.status<>'completed' then raise exception 'Only the customer of a completed booking can leave a review'; end if;
   insert into public.reviews(customer_id,booking_id,author,rating,content,consent) select b.customer_id,bid,full_name,(data->>'rating')::integer,data->>'content',coalesce((data->>'consent')::boolean,false) from public.customers where id=b.customer_id returning id into eid;
  end if;
 elsif action='gallery_save' then
  if not private.admin() then raise exception 'Permission denied'; end if;
  eid:=coalesce(nullif(data->>'id','')::uuid,gen_random_uuid()); insert into public.gallery(id,title,title_ur,image,published) values(eid,data->>'title',coalesce(data->>'title_ur',''),data->>'image',coalesce((data->>'published')::boolean,false)) on conflict(id) do update set title=excluded.title,title_ur=excluded.title_ur,image=excluded.image,published=excluded.published;
 elsif action='settings_save' then
  if not private.admin() then raise exception 'Permission denied'; end if;
  update public.site_settings set value=jsonb_build_object('headline',left(coalesce(data->>'headline',''),200),'headline_ur',left(coalesce(data->>'headline_ur',''),200),'about',left(coalesce(data->>'about',''),2000),'about_ur',left(coalesce(data->>'about_ur',''),2000),'contact',left(coalesce(data->>'contact','Faisal'),100),'phone',left(coalesce(data->>'phone','+923049276918'),40),'whatsapp',left(coalesce(data->>'whatsapp','923049276918'),30),'address',left(coalesce(data->>'address','Timergara, Lower Dir'),500)) where id='public';
 else raise exception 'Unknown operation'; end if;
 if bid is not null then select to_jsonb(x) into row_data from public.bookings x where id=bid; end if;
 if action<>'notification_read' then perform private.audit(action,split_part(action,'_',1),eid,bid,before_row,coalesce(row_data,data)-'sha256'-'passport_number'); end if;
 result:=coalesce(result,jsonb_build_object('id',eid,'booking_id',bid));
 insert into private.requests values(actor,request_id,fingerprint,result,now());
 return result;
end$$;
revoke all on function public.agency_command(text,jsonb,uuid) from public,anon;
grant execute on function public.agency_command(text,jsonb,uuid) to authenticated;
