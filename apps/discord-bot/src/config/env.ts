import "dotenv/config";

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const env = {
  discordBotToken: requiredEnv("DISCORD_BOT_TOKEN"),
  discordGuildId: process.env.DISCORD_GUILD_ID?.trim() || undefined,
  nodeEnv: process.env.NODE_ENV ?? "development",
  gamePlannerApiUrl: process.env.GAME_PLANNER_API_URL?.trim() || undefined,
  gamePlannerBotSecret: process.env.GAME_PLANNER_BOT_SECRET?.trim() || undefined,
};
