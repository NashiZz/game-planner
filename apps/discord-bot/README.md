# Game Planner Discord Bot

Discord Gateway worker for the Game Planner project. This worker is intentionally separate from the Next.js application.

## Requirements

- Node.js 20 or newer
- A Discord application with a bot user
- The bot invited to the Discord server where game activity should be observed

## Discord Developer Portal

1. Create or open the Game Planner application.
2. Open **Bot** and create the bot user if needed.
3. Under **Privileged Gateway Intents**, enable **Presence Intent**.
4. Do not enable Message Content Intent or Server Members Intent for this phase.
5. Copy the bot token and keep it private.
6. Invite the bot to the existing Discord server with the `bot` OAuth2 scope. No additional channel permissions are required for presence events.

## Local setup

From the repository root:

```bash
cd apps/discord-bot
cp .env.example .env
npm install
```

Set the values in `.env`:

```env
DISCORD_BOT_TOKEN=your_bot_token
DISCORD_GUILD_ID=your_discord_server_id
GAME_PLANNER_API_URL=http://localhost:3000
GAME_PLANNER_BOT_SECRET=shared_secret_from_root_env
```

`DISCORD_GUILD_ID` is optional. When provided, events from other guilds are ignored.

## Run

```bash
npm run typecheck
npm run dev
```

For a production build:

```bash
npm run build
npm start
```

## Expected logs

When the bot connects, it logs `DISCORD_BOT_READY`. When Discord reports a Playing activity, it logs `GAME_STARTED`; when that activity disappears, it logs `GAME_STOPPED`.

## Phase 1 scope and limitations

- Observes Discord Presence updates and reports activities whose type is `Playing`.
- Logs game name and Discord Application ID when available.
- Uses an in-memory map only; active state is lost when the worker restarts.
- Discord may omit Application ID, so the activity name is used as a fallback key.
- The bot may not receive a complete initial presence snapshot for every existing guild member when it starts. It primarily reacts to Presence updates received after connecting.
- Activity visibility depends on Discord privacy settings, shared server membership, and whether the game publishes Discord Rich Presence. Not every game exposes activity.
- When `GAME_PLANNER_API_URL` and `GAME_PLANNER_BOT_SECRET` are configured, forwards events to the Next.js activity endpoint. Discord accounts must be linked through the app before sessions are stored.
- Failed HTTP delivery is logged but is not automatically retried yet; a durable queue/reconciliation worker is a follow-up hardening task.

## Deployment

Run this as a long-lived Node.js process (for example, on a VPS or a process host). Do not deploy the Discord Gateway worker as a short-lived serverless function.
