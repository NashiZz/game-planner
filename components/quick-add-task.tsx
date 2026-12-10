"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { addTask } from "@/app/actions";
import { AddGameButton } from "@/components/add-game-button";
import { ChevronDownIcon, ClockIcon, PlusIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type G = { id: string; name: string };

const field =
  "h-8 rounded-md border bg-transparent px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring/50";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="sm" disabled={pending} className="h-9">
      <PlusIcon className="size-4" />
      เพิ่ม
    </Button>
  );
}

export function QuickAddTask({
  games,
  today,
  tomorrow,
  defaultDue = "",
}: {
  games: G[];
  today: string;
  tomorrow: string;
  defaultDue?: string;
}) {
  const titleRef = useRef<HTMLInputElement>(null);
  const [due, setDue] = useState(defaultDue); // วันที่จบ/กำหนด
  const [startDate, setStartDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [dueTime, setDueTime] = useState("");
  const [open, setOpen] = useState(false);

  // กด N เพื่อโฟกัสช่องพิมพ์ (เมื่อไม่ได้พิมพ์อยู่ที่อื่น)
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const el = e.target as HTMLElement;
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable;
      if (e.key.toLowerCase() === "n" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        titleRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (games.length === 0) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
        เพิ่มเกมก่อน ถึงจะเพิ่ม task ได้
        <AddGameButton variant="default" />
      </div>
    );
  }

  const hasDetail = !!(startDate || startTime || dueTime);

  const chip = (label: string, value: string) => (
    <button
      type="button"
      onClick={() => setDue(value)}
      className={cn(
        "rounded-full border px-3 py-1 text-xs transition-colors",
        due === value
          ? "border-foreground bg-foreground text-background"
          : "text-muted-foreground hover:text-foreground"
      )}
    >
      {label}
    </button>
  );

  return (
    <form
      action={async (fd) => {
        await addTask(fd);
        setStartDate("");
        setStartTime("");
        setDueTime("");
        if (titleRef.current) {
          titleRef.current.value = "";
          titleRef.current.focus();
        }
      }}
      className="space-y-3 rounded-2xl border p-3"
    >
      <div className="flex gap-2">
        <input
          ref={titleRef}
          name="title"
          required
          autoComplete="off"
          placeholder="เพิ่ม task ใหม่…  (กด N เพื่อพิมพ์เร็ว)"
          className="h-9 min-w-0 flex-1 rounded-md border bg-transparent px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        />
        <SubmitButton />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {games.length === 1 ? (
          <input type="hidden" name="game_id" value={games[0].id} />
        ) : (
          <select
            name="game_id"
            defaultValue={games[0].id}
            className="h-8 rounded-md border bg-background px-2 text-xs"
          >
            {games.map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </select>
        )}

        {chip("วันนี้", today)}
        {chip("พรุ่งนี้", tomorrow)}
        {chip("ไม่กำหนด", "")}
        <input
          type="date"
          value={due}
          onChange={(e) => setDue(e.target.value)}
          aria-label="วันที่กำหนด/จบ"
          className={field}
        />

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className={cn(
            "ml-auto flex items-center gap-1 rounded-full border px-3 py-1 text-xs transition-colors",
            hasDetail ? "border-foreground text-foreground" : "text-muted-foreground hover:text-foreground"
          )}
        >
          <ClockIcon className="size-3.5" />
          ตั้งเวลา
          <ChevronDownIcon className={cn("size-3.5 transition-transform", open && "rotate-180")} />
        </button>
      </div>

      {open && (
        <div className="space-y-2 rounded-lg bg-muted/40 p-3">
          <div className="flex items-center gap-2">
            <span className="w-14 shrink-0 text-xs text-muted-foreground">เริ่ม</span>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={cn(field, "flex-1")} />
            <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className={field} />
          </div>
          <div className="flex items-center gap-2">
            <span className="w-14 shrink-0 text-xs text-muted-foreground">เวลาจบ</span>
            <input type="time" value={dueTime} onChange={(e) => setDueTime(e.target.value)} className={field} />
            <span className="text-xs text-muted-foreground">(วันที่จบใช้ช่องด้านบน)</span>
          </div>
        </div>
      )}

      <input type="hidden" name="starts_on" value={startDate} />
      <input type="hidden" name="start_time" value={startTime} />
      <input type="hidden" name="due_on" value={due} />
      <input type="hidden" name="due_time" value={dueTime} />
    </form>
  );
}