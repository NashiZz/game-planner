import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { supabase } from "@/lib/supabase";
import {
  addEvent,
  addPatchCycle,
  deleteEvent,
  deleteEstimatedEvents,
} from "@/app/actions";
import { QuickAddTask } from "@/components/quick-add-task";
import { TaskRow, type TaskData } from "@/components/task-row";
import { GameStatusSelect, GameMenu } from "@/components/game-controls";
import { GameIconEditor } from "@/components/game-icon-editor";
import { PlusIcon, TrashIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { colorFor, TASK_COLUMNS } from "@/lib/games";
import {
  todayInBangkok,
  addDays,
  bangkokMidnight,
  bangkokDate,
  formatShort,
  compareTasks,
} from "@/lib/dates";

type EventRow = { id: string; title: string; starts_at: string; ends_at: string };

function eventRange(e: EventRow) {
  const start = bangkokDate(e.starts_at);
  const end = addDays(bangkokDate(e.ends_at), -1); // ends_at เก็บแบบ exclusive
  return start === end ? formatShort(start) : `${formatShort(start)} – ${formatShort(end)}`;
}

const summaryCls =
  "flex cursor-pointer list-none items-center gap-1.5 rounded-lg px-2 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground [&::-webkit-details-marker]:hidden";

async function GameContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const { data: game, error: gameError } = await supabase
    .from("games")
    .select("id, name, color, status, icon_url")
    .eq("id", id)
    .maybeSingle();
  if (gameError || !game) notFound();

  const today = await todayInBangkok();

  const [tasksRes, eventsRes] = await Promise.all([
    supabase
      .from("tasks")
      .select(TASK_COLUMNS)
      .eq("game_id", id)
      .eq("archived", false)
      .order("created_at", { ascending: true }),
    supabase
      .from("game_events")
      .select("id, title, starts_at, ends_at")
      .eq("game_id", id)
      .gte("ends_at", bangkokMidnight(today))
      .order("starts_at", { ascending: true }),
  ]);
  if (tasksRes.error) throw new Error(tasksRes.error.message);
  if (eventsRes.error) throw new Error(eventsRes.error.message);

  const all = (tasksRes.data ?? []) as unknown as TaskData[];
  const open = all.filter((t) => !t.done_at).sort(compareTasks);
  const done = all
    .filter((t) => t.done_at)
    .sort((a, b) => (b.done_at ?? "").localeCompare(a.done_at ?? ""));
  const events = (eventsRes.data ?? []) as EventRow[];
  const color = colorFor(game.id, game.color);

  return (
    <div className="space-y-6">
      <header className="space-y-3">
        <Link href="/games" className="text-sm text-muted-foreground hover:text-foreground md:hidden">
          ← เกม
        </Link>
        <div className="flex items-center gap-4">
          <GameIconEditor gameId={game.id} name={game.name} color={color} src={game.icon_url} />
          <div className="min-w-0 flex-1 space-y-1.5">
            <h1 className="truncate text-2xl font-semibold tracking-tight">{game.name}</h1>
            <GameStatusSelect id={game.id} status={game.status} />
          </div>
          <GameMenu id={game.id} name={game.name} />
        </div>
      </header>

      <QuickAddTask
        games={[{ id: game.id, name: game.name }]}
        today={today}
        tomorrow={addDays(today, 1)}
      />

      <section className="space-y-1">
        <h2 className="px-2 text-sm font-medium text-muted-foreground">
          Task <span className="ml-1 text-xs font-normal">{open.length}</span>
        </h2>
        {open.length ? (
          <ul>
            {open.map((t) => (
              <TaskRow key={t.id} task={t} today={today} />
            ))}
          </ul>
        ) : (
          <p className="px-2 py-3 text-sm text-muted-foreground">ไม่มี task ค้าง</p>
        )}

        {done.length > 0 && (
          <details className="pt-1">
            <summary className={summaryCls}>เสร็จแล้ว ({done.length})</summary>
            <ul className="mt-1">
              {done.map((t) => (
                <TaskRow key={t.id} task={t} today={today} />
              ))}
            </ul>
          </details>
        )}
      </section>

      <section className="space-y-1">
        <h2 className="px-2 text-sm font-medium text-muted-foreground">
          อัปเดตและอีเวนต์ <span className="ml-1 text-xs font-normal">{events.length}</span>
        </h2>

        {events.length ? (
          <ul>
            {events.map((e) => (
              <li
                key={e.id}
                className="group flex items-center justify-between rounded-lg px-2 py-2 transition-colors hover:bg-accent/50"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm">{e.title}</p>
                  <p className="text-xs text-muted-foreground">{eventRange(e)}</p>
                </div>
                <form action={deleteEvent}>
                  <input type="hidden" name="event_id" value={e.id} />
                  <button
                    type="submit"
                    aria-label="ลบอีเวนต์"
                    className="rounded p-1 text-muted-foreground hover:text-destructive md:opacity-0 md:focus-visible:opacity-100 md:group-hover:opacity-100"
                  >
                    <TrashIcon className="size-4" />
                  </button>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-2 py-3 text-sm text-muted-foreground">ยังไม่มีอัปเดตหรืออีเวนต์</p>
        )}

        <details>
          <summary className={summaryCls}>
            <PlusIcon className="size-4" />
            เพิ่มอีเวนต์เอง
          </summary>
          <form action={addEvent} className="mt-1 grid gap-2 rounded-xl bg-muted/40 p-3">
            <input type="hidden" name="game_id" value={game.id} />
            <Input name="title" placeholder="เช่น แบนเนอร์ตัวใหม่" required />
            <div className="flex gap-2">
              <label className="flex-1 text-xs text-muted-foreground">
                เริ่ม
                <Input name="start" type="date" required className="mt-1" />
              </label>
              <label className="flex-1 text-xs text-muted-foreground">
                จบ (เว้นว่างถ้าวันเดียว)
                <Input name="end" type="date" className="mt-1" />
              </label>
            </div>
            <Button type="submit">เพิ่ม</Button>
          </form>
        </details>

        <details>
          <summary className={summaryCls}>
            <PlusIcon className="size-4" />
            สร้างรอบอัปเดตอัตโนมัติ
          </summary>
          <div className="mt-1 space-y-3 rounded-xl bg-muted/40 p-3">
            <form action={addPatchCycle} className="grid gap-2">
              <input type="hidden" name="game_id" value={game.id} />
              <Input name="title" placeholder="ชื่อ เช่น HSR 4.8" />
              <label className="text-xs text-muted-foreground">
                วันอัปเดตครั้งแรก (ที่ประกาศแล้ว)
                <Input name="first" type="date" required className="mt-1" />
              </label>
              <div className="flex gap-2">
                <label className="flex-1 text-xs text-muted-foreground">
                  ทุกกี่วัน
                  <Input name="interval" type="number" defaultValue={42} min={1} className="mt-1" />
                </label>
                <label className="flex-1 text-xs text-muted-foreground">
                  สร้างกี่รอบ
                  <Input name="count" type="number" defaultValue={6} min={1} max={24} className="mt-1" />
                </label>
              </div>
              <Button type="submit">สร้างรอบอัปเดต</Button>
            </form>
            <form action={deleteEstimatedEvents}>
              <input type="hidden" name="game_id" value={game.id} />
              <Button type="submit" variant="ghost" size="sm">
                ลบรอบที่เป็นประมาณการทั้งหมด
              </Button>
            </form>
          </div>
        </details>
      </section>
    </div>
  );
}

export default function GamePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="mx-auto max-w-2xl">
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด...</p>}>
        <GameContent params={params} />
      </Suspense>
    </div>
  );
}