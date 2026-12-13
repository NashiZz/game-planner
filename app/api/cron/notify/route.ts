import { connection } from "next/server";
import { runChecks } from "@/lib/notify";

export async function GET(request: Request) {
  await connection();
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const sent = await runChecks(new Date());
  return Response.json({ ok: true, sent });
}