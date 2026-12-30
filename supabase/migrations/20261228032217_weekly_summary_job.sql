-- Job-only weekly summaries. This migration does not schedule or send email.
create extension if not exists pg_cron;
create extension if not exists pg_net;
create table private.weekly_summary_runs (
  id uuid primary key default gen_random_uuid(),
  mode text not null check (mode in ('weekly','test')),
  period_end timestamptz not null,
  snapshot jsonb not null,
  status text not null default 'pending' check (status in ('pending','sending','sent','failed')),
  lease_token uuid,
  started_at timestamptz,
  sent_at timestamptz,
  provider_id text,
  unique (mode, period_end)
);
alter table private.weekly_summary_runs enable row level security;
revoke all on private.weekly_summary_runs from public, anon, authenticated, service_role;

create function private.prepare_weekly_summary(p_period_end timestamptz, p_mode text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_start timestamptz;
  v_snapshot jsonb;
  v_run private.weekly_summary_runs%rowtype;
  v_lease uuid;
begin
  -- The job has no human user ID. Only the service role can execute it.
  if current_setting('role', true) <> 'service_role' then
    raise exception using errcode='42501', message='This request is for the email job only.';
  end if;
  if p_mode is null or p_mode not in ('weekly','test') or p_period_end is null
    or p_period_end > clock_timestamp() + interval '1 minute'
    or p_period_end < clock_timestamp() - interval '8 days' then
    raise exception using errcode='22023', message='Choose a valid recent summary period and mode.';
  end if;
  if p_mode = 'weekly' and (extract(isodow from p_period_end at time zone 'America/Detroit') <> 1
    or (p_period_end at time zone 'America/Detroit')::time <> time '09:00') then
    raise exception using errcode='22023', message='Weekly summaries end Monday at 9 AM Detroit time.';
  end if;
  v_start := ((p_period_end at time zone 'America/Detroit') - interval '7 days') at time zone 'America/Detroit';
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('heraccess-summary:' || p_mode || ':' || p_period_end::text, 0));
  select * into v_run from private.weekly_summary_runs where mode=p_mode and period_end=p_period_end for update;
  if not found then
    with stations as (
      select l.id, l.label, b.name as building, l.floor, l.description,
        case when counts.empty > 0 then 'EMPTY' when counts.low > 0 then 'LOW'
          when restock.at is not null then 'AVAILABLE' else 'UNKNOWN' end as stock_status,
        counts.total, counts.latest, restock.at as restocked_at, issue.at is not null as has_issue
      from public.locations l join public.buildings b on b.id=l.building_id
      left join lateral (select r.created_at as at from public.staff_restocks r
        where r.location_id=l.id and r.created_at < p_period_end order by r.created_at desc,r.id desc limit 1) restock on true
      left join lateral (select max(r.created_at) as at from public.staff_issue_resolutions r
        where r.location_id=l.id and r.created_at < p_period_end) resolution on true
      cross join lateral (select count(*) as total,
        count(*) filter(where r.level='EMPTY') as empty,
        count(*) filter(where r.level='LOW') as low,
        max(r.created_at) as latest
        from public.student_reports r where r.location_id=l.id and r.created_at < p_period_end
          and r.created_at > coalesce(restock.at,'-infinity'::timestamptz)) counts
      left join lateral (select max(r.created_at) as at from public.student_reports r
        where r.location_id=l.id and r.level='ISSUE' and r.created_at < p_period_end
          and r.created_at > coalesce(resolution.at,'-infinity'::timestamptz)) issue on true
      where l.is_active and not l.is_placeholder
    )
    select jsonb_build_object(
      'periodStart',v_start,'periodEnd',p_period_end,
      'totals',jsonb_build_object(
        'reports',(select count(*) from public.student_reports where created_at>=v_start and created_at<p_period_end),
        'emptyReports',(select count(*) from public.student_reports where level='EMPTY' and created_at>=v_start and created_at<p_period_end),
        'lowReports',(select count(*) from public.student_reports where level='LOW' and created_at>=v_start and created_at<p_period_end),
        'issueReports',(select count(*) from public.student_reports where level='ISSUE' and created_at>=v_start and created_at<p_period_end),
        'restocks',(select count(*) from public.staff_restocks where created_at>=v_start and created_at<p_period_end),
        'repairs',(select count(*) from public.staff_issue_resolutions where created_at>=v_start and created_at<p_period_end),
        'attention',count(*) filter(where stock_status in ('EMPTY','LOW') or has_issue),
        'empty',count(*) filter(where stock_status='EMPTY'),
        'low',count(*) filter(where stock_status='LOW'),
        'issues',count(*) filter(where has_issue)),
      'stations',coalesce(jsonb_agg(jsonb_build_object(
        'id',id,'label',label,'building',building,'floor',floor,'description',description,
        'stockStatus',stock_status,'reportsSinceRestock',total,'latestReportAt',latest,
        'lastRestockAt',restocked_at,'hasOpenIssue',has_issue) order by building,label)
        filter(where stock_status in ('EMPTY','LOW') or has_issue),'[]'::jsonb)) into v_snapshot from stations;
    insert into private.weekly_summary_runs(mode,period_end,snapshot)
      values(p_mode,p_period_end,v_snapshot) returning * into v_run;
  end if;
  if v_run.status='sent' then return jsonb_build_object('status','sent','deliveryId',v_run.id); end if;
  if v_run.status='sending' and v_run.started_at > clock_timestamp()-interval '2 minutes' then
    return jsonb_build_object('status','busy','deliveryId',v_run.id);
  end if;
  v_lease := gen_random_uuid();
  update private.weekly_summary_runs set status='sending',lease_token=v_lease,started_at=clock_timestamp() where id=v_run.id;
  return jsonb_build_object('status','ready','deliveryId',v_run.id,'leaseToken',v_lease,'snapshot',v_run.snapshot);
end;
$$;

create function private.record_weekly_summary_delivery(p_delivery_id uuid,p_lease_token uuid,p_provider_id text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if current_setting('role',true) <> 'service_role' then
    raise exception using errcode='42501',message='This request is for the email job only.';
  end if;
  if p_provider_id is not null and (length(p_provider_id)=0 or length(p_provider_id)>200) then
    raise exception using errcode='22023',message='Choose a valid delivery receipt.';
  end if;
  update private.weekly_summary_runs set
    status=case when p_provider_id is null then 'failed' else 'sent' end,
    provider_id=p_provider_id,
    sent_at=case when p_provider_id is null then null else clock_timestamp() end,
    lease_token=null
  where id=p_delivery_id and lease_token=p_lease_token and status='sending';
  if not found then raise exception using errcode='22023',message='This email delivery claim is no longer current.'; end if;
  return true;
end;
$$;

create function public.get_weekly_summary_data(p_period_end timestamptz,p_mode text default 'weekly')
returns jsonb language sql security invoker set search_path = '' as $$
  select private.prepare_weekly_summary(p_period_end,p_mode);
$$;
create function public.record_weekly_summary_delivery(p_delivery_id uuid,p_lease_token uuid,p_provider_id text default null)
returns boolean language sql security invoker set search_path = '' as $$
  select private.record_weekly_summary_delivery(p_delivery_id,p_lease_token,p_provider_id);
$$;

revoke all on function private.prepare_weekly_summary(timestamptz,text),
  private.record_weekly_summary_delivery(uuid,uuid,text),
  public.get_weekly_summary_data(timestamptz,text),
  public.record_weekly_summary_delivery(uuid,uuid,text) from public,anon,authenticated,service_role;
grant usage on schema private to service_role;
grant execute on function private.prepare_weekly_summary(timestamptz,text),
  private.record_weekly_summary_delivery(uuid,uuid,text),
  public.get_weekly_summary_data(timestamptz,text),
  public.record_weekly_summary_delivery(uuid,uuid,text) to service_role;

-- Only the database owner can invoke this helper. Cron runs as that owner.
-- Keys are read inside the database and never embedded in the stored cron command.
create function private.invoke_weekly_summary(p_mode text default 'weekly')
returns bigint language plpgsql security invoker set search_path = '' as $$
declare
  v_url text;
  v_key text;
begin
  if p_mode is null or p_mode not in ('weekly','test','status') then
    raise exception using errcode='22023',message='Choose weekly, test or status.';
  end if;
  if p_mode='weekly' and (extract(isodow from clock_timestamp() at time zone 'America/Detroit') <> 1
    or extract(hour from clock_timestamp() at time zone 'America/Detroit') <> 9) then return null; end if;
  select decrypted_secret into v_url from vault.decrypted_secrets where name='heraccess_weekly_project_url';
  select decrypted_secret into v_key from vault.decrypted_secrets where name='heraccess_weekly_service_role_key';
  if v_url is null or v_url !~ '^https://[a-z0-9]+[.]supabase[.]co$' or v_key is null then
    raise exception using errcode='22023',message='Configure the weekly project URL and service-role key in Vault first.';
  end if;
  return net.http_post(
    url:=v_url || '/functions/v1/weekly-summary',
    headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' || v_key,'apikey',v_key),
    body:=jsonb_build_object('mode',p_mode),
    timeout_milliseconds:=10000
  );
end;
$$;
revoke all on function private.invoke_weekly_summary(text) from public,anon,authenticated,service_role;
