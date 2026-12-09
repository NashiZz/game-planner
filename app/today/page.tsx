import { Suspense } from "react";
import { supabase } from "@/lib/supabase";
import { TaskItem, type Task } from "@/components/task-item";
import { todayInBangkok } from "@/lib/dates";

type Row = Task & { games: { name: string } | { name: string }[] | null };

async function TodayList() {
  const today = await todayInBangkok();

  const { data, error } = await supabase
    .from("tasks")
    .select("id, title, due_on, done_at, games(name)")
    .is("done_at", null)
    .eq("archived", false)
    .lte("due_on", today) // ถึงกำหนดวันนี้ หรือเลยกำหนดมาแล้ว
    .order("due_on", { ascending: true });
  if (error) throw new Error(error.message);

  const rows = (data ?? []) as unknown as Row[];
  if (!rows.length) {
    return <p className="text-muted-foreground">วันนี้ไม่มี task ค้าง 🎉</p>;
  }

  // จัดกลุ่มตามชื่อเกม
  const groups = new Map<string, Row[]>();
  for (const r of rows) {
    const g = Array.isArray(r.games) ? r.games[0] : r.games;
    const name = g?.name ?? "ไม่ระบุเกม";
    groups.set(name, [...(groups.get(name) ?? []), r]);
  }

  return (
    <div className="space-y-6">
      {[...groups.entries()].map(([name, tasks]) => (
        <section key={name} className="space-y-2">
          <h2 className="font-semibold">{name}</h2>
          <ul className="space-y-2">
            {tasks.map((t) => (
              <TaskItem key={t.id} task={t} today={today} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export default function TodayPage() {
  return (
    <main className="mx-auto max-w-xl space-y-6 p-6">
      <h1 className="text-2xl font-bold">วันนี้</h1>
      <Suspense fallback={<p>กำลังโหลด...</p>}>
        <TodayList />
      </Suspense>
    </main>
  );
}