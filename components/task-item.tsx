import { toggleTask, deleteTask } from "@/app/games/actions";
import { Button } from "@/components/ui/button";
import { formatDueDate } from "@/lib/dates";

export type Task = {
  id: string;
  title: string;
  due_on: string | null;
  done_at: string | null;
};

export function TaskItem({ task, today }: { task: Task; today: string }) {
  const done = !!task.done_at;
  const overdue = !done && task.due_on !== null && task.due_on < today;

  return (
    <li className="flex items-center gap-3 rounded-lg border p-3">
      <form action={toggleTask}>
        <input type="hidden" name="task_id" value={task.id} />
        <input type="hidden" name="is_done" value={String(done)} />
        <button
          type="submit"
          aria-label={done ? "ยกเลิกเสร็จ" : "ทำเสร็จแล้ว"}
          className="flex size-6 items-center justify-center rounded-full border text-sm"
        >
          {done ? "✓" : ""}
        </button>
      </form>

      <div className="flex-1">
        <p className={done ? "text-muted-foreground line-through" : "font-medium"}>
          {task.title}
        </p>
        {task.due_on && (
          <p className={`text-sm ${overdue ? "text-destructive" : "text-muted-foreground"}`}>
            {overdue ? "เลยกำหนด " : "กำหนด "}
            {formatDueDate(task.due_on)}
          </p>
        )}
      </div>

      <form action={deleteTask}>
        <input type="hidden" name="task_id" value={task.id} />
        <Button type="submit" variant="outline" size="sm">ลบ</Button>
      </form>
    </li>
  );
}