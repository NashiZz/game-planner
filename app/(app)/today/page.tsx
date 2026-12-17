import { Suspense } from "react";
import { after } from "next/server";
import Link from "next/link";
import type { ReactNode } from "react";
import { supabase } from "@/lib/supabase";
import {
  todayInBangkok,
  nowInstant,
  addDays,
  bangkokMidnight,
  bangkokDate,
  formatLong,
  relativeLabel,
  dayLabel,
  spanOf,
  compareTasks,
} from "@/lib/dates";
import { colorFor, RESET_COLUMNS, TASK_COLUMNS } from "@/lib/games";
import { nextReset, periodKey, type ResetConfig } from "@/lib/reset";
import { isEventDone, isMissed } from "@/lib/events";
import { archiveMissedEventTasks } from "@/lib/event-tasks";
import { completeAllDaily, moveOverdueToToday } from "@/app/actions";
import { QuickAddTask } from "@/components/quick-add-task";
import { TaskRow, type GameChip, type TaskData } from "@/components/task-row";
import { RecurringRow, type RecurringTask } from "@/components/recurring-row";
import { Countdown } from "@/components/countdown";
import { GameIcon } from "@/components/game-icon";
import {
  AlertIcon,
  CalendarIcon,
  CheckCircleIcon,
  CheckIcon,
  ChevronDownIcon,
  ClockIcon,
  RepeatIcon,
  SparklesIcon,
  SunIcon,
} from "@/components/icons";
import { cn } from "@/lib/utils";
import { TodaySkeleton } from "@/components/skeleton";
import { SubmitButton } from "@/components/submit-button";

type GameRef = { id: string; name: string; color: string | null; icon_url: string | null };
type MaybeGame = GameRef | GameRef[] | null;
type Row = TaskData & { game_id: string; games: MaybeGame };
type EventRow = {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string;
  games: MaybeGame;
  tasks: { done_at: string | null; archived: boolean }[] | null;
};
type RecurGame = GameRef & ResetConfig & { status: string };
type RecurRow = {
  id: string;
  title: string;
  kind: "daily" | "weekly";
  game_id: string;
  games: RecurGame | RecurGame[] | null;
};
type Group = {
  game: GameChip;
  dailyResetAt: string;
  items: { task: RecurringTask; done: boolean; resetAt?: string }[];
  dailies: number;
  dailyDone: number;
};

const GAME_JOIN = "games(id, name, color, icon_url)";
const summaryCls =
  "flex cursor-pointer list-none items-center gap-1.5 rounded-lg px-2 py-2 text-xs text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground [&::-webkit-details-marker]:hidden";

function chipOf(g: MaybeGame): GameChip | undefined {
  const x = Array.isArray(g) ? g[0] : g;
  return x ? { id: x.id, name: x.name, color: colorFor(x.id, x.color), icon_url: x.icon_url } : undefined;
}

function Section({
  title,
  icon,
  count,
  tone,
  action,
  children,
}: {
  title: string;
  icon: ReactNode;
  count?: number;
  tone?: "danger";
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-1">
      <div className="flex items-center justify-between px-2">
        <h2
          className={cn(
            "flex items-center gap-1.5 text-sm font-medium",
            tone === "danger" ? "text-destructive" : "text-muted-foreground"
          )}
        >
          {icon}
          {title}
          {count !== undefined && (
            <span className="rounded-full bg-muted px-1.5 text-[11px] font-normal">{count}</span>
          )}
        </h2>
        {action}
      </div>
      <ul>{children}</ul>
    </section>
  );
}

// แสดง limit รายการแรก ที่เหลือพับไว้ใน "ดูอีก n รายการ"
function Capped({ items, limit, noun }: { items: ReactNode[]; limit: number; noun: string }) {
  if (items.length <= limit) return <>{items}</>;
  const rest = items.length - limit;
  return (
    <>
      {items.slice(0, limit)}
      <li>
        <details className="group">
          <summary className={summaryCls}>
            <ChevronDownIcon className="size-3.5 transition-transform group-open:rotate-180" />
            <span className="group-open:hidden">
              ดูอีก {rest} {noun}
            </span>
            <span className="hidden group-open:inline">ซ่อน</span>
          </summary>
          <ul>{items.slice(limit)}</ul>
        </details>
      </li>
    </>
  );
}

function DoneDetails({ label, children }: { label: string; children: ReactNode }) {
  return (
    <li>
      <details className="group">
        <summary className={summaryCls}>
          <CheckIcon className="size-3.5" />
          {label}
          <ChevronDownIcon className="ml-auto size-3.5 transition-transform group-open:rotate-180" />
        </summary>
        <ul>{children}</ul>
      </details>
    </li>
  );
}

function GroupCard({ g }: { g: Group }) {
  const remaining = g.items.filter((i) => !i.done).length;
  const dailyLeft = g.dailies - g.dailyDone;
  const rows = [...g.items].sort(
    (a, b) =>
      Number(a.done) - Number(b.done) ||
      Number(a.task.kind === "weekly") - Number(b.task.kind === "weekly")
  );

  return (
    <div className="rounded-2xl bg-muted/50 p-1.5">
      <div className="flex items-center gap-2.5 px-2 py-1.5">
        <GameIcon
          name={g.game.name}
          color={g.game.color}
          src={g.game.icon_url}
          size={28}
          className="rounded-lg"
        />
        <div className="min-w-0 flex-1">
          <Link
            href={`/games/${g.game.id}`}
            className="block truncate text-sm font-medium hover:underline"
          >
            {g.game.name}
          </Link>
          <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <ClockIcon className="size-3" />
            <Countdown to={g.dailyResetAt} prefix="รีเซ็ตอีก" />
          </p>
        </div>
        {remaining > 0 ? (
          <span className="shrink-0 rounded-full bg-background px-2 py-0.5 text-[11px] text-muted-foreground">
            เหลือ {remaining}
          </span>
        ) : (
          <CheckCircleIcon className="size-4 shrink-0 text-emerald-500" />
        )}
        {dailyLeft > 0 && (
          <form action={completeAllDaily}>
            <input type="hidden" name="game_id" value={g.game.id} />
            <button
              type="submit"
              title="ติ๊ก daily ทั้งหมดของเกมนี้"
              className="flex items-center gap-1 rounded-full bg-background px-2 py-0.5 text-[11px] transition-colors hover:bg-accent"
            >
              <CheckIcon className="size-3" />
              ติ๊กหมด
            </button>
          </form>
        )}
      </div>
      <ul>
        {rows.map((it) => (
          <RecurringRow key={it.task.id} task={it.task} done={it.done} resetAt={it.resetAt} />
        ))}
      </ul>
    </div>
  );
}

async function TodayContent() {
  const today = await todayInBangkok();
  const now = await nowInstant();
  const tomorrow = addDays(today, 1);
  const weekEnd = addDays(today, 7);
  const startOfToday = new Date(bangkokMidnight(today)).toISOString();
  const eventsUntil = new Date(bangkokMidnight(addDays(today, 15))).toISOString();

  // เก็บ task ที่พลาดของอีเวนต์ที่จบแล้วเข้าคลัง หลังตอบหน้าเว็บไปแล้ว
  after(() => archiveMissedEventTasks(today));

  const [tasksRes, gamesRes, eventsRes, recurRes, compRes] = await Promise.all([
    supabase
      .from("tasks")
      .select(`${TASK_COLUMNS}, game_id, ${GAME_JOIN}`)
      .eq("archived", false)
      .eq("kind", "one_time")
      .or(`done_at.is.null,done_at.gte.${startOfToday}`),
    supabase
      .from("games")
      .select("id, name")
      .in("status", ["playing", "backlog", "paused"])
      .order("created_at"),
    // อีเวนต์ที่ยังไม่จบ (ทั้งที่กำลังเปิดอยู่และที่เริ่มภายใน 14 วัน)
    supabase
      .from("game_events")
      .select(`id, title, starts_at, ends_at, tasks(done_at, archived), ${GAME_JOIN}`)
      .gt("ends_at", startOfToday)
      .lt("starts_at", eventsUntil),
    supabase
      .from("tasks")
      .select(`id, title, kind, game_id, games(id, name, color, icon_url, status, ${RESET_COLUMNS})`)
      .in("kind", ["daily", "weekly"])
      .eq("archived", false)
      .order("created_at"),
    supabase
      .from("task_completions")
      .select("task_id, period_key")
      .gte("period_key", addDays(today, -10)),
  ]);
  for (const r of [tasksRes, gamesRes, eventsRes, recurRes, compRes]) {
    if (r.error) throw new Error(r.error.message);
  }

  const rows = (tasksRes.data ?? []) as unknown as Row[];
  const games = (gamesRes.data ?? []).map((g) => ({ id: g.id as string, name: g.name as string }));
  const recur = (recurRes.data ?? []) as unknown as RecurRow[];
  const doneKeys = new Set((compRes.data ?? []).map((c) => `${c.task_id}:${c.period_key}`));

  // ---- อีเวนต์: กำลังเปิดขึ้นก่อน (เรียงตามวันจบ) แล้วตามด้วยที่กำลังจะเริ่ม ----
  const eventItems = ((eventsRes.data ?? []) as unknown as EventRow[])
    .filter((e) => !isEventDone(e.tasks))
    .map((e) => {
      const first = bangkokDate(e.starts_at);
      const last = addDays(bangkokDate(e.ends_at), -1);
      return { e, first, last, active: first <= today, g: chipOf(e.games) };
    })
    .sort((a, b) =>
      (a.active ? `0${a.last}` : `1${a.first}`).localeCompare(b.active ? `0${b.last}` : `1${b.first}`)
    );

  // ---- daily / weekly จัดกลุ่มตามเกม (เฉพาะเกมที่ "กำลังเล่น") ----
  const groupMap = new Map<string, Group>();
  for (const r of recur) {
    const g = Array.isArray(r.games) ? r.games[0] : r.games;
    if (!g || g.status !== "playing") continue;
    const cfg: ResetConfig = {
      timezone: g.timezone,
      daily_reset_time: g.daily_reset_time,
      weekly_reset_dow: g.weekly_reset_dow,
      weekly_reset_time: g.weekly_reset_time,
    };
    const done = doneKeys.has(`${r.id}:${periodKey(r.kind, cfg, now)}`);

    let grp = groupMap.get(g.id);
    if (!grp) {
      grp = {
        game: { id: g.id, name: g.name, color: colorFor(g.id, g.color), icon_url: g.icon_url },
        dailyResetAt: nextReset("daily", cfg, now).toISOString(),
        items: [],
        dailies: 0,
        dailyDone: 0,
      };
      groupMap.set(g.id, grp);
    }
    grp.items.push({
      task: { id: r.id, title: r.title, kind: r.kind },
      done,
      resetAt: r.kind === "weekly" ? nextReset("weekly", cfg, now).toISOString() : undefined,
    });
    if (r.kind === "daily") {
      grp.dailies++;
      if (done) grp.dailyDone++;
    }
  }
  const groups = [...groupMap.values()];
  const isComplete = (g: Group) => g.items.every((i) => i.done);
  const openGroups = groups
    .filter((g) => !isComplete(g))
    .sort((a, b) => a.dailyResetAt.localeCompare(b.dailyResetAt) || a.game.name.localeCompare(b.game.name));
  const doneGroups = groups
    .filter(isComplete)
    .sort((a, b) => a.game.name.localeCompare(b.game.name));
  const remainingItems = openGroups.reduce(
    (n, g) => n + g.items.filter((i) => !i.done).length,
    0
  );
  const dailyTotal = groups.reduce((n, g) => n + g.dailies, 0);
  const dailyDone = groups.reduce((n, g) => n + g.dailyDone, 0);

  // ---- task ครั้งเดียว: ตัดงาน "พลาด" ของอีเวนต์ที่จบแล้วออกก่อน ----
  const live = rows.filter((r) => !isMissed(r, today));
  const dated = live.filter((r) => spanOf(r));
  const overdue = dated.filter((r) => !r.done_at && spanOf(r)!.end < today).sort(compareTasks);
  const todayList = dated
    .filter((r) => {
      const s = spanOf(r)!;
      return (s.start <= today && s.end >= today) || (!!r.done_at && s.end < today);
    })
    .sort(compareTasks);
  const todayOpen = todayList.filter((r) => !r.done_at);
  const todayDoneList = todayList.filter((r) => r.done_at);
  const soon = dated
    .filter((r) => {
      const s = spanOf(r)!;
      return !r.done_at && s.start > today && s.start <= weekEnd;
    })
    .sort(compareTasks);

  const total = overdue.length + todayList.length + dailyTotal;
  const doneCount = todayDoneList.length + dailyDone;

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <p className="text-sm text-muted-foreground">{formatLong(today)}</p>
        <div className="flex items-end justify-between gap-4">
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <SunIcon className="size-5 text-primary" />
            วันนี้
          </h1>
          {total > 0 && (
            <p className="text-sm text-muted-foreground">
              เสร็จ {doneCount}/{total}
            </p>
          )}
        </div>
        {total > 0 && (
          <div className="h-1 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${(doneCount / total) * 100}%` }}
            />
          </div>
        )}
      </header>

      <QuickAddTask games={games} today={today} tomorrow={tomorrow} defaultDue={today} />

      {overdue.length > 0 && (
        <Section
          title="เลยกำหนด"
          icon={<AlertIcon className="size-4" />}
          count={overdue.length}
          tone="danger"
          action={
            <form action={moveOverdueToToday}>
              <SubmitButton variant="ghost" size="sm">เลื่อนมาวันนี้ทั้งหมด</SubmitButton>
            </form>
          }
        >
          <Capped
            limit={5}
            noun="รายการ"
            items={overdue.map((t) => (
              <TaskRow key={t.id} task={t} today={today} game={chipOf(t.games)} />
            ))}
          />
        </Section>
      )}

      {groups.length > 0 && (
        <section className="space-y-3">
          <h2 className="flex items-center gap-1.5 px-2 text-sm font-medium text-muted-foreground">
            <RepeatIcon className="size-4" />
            ประจำวัน / สัปดาห์
            <span className="rounded-full bg-muted px-1.5 text-[11px] font-normal">
              {remainingItems > 0 ? `เหลือ ${remainingItems}` : "ครบแล้ว"}
            </span>
          </h2>

          {openGroups.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              {openGroups.map((g) => (
                <GroupCard key={g.game.id} g={g} />
              ))}
            </div>
          )}

          {doneGroups.length > 0 && (
            <details className="group rounded-2xl bg-muted/50">
              <summary className="flex cursor-pointer list-none items-center gap-2.5 px-4 py-3 text-sm text-muted-foreground [&::-webkit-details-marker]:hidden">
                <CheckCircleIcon className="size-4 shrink-0 text-emerald-500" />
                <span>เสร็จครบแล้ว {doneGroups.length} เกม</span>
                <span className="ml-auto flex -space-x-1.5">
                  {doneGroups.slice(0, 6).map((g) => (
                    <GameIcon
                      key={g.game.id}
                      name={g.game.name}
                      color={g.game.color}
                      src={g.game.icon_url}
                      size={20}
                      className="rounded-md ring-2 ring-background"
                    />
                  ))}
                </span>
                <ChevronDownIcon className="size-4 shrink-0 transition-transform group-open:rotate-180" />
              </summary>
              <div className="grid gap-3 p-2 sm:grid-cols-2">
                {doneGroups.map((g) => (
                  <GroupCard key={g.game.id} g={g} />
                ))}
              </div>
            </details>
          )}
        </section>
      )}

      <Section title="วันนี้" icon={<SunIcon className="size-4" />} count={todayOpen.length}>
        {todayOpen.length ? (
          <Capped
            limit={6}
            noun="รายการ"
            items={todayOpen.map((t) => (
              <TaskRow key={t.id} task={t} today={today} game={chipOf(t.games)} />
            ))}
          />
        ) : (
          <li className="px-2 py-3 text-sm text-muted-foreground">
            {overdue.length
              ? "ยังไม่มี task ของวันนี้"
              : todayDoneList.length
                ? "ทำครบแล้ว"
                : "ไม่มี task ค้างวันนี้ 🎉"}
          </li>
        )}
        {todayDoneList.length > 0 && (
          <DoneDetails label={`เสร็จแล้ววันนี้ (${todayDoneList.length})`}>
            {todayDoneList.map((t) => (
              <TaskRow key={t.id} task={t} today={today} game={chipOf(t.games)} />
            ))}
          </DoneDetails>
        )}
      </Section>

      {soon.length > 0 && (
        <Section title="เร็วๆ นี้ (7 วัน)" icon={<CalendarIcon className="size-4" />} count={soon.length}>
          <Capped
            limit={4}
            noun="รายการ"
            items={soon.map((t) => (
              <TaskRow key={t.id} task={t} today={today} game={chipOf(t.games)} />
            ))}
          />
        </Section>
      )}

      {eventItems.length > 0 && (
        <Section title="อัปเดตและอีเวนต์" icon={<SparklesIcon className="size-4" />} count={eventItems.length}>
          <Capped
            limit={4}
            noun="อีเวนต์"
            items={eventItems.map(({ e, first, last, active, g }) => (
              <li key={e.id} className="flex items-center gap-3 px-2 py-2 text-sm">
                {g && <GameIcon name={g.name} color={g.color} src={g.icon_url} size={20} className="rounded" />}
                <span className="min-w-0 flex-1">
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
        </Section>
      )}
    </div>
  );
}

export default function TodayPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <Suspense fallback={<TodaySkeleton />}>
        <TodayContent />
      </Suspense>
    </div>
  );
}