-- Discord integration for the current single-password Game Planner.
-- Tables are accessed only by server-side code using the Supabase secret key.
create table if not exists public.discord_connections (
  id uuid primary key default gen_random_uuid(),
  discord_user_id text not null unique,
  discord_username text not null,
  guild_id text,
  linked_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.discord_activity_events (
  event_id uuid primary key,
  event_type text not null check (event_type in ('GAME_STARTED', 'GAME_STOPPED')),
  discord_user_id text not null,
  guild_id text not null,
  game_name text not null,
  application_id text,
  occurred_at timestamptz not null,
  received_at timestamptz not null default now()
);

create table if not exists public.discord_game_sessions (
  id uuid primary key default gen_random_uuid(),
  discord_user_id text not null,
  game_name text not null,
  application_id text,
  guild_id text not null,
  started_at timestamptz not null,
  ended_at timestamptz,
  duration_seconds integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint discord_game_sessions_duration_nonnegative
    check (duration_seconds is null or duration_seconds >= 0)
);

create index if not exists discord_game_sessions_user_started_idx
  on public.discord_game_sessions (discord_user_id, started_at desc);
create index if not exists discord_game_sessions_active_idx
  on public.discord_game_sessions (discord_user_id)
  where ended_at is null;

alter table public.discord_connections enable row level security;
alter table public.discord_activity_events enable row level security;
alter table public.discord_game_sessions enable row level security;

-- No client-side policies are intentionally created. Server-side service-role
-- access is required; never expose SUPABASE_SECRET_KEY to the browser.

create or replace function public.record_discord_activity(
  p_event_id uuid,
  p_event_type text,
  p_discord_user_id text,
  p_guild_id text,
  p_game_name text,
  p_application_id text,
  p_occurred_at timestamptz
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.discord_game_sessions%rowtype;
  v_key text;
  v_inserted integer;
begin
  if p_event_type not in ('GAME_STARTED', 'GAME_STOPPED') then
    raise exception 'Unsupported Discord event type';
  end if;

  if not exists (
    select 1 from public.discord_connections
    where discord_user_id = p_discord_user_id
  ) then
    return jsonb_build_object('status', 'not_linked');
  end if;

  insert into public.discord_activity_events (
    event_id, event_type, discord_user_id, guild_id,
    game_name, application_id, occurred_at
  ) values (
    p_event_id, p_event_type, p_discord_user_id, p_guild_id,
    p_game_name, p_application_id, p_occurred_at
  ) on conflict (event_id) do nothing;

  get diagnostics v_inserted = row_count;
  if v_inserted = 0 then
    return jsonb_build_object('status', 'duplicate');
  end if;

  v_key := coalesce(p_application_id, lower(p_game_name));
  perform pg_advisory_xact_lock(hashtextextended(p_discord_user_id || ':' || v_key, 0));

  if p_event_type = 'GAME_STARTED' then
    select * into v_session
    from public.discord_game_sessions
    where discord_user_id = p_discord_user_id
      and coalesce(application_id, lower(game_name)) = v_key
      and ended_at is null
    order by started_at desc
    limit 1;

    if found then
      return jsonb_build_object('status', 'already_active', 'session_id', v_session.id);
    end if;

    insert into public.discord_game_sessions (
      discord_user_id, game_name, application_id, guild_id, started_at
    ) values (
      p_discord_user_id, p_game_name, p_application_id, p_guild_id, p_occurred_at
    ) returning * into v_session;

    return jsonb_build_object('status', 'started', 'session_id', v_session.id);
  end if;

  update public.discord_game_sessions
  set ended_at = greatest(started_at, p_occurred_at),
      duration_seconds = greatest(0, floor(extract(epoch from (greatest(started_at, p_occurred_at) - started_at)))::integer),
      updated_at = now()
  where id = (
    select id
    from public.discord_game_sessions
    where discord_user_id = p_discord_user_id
      and coalesce(application_id, lower(game_name)) = v_key
      and ended_at is null
    order by started_at desc
    limit 1
    for update
  )
  returning * into v_session;

  if not found then
    return jsonb_build_object('status', 'no_active_session');
  end if;

  return jsonb_build_object('status', 'stopped', 'session_id', v_session.id,
    'duration_seconds', v_session.duration_seconds);
end;
$$;

revoke all on function public.record_discord_activity(uuid, text, text, text, text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.record_discord_activity(uuid, text, text, text, text, text, timestamptz) to service_role;
