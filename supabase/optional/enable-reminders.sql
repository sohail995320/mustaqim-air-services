-- Optional; enable pg_cron in the Supabase dashboard first. Hourly while database runs.
select cron.schedule('agency-hourly-reminders','5 * * * *','select private.reconcile_all()');
select cron.schedule('agency-cron-history-cleanup','20 3 * * *', $$delete from cron.job_run_details where end_time < now()-interval '14 days'$$);
-- Run once; inspect cron.job and cron.job_run_details. Paused projects do not run jobs.
-- Optional: monthly cleanup of old idempotency keys (migration 006).
select cron.schedule('agency-request-key-cleanup','40 3 1 * *','select private.purge_requests()');
