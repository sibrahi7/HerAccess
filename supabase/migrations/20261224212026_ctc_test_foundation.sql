-- HerAccess development foundation. No scheduled jobs, invitations, or report emails.
-- All raw tables deny client access; pages call the six application RPCs below.
create schema if not exists private;
create schema if not exists extensions;
create extension if not exists postgis with schema extensions;

create table public.buildings (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  name text not null check (length(name) between 1 and 200),
  region text not null,
  pending jsonb not null default '[]'::jsonb check (jsonb_typeof(pending) = 'array')
);
create table public.locations (
  id text primary key check (id ~ '^ctc-[a-z0-9-]+$'),
  building_id text not null references public.buildings(id),
  floor text,
  description text not null check (length(description) between 1 and 500),
  label text not null,
  fixture text not null check (fixture in ('dispenser', 'basket', 'unspecified')),
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  is_active boolean not null default true,
  is_placeholder boolean not null default false,
  check ((latitude is null) = (longitude is null))
);
create index locations_building_idx on public.locations(building_id);
create table public.student_reports (
  id bigint generated always as identity primary key,
  location_id text not null references public.locations(id),
  level text not null check (level in ('EMPTY', 'LOW', 'ISSUE')),
  note text check (length(note) <= 500),
  created_at timestamptz not null default clock_timestamp(),
  check (level = 'ISSUE' or note is null)
);
create index student_reports_location_time_idx on public.student_reports(location_id, created_at desc, id desc);
create table public.approved_staff (
  email text primary key check (email = lower(btrim(email)) and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  role text not null check (role in ('admin', 'staff')),
  is_active boolean not null default true,
  is_permanent_admin boolean not null default false,
  created_at timestamptz not null default clock_timestamp(),
  check (not is_permanent_admin or (role = 'admin' and is_active))
);
create table public.staff_restocks (
  id bigint generated always as identity primary key,
  location_id text not null references public.locations(id),
  actor_id uuid not null,
  actor_email text not null,
  note text check (length(note) <= 500),
  created_at timestamptz not null default clock_timestamp()
);
create index staff_restocks_location_time_idx on public.staff_restocks(location_id, created_at desc, id desc);
create table public.staff_issue_resolutions (
  id bigint generated always as identity primary key,
  location_id text not null references public.locations(id),
  actor_id uuid not null,
  actor_email text not null,
  note text check (length(note) <= 500),
  created_at timestamptz not null default clock_timestamp()
);
create index staff_resolutions_location_time_idx on public.staff_issue_resolutions(location_id, created_at desc, id desc);
create table public.staff_history (
  id bigint generated always as identity primary key,
  actor_id uuid,
  actor_email text not null,
  target_email text not null,
  before_value jsonb,
  after_value jsonb,
  created_at timestamptz not null default clock_timestamp()
);

alter table public.buildings enable row level security;
alter table public.locations enable row level security;
alter table public.student_reports enable row level security;
alter table public.approved_staff enable row level security;
alter table public.staff_restocks enable row level security;
alter table public.staff_issue_resolutions enable row level security;
alter table public.staff_history enable row level security;
revoke all on public.buildings, public.locations, public.student_reports, public.approved_staff,
  public.staff_restocks, public.staff_issue_resolutions, public.staff_history from public, anon, authenticated, service_role;
revoke all on sequence public.student_reports_id_seq, public.staff_restocks_id_seq,
  public.staff_issue_resolutions_id_seq, public.staff_history_id_seq from public, anon, authenticated, service_role;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

create function private.prevent_mutation() returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception using errcode = '42501', message = 'History is append-only. Add a new record instead.';
end;
$$;
create trigger reports_immutable before update or delete on public.student_reports for each row execute function private.prevent_mutation();
create trigger reports_no_truncate before truncate on public.student_reports for each statement execute function private.prevent_mutation();
create trigger restocks_immutable before update or delete on public.staff_restocks for each row execute function private.prevent_mutation();
create trigger restocks_no_truncate before truncate on public.staff_restocks for each statement execute function private.prevent_mutation();
create trigger resolutions_immutable before update or delete on public.staff_issue_resolutions for each row execute function private.prevent_mutation();
create trigger resolutions_no_truncate before truncate on public.staff_issue_resolutions for each statement execute function private.prevent_mutation();
create trigger staff_history_immutable before update or delete on public.staff_history for each row execute function private.prevent_mutation();
create trigger staff_history_no_truncate before truncate on public.staff_history for each statement execute function private.prevent_mutation();
create trigger locations_no_delete before delete on public.locations for each row execute function private.prevent_mutation();
create trigger locations_no_truncate before truncate on public.locations for each statement execute function private.prevent_mutation();

create function private.require_staff(p_admin boolean default false) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_email text; v_role text;
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Sign in with an approved staff email.';
  end if;
  select lower(u.email), s.role into v_email, v_role
    from auth.users u join public.approved_staff s on s.email = lower(u.email)
    where u.id = auth.uid() and u.email_confirmed_at is not null and s.is_active;
  if v_role is null or (p_admin and v_role <> 'admin') then
    raise exception using errcode = '42501', message = 'Your account does not have access to this staff action.';
  end if;
  return jsonb_build_object('id', auth.uid(), 'email', v_email, 'role', v_role);
end;
$$;

create function private.guard_staff_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(246026);
  if tg_op = 'DELETE' then
    raise exception using errcode = '42501', message = 'Remove staff access by marking the account inactive.';
  end if;
  if tg_op = 'UPDATE' then
    if old.is_permanent_admin and (not new.is_permanent_admin or not new.is_active or new.role <> 'admin' or new.email <> old.email) then
      raise exception using errcode = '42501', message = 'The permanent WRC admin cannot be removed or demoted.';
    end if;
    if old.is_active and old.role = 'admin' and (not new.is_active or new.role <> 'admin')
      and not exists (select 1 from public.approved_staff s where s.is_active and s.role = 'admin' and s.email <> old.email) then
      raise exception using errcode = '42501', message = 'The last active admin cannot be removed or demoted.';
    end if;
  end if;
  return new;
end;
$$;
create trigger staff_change_guard before insert or update or delete on public.approved_staff for each row execute function private.guard_staff_change();
create trigger staff_no_truncate before truncate on public.approved_staff for each statement execute function private.prevent_mutation();

create function private.audit_staff_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_email text;
begin
  select email into v_email from auth.users where id = auth.uid();
  insert into public.staff_history(actor_id, actor_email, target_email, before_value, after_value)
    values (auth.uid(), coalesce(v_email, 'Database setup'), new.email,
      case when tg_op = 'INSERT' then null else to_jsonb(old) end, to_jsonb(new));
  return new;
end;
$$;
create trigger staff_change_audit after insert or update on public.approved_staff for each row execute function private.audit_staff_change();

-- Account creation and new authentication tokens require an active approved email.
-- No user metadata is used to decide authorization.
create function private.guard_auth_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.email is distinct from old.email
    or new.recovery_token is distinct from old.recovery_token
    or new.confirmation_token is distinct from old.confirmation_token
    or new.email_change_token_new is distinct from old.email_change_token_new then
    if not exists (select 1 from public.approved_staff s where s.email = lower(new.email) and s.is_active) then
      raise exception using errcode = '42501', message = 'Only approved staff can sign in.';
    end if;
  end if;
  return new;
end;
$$;
create trigger ctc_approved_auth_email before insert or update on auth.users for each row execute function private.guard_auth_email();

create function private.location_json(p_id text) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', l.id, 'buildingId', b.id, 'buildingName', b.name, 'region', b.region,
    'floor', l.floor, 'description', l.description, 'label', l.label, 'fixture', l.fixture,
    'latitude', l.latitude, 'longitude', l.longitude)
  from public.locations l join public.buildings b on b.id = l.building_id where l.id = p_id;
$$;

create function private.station_rows() returns table (
  location_id text, location_json jsonb, stock_status text, reports_count bigint,
  counts_json jsonb, latest_report_at timestamptz, last_restock_at timestamptz,
  last_restock_json jsonb, open_issue_json jsonb
) language sql stable set search_path = '' as $$
  select l.id, private.location_json(l.id),
    case when c.empty_count > 0 then 'EMPTY' when c.low_count > 0 then 'LOW'
      when r.created_at is null then 'UNKNOWN' else 'AVAILABLE' end,
    c.total_count, jsonb_build_object('empty', c.empty_count, 'low', c.low_count, 'issues', c.issue_count),
    (select max(sr.created_at) from public.student_reports sr where sr.location_id = l.id),
    r.created_at,
    case when r.id is null then null else jsonb_strip_nulls(jsonb_build_object('at', r.created_at, 'actor', r.actor_email, 'note', r.note)) end,
    case when issue.id is null then null else jsonb_build_object('at', issue.created_at, 'note', coalesce(issue.note, 'A technical issue was reported.')) end
  from public.locations l
  left join lateral (select rr.* from public.staff_restocks rr where rr.location_id = l.id order by rr.created_at desc, rr.id desc limit 1) r on true
  left join lateral (select max(z.created_at) at from public.staff_issue_resolutions z where z.location_id = l.id) resolution on true
  cross join lateral (select count(*) total_count,
    count(*) filter (where sr.level = 'EMPTY') empty_count,
    count(*) filter (where sr.level = 'LOW') low_count,
    count(*) filter (where sr.level = 'ISSUE') issue_count
    from public.student_reports sr where sr.location_id = l.id and sr.created_at > coalesce(r.created_at, '-infinity'::timestamptz)) c
  left join lateral (select sr.id, sr.created_at, sr.note from public.student_reports sr
    where sr.location_id = l.id and sr.level = 'ISSUE' and sr.created_at > coalesce(resolution.at, '-infinity'::timestamptz)
    order by sr.created_at desc, sr.id desc limit 1) issue on true
  where l.is_active and not l.is_placeholder;
$$;

create function private.activity_rows() returns table(id text, location_id text, kind text, at timestamptz, actor text, note text)
language sql stable set search_path = '' as $$
  select 'report-' || r.id::text, r.location_id, 'REPORT_' || r.level, r.created_at, 'Anonymous student', r.note from public.student_reports r
  union all select 'restock-' || r.id::text, r.location_id, 'RESTOCK', r.created_at, r.actor_email, r.note from public.staff_restocks r
  union all select 'resolution-' || r.id::text, r.location_id, 'RESOLVE_ISSUE', r.created_at, r.actor_email, r.note from public.staff_issue_resolutions r;
$$;
create function private.station_history(p_id text) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', a.id, 'locationId', a.location_id, 'kind', a.kind, 'at', a.at, 'actor', a.actor, 'note', a.note)) order by a.at desc, a.id desc), '[]'::jsonb)
  from (select * from private.activity_rows() where location_id = p_id order by at desc, id desc limit 30) a;
$$;
create function private.public_statuses() returns jsonb language sql stable security definer set search_path = '' as $$
  with rows as materialized (select * from private.station_rows())
  select jsonb_build_object('locations', coalesce(jsonb_agg(
    s.location_json || jsonb_build_object('stockStatus', s.stock_status, 'lastRestockedAt', s.last_restock_at,
      'hasOpenIssue', s.open_issue_json is not null,
      'nearestLocation', (select jsonb_build_object('id', other.location_id, 'label', other.location_json->>'label')
        from rows other join public.locations target on target.id = other.location_id
        join public.locations origin on origin.id = s.location_id
        where other.location_id <> s.location_id and other.stock_status = 'AVAILABLE' and other.open_issue_json is null
          and (target.building_id = origin.building_id or (target.latitude is not null and origin.latitude is not null))
        order by (target.building_id = origin.building_id) desc,
          extensions.st_distance(extensions.st_setsrid(extensions.st_makepoint(target.longitude, target.latitude), 4326)::extensions.geography,
            extensions.st_setsrid(extensions.st_makepoint(origin.longitude, origin.latitude), 4326)::extensions.geography) nulls last,
          target.label limit 1)) order by s.location_json->>'label'), '[]'::jsonb),
    'asOf', now()) from rows s;
$$;

create function private.submit_report(p_location_id text, p_level text, p_note text default '', p_trap text default '') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_count bigint; v_time timestamptz;
begin
  if coalesce(p_trap, '') <> '' then return jsonb_build_object('accepted', true, 'location', null); end if;
  if p_level is null or p_level not in ('EMPTY', 'LOW', 'ISSUE') or p_location_id is null then
    raise exception using errcode = '22023', message = 'Choose a valid location and report option.';
  end if;
  if length(coalesce(p_note, '')) > 500 then raise exception using errcode = '22023', message = 'Keep the note to 500 characters or fewer.'; end if;
  perform 1 from public.locations where id = p_location_id and is_active and not is_placeholder for update;
  if not found then raise exception using errcode = '22023', message = 'This location is unavailable. Choose another location.'; end if;
  v_time := clock_timestamp();
  select count(*) into v_count from public.student_reports where location_id = p_location_id and created_at > v_time - interval '1 hour';
  if v_count >= 30 then raise exception using errcode = 'PT429', message = 'Too many reports for this location. Please try again later.'; end if;
  insert into public.student_reports(location_id, level, note, created_at) values (p_location_id, p_level,
    case when p_level = 'ISSUE' then nullif(btrim(p_note), '') else null end, v_time);
  return jsonb_build_object('accepted', true, 'location', (select value from jsonb_array_elements(private.public_statuses()->'locations') where value->>'id' = p_location_id));
end;
$$;

create function private.staff_overview() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_user jsonb; v_result jsonb;
begin
  v_user := private.require_staff();
  with rows as materialized (select * from private.station_rows())
  select jsonb_build_object('asOf', now(), 'currentUser', v_user,
    'stations', coalesce(jsonb_agg(jsonb_build_object('location', s.location_json, 'stockStatus', s.stock_status,
      'reportsSinceRestock', s.reports_count, 'reportCounts', s.counts_json, 'latestReportAt', s.latest_report_at,
      'lastRestock', s.last_restock_json, 'openIssue', s.open_issue_json, 'history', private.station_history(s.location_id))
      order by s.location_json->>'label'), '[]'::jsonb),
    'summary', jsonb_build_object('attention', count(*) filter(where s.stock_status in ('EMPTY','LOW') or s.open_issue_json is not null),
      'empty', count(*) filter(where s.stock_status = 'EMPTY'), 'low', count(*) filter(where s.stock_status = 'LOW'),
      'issues', count(*) filter(where s.open_issue_json is not null),
      'restocked', (select count(distinct location_id) from public.staff_restocks where created_at >= now() - interval '7 days')))
  into v_result from rows s;
  return v_result;
end;
$$;
create function private.recent_activity(p_limit integer default 100) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_result jsonb;
begin
  perform private.require_staff();
  if p_limit is null or p_limit < 1 or p_limit > 200 then raise exception using errcode = '22023', message = 'Choose an activity limit between 1 and 200.'; end if;
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', a.id, 'locationId', a.location_id, 'location', private.location_json(a.location_id),
    'kind', a.kind, 'at', a.at, 'actor', a.actor, 'note', a.note)) order by a.at desc, a.id desc), '[]'::jsonb)
    into v_result from (select * from private.activity_rows() order by at desc, id desc limit p_limit) a;
  return v_result;
end;
$$;
create function private.log_station_action(p_location_id text, p_action text, p_note text default '') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user jsonb; v_time timestamptz;
begin
  perform 1 from public.locations where id = p_location_id and is_active and not is_placeholder for update;
  if not found then raise exception using errcode = '22023', message = 'This station is unavailable.'; end if;
  v_user := private.require_staff();
  if p_action is null or p_action not in ('RESTOCK', 'RESOLVE_ISSUE') then raise exception using errcode = '22023', message = 'Choose a restock or issue resolution.'; end if;
  if length(coalesce(p_note, '')) > 500 then raise exception using errcode = '22023', message = 'Keep the staff note to 500 characters or fewer.'; end if;
  v_time := clock_timestamp();
  if p_action = 'RESTOCK' then
    insert into public.staff_restocks(location_id, actor_id, actor_email, note, created_at)
      values (p_location_id, (v_user->>'id')::uuid, v_user->>'email', nullif(btrim(p_note), ''), v_time);
  else
    if not exists (select 1 from private.station_rows() s where s.location_id = p_location_id and s.open_issue_json is not null) then
      raise exception using errcode = '22023', message = 'There is no open technical issue for this station.';
    end if;
    insert into public.staff_issue_resolutions(location_id, actor_id, actor_email, note, created_at)
      values (p_location_id, (v_user->>'id')::uuid, v_user->>'email', nullif(btrim(p_note), ''), v_time);
  end if;
  return private.staff_overview();
end;
$$;

create function private.manage_staff(p_action text default 'LIST', p_email text default '', p_role text default 'staff') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_email text := lower(btrim(coalesce(p_email, ''))); v_result jsonb;
begin
  perform pg_catalog.pg_advisory_xact_lock(246026);
  perform private.require_staff(true);
  if p_action is null or p_action not in ('LIST', 'ADD', 'REMOVE', 'ROLE') then raise exception using errcode = '22023', message = 'Choose a valid staff action.'; end if;
  if p_action <> 'LIST' then
    if length(v_email) > 254 or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or p_role is null or p_role not in ('admin','staff') then
      raise exception using errcode = '22023', message = 'Enter a valid email and staff role.';
    end if;
    if p_action = 'ADD' then
      insert into public.approved_staff(email, role) values(v_email, p_role)
        on conflict(email) do update set is_active = true, role = excluded.role;
    elsif p_action = 'REMOVE' then
      update public.approved_staff set is_active = false where email = v_email;
      if not found then raise exception using errcode = '22023', message = 'This staff email is not on the approved list.'; end if;
    else
      update public.approved_staff set role = p_role where email = v_email and is_active;
      if not found then raise exception using errcode = '22023', message = 'This active staff email was not found.'; end if;
    end if;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('email', email, 'role', role, 'active', is_active, 'permanent', is_permanent_admin) order by email), '[]'::jsonb)
    into v_result from public.approved_staff;
  return v_result;
end;
$$;

-- Thin SECURITY INVOKER facades are the only Data API entry points.
create function public.get_location_statuses() returns jsonb language sql stable security invoker set search_path = '' as $$ select private.public_statuses(); $$;
create function public.submit_report(p_location_id text, p_level text, p_note text default '', p_trap text default '') returns jsonb language sql security invoker set search_path = '' as $$ select private.submit_report(p_location_id, p_level, p_note, p_trap); $$;
create function public.get_staff_overview() returns jsonb language sql stable security invoker set search_path = '' as $$ select private.staff_overview(); $$;
create function public.get_recent_activity(p_limit integer default 100) returns jsonb language sql stable security invoker set search_path = '' as $$ select private.recent_activity(p_limit); $$;
create function public.log_station_action(p_location_id text, p_action text, p_note text default '') returns jsonb language sql security invoker set search_path = '' as $$ select private.log_station_action(p_location_id, p_action, p_note); $$;
create function public.manage_staff(p_action text default 'LIST', p_email text default '', p_role text default 'staff') returns jsonb language sql security invoker set search_path = '' as $$ select private.manage_staff(p_action, p_email, p_role); $$;

revoke all on all functions in schema private from public, anon, authenticated, service_role;
revoke all on function public.get_location_statuses(), public.submit_report(text,text,text,text), public.get_staff_overview(),
  public.get_recent_activity(integer), public.log_station_action(text,text,text), public.manage_staff(text,text,text) from public, anon, authenticated, service_role;
grant execute on function private.public_statuses(), private.submit_report(text,text,text,text), public.get_location_statuses(), public.submit_report(text,text,text,text) to anon, authenticated;
grant execute on function private.staff_overview(), private.recent_activity(integer), private.log_station_action(text,text,text), private.manage_staff(text,text,text),
  public.get_staff_overview(), public.get_recent_activity(integer), public.log_station_action(text,text,text), public.manage_staff(text,text,text) to authenticated;
notify pgrst, 'reload schema';
