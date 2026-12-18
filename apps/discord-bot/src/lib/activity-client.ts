import { env } from "../config/env.js";
import { logger } from "./logger.js";

type ActivityEvent = {
  eventType: "GAME_STARTED" | "GAME_STOPPED";
  userId: string;
  guildId: string;
  gameName: string;
  applicationId: string | null;
};

export async function sendActivity(event: ActivityEvent): Promise<void> {
  if (!env.gamePlannerApiUrl || !env.gamePlannerBotSecret) return;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);

  try {
    const response = await fetch(
      new URL("/api/integrations/discord/activity", env.gamePlannerApiUrl),
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${env.gamePlannerBotSecret}`,
        },
        body: JSON.stringify({
          eventId: crypto.randomUUID(),
          ...event,
          occurredAt: new Date().toISOString(),
        }),
        signal: controller.signal,
      },
    );

    if (!response.ok) {
      logger.warn("GAME_ACTIVITY_FORWARD_FAILED", {
        status: response.status,
        eventType: event.eventType,
        gameName: event.gameName,
      });
      return;
    }

    const result = (await response.json()) as { status?: string };
    logger.info("GAME_ACTIVITY_FORWARDED", {
      eventType: event.eventType,
      gameName: event.gameName,
      persistenceStatus: result.status ?? "accepted",
    });
  } catch (error) {
    logger.error("GAME_ACTIVITY_FORWARD_ERROR", {
      message: error instanceof Error ? error.message : String(error),
      eventType: event.eventType,
      gameName: event.gameName,
    });
  } finally {
    clearTimeout(timeout);
  }
}
