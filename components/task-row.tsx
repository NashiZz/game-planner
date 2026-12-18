"use client";

import Link from "next/link";
import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { deleteTask, snoozeTask, toggleTask, updateTask } from "@/app/actions";
import {
  AlignLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  ClockIcon,
  PencilIcon,
  SparklesIcon,
  StarIcon,
  TrashIcon,
} from "@/components/icons";
import { GameIcon } from "@/components/game-icon";
import { Button } from "@/components/ui/button";
import { bangkokDate, dayLabel, hm, scheduleLabel, spanOf, type Schedule } from "@/lib/date-utils";
import { cn } from "@/lib/utils";

export type TaskData = Schedule & {
  id: string;
  title: string;
  notes: string | null;
  priority: number;
  done_at: string | null;
  kind?: string;
  event_id?: string | null;
  game_events?: { title: string; ends_at?: string } | { title: string; ends_at?: string }[] | null;
};

export type GameChip = { id: string; name: string; color: string; icon_url: string | null };

const field =
  "h-9 w-full rounded-md border bg-transparent px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50";

function EditDialog({ task, onClose }: { task: TaskData; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border bg-background p-5 text-foreground shadow-xl backdrop:bg-black/40"
    >
      <form
        action={async (fd) => {
          await updateTask(fd);
          ref.current?.close();
        }}
        className="space-y-4"
      >
        <h2 className="font-semibold">แก้ไข task</h2>
        <input type="hidden" name="id" value={task.id} />
        <input name="title" defaultValue={task.title} required autoComplete="off" className={field} />
        <textarea
          name="notes"
          defaultValue={task.notes ?? ""}
          rows={2}
          placeholder="โน้ต (ไม่บังคับ)"
          className={cn(field, "h-auto py-2")}
        />

        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="w-10 shrink-0 text-sm text-muted-foreground">เริ่ม</span>
            <input type="date" name="starts_on" defaultValue={task.starts_on ?? ""} className={field} />
            <input type="time" name="start_time" defaultValue={hm(task.start_time)} className={cn(field, "w-28")} />
          </div>
          <div className="flex items-center gap-2">
            <span className="w-10 shrink-0 text-sm text-muted-foreground">จบ</span>
            <input type="date" name="due_on" defaultValue={task.due_on ?? ""} className={field} />
            <input type="time" name="due_time" defaultValue={hm(task.due_time)} className={cn(field, "w-28")} />
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="important" defaultChecked={task.priority > 0} />
          <StarIcon className="size-4 text-amber-500" />
          สำคัญ (ขึ้นก่อนในรายการ)
        </label>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={() => ref.current?.close()}>
            ยกเลิก
          </Button>
          <Button type="submit" size="sm">บันทึก</Button>
        </div>
      </form>
    </dialog>
  );
}

export function TaskRow({
  task,
  today,
  game,
  day,
  hideEvent,
}: {
  task: TaskData;
  today: string;
  game?: GameChip;
  day?: string; // ส่งมาเมื่อแสดงในปฏิทิน (วันที่ที่กำลังดู)
  hideEvent?: boolean; // ซ่อนป้ายอีเวนต์ (ใช้เมื่อแสดงใต้ชื่ออีเวนต์อยู่แล้ว)
}) {
  const [, startTransition] = useTransition();
  const [done, setDone] = useOptimistic(!!task.done_at);
  const [removed, setRemoved] = useOptimistic(false);
  const [editing, setEditing] = useState(false);

  if (removed) return null;

  const span = spanOf(task);
  const overdue = !done && !!span && span.end < today;
    // งานที่เสร็จแล้วบอกว่าเสร็จเมื่อไหร่ (ในปฏิทินยังแสดงเวลาตามที่ตั้งไว้)
  const when =
    done && task.done_at && !day
      ? `เสร็จ ${dayLabel(bangkokDate(task.done_at), today)} ${new Date(task.done_at).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" })}`
      : scheduleLabel(task, today, { day });
  const eventTitle = (Array.isArray(task.game_events) ? task.game_events[0] : task.game_events)?.title;
  const showEvent = !!eventTitle && !hideEvent;

  function snooze() {
    startTransition(async () => {
      await snoozeTask(task.id);
    });
  }

  function toggle() {
    const next = !done;
    startTransition(async () => {
      setDone(next);
      await toggleTask(task.id, next);
    });
  }

  function remove() {
    if (!confirm("ลบ task นี้?")) return;
    startTransition(async () => {
      setRemoved(true);
      await deleteTask(task.id);
    });
  }

  return (
    <li className="group flex items-start gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-accent/50">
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
        <p className={cn("flex items-center gap-1.5 break-words text-sm", done && "text-muted-foreground line-through")}>
          {task.priority > 0 && <StarIcon filled className="size-3.5 shrink-0 text-amber-500" />}
          {task.title}
        </p>

        {(game || when || task.notes || showEvent) && (
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
            {game && (
              <Link href={`/games/${game.id}`} className="flex items-center gap-1.5 hover:text-foreground">
                <GameIcon name={game.name} color={game.color} src={game.icon_url} size={14} className="rounded-sm" />
                {game.name}
              </Link>
            )}
            {when && (
              <span className={cn("flex items-center gap-1", overdue && "text-destructive")}>
                <ClockIcon className="size-3" />
                {when}
              </span>
            )}
            {task.notes && (
              <span className="flex items-center gap-1" title={task.notes}>
                <AlignLeftIcon className="size-3" />
                โน้ต
              </span>
            )}
            {eventTitle && (
              <span className="flex items-center gap-1">
                <SparklesIcon className="size-3" />
                {eventTitle}
              </span>
            )}
          </p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-0.5 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100">
        {!done && task.due_on && (
          <button
            type="button"
            aria-label="เลื่อนไป 1 วัน"
            title="เลื่อนไป 1 วัน"
            onClick={snooze}
            className="rounded p-1 text-muted-foreground hover:text-foreground"
          >
            <ArrowRightIcon className="size-4" />
          </button>
        )}
        <button
          type="button"
          aria-label="แก้ไข task"
          onClick={() => setEditing(true)}
          className="rounded p-1 text-muted-foreground hover:text-foreground"
        >
          <PencilIcon className="size-4" />
        </button>
        <button
          type="button"
          aria-label="ลบ task"
          onClick={remove}
          className="rounded p-1 text-muted-foreground hover:text-destructive"
        >
          <TrashIcon className="size-4" />
        </button>
      </div>

      {editing && <EditDialog task={task} onClose={() => setEditing(false)} />}
    </li>
  );
}