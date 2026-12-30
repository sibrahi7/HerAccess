-- Development integration checks. No HTTP requests or emails; all fixtures roll back.
begin;
do $test$
declare
  v_suffix text := replace(gen_random_uuid()::text,'-','');
  v_building text;
  v_location text;
  v_end timestamptz := date_trunc('minute',clock_timestamp());
  v_result jsonb;
  v_snapshot jsonb;
  v_row jsonb;
  v_id uuid;
  v_lease uuid;
  v_denied boolean;
  v_checks integer := 0;
begin
  v_building := 'test-summary-' || v_suffix;
  v_location := 'ctc-test-summary-' || v_suffix;
  insert into public.buildings(id,name,region) values(v_building,'SUMMARY TEST — rolled back','Mid-Campus');
  insert into public.locations(id,building_id,floor,description,label,fixture)
    values(v_location,v_building,null,'Temporary summary check','SUMMARY TEST — rolled back','dispenser');
  insert into public.student_reports(location_id,level,note,created_at) values
    (v_location,'EMPTY',null,v_end-interval '3 hours'),
    (v_location,'LOW',null,v_end-interval '1 hour'),
    (v_location,'ISSUE','PRIVATE TEST NOTE MUST NOT APPEAR',v_end-interval '55 minutes'),
    (v_location,'EMPTY',null,v_end+interval '10 minutes');
  insert into public.staff_restocks(location_id,actor_id,actor_email,created_at) values
    (v_location,gen_random_uuid(),'private-actor@example.invalid',v_end-interval '2 hours'),
    (v_location,gen_random_uuid(),'private-actor@example.invalid',v_end-interval '30 minutes');
  insert into public.staff_issue_resolutions(location_id,actor_id,actor_email,created_at)
    values(v_location,gen_random_uuid(),'private-actor@example.invalid',v_end+interval '10 minutes');

  set local role anon;
  v_denied := false;
  begin perform public.weekly_summary_job_identity(); exception when insufficient_privilege then v_denied := true; end;
  if not v_denied then raise exception 'FAIL: anonymous credential verification access'; end if;
  v_checks := v_checks+1;
  v_denied := false;
  begin perform public.get_weekly_summary_data(v_end,'test'); exception when insufficient_privilege then v_denied := true; end;
  if not v_denied then raise exception 'FAIL: anonymous job access'; end if;
  v_checks := v_checks+1;
  set local role authenticated;
  v_denied := false;
  begin perform public.weekly_summary_job_identity(); exception when insufficient_privilege then v_denied := true; end;
  if not v_denied then raise exception 'FAIL: signed-in credential verification access'; end if;
  v_checks := v_checks+1;
  v_denied := false;
  begin perform public.get_weekly_summary_data(v_end,'test'); exception when insufficient_privilege then v_denied := true; end;
  if not v_denied then raise exception 'FAIL: signed-in job access'; end if;
  v_checks := v_checks+1;
  v_denied := false;
  begin perform public.record_weekly_summary_delivery(gen_random_uuid(),gen_random_uuid(),'fake'); exception when insufficient_privilege then v_denied := true; end;
  if not v_denied then raise exception 'FAIL: signed-in receipt write'; end if;
  v_checks := v_checks+1;

  set local role service_role;
  if not public.weekly_summary_job_identity() then raise exception 'FAIL: service-role verification'; end if;
  v_checks := v_checks+1;
  v_denied := false;
  begin perform 1 from private.weekly_summary_runs; exception when insufficient_privilege then v_denied := true; end;
  if not v_denied then raise exception 'FAIL: raw job table exposed'; end if;
  v_checks := v_checks+1;
  v_result := public.get_weekly_summary_data(v_end,'test');
  if v_result->>'status' <> 'ready' then raise exception 'FAIL: job not ready'; end if;
  v_checks := v_checks+1;
  v_id := (v_result->>'deliveryId')::uuid;
  v_lease := (v_result->>'leaseToken')::uuid;
  v_snapshot := v_result->'snapshot';
  select x into v_row from jsonb_array_elements(v_snapshot->'stations') x where x->>'id'=v_location;
  if v_row is null or v_row->>'stockStatus' <> 'AVAILABLE' or not (v_row->>'hasOpenIssue')::boolean
    or (v_row->>'reportsSinceRestock')::integer <> 0 then raise exception 'FAIL: cutoff stock/repair state'; end if;
  v_checks := v_checks+1;
  if not (v_row ? 'floor') or v_row->'floor' <> 'null'::jsonb then raise exception 'FAIL: null floor lost'; end if;
  v_checks := v_checks+1;
  if v_snapshot::text like '%PRIVATE TEST NOTE%' or v_snapshot::text like '%private-actor@%' then raise exception 'FAIL: email payload leaked notes or actors'; end if;
  v_checks := v_checks+1;
  if (public.get_weekly_summary_data(v_end,'test'))->>'status' <> 'busy' then raise exception 'FAIL: overlapping sender not blocked'; end if;
  v_checks := v_checks+1;
  v_denied := false;
  begin perform public.record_weekly_summary_delivery(v_id,gen_random_uuid(),'fake'); exception when invalid_parameter_value then v_denied := true; end;
  if not v_denied then raise exception 'FAIL: stale claim accepted'; end if;
  v_checks := v_checks+1;
  perform public.record_weekly_summary_delivery(v_id,v_lease,null);
  set local role postgres;
  insert into public.student_reports(location_id,level,created_at) values(v_location,'LOW',v_end-interval '2 minutes');
  set local role service_role;
  v_result := public.get_weekly_summary_data(v_end,'test');
  if v_result->>'status' <> 'ready' or v_result->'snapshot' <> v_snapshot then raise exception 'FAIL: retry changed frozen email payload'; end if;
  v_checks := v_checks+1;
  perform public.record_weekly_summary_delivery(v_id,(v_result->>'leaseToken')::uuid,'verified-provider-receipt');
  v_result := public.get_weekly_summary_data(v_end,'test');
  if v_result->>'status' <> 'sent' or v_result ? 'snapshot' then raise exception 'FAIL: successful summary can be sent again'; end if;
  v_checks := v_checks+1;
  v_denied := false;
  begin perform public.get_weekly_summary_data(v_end,'bad-mode'); exception when invalid_parameter_value then v_denied := true; end;
  if not v_denied then raise exception 'FAIL: invalid mode accepted'; end if;
  v_checks := v_checks+1;
  v_denied := false;
  begin perform public.get_weekly_summary_data(v_end+interval '2 hours','test'); exception when invalid_parameter_value then v_denied := true; end;
  if not v_denied then raise exception 'FAIL: future cutoff accepted'; end if;
  v_checks := v_checks+1;
  v_denied := false;
  begin perform public.get_weekly_summary_data(v_end,'weekly'); exception when invalid_parameter_value then v_denied := true; end;
  -- v_end can equal a valid weekly boundary; only count this check when it is not.
  if extract(isodow from v_end at time zone 'America/Detroit') <> 1
    or (v_end at time zone 'America/Detroit')::time <> time '09:00' then
    if not v_denied then raise exception 'FAIL: non-Monday weekly cutoff accepted'; end if;
    v_checks := v_checks+1;
  end if;
  set local role postgres;
  perform set_config('heraccess.weekly_summary_test',jsonb_build_object('checksPassed',v_checks,'emailsSent',0,'fixturesRolledBack',true)::text,true);
end;
$test$;
select current_setting('heraccess.weekly_summary_test')::jsonb as result;
rollback;
