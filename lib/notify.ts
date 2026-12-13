import "server-only";
import * as webpush from "web-push";
import { supabase } from "@/lib/supabase";
import { NOTIFY } from "@/lib/notify-config";
import { addDays, bangkokDate, bangkokMidnight, spanOf } from "@/lib/date-utils";
import { RESET_COLUMNS } from "@/lib/games";
import { isMissed, type EventRef } from "@/lib/events";
import { nextReset, periodKey, zonedToUtc, type ResetConfig } from "@/lib/reset";

export type Msg = {
  key?: string; // ซ้ำ = ส่งไปแล้ว ไม่ส่งอีก
  kind: "reset" | "event" | "task" | "digest" | "test";
  title: string;
  body: string;
  url?: string;
  game_id?: string;
};

/* ---------- ช่องทางส่ง ---------- */

function initVapid() {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!pub || !priv || !subject) return false;
  webpush.setVapidDetails(subject, pub, priv);
  return true;
}

async function sendDiscord(msg: Msg) {
  const hook = process.env.DISCORD_WEBHOOK_URL;
  if (!hook) return false;
  const base = process.env.APP_URL;
  const res = await fetch(hook, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username: "Game Planner",
      allowed_mentions: { parse: [] },
      embeds: [
        {
          title: msg.title.slice(0, 250),
          description: msg.body.slice(0, 3900),
          url: base && msg.url ? `${base}${msg.url}` : undefined,
          color: 0x6366f1,
        },
      ],
    }),
  });
  return res.ok;
}

async function sendPush(msg: Msg) {
  if (!initVapid()) return 0;
  const { data: subs } = await supabase.from("push_subscriptions").select("id, endpoint, p256dh, auth");
  let ok = 0;
  const payload = JSON.stringify({
    title: msg.title,
    body: msg.body.slice(0, 300),
    url: msg.url ?? "/notifications",
  });
  await Promise.all(
    (subs ?? []).map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint as string, keys: { p256dh: s.p256dh as string, auth: s.auth as string } },
          payload
        );
        ok++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        // เครื่องที่ถอนการติดตั้ง/ยกเลิกสิทธิ์แล้ว ลบทิ้ง
        if (code === 404 || code === 410) await supabase.from("push_subscriptions").delete().eq("id", s.id);
      }
    })
  );
  return ok;
}

// บันทึกประวัติก่อน (key ซ้ำ = เคยส่งแล้ว) แล้วค่อยส่งออกทุกช่องทาง
export async function deliver(msg: Msg) {
  const discordConfigured = Boolean(process.env.DISCORD_WEBHOOK_URL);
  const pushConfigured = initVapid();

  const { data: row, error } = await supabase
    .from("notifications")
    .insert({
      key: msg.key ?? null,
      kind: msg.kind,
      title: msg.title,
      body: msg.body,
      url: msg.url ?? null,
      game_id: msg.game_id ?? null,
    })
    .select("id")
    .single();
  if (error || !row) return { sent: false, discord: false, push: 0, discordConfigured, pushConfigured };

  const [discord, push] = await Promise.all([
    sendDiscord(msg).catch(() => false),
    sendPush(msg).catch(() => 0),
  ]);
  await supabase.from("notifications").update({ sent_discord: discord, push_count: push }).eq("id", row.id);
  return { sent: true, discord, push, discordConfigured, pushConfigured };
}

/* ---------- ตัวช่วย ---------- */

function left(ms: number) {
  const m = Math.max(1, Math.round(ms / 60_000));
  if (m >= 1440) return `${Math.floor(m / 1440)} วัน`;
  if (m >= 60) {
    const mm = m % 60;
    return `${Math.floor(m / 60)} ชม.${mm ? ` ${mm} น.` : ""}`;
  }
  return `${m} นาที`;
}

function bullets(items: string[], max = 5) {
  const head = items.slice(0, max).map((t) => `• ${t}`).join("\n");
  return items.length > max ? `${head}\n… และอีก ${items.length - max}` : head;
}

function gameName(g: { name: string } | { name: string }[] | null | undefined) {
  const x = Array.isArray(g) ? g[0] : g;
  return x?.name ?? "";
}

/* ---------- เงื่อนไขการแจ้งเตือน ---------- */

type RecurGame = ResetConfig & { id: string; name: string; status: string };
type RecurRow = {
  id: string;
  title: string;
  kind: "daily" | "weekly";
  games: RecurGame | RecurGame[] | null;
};

async function checkRecurring(now: Date, today: string, out: string[]) {
  if (!NOTIFY.resetWarning) return;
  const [recurRes, compRes] = await Promise.all([
    supabase
      .from("tasks")
      .select(`id, title, kind, games(id, name, status, ${RESET_COLUMNS})`)
      .in("kind", ["daily", "weekly"])
      .eq("archived", false)
      .order("created_at"),
    supabase.from("task_completions").select("task_id, period_key").gte("period_key", addDays(today, -10)),
  ]);
  if (recurRes.error || compRes.error) return;

  const done = new Set((compRes.data ?? []).map((c) => `${c.task_id}:${c.period_key}`));
  const groups = new Map<string, { game: RecurGame; daily: string[]; weekly: string[] }>();

  for (const r of (recurRes.data ?? []) as unknown as RecurRow[]) {
    const g = Array.isArray(r.games) ? r.games[0] : r.games;
    if (!g || g.status !== "playing") continue;
    if (done.has(`${r.id}:${periodKey(r.kind, g, now)}`)) continue;
    const grp = groups.get(g.id) ?? { game: g, daily: [], weekly: [] };
    grp[r.kind].push(r.title);
    groups.set(g.id, grp);
  }

  for (const { game, daily, weekly } of groups.values()) {
    if (daily.length) {
      const ms = nextReset("daily", game, now).getTime() - now.getTime();
      if (ms > 0 && ms <= NOTIFY.dailyLeadMin * 60_000) {
        const title = `${game.name}: daily เหลือ ${daily.length} อย่าง`;
        const r = await deliver({
          key: `daily:${game.id}:${periodKey("daily", game, now)}`,
          kind: "reset",
          game_id: game.id,
          title,
          body: `${bullets(daily)}\nรีเซ็ตอีก ${left(ms)}`,
          url: `/games/${game.id}`,
        });
        if (r.sent) out.push(title);
      }
    }
    if (weekly.length) {
      const ms = nextReset("weekly", game, now).getTime() - now.getTime();
      if (ms > 0 && ms <= NOTIFY.weeklyLeadHours * 3600_000) {
        const title = `${game.name}: weekly เหลือ ${weekly.length} อย่าง`;
        const r = await deliver({
          key: `weekly:${game.id}:${periodKey("weekly", game, now)}`,
          kind: "reset",
          game_id: game.id,
          title,
          body: `${bullets(weekly)}\nรีเซ็ตสัปดาห์อีก ${left(ms)}`,
          url: `/games/${game.id}`,
        });
        if (r.sent) out.push(title);
      }
    }
  }
}

async function checkTaskStarts(now: Date, today: string, out: string[]) {
  if (!NOTIFY.taskReminder) return;
  const { data } = await supabase
    .from("tasks")
    .select("id, title, game_id, starts_on, start_time, games(name)")
    .is("done_at", null)
    .eq("archived", false)
    .eq("kind", "one_time")
    .not("start_time", "is", null)
    .gte("starts_on", addDays(today, -1))
    .lte("starts_on", addDays(today, 1));

  for (const t of data ?? []) {
    if (!t.starts_on || !t.start_time) continue;
    const at = zonedToUtc(t.starts_on as string, t.start_time as string, NOTIFY.timezone);
    const mins = (at.getTime() - now.getTime()) / 60_000;
    if (mins > NOTIFY.taskLeadMin || mins <= -10) continue;

    const title = mins > 1 ? `อีก ${Math.round(mins)} นาที: ${t.title}` : `ถึงเวลาแล้ว: ${t.title}`;
    const r = await deliver({
      key: `task:${t.id}:${t.starts_on}:${t.start_time}`,
      kind: "task",
      game_id: t.game_id as string,
      title,
      body: gameName(t.games as unknown as { name: string } | { name: string }[] | null),
      url: "/today",
    });
    if (r.sent) out.push(title);
  }
}

type DigestEvent = { id: string; title: string; starts_at: string; ends_at: string; games: { name: string } | { name: string }[] | null };
type DigestTask = {
  id: string;
  starts_on: string | null;
  due_on: string | null;
  game_events: EventRef | EventRef[] | null;
};

async function checkDigest(today: string, hour: number, out: string[]) {
  if (!NOTIFY.digest || hour < NOTIFY.digestHour || hour >= NOTIFY.digestHour + 3) return;
  const dayStart = new Date(bangkokMidnight(today)).toISOString();
  const afterTomorrow = new Date(bangkokMidnight(addDays(today, 2))).toISOString();

  const [evRes, taskRes] = await Promise.all([
    supabase
      .from("game_events")
      .select("id, title, starts_at, ends_at, games(name)")
      .gt("ends_at", dayStart)
      .lt("starts_at", afterTomorrow),
    supabase
      .from("tasks")
      .select("id, starts_on, due_on, game_events(ends_at)")
      .is("done_at", null)
      .eq("archived", false)
      .eq("kind", "one_time"),
  ]);
  if (evRes.error || taskRes.error) return;

  const tomorrow = addDays(today, 1);
  const lines: string[] = [];
  for (const e of (evRes.data ?? []) as unknown as DigestEvent[]) {
    const first = bangkokDate(e.starts_at);
    const last = addDays(bangkokDate(e.ends_at), -1);
    const label = `${gameName(e.games)} · ${e.title}`;
    if (first === today) lines.push(`เริ่มวันนี้: ${label}`);
    else if (last === today) lines.push(`วันสุดท้าย: ${label}`);
    else if (first === tomorrow) lines.push(`พรุ่งนี้เริ่ม: ${label}`);
  }

  let dueToday = 0;
  let overdue = 0;
  for (const t of (taskRes.data ?? []) as unknown as DigestTask[]) {
    if (isMissed({ done_at: null, game_events: t.game_events }, today)) continue;
    const s = spanOf(t);
    if (!s) continue;
    if (s.end < today) overdue++;
    else if (s.start <= today) dueToday++;
  }
  if (dueToday) lines.push(`task วันนี้ ${dueToday} งาน`);
  if (overdue) lines.push(`เลยกำหนด ${overdue} งาน`);
  if (!lines.length) return;

  const r = await deliver({
    key: `digest:${today}`,
    kind: "digest",
    title: "สรุปวันนี้",
    body: lines.join("\n"),
    url: "/today",
  });
  if (r.sent) out.push("สรุปวันนี้");
}

async function checkEventEnding(now: Date, hour: number, out: string[]) {
  if (!NOTIFY.eventEndingSoon || hour < NOTIFY.digestHour || hour >= NOTIFY.digestHour + 3) return;
  const nowIso = now.toISOString();
  const soonIso = new Date(now.getTime() + 24 * 3600_000).toISOString();

  const { data: events } = await supabase
    .from("game_events")
    .select("id, title, game_id, games(name)")
    .gt("ends_at", nowIso)
    .lte("ends_at", soonIso);
  if (!events?.length) return;

  const { data: tasks } = await supabase
    .from("tasks")
    .select("title, event_id")
    .in("event_id", events.map((e) => e.id as string))
    .is("done_at", null)
    .eq("archived", false);

  for (const e of events) {
    const mine = (tasks ?? []).filter((t) => t.event_id === e.id).map((t) => t.title as string);
    if (!mine.length) continue;
    const g = gameName(e.games as unknown as { name: string } | { name: string }[] | null);
    const title = `${g}: ${e.title} ใกล้จบ`;
    const r = await deliver({
      key: `event-end:${e.id}`,
      kind: "event",
      game_id: e.game_id as string,
      title,
      body: `ยังเหลือ ${mine.length} งาน\n${bullets(mine)}`,
      url: `/games/${e.game_id}`,
    });
    if (r.sent) out.push(title);
  }
}

// เรียกจาก cron ทุก 5 นาที
export async function runChecks(now: Date) {
  const out: string[] = [];
  const today = bangkokDate(now.toISOString());
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: NOTIFY.timezone, hour: "2-digit", hourCycle: "h23" }).format(now)
  );

  await checkRecurring(now, today, out);
  await checkTaskStarts(now, today, out);
  await checkDigest(today, hour, out);
  await checkEventEnding(now, hour, out);

  // เก็บประวัติไว้ 90 วัน
  await supabase
    .from("notifications")
    .delete()
    .lt("created_at", new Date(now.getTime() - 90 * 86_400_000).toISOString());
  return out;
}