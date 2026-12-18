# Discord Integration Setup (Phase 2)

## 1. Apply the database migration

In Supabase Dashboard → SQL Editor, run the complete SQL file:

`supabase/migrations/20261218_discord_game_activity.sql`

This creates:
- `discord_connections`: Discord accounts linked to this single-user Game Planner instance.
- `discord_activity_events`: received event audit/deduplication records.
- `discord_game_sessions`: started/ended game sessions.
- `record_discord_activity(...)`: transactional event processor.

All three tables have RLS enabled and intentionally have no client policies. The Next.js server uses `SUPABASE_SECRET_KEY`; never expose that key to browser code.

## 2. Configure the Next.js application

Add these environment variables to the Next.js app environment (local `.env.local`, and production host environment):

```env
DISCORD_CLIENT_ID=your_discord_application_client_id
DISCORD_CLIENT_SECRET=your_discord_oauth_client_secret
DISCORD_REDIRECT_URI=http://localhost:3000/api/integrations/discord/callback
DISCORD_BOT_SECRET=generate_a_long_random_shared_secret
DISCORD_GUILD_ID=your_discord_server_id
```

For production, set `DISCORD_REDIRECT_URI` to the public HTTPS URL ending in `/api/integrations/discord/callback`.

In Discord Developer Portal → OAuth2 → Redirects, register the exact same redirect URI. The app requests only the `identify` scope.

## 3. Configure the Discord Bot Worker

In `apps/discord-bot/.env` add:

```env
DISCORD_BOT_TOKEN=your_bot_token
DISCORD_GUILD_ID=your_discord_server_id
GAME_PLANNER_API_URL=http://localhost:3000
GAME_PLANNER_BOT_SECRET=the_same_value_as_DISCORD_BOT_SECRET
```

The worker forwards Presence events to `POST /api/integrations/discord/activity`. The API endpoint uses bearer-secret authentication and checks the configured guild.

## 4. Link Discord

1. Start Next.js: `npm run dev` from the repository root.
2. Sign in to Game Planner.
3. Open `/settings/discord`.
4. Select **Connect Discord** and authorize the identify scope.
5. The callback stores the Discord user ID in `discord_connections`.

This project currently uses a shared app password rather than individual application user accounts, so the connection table represents the linked Discord account for this private Game Planner instance.

## 5. Run the Bot

In a second terminal:

```bash
cd apps/discord-bot
npm run typecheck
npm run dev
```

Start and stop a Discord Rich Presence game. For a linked Discord account, the worker should log `GAME_ACTIVITY_FORWARDED`. An unlinked account is deliberately ignored by the database processor.

## 6. Verify persistence

In Supabase SQL Editor:

```sql
select * from public.discord_connections order by linked_at desc;
select * from public.discord_game_sessions order by started_at desc;
select * from public.discord_activity_events order by received_at desc;
```

## Current limitations / hardening backlog

- The activity worker currently logs delivery failures; durable retry/outbox delivery is not implemented.
- Existing active sessions are not automatically reconciled after a worker restart or missed Discord Presence event. Add a stale-session reconciliation policy before relying on long-running duration reports.
- The initial account mapping is designed for this single-password, personal Game Planner deployment. If multi-user accounts are introduced, add an explicit application user ID and enforce one-to-one ownership.
- OAuth tokens are not persisted; only the Discord identity returned by the identify scope is stored.
