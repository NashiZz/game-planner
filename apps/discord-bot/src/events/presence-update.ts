import { ActivityType, type Activity, type Presence } from "discord.js";
import { env } from "../config/env.js";
import { logger } from "../lib/logger.js";
import { sendActivity } from "../lib/activity-client.js";

type ActiveGame = {
  key: string;
  name: string;
  applicationId: string | null;
};

const activeGamesByUser = new Map<string, Map<string, ActiveGame>>();

function getPlayingActivities(presence: Presence | null): Map<string, ActiveGame> {
  const games = new Map<string, ActiveGame>();

  for (const activity of presence?.activities ?? []) {
    if (activity.type !== ActivityType.Playing) continue;

    const name = activity.name?.trim();
    if (!name) continue;

    const applicationId = activity.applicationId ?? null;
    const key = applicationId ?? name.toLocaleLowerCase();

    games.set(key, { key, name, applicationId });
  }

  return games;
}

function logGameEvent(
  event: "GAME_STARTED" | "GAME_STOPPED",
  userId: string,
  game: ActiveGame,
  guildId: string,
): void {
  logger.info(event, {
    userId,
    guildId,
    gameName: game.name,
    applicationId: game.applicationId,
  });
  void sendActivity({
    eventType: event,
    userId,
    guildId,
    gameName: game.name,
    applicationId: game.applicationId,
  });
}

export function handlePresenceUpdate(
  oldPresence: Presence | null,
  newPresence: Presence,
): void {
  const guildId = newPresence.guild?.id;
  if (!guildId) return;
  if (env.discordGuildId && guildId !== env.discordGuildId) return;

  const userId = newPresence.userId;
  const previousGames = activeGamesByUser.get(userId) ?? getPlayingActivities(oldPresence);
  const currentGames = getPlayingActivities(newPresence);

  for (const [key, game] of currentGames) {
    if (!previousGames.has(key)) {
      logGameEvent("GAME_STARTED", userId, game, guildId);
    }
  }

  for (const [key, game] of previousGames) {
    if (!currentGames.has(key)) {
      logGameEvent("GAME_STOPPED", userId, game, guildId);
    }
  }

  if (currentGames.size > 0) {
    activeGamesByUser.set(userId, currentGames);
  } else {
    activeGamesByUser.delete(userId);
  }
}
