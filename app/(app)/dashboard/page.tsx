import { Suspense } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import {
  todayInBangkok,
  addDays,
  bangkokDate,
  bangkokMidnight,
  dateRange,
  daysBetween,
  dayLabel,
  formatShort,
  relativeLabel,
} from "@/lib/dates";
import { colorFor } from "@/lib/games";
import { isMissed, type EventRef } from "@/lib/events";
import { logout } from "@/app/login/actions";
import { Capped } from "@/components/capped";
import { GameIcon } from "@/components/game-icon";
import {
  AlertIcon,
  CheckIcon,
  ChartIcon,
  ClockIcon,
  SparklesIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { connection } from "next/server";
import { TodaySkeleton } from "@/components/skeleton";

type GameRef = {
  id: string;
  name: string;
  color: string | null;
  icon_url: string | null;
};
type MaybeGame = GameRef | GameRef[] | null;
type DoneRow = { done_at: string; game_id: string };
type TaskRef = { kind: string; game_id: string };
type CompRow = {
  period_key: string;
  completed_at: string;
  tasks: TaskRef | TaskRef[] | null;
};
type OpenRow = {
  id: string;
  title: string;
  created_at: string;
  starts_on: string | null;
  due_on: string | null;
  game_id: string;
  games: MaybeGame;
  game_events: EventRef | EventRef[] | null;
};
type EventRow = {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string;
  games: MaybeGame;
};
type Day = { one: number; daily: number; weekly: number };
type Chip = {
  id: string;
  name: string;
  color: string;
  icon_url: string | null;
};
type GameStat = {
  game: Chip;
  one: number;
  daily: number;
  weekly: number;
  open: number;
};

type DiscordConnection = {
  discord_user_id: string;
  discord_username: string;
};

type DiscordSession = {
  id: string;
  game_name: string;
  application_id: string | null;
  started_at: string;
  ended_at: string | null;
  duration_seconds: number | null;
};

type DiscordWeeklySession = Pick<
  DiscordSession,
  "started_at" | "ended_at" | "duration_seconds"
>;

function formatPlayDuration(seconds: number): string {
  const totalMinutes = Math.floor(Math.max(0, seconds) / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) return `${minutes} นาที`;
  if (minutes === 0) return `${hours} ชั่วโมง`;

  return `${hours} ชั่วโมง ${minutes} นาที`;
}

function getSessionDuration(
  session: DiscordSession,
  nowMs: number
): number {
  if (session.duration_seconds !== null) {
    return session.duration_seconds;
  }

  return Math.max(
    0,
    Math.floor(
      (nowMs - new Date(session.started_at).getTime()) / 1000
    )
  );
}

function formatSessionDate(value: string): string {
  return new Intl.DateTimeFormat("th-TH", {
    timeZone: "Asia/Bangkok",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

const RANGES = [
  { v: 7, label: "7 วัน" },
  { v: 28, label: "4 สัปดาห์" },
  { v: 84, label: "12 สัปดาห์" },
];

function chipOf(g: GameRef): Chip {
  return {
    id: g.id,
    name: g.name,
    color: colorFor(g.id, g.color),
    icon_url: g.icon_url,
  };
}
function maybeChip(g: MaybeGame): Chip | null {
  const x = Array.isArray(g) ? g[0] : g;
  return x ? chipOf(x) : null;
}

function Stat({
  label,
  value,
  hint,
  danger,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  danger?: boolean;
}) {
  return (
    <div className="rounded-2xl bg-muted/50 p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight">{value}</p>
      {hint && (
        <p
          className={cn(
            "mt-0.5 text-xs",
            danger ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {hint}
        </p>
      )}
    </div>
  );
}

function Heading({
  icon,
  children,
  right,
}: {
  icon: ReactNode;
  children: ReactNode;
  right?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
        {icon}
        {children}
      </h2>
      {right}
    </div>
  );
}

async function DashboardContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;

  // Tell Next.js to render the following code at request time.
  await connection();

  const now = new Date();
  const nowMs = now.getTime();
  const sevenDaysAgoMs = nowMs - 7 * 24 * 60 * 60 * 1000;
  const sevenDaysAgo = new Date(sevenDaysAgoMs).toISOString();
  const rawRange = Number(Array.isArray(sp.range) ? sp.range[0] : sp.range);
  const days = RANGES.some((r) => r.v === rawRange) ? rawRange : 28;

  const today = await todayInBangkok();
  const WINDOW = Math.max(days * 2, 120);
  const since = addDays(today, -(WINDOW - 1));
  const sinceIso = new Date(bangkokMidnight(since)).toISOString();
  const todayIso = new Date(bangkokMidnight(today)).toISOString();
  const eventsEndIso = new Date(
    bangkokMidnight(addDays(today, 31)),
  ).toISOString();

  const [doneRes, compRes, openRes, gamesRes, eventsRes] = await Promise.all([
    supabase
      .from("tasks")
      .select("done_at, game_id")
      .eq("kind", "one_time")
      .not("done_at", "is", null)
      .gte("done_at", sinceIso),
    supabase
      .from("task_completions")
      .select("period_key, completed_at, tasks(kind, game_id)")
      .gte("completed_at", sinceIso),
    supabase
      .from("tasks")
      .select(
        "id, title, created_at, starts_on, due_on, game_id, games(id, name, color, icon_url), game_events(ends_at)",
      )
      .is("done_at", null)
      .eq("archived", false)
      .eq("kind", "one_time"),
    supabase
      .from("games")
      .select("id, name, color, icon_url")
      .in("status", ["playing", "backlog", "paused"])
      .order("created_at"),
    supabase
      .from("game_events")
      .select("id, title, starts_at, ends_at, games(id, name, color, icon_url)")
      .gt("ends_at", todayIso)
      .lt("starts_at", eventsEndIso)
      .order("starts_at"),
  ]);
  for (const r of [doneRes, compRes, openRes, gamesRes, eventsRes]) {
    if (r.error) throw new Error(r.error.message);
  }

  // ---- Discord Game Activity ----
  const { data: connectionRows, error: connectionError } = await supabase
    .from("discord_connections")
    .select("discord_user_id, discord_username")
    .order("linked_at", { ascending: false })
    .limit(1);

  if (connectionError) {
    throw new Error(connectionError.message);
  }

  const discordConnection = (connectionRows?.[0] ??
    null) as DiscordConnection | null;

  let activeSessions: DiscordSession[] = [];
  let recentSessions: DiscordSession[] = [];
  let weeklySessions: DiscordWeeklySession[] = [];

  if (discordConnection) {

    const [activeRes, historyRes, weeklyRes] = await Promise.all([
      supabase
        .from("discord_game_sessions")
        .select(
          "id, game_name, application_id, started_at, ended_at, duration_seconds",
        )
        .eq("discord_user_id", discordConnection.discord_user_id)
        .is("ended_at", null)
        .order("started_at", { ascending: false }),

      supabase
        .from("discord_game_sessions")
        .select(
          "id, game_name, application_id, started_at, ended_at, duration_seconds",
        )
        .eq("discord_user_id", discordConnection.discord_user_id)
        .not("ended_at", "is", null)
        .order("started_at", { ascending: false })
        .limit(10),

      supabase
        .from("discord_game_sessions")
        .select("started_at, ended_at, duration_seconds")
        .eq("discord_user_id", discordConnection.discord_user_id)
        .gte("started_at", sevenDaysAgo)
        .not("ended_at", "is", null),
    ]);

    for (const result of [activeRes, historyRes, weeklyRes]) {
      if (result.error) throw new Error(result.error.message);
    }

    activeSessions = (activeRes.data ?? []) as DiscordSession[];
    recentSessions = (historyRes.data ?? []) as DiscordSession[];
    weeklySessions = (weeklyRes.data ?? []) as DiscordWeeklySession[];
  }

  const weeklyPlaySeconds =
  weeklySessions.reduce(
    (total, session) => total + (session.duration_seconds ?? 0),
    0
  ) +
  activeSessions.reduce((total, session) => {
    const startedAt = Math.max(
      new Date(session.started_at).getTime(),
      sevenDaysAgoMs
    );

    return total + Math.floor((nowMs - startedAt) / 1000);
  }, 0);

  const weeklySessionCount =
  weeklySessions.length +
  activeSessions.filter(
    (session) =>
      new Date(session.started_at).getTime() >= sevenDaysAgoMs
  ).length;

  const done = (doneRes.data ?? []) as unknown as DoneRow[];
  const comps = (compRes.data ?? []) as unknown as CompRow[];
  const games = (gamesRes.data ?? []) as GameRef[];
  const events = (eventsRes.data ?? []) as unknown as EventRow[];
  // งาน "พลาด" ของอีเวนต์ที่จบแล้วไม่นับเป็นค้าง
  const open = ((openRes.data ?? []) as unknown as OpenRow[]).filter(
    (t) => !isMissed({ done_at: null, game_events: t.game_events }, today),
  );

  // ---- นับการเคลียร์ต่อวัน: ครั้งเดียว / รายวัน / รายสัปดาห์ ----
  const act = new Map<string, Day>();
  const bump = (d: string, k: keyof Day) => {
    const cur = act.get(d) ?? { one: 0, daily: 0, weekly: 0 };
    cur[k]++;
    act.set(d, cur);
  };
  const from = addDays(today, -(days - 1));
  const inRange = (d: string) => d >= from && d <= today;

  const perGame = new Map<string, GameStat>();
  for (const g of games)
    perGame.set(g.id, {
      game: chipOf(g),
      one: 0,
      daily: 0,
      weekly: 0,
      open: 0,
    });

  for (const t of done) {
    const d = bangkokDate(t.done_at);
    bump(d, "one");
    if (inRange(d)) {
      const s = perGame.get(t.game_id);
      if (s) s.one++;
    }
  }
  for (const c of comps) {
    const t = Array.isArray(c.tasks) ? c.tasks[0] : c.tasks;
    if (!t) continue;
    const kind: "daily" | "weekly" = t.kind === "weekly" ? "weekly" : "daily";
    // daily นับตาม "วันของเกม" (period_key) ส่วน weekly นับตามวันที่ติ๊กจริง
    const d = kind === "daily" ? c.period_key : bangkokDate(c.completed_at);
    bump(d, kind);
    if (inRange(d)) {
      const s = perGame.get(t.game_id);
      if (s) s[kind]++;
    }
  }
  for (const t of open) {
    const s = perGame.get(t.game_id);
    if (s) s.open++;
  }

  const total = (d: string) => {
    const x = act.get(d);
    return x ? x.one + x.daily + x.weekly : 0;
  };
  const sumRange = (a: string, b: string, k?: keyof Day) =>
    dateRange(a, b, 400).reduce((n, d) => {
      const x = act.get(d);
      if (!x) return n;
      return n + (k ? x[k] : x.one + x.daily + x.weekly);
    }, 0);

  const cur = sumRange(from, today);
  const prev = sumRange(addDays(from, -days), addDays(from, -1));
  const curDaily = sumRange(from, today, "daily");
  const curWeekly = sumRange(from, today, "weekly");
  const delta = cur - prev;

  // streak = จำนวนวันติดต่อกันที่เคลียร์อย่างน้อย 1 อย่าง (ถ้าวันนี้ยังไม่มี เริ่มนับจากเมื่อวาน)
  let streak = 0;
  let cursor = total(today) ? today : addDays(today, -1);
  while (total(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  let best = 0;
  let run = 0;
  for (const d of dateRange(since, today, 400)) {
    if (total(d)) {
      run++;
      best = Math.max(best, run);
    } else run = 0;
  }

  // นับว่าเลยกำหนดเฉพาะ Task ที่มี due_on และวันครบกำหนดผ่านไปแล้ว
  // starts_on เพียงอย่างเดียวไม่ถือเป็นวันครบกำหนด
  const overdue = open.filter((t) => !!t.due_on && t.due_on < today).length;

  // ---- กราฟ: ≤28 วันเป็นรายวัน, 84 วันเป็นรายสัปดาห์ ----
  type Bucket = { key: string; label: string; day: Day; now: boolean };
  const buckets: Bucket[] = [];
  if (days <= 28) {
    for (const d of dateRange(from, today, 400)) {
      buckets.push({
        key: d,
        label: String(Number(d.slice(8))),
        day: act.get(d) ?? { one: 0, daily: 0, weekly: 0 },
        now: d === today,
      });
    }
  } else {
    const weeks = days / 7;
    for (let i = 0; i < weeks; i++) {
      const start = addDays(from, i * 7);
      const sum: Day = { one: 0, daily: 0, weekly: 0 };
      for (let j = 0; j < 7; j++) {
        const x = act.get(addDays(start, j));
        if (x) {
          sum.one += x.one;
          sum.daily += x.daily;
          sum.weekly += x.weekly;
        }
      }
      buckets.push({
        key: start,
        label: String(Number(start.slice(8))),
        day: sum,
        now: i === weeks - 1,
      });
    }
  }
  const maxBar = Math.max(
    1,
    ...buckets.map((b) => b.day.one + b.day.daily + b.day.weekly),
  );
  const seg = (n: number) =>
    n ? Math.max(Math.round((n / maxBar) * 72), 3) : 0;
  const labelEvery = days <= 7 ? 1 : days <= 28 ? 7 : 3;

  // ---- รายเกม ----
  const rows = [...perGame.values()]
    .map((r) => ({ ...r, total: r.one + r.daily + r.weekly }))
    .sort(
      (a, b) =>
        b.total - a.total ||
        b.open - a.open ||
        a.game.name.localeCompare(b.game.name),
    );
  const maxTotal = Math.max(1, ...rows.map((r) => r.total));

  // ---- ค้างนานสุด: นับตั้งแต่วันที่ Task พร้อมให้เริ่มทำจริง ----
  // ใช้วันที่ที่ช้ากว่าระหว่าง created_at กับ starts_on เพื่อไม่ให้งานที่ตั้งเวลาไว้ล่วงหน้าถูกนับว่าค้าง
  const pending = open
    .map((t) => {
      const createdDate = bangkokDate(t.created_at);
      const activeFrom =
        t.starts_on && t.starts_on > createdDate ? t.starts_on : createdDate;
      return {
        t,
        createdDate,
        activeFrom,
        pendingDays: daysBetween(activeFrom, today),
      };
    })
    .filter((x) => x.activeFrom <= today)
    .sort(
      (a, b) =>
        b.pendingDays - a.pendingDays ||
        a.activeFrom.localeCompare(b.activeFrom),
    );

  // ---- อีเวนต์: กำลังเปิดขึ้นก่อน ----
  const eventItems = events
    .map((e) => {
      const first = bangkokDate(e.starts_at);
      const last = addDays(bangkokDate(e.ends_at), -1);
      return { e, first, last, active: first <= today, g: maybeChip(e.games) };
    })
    .sort((a, b) =>
      (a.active ? `0${a.last}` : `1${a.first}`).localeCompare(
        b.active ? `0${b.last}` : `1${b.first}`,
      ),
    );

  return (
    <div className="space-y-8">
      <header className="space-y-4">
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <ChartIcon className="size-5 text-primary" />
          สถิติ
        </h1>
        <div className="flex gap-1.5">
          {RANGES.map((r) => (
            <Link
              key={r.v}
              href={`/dashboard?range=${r.v}`}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-xs transition-colors",
                r.v === days
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {r.label}
            </Link>
          ))}
        </div>
      </header>

      {/* ---- Discord Game Activity ---- */}
      <section className="space-y-4">
        <Heading
          icon={<ClockIcon className="size-4" />}
          right={
            discordConnection ? (
              <span className="text-xs text-muted-foreground">
                Discord: {discordConnection.discord_username}
              </span>
            ) : null
          }
        >
          Game Activity
        </Heading>

        {!discordConnection ? (
          <div className="rounded-2xl border border-dashed p-5 text-center">
            <p className="text-sm font-medium">ยังไม่ได้เชื่อมต่อ Discord</p>
            <p className="mt-1 text-xs text-muted-foreground">
              เชื่อมต่อ Discord เพื่อเริ่มติดตามเวลาเล่นเกม
            </p>
            <Link
              href="/settings/discord"
              className="mt-3 inline-block text-sm text-primary hover:underline"
            >
              ตั้งค่า Discord
            </Link>
          </div>
        ) : (
          <>
            {/* Play-time Statistics */}
            <div className="grid grid-cols-2 gap-3">
              <Stat
                label="เวลาเล่น 7 วันล่าสุด"
                value={formatPlayDuration(weeklyPlaySeconds)}
                hint="รวมเวลาจาก Session ที่จบแล้วและกำลังเล่น"
              />
              <Stat
                label="จำนวน Session"
                value={weeklySessionCount}
                hint="7 วันล่าสุด"
              />
            </div>

            {/* Currently Playing */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium">กำลังเล่นอยู่</h3>
                {activeSessions.length > 0 && (
                  <span className="text-xs text-green-600">
                    {activeSessions.length} เกม
                  </span>
                )}
              </div>

              {activeSessions.length > 0 ? (
                <div className="space-y-2">
                  {activeSessions.map((session) => (
                    <div
                      key={session.id}
                      className="flex items-center gap-3 rounded-xl border p-3"
                    >
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                        <span className="text-lg">🎮</span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {session.game_name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          เริ่ม {formatSessionDate(session.started_at)}
                        </p>
                      </div>

                      <div className="shrink-0 text-right">
                        <span className="text-xs font-medium text-green-600">
                          Playing
                        </span>
                        <p className="text-xs text-muted-foreground">
                          {formatPlayDuration(getSessionDuration(session, nowMs))}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-xl bg-muted/40 p-4 text-center text-sm text-muted-foreground">
                  ไม่มีเกมที่กำลังเล่นอยู่
                </p>
              )}
            </div>

            {/* Recent Game History */}
            <div className="space-y-2">
              <h3 className="text-sm font-medium">ประวัติการเล่นล่าสุด</h3>

              {recentSessions.length > 0 ? (
                <div className="divide-y rounded-xl border px-3">
                  {recentSessions.map((session) => (
                    <div
                      key={session.id}
                      className="flex items-center gap-3 py-3"
                    >
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted">
                        <span>🎮</span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {session.game_name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatSessionDate(session.started_at)}
                        </p>
                      </div>

                      <span className="shrink-0 text-xs font-medium tabular-nums">
                        {formatPlayDuration(session.duration_seconds ?? 0)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-xl bg-muted/40 p-4 text-center text-sm text-muted-foreground">
                  ยังไม่มีประวัติการเล่นเกม
                </p>
              )}
            </div>
          </>
        )}
      </section>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat
          label="เคลียร์ทั้งหมด"
          value={cur}
          hint={
            delta === 0
              ? "เท่ากับช่วงก่อน"
              : `${delta > 0 ? "+" : ""}${delta} จากช่วงก่อน`
          }
        />
        <Stat
          label="ต่อเนื่อง (วัน)"
          value={streak}
          hint={best > 0 ? `ดีที่สุด ${best} วัน` : "เริ่มใหม่ได้วันนี้"}
        />
        <Stat
          label="ประจำวัน/สัปดาห์"
          value={curDaily + curWeekly}
          hint={`รายวัน ${curDaily} · สัปดาห์ ${curWeekly}`}
        />
        <Stat
          label="ค้างอยู่"
          value={open.length}
          hint={overdue ? `เลยกำหนด ${overdue}` : "ไม่มีงานเลยกำหนด"}
          danger={overdue > 0}
        />
      </div>

      <section className="space-y-3">
        <Heading
          icon={<CheckIcon className="size-4" />}
          right={
            <span className="flex items-center gap-3 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1">
                <span className="size-2 rounded-sm bg-primary" />
                ครั้งเดียว
              </span>
              <span className="flex items-center gap-1">
                <span className="size-2 rounded-sm bg-primary/55" />
                รายวัน
              </span>
              <span className="flex items-center gap-1">
                <span className="size-2 rounded-sm bg-primary/25" />
                สัปดาห์
              </span>
            </span>
          }
        >
          สิ่งที่เคลียร์
        </Heading>
        <div className="flex h-28 items-end gap-1">
          {buckets.map((b, i) => (
            <div
              key={b.key}
              className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1"
            >
              <div
                className={cn(
                  "flex w-full flex-col-reverse overflow-hidden rounded-t",
                  b.now && "ring-1 ring-primary/30",
                )}
              >
                <div
                  className="bg-primary"
                  style={{ height: seg(b.day.one) }}
                />
                <div
                  className="bg-primary/55"
                  style={{ height: seg(b.day.daily) }}
                />
                <div
                  className="bg-primary/25"
                  style={{ height: seg(b.day.weekly) }}
                />
              </div>
              <span className="h-3 text-[10px] leading-3 text-muted-foreground">
                {i % labelEvery === 0 || i === buckets.length - 1
                  ? b.label
                  : ""}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <Heading icon={<ChartIcon className="size-4" />}>
          รายเกม (เคลียร์ในช่วงนี้)
        </Heading>
        {rows.length ? (
          <ul>
            <Capped
              limit={6}
              noun="เกม"
              items={rows.map((r) => (
                <li key={r.game.id} className="space-y-1.5 py-1.5">
                  <div className="flex items-center gap-2.5">
                    <GameIcon
                      name={r.game.name}
                      color={r.game.color}
                      src={r.game.icon_url}
                      size={22}
                      className="rounded"
                    />
                    <Link
                      href={`/games/${r.game.id}`}
                      className="min-w-0 flex-1 truncate text-sm hover:underline"
                    >
                      {r.game.name}
                    </Link>
                    <span className="shrink-0 text-sm tabular-nums">
                      {r.total}
                    </span>
                  </div>
                  <div className="h-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${(r.total / maxTotal) * 100}%`,
                        backgroundColor: r.game.color,
                      }}
                    />
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    รายวัน {r.daily} · สัปดาห์ {r.weekly} · task {r.one} · ค้าง{" "}
                    {r.open}
                  </p>
                </li>
              ))}
            />
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">ยังไม่มีเกม</p>
        )}
      </section>

      <section className="space-y-2">
        <Heading
          icon={<AlertIcon className="size-4" />}
          right={
            <span className="text-[11px] text-muted-foreground">
              นับจากวันที่เริ่มทำได้
            </span>
          }
        >
          Task ที่ยังไม่เสร็จ
        </Heading>
        {pending.length ? (
          <ul>
            <Capped
              limit={5}
              noun="รายการ"
              items={pending.map(
                ({ t, createdDate, activeFrom, pendingDays }) => {
                  const g = maybeChip(t.games);
                  const lateDays =
                    t.due_on && t.due_on < today
                      ? daysBetween(t.due_on, today)
                      : 0;
                  return (
                    <li key={t.id}>
                      <Link
                        href={`/games/${t.game_id}`}
                        className="flex items-center gap-3 rounded-lg px-1 py-2 transition-colors hover:bg-accent/50"
                      >
                        {g && (
                          <GameIcon
                            name={g.name}
                            color={g.color}
                            src={g.icon_url}
                            size={20}
                            className="rounded"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm">{t.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {activeFrom === createdDate
                              ? `สร้างเมื่อ ${formatShort(createdDate)}`
                              : `เริ่มทำได้ ${formatShort(activeFrom)} · สร้าง ${formatShort(createdDate)}`}
                          </p>
                        </div>
                        <div className="shrink-0 space-y-0.5 text-right text-xs">
                          <p className="flex items-center justify-end gap-1 font-medium text-muted-foreground">
                            <ClockIcon className="size-3" />
                            {pendingDays === 0
                              ? "พร้อมทำวันนี้"
                              : `รอทำมา ${pendingDays} วัน`}
                          </p>
                          {t.due_on && (
                            <p
                              className={
                                lateDays > 0
                                  ? "text-destructive"
                                  : "text-muted-foreground"
                              }
                            >
                              {lateDays > 0
                                ? `เลยกำหนด ${lateDays} วัน`
                                : `กำหนด ${dayLabel(t.due_on, today)}`}
                            </p>
                          )}
                        </div>
                      </Link>
                    </li>
                  );
                },
              )}
            />
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            ไม่มีงานที่พร้อมทำและยังค้างอยู่
          </p>
        )}
      </section>

      <section className="space-y-2">
        <Heading icon={<SparklesIcon className="size-4" />}>
          อัปเดตและอีเวนต์ใน 30 วัน
        </Heading>
        {eventItems.length ? (
          <ul>
            <Capped
              limit={4}
              noun="อีเวนต์"
              items={eventItems.map(({ e, first, last, active, g }) => (
                <li
                  key={e.id}
                  className="flex items-center gap-3 px-1 py-2 text-sm"
                >
                  {g && (
                    <GameIcon
                      name={g.name}
                      color={g.color}
                      src={g.icon_url}
                      size={20}
                      className="rounded"
                    />
                  )}
                  <span className="min-w-0 flex-1 truncate">
                    {g?.name} · {e.title}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {active
                      ? first === last
                        ? "วันนี้"
                        : `กำลังเปิด · จบ ${dayLabel(last, today)}`
                      : relativeLabel(first, today)}
                  </span>
                </li>
              ))}
            />
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">ไม่มีอีเวนต์</p>
        )}
      </section>

      <div className="border-t pt-6">
        <form action={logout}>
          <Button type="submit" variant="outline" size="sm">
            ออกจากระบบ
          </Button>
        </form>
      </div>
    </div>
  );
}

export default function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <div className="mx-auto max-w-2xl">
      <Suspense fallback={<TodaySkeleton />}>
        <DashboardContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
