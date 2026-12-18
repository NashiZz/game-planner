import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { supabase } from "@/lib/supabase";

export const runtime = "nodejs";

const activitySchema = z.object({
  eventId: z.string().uuid(),
  eventType: z.enum(["GAME_STARTED", "GAME_STOPPED"]),
  userId: z.string().regex(/^\d{15,22}$/),
  guildId: z.string().regex(/^\d{15,22}$/),
  gameName: z.string().trim().min(1).max(120),
  applicationId: z.string().regex(/^\d{15,22}$/).nullable(),
  occurredAt: z.string().datetime({ offset: true }),
});

function safeTokenEqual(actual: string, expected: string): boolean {
  const a = Buffer.from(actual);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  const expectedSecret = process.env.DISCORD_BOT_SECRET;
  const authorization = request.headers.get("authorization") ?? "";
  const suppliedSecret = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";

  if (!expectedSecret || !suppliedSecret || !safeTokenEqual(suppliedSecret, expectedSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = activitySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid activity payload", details: parsed.error.flatten() }, { status: 400 });
  }

  const activity = parsed.data;
  const configuredGuildId = process.env.DISCORD_GUILD_ID;
  if (configuredGuildId && activity.guildId !== configuredGuildId) {
    return NextResponse.json({ error: "Guild is not allowed" }, { status: 403 });
  }

  const { data, error } = await supabase.rpc("record_discord_activity", {
    p_event_id: activity.eventId,
    p_event_type: activity.eventType,
    p_discord_user_id: activity.userId,
    p_guild_id: activity.guildId,
    p_game_name: activity.gameName,
    p_application_id: activity.applicationId,
    p_occurred_at: activity.occurredAt,
  });

  if (error) {
    console.error("[DISCORD_ACTIVITY_PERSIST_FAILED]", error);
    return NextResponse.json({ error: "Could not persist Discord activity" }, { status: 500 });
  }

  const result = data as { status?: string; session_id?: string; duration_seconds?: number } | null;
  if (result?.status === "not_linked") {
    return NextResponse.json({ status: "ignored", reason: "discord_account_not_linked" }, { status: 202 });
  }
  return NextResponse.json(result ?? { status: "accepted" }, { status: 200 });
}
