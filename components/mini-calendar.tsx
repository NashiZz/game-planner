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
  start,
  end,
}: {
  value?: string; // โหมดเลือกวันเดียว
  today: string;
  onChange: (date: string) => void;
  start?: string; // ส่ง start/end มา = โหมดเลือกช่วงวัน ("" = ยังไม่เลือก)
  end?: string;
}) {
  const ranged = start !== undefined || end !== undefined;
  const s = start ?? "";
  const e = end ?? "";
  const hasRange = !!s && !!e && s < e;

  const [month, setMonth] = useState((e || s || value || today).slice(0, 7));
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

      <div className="grid grid-cols-7">
        {cells.map((d) => {
          const inMonth = d.startsWith(month);
          const isToday = d === today;
          const selected = ranged ? d === s || d === e : d === value;
          const band = hasRange && d > s && d < e;
          const bandStart = hasRange && d === s;
          const bandEnd = hasRange && d === e;

          return (
            <div key={d} className="relative flex justify-center py-0.5">
              {(band || bandStart || bandEnd) && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute inset-y-0.5 bg-primary/12",
                    band && "inset-x-0",
                    bandStart && "left-1/2 right-0",
                    bandEnd && "left-0 right-1/2"
                  )}
                />
              )}
              <button
                type="button"
                onClick={() => onChange(d)}
                className={cn(
                  "relative z-10 flex size-9 items-center justify-center rounded-full text-sm transition-colors",
                  selected
                    ? "bg-primary font-medium text-primary-foreground"
                    : cn(
                        "hover:bg-accent",
                        !inMonth && "text-muted-foreground/40",
                        isToday && "ring-1 ring-primary/40"
                      )
                )}
              >
                {Number(d.slice(8))}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}