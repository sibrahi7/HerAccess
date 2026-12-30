-- pg_net owns its runtime objects in net, but its registration belongs in
-- extensions. Correct the initial registration before any email job is enabled.
do $$
begin
  if exists(select 1 from pg_extension e join pg_namespace n on n.oid=e.extnamespace
    where e.extname='pg_net' and n.nspname='public') then
    if exists(select 1 from net.http_request_queue) then
      raise exception 'Wait for pending HTTP requests before correcting pg_net registration.';
    end if;
    if exists(select 1 from net._http_response) then
      raise exception 'Preserve existing HTTP response records before correcting pg_net registration.';
    end if;
    drop extension pg_net;
    create extension pg_net with schema extensions;
  end if;
end;
$$;
