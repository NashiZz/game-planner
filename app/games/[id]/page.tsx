import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { supabase } from "@/lib/supabase";
import {
  addTask,
  addEvent,
  addPatchCycle,
  deleteEvent,
  deleteEstimatedEvents,
} from "@/app/games/actions";
import { TaskItem } from "@/components/task-item";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { todayInBangkok, bangkokMidnight, bangkokDate, addDays, formatDueDate } from "@/lib/dates";

type EventRow = { id: string; title: string; starts_at: string; ends_at: string };

function eventRange(e: EventRow) {
  const start = bangkokDate(e.starts_at);
  const end = addDays(bangkokDate(e.ends_at), -1); // ends_at เก็บแบบ exclusive
  return start === end ? formatDueDate(start) : `${formatDueDate(start)} – ${formatDueDate(end)}`;
}

async function GameContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const { data: game, error: gameError } = await supabase
    .from("games")
    .select("id, name, status")
    .eq("id", id)
    .maybeSingle();
  if (gameError || !game) notFound();

  const today = await todayInBangkok();

  const [tasksRes, eventsRes] = await Promise.all([
    supabase
      .from("tasks")
      .select("id, title, due_on, done_at")
      .eq("game_id", id)
      .eq("archived", false)
      .order("done_at", { ascending: true, nullsFirst: true })
      .order("due_on", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: true }),
    supabase
      .from("game_events")
      .select("id, title, starts_at, ends_at")
      .eq("game_id", id)
      .gte("ends_at", bangkokMidnight(today)) // เฉพาะที่ยังไม่จบ
      .order("starts_at", { ascending: true }),
  ]);
  if (tasksRes.error) throw new Error(tasksRes.error.message);
  if (eventsRes.error) throw new Error(eventsRes.error.message);

  const tasks = tasksRes.data;
  const events = (eventsRes.data ?? []) as EventRow[];

  return (
    <>
      <div>
        <Link href="/games" className="text-sm text-muted-foreground hover:underline">
          ← เกมทั้งหมด
        </Link>
        <h1 className="mt-1 text-2xl font-bold">{game.name}</h1>
        <p className="text-sm text-muted-foreground">{game.status}</p>
      </div>

      {/* ---------- Tasks ---------- */}
      <section className="space-y-3">
        <h2 className="font-semibold">Task</h2>
        <form action={addTask} className="flex flex-wrap gap-2">
          <input type="hidden" name="game_id" value={game.id} />
          <Input name="title" placeholder="เช่น เคลียร์ Spiral Abyss" required className="min-w-48 flex-1" />
          <Input name="due_on" type="date" className="w-auto" />
          <Button type="submit">เพิ่ม</Button>
        </form>

        {tasks?.length ? (
          <ul className="space-y-2">
            {tasks.map((t) => (
              <TaskItem key={t.id} task={t} today={today} />
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">ยังไม่มี task ของเกมนี้</p>
        )}
      </section>

      {/* ---------- อัปเดต / อีเวนต์ ---------- */}
      <section className="space-y-3">
        <h2 className="font-semibold">อัปเดตและอีเวนต์ที่กำลังจะมา</h2>

        {events.length ? (
          <ul className="space-y-2">
            {events.map((e) => (
              <li key={e.id} className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <p className="font-medium">{e.title}</p>
                  <p className="text-sm text-muted-foreground">{eventRange(e)}</p>
                </div>
                <form action={deleteEvent}>
                  <input type="hidden" name="event_id" value={e.id} />
                  <Button type="submit" variant="outline" size="sm">ลบ</Button>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">ยังไม่มีอัปเดตหรืออีเวนต์</p>
        )}

        <details className="rounded-lg border p-3">
          <summary className="cursor-pointer font-medium">สร้างรอบอัปเดตอัตโนมัติ</summary>
          <form action={addPatchCycle} className="mt-3 grid gap-2">
            <input type="hidden" name="game_id" value={game.id} />
            <Input name="title" placeholder="ชื่อ เช่น HSR 4.7" />
            <label className="text-sm text-muted-foreground">
              วันที่อัปเดตครั้งแรก (ที่ประกาศแล้ว)
              <Input name="first" type="date" required className="mt-1" />
            </label>
            <div className="flex gap-2">
              <label className="flex-1 text-sm text-muted-foreground">
                ทุกกี่วัน
                <Input name="interval" type="number" defaultValue={42} min={1} className="mt-1" />
              </label>
              <label className="flex-1 text-sm text-muted-foreground">
                สร้างกี่รอบ
                <Input name="count" type="number" defaultValue={6} min={1} max={24} className="mt-1" />
              </label>
            </div>
            <Button type="submit">สร้างรอบอัปเดต</Button>
          </form>
          <form action={deleteEstimatedEvents} className="mt-3">
            <input type="hidden" name="game_id" value={game.id} />
            <Button type="submit" variant="outline" size="sm">ลบรอบที่เป็นประมาณการทั้งหมด</Button>
          </form>
        </details>

        <details className="rounded-lg border p-3">
          <summary className="cursor-pointer font-medium">เพิ่มอีเวนต์ / อัปเดตเอง</summary>
          <form action={addEvent} className="mt-3 grid gap-2">
            <input type="hidden" name="game_id" value={game.id} />
            <Input name="title" placeholder="เช่น แบนเนอร์ตัวใหม่" required />
            <div className="flex gap-2">
              <label className="flex-1 text-sm text-muted-foreground">
                เริ่ม
                <Input name="start" type="date" required className="mt-1" />
              </label>
              <label className="flex-1 text-sm text-muted-foreground">
                จบ (เว้นว่างถ้าวันเดียว)
                <Input name="end" type="date" className="mt-1" />
              </label>
            </div>
            <Button type="submit">เพิ่ม</Button>
          </form>
        </details>
      </section>
    </>
  );
}

export default function GamePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="mx-auto max-w-xl space-y-6 p-6">
      <Suspense fallback={<p>กำลังโหลด...</p>}>
        <GameContent params={params} />
      </Suspense>
    </main>
  );
}