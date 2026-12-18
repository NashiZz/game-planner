import {
  Client,
  Events,
  GatewayIntentBits,
} from "discord.js";
import { env } from "./config/env.js";
import { handlePresenceUpdate } from "./events/presence-update.js";
import { logger } from "./lib/logger.js";

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildPresences,
  ],
});

client.once(Events.ClientReady, (readyClient) => {
  logger.info("DISCORD_BOT_READY", {
    username: readyClient.user.tag,
    guildCount: readyClient.guilds.cache.size,
    configuredGuildId: env.discordGuildId ?? null,
  });
});

client.on(Events.PresenceUpdate, (oldPresence, newPresence) => {
  handlePresenceUpdate(oldPresence, newPresence);
});

client.on(Events.Error, (error) => {
  logger.error("DISCORD_CLIENT_ERROR", { message: error.message });
});

client.on(Events.ShardDisconnect, (event, shardId) => {
  logger.warn("DISCORD_SHARD_DISCONNECTED", {
    shardId,
    code: event.code,
    reason: event.reason,
  });
});

client.on(Events.ShardReconnecting, (shardId) => {
  logger.warn("DISCORD_SHARD_RECONNECTING", { shardId });
});

async function shutdown(signal: string): Promise<void> {
  logger.info("SHUTDOWN_REQUESTED", { signal });
  client.destroy();
  process.exit(0);
}

process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));

client.login(env.discordBotToken).catch((error: unknown) => {
  logger.error("DISCORD_LOGIN_FAILED", {
    message: error instanceof Error ? error.message : String(error),
  });
  process.exitCode = 1;
});
