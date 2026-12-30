-- Preserve the complete location contract in nonempty staff activity feeds.
-- jsonb_strip_nulls is recursive, so add location after stripping optional notes.
create or replace function private.recent_activity(p_limit integer default 100)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_result jsonb;
begin
  perform private.require_staff();
  if p_limit is null or p_limit < 1 or p_limit > 200 then
    raise exception using errcode = '22023', message = 'Choose an activity limit between 1 and 200.';
  end if;

  select coalesce(jsonb_agg(
    jsonb_strip_nulls(jsonb_build_object(
      'id', a.id,
      'locationId', a.location_id,
      'kind', a.kind,
      'at', a.at,
      'actor', a.actor,
      'note', a.note
    )) || jsonb_build_object('location', private.location_json(a.location_id))
    order by a.at desc, a.id desc
  ), '[]'::jsonb)
  into v_result
  from (select * from private.activity_rows() order by at desc, id desc limit p_limit) a;

  return v_result;
end;
$$;
