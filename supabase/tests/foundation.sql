-- Development-only verification. Everything, including the test users, is rolled back.
begin;
do $$
declare
  v_user uuid := 'c7c00000-0000-4000-8000-000000000001';
  v_staff uuid := 'c7c00000-0000-4000-8000-000000000002';
  v_location text := 'ctc-briggs-main-womens';
  v_result jsonb;
  v_row jsonb;
  v_before bigint;
  v_failed boolean;
  v_count integer := 0;
begin
  if (select count(*) from public.locations) <> 59 then raise exception 'FAIL: source location count'; end if;
  v_count := v_count + 1;
  if exists(select 1 from public.locations where latitude is not null or longitude is not null) then raise exception 'FAIL: coordinates were invented'; end if;
  v_count := v_count + 1;
  if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in ('buildings','locations','student_reports','approved_staff','staff_restocks','staff_issue_resolutions','staff_history') and not c.relrowsecurity) then raise exception 'FAIL: RLS missing'; end if;
  v_count := v_count + 1;

  insert into public.approved_staff(email,role) values('ctc-admin@example.invalid','admin'),('ctc-staff@example.invalid','staff');
  insert into auth.users(id,aud,role,email,email_confirmed_at,created_at,updated_at) values
    (v_user,'authenticated','authenticated','ctc-admin@example.invalid',now(),now(),now()),
    (v_staff,'authenticated','authenticated','ctc-staff@example.invalid',now(),now(),now());
  v_failed := false;
  begin
    insert into auth.users(id,aud,role,email,email_confirmed_at) values('c7c00000-0000-4000-8000-000000000003','authenticated','authenticated','unapproved@example.invalid',now());
  exception when insufficient_privilege then v_failed := true; end;
  if not v_failed then raise exception 'FAIL: unapproved Auth user was created'; end if;
  v_count := v_count + 1;

  set local role anon;
  v_failed := false;
  begin perform 1 from public.student_reports; exception when insufficient_privilege then v_failed := true; end;
  if not v_failed then raise exception 'FAIL: public raw report access'; end if;
  v_count := v_count + 1;
  v_failed := false;
  begin perform public.get_staff_overview(); exception when insufficient_privilege then v_failed := true; end;
  if not v_failed then raise exception 'FAIL: anonymous staff access'; end if;
  v_count := v_count + 1;
  v_result := public.get_location_statuses();
  if jsonb_array_length(v_result->'locations') <> 59 then raise exception 'FAIL: public directory'; end if;
  v_count := v_count + 1;
  if exists(select 1 from jsonb_array_elements(v_result->'locations') l where l->>'stockStatus' <> 'UNKNOWN') then raise exception 'FAIL: invented initial stock'; end if;
  v_count := v_count + 1;
  perform public.submit_report(v_location,'EMPTY','','bot');
  set local role postgres;
  if exists(select 1 from public.student_reports where location_id=v_location) then raise exception 'FAIL: honeypot stored a report'; end if;
  v_count := v_count + 1;

  set local role anon;
  v_result := public.submit_report(v_location,'EMPTY');
  if v_result->'location'->>'stockStatus' <> 'EMPTY' then raise exception 'FAIL: returned empty status'; end if;
  v_count := v_count + 1;
  v_result := public.submit_report(v_location,'LOW');
  if v_result->'location'->>'stockStatus' <> 'EMPTY' then raise exception 'FAIL: worst report rule'; end if;
  v_count := v_count + 1;
  perform public.submit_report(v_location,'ISSUE','The holder is damaged.');
  v_failed := false;
  begin perform public.submit_report(v_location,'STOCKED'); exception when invalid_parameter_value then v_failed := true; end;
  if not v_failed then raise exception 'FAIL: invalid report level'; end if;
  v_count := v_count + 1;
  v_failed := false;
  begin perform public.submit_report('not-a-station','EMPTY'); exception when invalid_parameter_value then v_failed := true; end;
  if not v_failed then raise exception 'FAIL: invalid location'; end if;
  v_count := v_count + 1;
  v_failed := false;
  begin perform public.submit_report(v_location,'ISSUE',repeat('x',501)); exception when invalid_parameter_value then v_failed := true; end;
  if not v_failed then raise exception 'FAIL: oversized note'; end if;
  v_count := v_count + 1;

  set local role postgres;
  perform set_config('request.jwt.claim.sub',v_user::text,true);
  set local role authenticated;
  v_result := public.get_staff_overview();
  if v_result->'currentUser'->>'role' <> 'admin' then raise exception 'FAIL: approved admin identity'; end if;
  v_count := v_count + 1;
  v_result := public.log_station_action(v_location,'RESTOCK','Test refill.');
  select x into v_row from jsonb_array_elements(v_result->'stations') x where x->'location'->>'id'=v_location;
  if v_row->>'stockStatus' <> 'AVAILABLE' or v_row->'openIssue' = 'null'::jsonb or (v_row->>'reportsSinceRestock')::integer <> 0 then raise exception 'FAIL: independent restock/issue state'; end if;
  v_count := v_count + 1;
  v_result := public.log_station_action(v_location,'RESOLVE_ISSUE','Holder fixed.');
  select x into v_row from jsonb_array_elements(v_result->'stations') x where x->'location'->>'id'=v_location;
  if v_row->>'stockStatus' <> 'AVAILABLE' or v_row->'openIssue' <> 'null'::jsonb then raise exception 'FAIL: resolution state'; end if;
  v_count := v_count + 1;
  v_result := public.get_recent_activity();
  if not exists(select 1 from jsonb_array_elements(v_result) x where x->>'kind'='RESTOCK' and x->>'actor'='ctc-admin@example.invalid') then raise exception 'FAIL: restock audit'; end if;
  if not exists(select 1 from jsonb_array_elements(v_result) x where x->>'kind'='RESOLVE_ISSUE') then raise exception 'FAIL: issue resolution audit'; end if;
  v_count := v_count + 1;

  set local role anon;
  perform public.submit_report(v_location,'EMPTY');
  perform public.submit_report(v_location,'ISSUE','Jammed again.');
  set local role authenticated;
  v_result := public.log_station_action(v_location,'RESOLVE_ISSUE');
  select x into v_row from jsonb_array_elements(v_result->'stations') x where x->'location'->>'id'=v_location;
  if v_row->>'stockStatus' <> 'EMPTY' or v_row->'openIssue' <> 'null'::jsonb or (v_row->>'reportsSinceRestock')::integer <> 2 then raise exception 'FAIL: resolution cleared refill need'; end if;
  v_count := v_count + 1;

  set local role postgres;
  perform set_config('request.jwt.claim.sub',v_staff::text,true);
  set local role authenticated;
  perform public.get_staff_overview();
  v_failed := false;
  begin perform public.manage_staff(); exception when insufficient_privilege then v_failed := true; end;
  if not v_failed then raise exception 'FAIL: staff can manage admins'; end if;
  v_count := v_count + 1;
  set local role postgres;
  perform set_config('request.jwt.claim.sub',v_user::text,true);
  set local role authenticated;
  perform public.manage_staff('REMOVE','ctc-staff@example.invalid');
  set local role postgres;
  perform set_config('request.jwt.claim.sub',v_staff::text,true);
  set local role authenticated;
  v_failed := false;
  begin perform public.get_staff_overview(); exception when insufficient_privilege then v_failed := true; end;
  if not v_failed then raise exception 'FAIL: removed user retained access'; end if;
  v_count := v_count + 1;

  set local role postgres;
  update public.approved_staff set is_active=false where email <> 'ctc-admin@example.invalid' and role='admin' and not is_permanent_admin;
  perform set_config('request.jwt.claim.sub',v_user::text,true);
  set local role authenticated;
  v_failed := false;
  begin perform public.manage_staff('ROLE','ctc-admin@example.invalid','staff'); exception when insufficient_privilege then v_failed := true; end;
  if not v_failed then raise exception 'FAIL: last admin demotion'; end if;
  v_count := v_count + 1;
  set local role postgres;
  update public.approved_staff set is_permanent_admin=true where email='ctc-admin@example.invalid';
  set local role authenticated;
  v_failed := false;
  begin perform public.manage_staff('REMOVE','ctc-admin@example.invalid'); exception when insufficient_privilege then v_failed := true; end;
  if not v_failed then raise exception 'FAIL: permanent admin removal'; end if;
  v_count := v_count + 1;

  set local role postgres;
  v_failed := false;
  begin update public.student_reports set note=null where location_id=v_location; exception when insufficient_privilege then v_failed := true; end;
  if not v_failed then raise exception 'FAIL: report history editable'; end if;
  v_count := v_count + 1;
  v_failed := false;
  begin delete from public.staff_restocks where location_id=v_location; exception when insufficient_privilege then v_failed := true; end;
  if not v_failed then raise exception 'FAIL: restock history deletable'; end if;
  v_count := v_count + 1;
  v_failed := false;
  begin delete from public.locations where id=v_location; exception when insufficient_privilege then v_failed := true; end;
  if not v_failed then raise exception 'FAIL: location deleted instead of deactivated'; end if;
  v_count := v_count + 1;

  insert into public.student_reports(location_id,level) select 'ctc-mckenny-f2-service-emu','LOW' from generate_series(1,29);
  set local role anon;
  perform public.submit_report('ctc-mckenny-f2-service-emu','LOW');
  v_failed := false;
  begin perform public.submit_report('ctc-mckenny-f2-service-emu','EMPTY'); exception when sqlstate 'PT429' then v_failed := true; end;
  if not v_failed then raise exception 'FAIL: hourly cap exceeded'; end if;
  v_count := v_count + 1;
  v_result := public.get_location_statuses();
  if v_result::text like '%ctc-admin@example.invalid%' or v_result::text like '%The holder is damaged%' then raise exception 'FAIL: public response leaked staff or notes'; end if;
  v_count := v_count + 1;
  set local role postgres;
  select count(*) into v_before from information_schema.columns where table_schema='public' and table_name='student_reports' and column_name in ('email','name','user_id','device_id','ip_address');
  if v_before <> 0 then raise exception 'FAIL: student personal/device columns'; end if;
  v_count := v_count + 1;
  perform set_config('ctc.test_summary',v_count::text || ' database checks passed; all fixtures rolled back',true);
end;
$$;
select current_setting('ctc.test_summary') as result;
rollback;
