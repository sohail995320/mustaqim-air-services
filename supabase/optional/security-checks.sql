-- Read-only deployment inspection in Supabase SQL Editor; no customer contents.
select tablename,rowsecurity from pg_tables where schemaname='public' order by tablename;
select id,public,file_size_limit,allowed_mime_types from storage.buckets where id in ('customer-documents','agency-media');
select schemaname,tablename,policyname,roles,cmd from pg_policies where schemaname in ('public','storage') order by schemaname,tablename,policyname;
select table_name,privilege_type from information_schema.role_table_grants where grantee in ('anon','authenticated') and table_schema='public' and privilege_type in ('INSERT','UPDATE','DELETE','TRUNCATE'); -- expect zero rows
select p.proname,has_function_privilege('anon',p.oid,'EXECUTE') anon_execute,has_function_privilege('authenticated',p.oid,'EXECUTE') authenticated_execute,p.prosecdef,p.proconfig from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('agency_command','internal_finalize_document','internal_cleanup','internal_mark_purged','public_catalog');
-- internal_*: both false. agency_command: anon false/auth true. public_catalog: both true.
select count(*) active_super_admins from public.profiles where role='super_admin' and active;
-- Migration 007 checks. The original command engine must be unreachable from browsers:
select n.nspname,p.proname,has_function_privilege('anon',p.oid,'EXECUTE') anon_execute,has_function_privilege('authenticated',p.oid,'EXECUTE') authenticated_execute
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where p.proname in ('agency_command','khata_statement','ledger_health') and n.nspname in ('public','private') order by 1,2;
-- expect: private.agency_command both false; public.agency_command anon false/auth true; khata_statement anon false/auth true; ledger_health anon false/auth true.
select public.ledger_health(); -- run as an admin session; must show "ok": true
select p.proname,has_function_privilege('authenticated',p.oid,'EXECUTE') authenticated_execute from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='private' and p.proname in ('delete_booking_rows','agency_command'); -- expect false for both
select c.relname,c.relrowsecurity from pg_class c where c.relname in ('payable_parties','payable_entries'); -- expect true for both
select has_table_privilege('authenticated','public.payable_entries','INSERT') can_insert; -- expect false
