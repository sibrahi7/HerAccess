-- Safe on a populated development database. All fixtures are rolled back.
-- No Auth API is called, so no sign-in, invitation, or report email is sent.
begin;
do $test$
declare
  v_admin uuid := gen_random_uuid();
  v_staff uuid := gen_random_uuid();
  v_unconfirmed uuid := gen_random_uuid();
  v_unknown uuid := gen_random_uuid();
  v_suffix text := replace(gen_random_uuid()::text, '-', '');
  v_admin_email text;
  v_staff_email text;
  v_new_email text;
  v_unconfirmed_email text;
  v_building text;
  v_location text;
  v_action text;
  v_table text;
  v_result jsonb;
  v_station jsonb;
  v_denied boolean;
  v_checks integer := 0;
begin
  v_admin_email := 'access-admin-' || v_suffix || '@example.invalid';
  v_staff_email := 'access-staff-' || v_suffix || '@example.invalid';
  v_new_email := 'access-added-' || v_suffix || '@example.invalid';
  v_unconfirmed_email := 'access-unconfirmed-' || v_suffix || '@example.invalid';
  v_building := 'test-access-' || v_suffix;
  v_location := 'ctc-test-access-' || v_suffix;

  insert into public.buildings(id,name,region)
  values(v_building,'ACCESS TEST — rolled back','Mid-Campus');
  insert into public.locations(id,building_id,floor,description,label,fixture)
  values(v_location,v_building,null,'Temporary access check','ACCESS TEST — rolled back','dispenser');
  insert into public.approved_staff(email,role)
  values(v_admin_email,'admin'),(v_staff_email,'staff'),(v_unconfirmed_email,'staff');
  insert into auth.users(id,aud,role,email,email_confirmed_at,raw_user_meta_data,created_at,updated_at)
  values
    (v_admin,'authenticated','authenticated',v_admin_email,now(),'{}',now(),now()),
    (v_staff,'authenticated','authenticated',v_staff_email,now(),'{"role":"admin"}',now(),now()),
    (v_unconfirmed,'authenticated','authenticated',v_unconfirmed_email,null,'{}',now(),now());

  v_denied := false;
  begin
    insert into auth.users(id,aud,role,email,email_confirmed_at)
    values(v_unknown,'authenticated','authenticated','access-unapproved-' || v_suffix || '@example.invalid',now());
  exception when insufficient_privilege then v_denied := true;
  end;
  if not v_denied then raise exception 'FAIL: unapproved Auth signup accepted'; end if;
  v_checks := v_checks + 1;

  set local role anon;
  v_denied := false;
  begin perform public.get_staff_overview(); exception when insufficient_privilege then v_denied := true; end;
  if not v_denied then raise exception 'FAIL: anonymous overview access'; end if;
  v_checks := v_checks + 1;
  v_denied := false;
  begin perform public.get_recent_activity(); exception when insufficient_privilege then v_denied := true; end;
  if not v_denied then raise exception 'FAIL: anonymous activity access'; end if;
  v_checks := v_checks + 1;
  v_denied := false;
  begin perform public.manage_staff(); exception when insufficient_privilege then v_denied := true; end;
  if not v_denied then raise exception 'FAIL: anonymous staff management'; end if;
  v_checks := v_checks + 1;
  v_denied := false;
  begin perform public.log_station_action(v_location,'RESTOCK'); exception when insufficient_privilege then v_denied := true; end;
  if not v_denied then raise exception 'FAIL: anonymous restock accepted'; end if;
  v_checks := v_checks + 1;
  foreach v_table in array array['student_reports','approved_staff','staff_restocks','staff_issue_resolutions','staff_history'] loop
    v_denied := false;
    begin execute format('select 1 from public.%I limit 1', v_table); exception when insufficient_privilege then v_denied := true; end;
    if not v_denied then raise exception 'FAIL: anonymous raw access to %', v_table; end if;
    v_checks := v_checks + 1;
  end loop;
  perform public.submit_report(v_location,'EMPTY');
  perform public.submit_report(v_location,'ISSUE','Access test: temporary problem.');

  set local role postgres;
  perform set_config('request.jwt.claim.sub','',true);
  set local role authenticated;
  v_denied := false;
  begin perform public.get_staff_overview(); exception when insufficient_privilege then v_denied := true; end;
  if not v_denied then raise exception 'FAIL: missing identity accepted'; end if;
  v_checks := v_checks + 1;

  set local role postgres;
  perform set_config('request.jwt.claim.sub',v_unknown::text,true);
  set local role authenticated;
  v_denied := false;
  begin perform public.get_staff_overview(); exception when insufficient_privilege then v_denied := true; end;
  if not v_denied then raise exception 'FAIL: unknown identity accepted'; end if;
  v_checks := v_checks + 1;

  set local role postgres;
  perform set_config('request.jwt.claim.sub',v_unconfirmed::text,true);
  set local role authenticated;
  v_denied := false;
  begin perform public.get_staff_overview(); exception when insufficient_privilege then v_denied := true; end;
  if not v_denied then raise exception 'FAIL: unconfirmed email accepted'; end if;
  v_checks := v_checks + 1;

  set local role postgres;
  perform set_config('request.jwt.claim.sub',v_staff::text,true);
  set local role authenticated;
  v_result := public.get_staff_overview();
  if v_result->'currentUser'->>'role' <> 'staff' then raise exception 'FAIL: approved staff cannot read reports'; end if;
  v_checks := v_checks + 1;
  v_result := public.get_recent_activity();
  if not exists(select 1 from jsonb_array_elements(v_result) x
    where x->>'locationId'=v_location
      and (x->'location') ?& array['floor','latitude','longitude']) then
    raise exception 'FAIL: nonempty activity lost required nullable location fields';
  end if;
  v_checks := v_checks + 1;
  v_result := public.log_station_action(v_location,'RESTOCK','Access test refill.');
  select x into v_station from jsonb_array_elements(v_result->'stations') x where x->'location'->>'id'=v_location;
  if v_station->>'stockStatus' <> 'AVAILABLE' or v_station->'openIssue' = 'null'::jsonb then raise exception 'FAIL: staff restock or repair independence'; end if;
  v_checks := v_checks + 1;
  v_result := public.log_station_action(v_location,'RESOLVE_ISSUE','Access test repair.');
  select x into v_station from jsonb_array_elements(v_result->'stations') x where x->'location'->>'id'=v_location;
  if v_station->'openIssue' <> 'null'::jsonb then raise exception 'FAIL: staff repair action'; end if;
  v_checks := v_checks + 1;
  foreach v_action in array array['LIST','ADD','REMOVE','ROLE'] loop
    v_denied := false;
    begin perform public.manage_staff(v_action,v_new_email,'admin'); exception when insufficient_privilege then v_denied := true; end;
    if not v_denied then raise exception 'FAIL: staff with edited user metadata can perform %', v_action; end if;
    v_checks := v_checks + 1;
  end loop;
  v_denied := false;
  begin perform 1 from public.approved_staff; exception when insufficient_privilege then v_denied := true; end;
  if not v_denied then raise exception 'FAIL: staff raw approval-table access'; end if;
  v_checks := v_checks + 1;

  set local role postgres;
  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  set local role authenticated;
  perform public.manage_staff();
  v_checks := v_checks + 1;
  v_result := public.manage_staff('ADD','  ' || upper(v_new_email) || '  ','staff');
  if not exists(select 1 from jsonb_array_elements(v_result) x where x->>'email'=v_new_email and x->>'role'='staff' and (x->>'active')::boolean) then raise exception 'FAIL: admin approval and email normalization'; end if;
  v_checks := v_checks + 1;
  perform public.manage_staff('ROLE',v_staff_email,'admin');
  set local role postgres;
  perform set_config('request.jwt.claim.sub',v_staff::text,true);
  set local role authenticated;
  perform public.manage_staff();
  v_checks := v_checks + 1;
  set local role postgres;
  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  set local role authenticated;
  perform public.manage_staff('ROLE',v_staff_email,'staff');
  set local role postgres;
  perform set_config('request.jwt.claim.sub',v_staff::text,true);
  set local role authenticated;
  v_denied := false;
  begin perform public.manage_staff(); exception when insufficient_privilege then v_denied := true; end;
  if not v_denied then raise exception 'FAIL: admin demotion did not take effect immediately'; end if;
  v_checks := v_checks + 1;
  set local role postgres;
  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  set local role authenticated;
  perform public.manage_staff('REMOVE',v_staff_email);
  set local role postgres;
  perform set_config('request.jwt.claim.sub',v_staff::text,true);
  set local role authenticated;
  v_denied := false;
  begin perform public.get_staff_overview(); exception when insufficient_privilege then v_denied := true; end;
  if not v_denied then raise exception 'FAIL: removed staff can read with an existing identity'; end if;
  v_checks := v_checks + 1;
  v_denied := false;
  begin perform public.get_recent_activity(); exception when insufficient_privilege then v_denied := true; end;
  if not v_denied then raise exception 'FAIL: removed staff activity access'; end if;
  v_checks := v_checks + 1;
  v_denied := false;
  begin perform public.log_station_action(v_location,'RESTOCK'); exception when insufficient_privilege then v_denied := true; end;
  if not v_denied then raise exception 'FAIL: removed staff can write'; end if;
  v_checks := v_checks + 1;
  set local role postgres;
  v_denied := false;
  begin update auth.users set recovery_token='access-test-token' where id=v_staff; exception when insufficient_privilege then v_denied := true; end;
  if not v_denied then raise exception 'FAIL: removed staff can request a new sign-in token'; end if;
  v_checks := v_checks + 1;
  perform set_config('request.jwt.claim.sub',v_admin::text,true);
  set local role authenticated;
  perform public.manage_staff('ADD',v_staff_email,'staff');
  set local role postgres;
  perform set_config('request.jwt.claim.sub',v_staff::text,true);
  set local role authenticated;
  perform public.get_staff_overview();
  v_checks := v_checks + 1;
  set local role postgres;
  if (select count(*) from public.staff_history where target_email=v_staff_email) < 5 then raise exception 'FAIL: staff changes not audited'; end if;
  v_checks := v_checks + 1;
  perform set_config('heraccess.access_test_result',jsonb_build_object('checksPassed',v_checks,'fixturesRolledBack',true,'emailsSent',0)::text,true);
end;
$test$;
select current_setting('heraccess.access_test_result')::jsonb as result;
rollback;
