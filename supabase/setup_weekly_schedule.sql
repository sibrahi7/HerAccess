-- Run after a real test email has arrived and WEEKLY_EMAIL_ENABLED is true.
-- Apply the weekly_summary_job migration first and configure the two Vault values.
do $$
begin
  if not exists(select 1 from vault.secrets where name='heraccess_weekly_project_url')
    or not exists(select 1 from vault.secrets where name='heraccess_weekly_service_role_key') then
    raise exception 'Configure the weekly summary Vault values before scheduling.';
  end if;
end;
$$;

-- The helper checks America/Detroit before doing any HTTP work. The extra ticks
-- within Monday's 9 AM hour allow retries; the saved claim prevents duplicate mail.
select cron.schedule(
  'heraccess-weekly-summary',
  '*/15 * * * *',
  $job$select private.invoke_weekly_summary('weekly');$job$
);
