import { Suspense } from "react";
import type { ReactNode } from "react";
import { supabase } from "@/lib/supabase";
import {
  todayInBangkok,
  addDays,
  bangkokMidnight,
  bangkokDate,
  formatLong,
  relativeLabel,
  spanOf,
  compareTasks,
} from "@/lib/dates";
import { colorFor, TASK_COLUMNS } from "@/lib/games";
import { moveOverdueToToday } from "@/app/actions";
import { QuickAddTask } from "@/components/quick-add-task";
import { TaskRow, type GameChip, type TaskData } from "@/components/task-row";
import { GameIcon } from "@/components/game-icon";
import { AlertIcon, CalendarIcon, SparklesIcon, SunIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type GameRef = { id: string; name: string; color: string | null; icon_url: string | null };
type MaybeGame = GameRef | GameRef[] | null;
type Row = TaskData & { game_id: string; games: MaybeGame };
type EventRow = { id: string; title: string; starts_at: string; games: MaybeGame };

const GAME_JOIN = "games(id, name, color, icon_url)";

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
          {count !== undefined && <span className="text-xs font-normal">{count}</span>}
        </h2>
        {action}
      </div>
      <ul>{children}</ul>
    </section>
  );
}

async function TodayContent() {
  const today = await todayInBangkok();
  const tomorrow = addDays(today, 1);
  const weekEnd = addDays(today, 7);
  const startOfToday = new Date(bangkokMidnight(today)).toISOString();
  const eventsUntil = new Date(bangkokMidnight(addDays(today, 15))).toISOString();

  const [tasksRes, gamesRes, eventsRes] = await Promise.all([
    supabase
      .from("tasks")
      .select(`${TASK_COLUMNS}, game_id, ${GAME_JOIN}`)
      .eq("archived", false)
      .or(`done_at.is.null,done_at.gte.${startOfToday}`),
    supabase
      .from("games")
      .select("id, name")
      .in("status", ["playing", "backlog", "paused"])
      .order("created_at"),
    supabase
      .from("game_events")
      .select(`id, title, starts_at, ${GAME_JOIN}`)
      .gte("starts_at", startOfToday)
      .lt("starts_at", eventsUntil)
      .order("starts_at"),
  ]);
  for (const r of [tasksRes, gamesRes, eventsRes]) {
    if (r.error) throw new Error(r.error.message);
  }

  const rows = (tasksRes.data ?? []) as unknown as Row[];
  const events = (eventsRes.data ?? []) as unknown as EventRow[];
  const games = (gamesRes.data ?? []).map((g) => ({ id: g.id as string, name: g.name as string }));

  // จัดกลุ่มตามช่วงวันที่ task ครอบคลุม (task ที่ไม่มีวันที่เลยจะไม่ขึ้นหน้านี้)
  const dated = rows.filter((r) => spanOf(r));
  const overdue = dated
    .filter((r) => !r.done_at && spanOf(r)!.end < today)
    .sort(compareTasks);
  const todayList = dated
    .filter((r) => {
      const s = spanOf(r)!;
      return (s.start <= today && s.end >= today) || (!!r.done_at && s.end < today);
    })
    .sort((a, b) => Number(!!a.done_at) - Number(!!b.done_at) || compareTasks(a, b));
  const soon = dated
    .filter((r) => {
      const s = spanOf(r)!;
      return !r.done_at && s.start > today && s.start <= weekEnd;
    })
    .sort(compareTasks);

  const total = overdue.length + todayList.length;
  const doneCount = todayList.filter((r) => r.done_at).length;

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <p className="text-sm text-muted-foreground">{formatLong(today)}</p>
        <div className="flex items-end justify-between gap-4">
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <SunIcon className="size-5 text-muted-foreground" />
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
              className="h-full rounded-full bg-foreground transition-all"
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
              <Button type="submit" variant="ghost" size="sm">เลื่อนมาวันนี้ทั้งหมด</Button>
            </form>
          }
        >
          {overdue.map((t) => (
            <TaskRow key={t.id} task={t} today={today} game={chipOf(t.games)} />
          ))}
        </Section>
      )}

      <Section title="วันนี้" icon={<SunIcon className="size-4" />} count={todayList.length}>
        {todayList.length ? (
          todayList.map((t) => (
            <TaskRow key={t.id} task={t} today={today} game={chipOf(t.games)} />
          ))
        ) : (
          <li className="px-2 py-3 text-sm text-muted-foreground">
            {overdue.length ? "ยังไม่มี task ของวันนี้" : "ไม่มี task ค้างวันนี้ 🎉"}
          </li>
        )}
      </Section>

      {soon.length > 0 && (
        <Section title="เร็วๆ นี้ (7 วัน)" icon={<CalendarIcon className="size-4" />} count={soon.length}>
          {soon.map((t) => (
            <TaskRow key={t.id} task={t} today={today} game={chipOf(t.games)} />
          ))}
        </Section>
      )}

      {events.length > 0 && (
        <Section title="อัปเดตและอีเวนต์ใน 14 วัน" icon={<SparklesIcon className="size-4" />} count={events.length}>
          {events.map((e) => {
            const g = chipOf(e.games);
            return (
              <li key={e.id} className="flex items-center gap-3 px-2 py-2 text-sm">
                {g && <GameIcon name={g.name} color={g.color} src={g.icon_url} size={20} className="rounded" />}
                <span className="min-w-0 flex-1">
                  {g?.name} · {e.title}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {relativeLabel(bangkokDate(e.starts_at), today)}
                </span>
              </li>
            );
          })}
        </Section>
      )}
    </div>
  );
}

export default function TodayPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด...</p>}>
        <TodayContent />
      </Suspense>
    </div>
  );
}