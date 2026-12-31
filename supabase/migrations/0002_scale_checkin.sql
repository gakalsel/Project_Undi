-- Project Undi — check-in atomik dalam satu round-trip (siap untuk ribuan peserta serempak)
-- Jalankan file ini di Supabase SQL Editor (setelah 0001_init.sql).

create or replace function check_in(p_slug text, p_nrp text, p_name text)
returns text
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_event_id uuid;
  v_open boolean;
begin
  -- for share: menahan perubahan checkin_open oleh admin selama insert berjalan,
  -- tanpa memblokir check-in lain yang berjalan bersamaan.
  select e.id, e.checkin_open into v_event_id, v_open
  from events e
  where e.slug = p_slug
  for share;

  if not found then
    return 'event_not_found';
  end if;

  if not v_open then
    return 'closed';
  end if;

  begin
    insert into participants (event_id, nrp, name)
    values (v_event_id, p_nrp, p_name);
  exception
    when unique_violation then
      return 'duplicate';
  end;

  return 'ok';
end;
$$;

revoke execute on function check_in(text, text, text) from public, anon, authenticated;
grant execute on function check_in(text, text, text) to service_role;
