"use client";

import { useOptimistic, useTransition } from "react";
import { deleteTask, renameTask, toggleRecurring } from "@/app/actions";
import { Countdown } from "@/components/countdown";
import { CheckIcon, PencilIcon, RepeatIcon, TrashIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

export type RecurringTask = { id: string; title: string; kind: "daily" | "weekly" };

export function RecurringRow({
  task,
  done: initial,
  resetAt,
}: {
  task: RecurringTask;
  done: boolean;
  resetAt?: string;
}) {
  const [, startTransition] = useTransition();
  const [done, setDone] = useOptimistic(initial);
  const [removed, setRemoved] = useOptimistic(false);

  if (removed) return null;

  function toggle() {
    const next = !done;
    startTransition(async () => {
      setDone(next);
      await toggleRecurring(task.id, next);
    });
  }

  function rename() {
    const title = prompt("แก้ชื่อ", task.title)?.trim();
    if (!title || title === task.title) return;
    startTransition(async () => {
      await renameTask(task.id, title);
    });
  }

  function remove() {
    if (!confirm(`ลบ "${task.title}"? (ประวัติการทำจะหายด้วย)`)) return;
    startTransition(async () => {
      setRemoved(true);
      await deleteTask(task.id);
    });
  }

  return (
    <li className="group flex items-start gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-accent/50">
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={done ? "ยกเลิกเสร็จ" : "ทำเสร็จแล้ว"}
        onClick={toggle}
        className={cn(
          "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors",
          done
            ? "border-transparent bg-primary text-primary-foreground"
            : "border-muted-foreground/40 hover:border-primary"
        )}
      >
        {done && <CheckIcon className="size-3" />}
      </button>

      <div className="min-w-0 flex-1">
        <p className={cn("break-words text-sm", done && "text-muted-foreground line-through")}>
          {task.title}
        </p>
        {task.kind === "weekly" && resetAt && (
          <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
            <RepeatIcon className="size-3" />
            รายสัปดาห์ ·
            <Countdown to={resetAt} />
          </p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-0.5 md:opacity-0 md:focus-within:opacity-100 md:group-hover:opacity-100">
        <button type="button" aria-label="แก้ชื่อ" onClick={rename} className="rounded p-1 text-muted-foreground hover:text-foreground">
          <PencilIcon className="size-4" />
        </button>
        <button type="button" aria-label="ลบ" onClick={remove} className="rounded p-1 text-muted-foreground hover:text-destructive">
          <TrashIcon className="size-4" />
        </button>
      </div>
    </li>
  );
}