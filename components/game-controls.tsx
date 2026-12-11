"use client";

import { useEffect, useRef, useTransition } from "react";
import { deleteGame, updateGameStatus } from "@/app/actions";
import { ChevronDownIcon, MoreIcon, TrashIcon } from "@/components/icons";
import { STATUSES } from "@/lib/games";

export function GameStatusSelect({ id, status }: { id: string; status: string }) {
  const [pending, start] = useTransition();
  return (
    <label className="relative inline-flex items-center">
      <select
        defaultValue={status}
        disabled={pending}
        onChange={(e) => {
          const value = e.target.value;
          start(async () => {
            await updateGameStatus(id, value);
          });
        }}
        className="h-7 cursor-pointer appearance-none rounded-full bg-muted pl-3 pr-7 text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-50"
      >
        {STATUSES.map((s) => (
          <option key={s.value} value={s.value}>{s.label}</option>
        ))}
      </select>
      <ChevronDownIcon className="pointer-events-none absolute right-2 size-3 text-muted-foreground" />
    </label>
  );
}

export function GameMenu({ id, name }: { id: string; name: string }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const [pending, start] = useTransition();

  // คลิกนอกเมนูแล้วปิด
  useEffect(() => {
    function onDown(e: MouseEvent) {
      const el = ref.current;
      if (el?.open && !el.contains(e.target as Node)) el.open = false;
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  return (
    <details ref={ref} className="relative">
      <summary
        aria-label="เมนูเกม"
        className="flex size-8 cursor-pointer list-none items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground [&::-webkit-details-marker]:hidden"
      >
        <MoreIcon className="size-5" />
      </summary>
      <div className="absolute right-0 top-full z-20 mt-1 w-44 rounded-xl border bg-background p-1 shadow-lg">
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (!confirm(`ลบ "${name}" และ task/อีเวนต์ทั้งหมดของเกมนี้?`)) return;
            start(async () => {
              await deleteGame(id);
            });
          }}
          className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-sm text-destructive hover:bg-accent disabled:opacity-50"
        >
          <TrashIcon className="size-4" />
          ลบเกมนี้
        </button>
      </div>
    </details>
  );
}