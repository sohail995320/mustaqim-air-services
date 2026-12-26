-- Run once in Supabase SQL Editor after registering and verifying your own email.
-- Replace only the email below. Never put a password here.
do $$declare uid uuid; begin
 if exists(select 1 from public.profiles where role='super_admin' and active) then raise exception 'Super Admin already exists. Use Staff management.'; end if;
 select id into uid from auth.users where lower(email)=lower('REPLACE_WITH_YOUR_VERIFIED_EMAIL') and email_confirmed_at is not null;
 if uid is null then raise exception 'Verified account not found'; end if;
 update public.profiles set role='super_admin' where id=uid;
 insert into public.audit_logs(actor_id,action,entity,entity_id) values(uid,'bootstrap_super_admin','profile',uid);
end$$;
