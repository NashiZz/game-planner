"use client";

import { useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";
import { monthGrid, monthLabel, shiftMonth } from "@/lib/date-utils";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];

export function MiniCalendar({
  value,
  today,
  onChange,
}: {
  value: string; // YYYY-MM-DD หรือ "" ถ้ายังไม่เลือก
  today: string;
  onChange: (date: string) => void;
}) {
  const [month, setMonth] = useState((value || today).slice(0, 7));
  const cells = monthGrid(month);

  const nav =
    "rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground";

  return (
    <div className="select-none">
      <div className="mb-2 flex items-center justify-between px-1">
        <span className="text-sm font-medium">{monthLabel(month)}</span>
        <div className="flex items-center">
          <button type="button" aria-label="เดือนก่อน" onClick={() => setMonth(shiftMonth(month, -1))} className={nav}>
            <ChevronLeftIcon className="size-4" />
          </button>
          <button type="button" aria-label="เดือนถัดไป" onClick={() => setMonth(shiftMonth(month, 1))} className={nav}>
            <ChevronRightIcon className="size-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 text-center text-[11px] text-muted-foreground">
        {WEEKDAYS.map((w) => (
          <div key={w} className="py-1">{w}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-y-0.5">
        {cells.map((d) => {
          const inMonth = d.startsWith(month);
          const selected = d === value;
          const isToday = d === today;
          return (
            <button
              key={d}
              type="button"
              onClick={() => onChange(d)}
              className={cn(
                "mx-auto flex size-9 items-center justify-center rounded-full text-sm transition-colors",
                selected
                  ? "bg-foreground font-medium text-background"
                  : cn(
                      "hover:bg-accent",
                      !inMonth && "text-muted-foreground/40",
                      isToday && "ring-1 ring-foreground/40"
                    )
              )}
            >
              {Number(d.slice(8))}
            </button>
          );
        })}
      </div>
    </div>
  );
}