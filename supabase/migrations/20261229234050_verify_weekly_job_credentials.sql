-- Verify a job caller through the Data API instead of requiring every valid
-- service JWT to equal the runtime's canonical environment value byte-for-byte.
create function public.weekly_summary_job_identity()
returns boolean language sql stable security invoker set search_path = '' as $$
  select current_user = 'service_role';
$$;
revoke all on function public.weekly_summary_job_identity() from public,anon,authenticated,service_role;
grant execute on function public.weekly_summary_job_identity() to service_role;
