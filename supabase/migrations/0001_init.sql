-- Project Undi — skema awal
-- Jalankan seluruh file ini di Supabase SQL Editor.

create table events (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 120),
  event_date date not null,
  location text,
  description text,
  slug text not null unique,
  checkin_open boolean not null default true,
  created_at timestamptz not null default now()
);

create table participants (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  nrp text not null check (char_length(nrp) between 3 and 30),
  name text not null check (char_length(trim(name)) between 1 and 100),
  created_at timestamptz not null default now(),
  unique (event_id, nrp)
);

create table draws (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  draw_number int not null,
  winner_count int not null check (winner_count > 0),
  request_id uuid not null unique,
  revealed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (event_id, draw_number)
);

create table winners (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  draw_id uuid not null references draws(id) on delete cascade,
  participant_id uuid not null references participants(id) on delete restrict,
  position int not null check (position > 0),
  created_at timestamptz not null default now(),
  unique (participant_id),
  unique (draw_id, position)
);

-- RLS aktif tanpa policy: tidak ada akses langsung untuk anon/authenticated.
alter table events enable row level security;
alter table participants enable row level security;
alter table draws enable row level security;
alter table winners enable row level security;

-- Pengundian atomik + idempoten per request_id.
create or replace function perform_draw(p_event_id uuid, p_count int, p_request_id uuid)
returns table (
  draw_id uuid,
  draw_number int,
  "position" int,
  participant_id uuid,
  nrp text,
  name text
)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_draw_id uuid;
  v_draw_number int;
  v_eligible int;
begin
  if p_count is null or p_count < 1 or p_count > 1000 then
    raise exception 'INVALID_COUNT';
  end if;

  perform 1 from events where id = p_event_id for update;
  if not found then
    raise exception 'EVENT_NOT_FOUND';
  end if;

  -- Idempotensi: request_id yang sama mengembalikan draw yang sudah ada.
  select d.id, d.draw_number into v_draw_id, v_draw_number
  from draws d
  where d.event_id = p_event_id and d.request_id = p_request_id;

  if v_draw_id is not null then
    return query
    select v_draw_id, v_draw_number, w.position, p.id, p.nrp, p.name
    from winners w
    join participants p on p.id = w.participant_id
    where w.draw_id = v_draw_id
    order by w.position;
    return;
  end if;

  select count(*)::int into v_eligible
  from participants p
  where p.event_id = p_event_id
    and not exists (select 1 from winners w where w.participant_id = p.id);

  if p_count > v_eligible then
    raise exception 'NOT_ENOUGH_PARTICIPANTS';
  end if;

  select coalesce(max(d.draw_number), 0) + 1 into v_draw_number
  from draws d
  where d.event_id = p_event_id;

  insert into draws (event_id, draw_number, winner_count, request_id)
  values (p_event_id, v_draw_number, p_count, p_request_id)
  returning id into v_draw_id;

  insert into winners (event_id, draw_id, participant_id, position)
  select p_event_id, v_draw_id, q.id, (row_number() over (order by q.r, q.id))::int
  from (
    select p.id, random() as r
    from participants p
    where p.event_id = p_event_id
      and not exists (select 1 from winners w where w.participant_id = p.id)
    order by random()
    limit p_count
  ) q;

  return query
  select v_draw_id, v_draw_number, w.position, p.id, p.nrp, p.name
  from winners w
  join participants p on p.id = w.participant_id
  where w.draw_id = v_draw_id
  order by w.position;
end;
$$;

-- Batalkan gacha terakhir: hapus draw (winners cascade), peserta kembali ke kolam.
create or replace function undo_last_draw(p_event_id uuid)
returns int
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_draw_id uuid;
  v_draw_number int;
begin
  perform 1 from events where id = p_event_id for update;
  if not found then
    raise exception 'EVENT_NOT_FOUND';
  end if;

  select d.id, d.draw_number into v_draw_id, v_draw_number
  from draws d
  where d.event_id = p_event_id
  order by d.draw_number desc
  limit 1;

  if v_draw_id is null then
    raise exception 'NO_DRAW_TO_UNDO';
  end if;

  delete from draws where id = v_draw_id;
  return v_draw_number;
end;
$$;

revoke all on table events, participants, draws, winners from anon, authenticated;
grant all on table events, participants, draws, winners to service_role;
revoke execute on function perform_draw(uuid, int, uuid) from public, anon, authenticated;
grant execute on function perform_draw(uuid, int, uuid) to service_role;
revoke execute on function undo_last_draw(uuid) from public, anon, authenticated;
grant execute on function undo_last_draw(uuid) to service_role;
