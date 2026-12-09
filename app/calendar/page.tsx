import { Suspense } from "react";
import { supabase } from "@/lib/supabase";
import { CalendarView, type CalEvent } from "@/components/calendar-view";
import { bangkokDate } from "@/lib/dates";

type GameRef = { name: string; color: string | null };
type MaybeGame = GameRef | GameRef[] | null;
type TaskRow = {
  id: string; title: string; due_on: string; done_at: string | null;
  game_id: string; games: MaybeGame;
};
type EventRow = {
  id: string; title: string; starts_at: string; ends_at: string;
  game_id: string; games: MaybeGame;
};

const PALETTE = ["#6366f1", "#ec4899", "#f59e0b", "#10b981", "#06b6d4", "#ef4444", "#8b5cf6", "#84cc16"];

function one(g: MaybeGame): GameRef | null {
  return (Array.isArray(g) ? g[0] : g) ?? null;
}

// ถ้าเกมไม่ได้ตั้งสี ให้สุ่มสีจาก id (ได้สีเดิมทุกครั้ง)
function colorFor(gameId: string, color: string | null) {
  if (color) return color;
  let h = 0;
  for (const c of gameId) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

async function CalendarData() {
  const [tasksRes, eventsRes] = await Promise.all([
    supabase
      .from("tasks")
      .select("id, title, due_on, done_at, game_id, games(name, color)")
      .not("due_on", "is", null)
      .eq("archived", false),
    supabase
      .from("game_events")
      .select("id, title, starts_at, ends_at, game_id, games(name, color)"),
  ]);
  if (tasksRes.error) throw new Error(tasksRes.error.message);
  if (eventsRes.error) throw new Error(eventsRes.error.message);

  const tasks = (tasksRes.data ?? []) as unknown as TaskRow[];
  const evs = (eventsRes.data ?? []) as unknown as EventRow[];

  const legend = new Map<string, string>();
  const note = (g: GameRef | null, gameId: string) => {
    const color = colorFor(gameId, g?.color ?? null);
    if (g) legend.set(g.name, color);
    return { name: g?.name ?? "", color };
  };

  const items: CalEvent[] = [
    ...evs.map((e) => {
      const { name, color } = note(one(e.games), e.game_id);
      return {
        id: `e-${e.id}`,
        title: `🛠 ${name}: ${e.title}`,
        start: bangkokDate(e.starts_at),
        end: bangkokDate(e.ends_at),
        color,
        href: `/games/${e.game_id}`,
      };
    }),
    ...tasks.map((t) => {
      const { name, color } = note(one(t.games), t.game_id);
      return {
        id: `t-${t.id}`,
        title: `${name}: ${t.title}`,
        start: t.due_on,
        color,
        href: `/games/${t.game_id}`,
        done: !!t.done_at,
      };
    }),
  ];

  return (
    <>
      <div className="flex flex-wrap gap-3 text-sm">
        {[...legend.entries()].map(([name, color]) => (
          <span key={name} className="flex items-center gap-1.5">
            <span className="size-3 rounded-full" style={{ backgroundColor: color }} />
            {name}
          </span>
        ))}
        <span className="text-muted-foreground">🛠 = อัปเดต/อีเวนต์</span>
      </div>
      <CalendarView events={items} />
    </>
  );
}

export default function CalendarPage() {
  return (
    <main className="mx-auto max-w-5xl space-y-4 p-6">
      <h1 className="text-2xl font-bold">ปฏิทิน</h1>
      <Suspense fallback={<p>กำลังโหลด...</p>}>
        <CalendarData />
      </Suspense>
    </main>
  );
}