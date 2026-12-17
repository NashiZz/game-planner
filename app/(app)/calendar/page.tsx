import { Suspense } from "react";
import { supabase } from "@/lib/supabase";
import { MonthCalendar, type CalItem } from "@/components/month-calendar";
import type { GameChip, TaskData } from "@/components/task-row";
import { CalendarIcon } from "@/components/icons";
import { colorFor, TASK_COLUMNS } from "@/lib/games";
import { todayInBangkok, bangkokDate, addDays, spanOf } from "@/lib/dates";
import { TodaySkeleton } from "@/components/skeleton";
import { isEventDone } from "@/lib/events";

type GameRef = { id: string; name: string; color: string | null; icon_url: string | null };
type MaybeGame = GameRef | GameRef[] | null;
type TaskRow = TaskData & { games: MaybeGame };
type EventRow = { id: string; title: string; starts_at: string; ends_at: string; games: MaybeGame; tasks: { done_at: string | null; archived: boolean }[] | null; };

function chipOf(g: MaybeGame): GameChip | null {
  const x = Array.isArray(g) ? g[0] : g;
  return x ? { id: x.id, name: x.name, color: colorFor(x.id, x.color), icon_url: x.icon_url } : null;
}

const GAME_JOIN = "games(id, name, color, icon_url)";

async function CalendarData() {
  const today = await todayInBangkok();

  const [tasksRes, eventsRes, gamesRes] = await Promise.all([
    supabase.from("tasks").select(`${TASK_COLUMNS}, ${GAME_JOIN}`).eq("archived", false),
    supabase.from("game_events").select(`id, title, starts_at, ends_at, tasks(done_at, archived), ${GAME_JOIN}`),
    supabase
      .from("games")
      .select("id, name")
      .in("status", ["playing", "backlog", "paused"])
      .order("created_at"),
  ]);
  for (const r of [tasksRes, eventsRes, gamesRes]) {
    if (r.error) throw new Error(r.error.message);
  }

  const items: CalItem[] = [];

  for (const e of (eventsRes.data ?? []) as unknown as EventRow[]) {
    const game = chipOf(e.games);
    if (!game) continue;
    if (isEventDone(e.tasks)) continue; // อีเวนต์ที่ทำครบแล้วปิดจากปฏิทิน
    items.push({
      kind: "event",
      id: `e-${e.id}`,
      game,
      title: e.title,
      start: bangkokDate(e.starts_at),
      end: addDays(bangkokDate(e.ends_at), -1), // ends_at เก็บแบบ exclusive
    });
  }

  for (const t of (tasksRes.data ?? []) as unknown as TaskRow[]) {
    const game = chipOf(t.games);
    const span = spanOf(t);
    if (!game || !span) continue;
    items.push({ kind: "task", id: `t-${t.id}`, game, task: t, start: span.start, end: span.end, hidden: !!t.event_id });
  }

  const games = (gamesRes.data ?? []).map((g) => ({ id: g.id as string, name: g.name as string }));

  return <MonthCalendar items={items} games={games} today={today} />;
}

export default function CalendarPage() {
  return (
    <div className="space-y-6">
      <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
        <CalendarIcon className="size-5 text-primary" />
        ปฏิทิน
      </h1>
      <Suspense fallback={<TodaySkeleton />}>
        <CalendarData />
      </Suspense>
    </div>
  );
}