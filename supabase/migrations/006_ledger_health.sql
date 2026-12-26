-- Additive hardening. Safe to run once after 001-005. Do not edit older migrations.
-- 1) Ledger health check: proves the customer ledger (account_entries) equals the
--    balance shown on every booking. Read-only; admins and accounts staff only.
create function public.ledger_health() returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare bad jsonb; total_entries bigint; ledger_total bigint; balance_total bigint;
begin
 if not private.has_role(array['super_admin','admin','accounts_staff']) then raise exception 'Permission denied'; end if;
 select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into bad from (
  select b.id booking_id,b.number,b.balance view_balance,coalesce(l.net,0)::bigint ledger_balance
  from public.booking_overview b
  left join lateral(select sum(debit-credit) net from public.account_entries e where e.booking_id=b.id) l on true
  where b.balance<>coalesce(l.net,0) limit 100) x;
 select count(*),coalesce(sum(debit-credit),0) into total_entries,ledger_total from public.account_entries;
 select coalesce(sum(balance),0) into balance_total from public.booking_overview;
 return jsonb_build_object('ok',jsonb_array_length(bad)=0 and ledger_total=balance_total,'entries',total_entries,'ledger_total',ledger_total,'booking_balance_total',balance_total,'mismatches',bad);
end$$;
revoke all on function public.ledger_health() from public,anon;
grant execute on function public.ledger_health() to authenticated;

-- 2) Idempotency keys older than 90 days are no longer needed; keeps the free database small.
create function private.purge_requests() returns void language sql security definer set search_path='' as $$
 delete from private.requests where created_at<now()-interval '90 days'$$;
revoke execute on function private.purge_requests() from public,anon,authenticated;
