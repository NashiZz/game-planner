"use client";

import { useMemo, useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon, SparklesIcon } from "@/components/icons";
import { GameIcon } from "@/components/game-icon";
import { QuickAddTask } from "@/components/quick-add-task";
import { TaskRow, type GameChip, type TaskData } from "@/components/task-row";
import {
  addDays,
  dateRange,
  formatLong,
  hm,
  monthGrid,
  monthLabel,
  shiftMonth,
} from "@/lib/date-utils";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];

export type CalItem =
  | { kind: "task"; id: string; game: GameChip; task: TaskData; start: string; end: string }
  | { kind: "event"; id: string; game: GameChip; title: string; start: string; end: string };

function rank(it: CalItem) {
  return it.kind === "event" ? "0" : `1${it.task.start_time ?? it.task.due_time ?? "99"}`;
}

function chipText(it: CalItem) {
  if (it.kind === "event") return it.title;
  const t = hm(it.task.start_time);
  return t ? `${t} ${it.task.title}` : it.task.title;
}

export function MonthCalendar({
  items,
  games,
  today,
}: {
  items: CalItem[];
  games: { id: string; name: string }[];
  today: string;
}) {
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState(today);

  const byDay = useMemo(() => {
    const map = new Map<string, CalItem[]>();
    for (const it of items) {
      for (const d of dateRange(it.start, it.end)) {
        const list = map.get(d);
        if (list) list.push(it);
        else map.set(d, [it]);
      }
    }
    for (const list of map.values()) list.sort((a, b) => rank(a).localeCompare(rank(b)));
    return map;
  }, [items]);

  const cells = monthGrid(month);
  const dayItems = byDay.get(selected) ?? [];

  const navBtn =
    "rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground";

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <header className="flex items-center justify-between">
          <h2 className="text-lg font-medium">{monthLabel(month)}</h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setMonth(today.slice(0, 7));
                setSelected(today);
              }}
              className="mr-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              วันนี้
            </button>
            <button type="button" aria-label="เดือนก่อน" onClick={() => setMonth(shiftMonth(month, -1))} className={navBtn}>
              <ChevronLeftIcon className="size-4" />
            </button>
            <button type="button" aria-label="เดือนถัดไป" onClick={() => setMonth(shiftMonth(month, 1))} className={navBtn}>
              <ChevronRightIcon className="size-4" />
            </button>
          </div>
        </header>

        <div className="grid grid-cols-7 text-center text-xs text-muted-foreground">
          {WEEKDAYS.map((w) => (
            <div key={w} className="py-1">{w}</div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl border bg-border">
          {cells.map((d) => {
            const list = byDay.get(d) ?? [];
            const inMonth = d.startsWith(month);
            const isToday = d === today;
            const isSelected = d === selected;
            return (
              <button
                key={d}
                type="button"
                onClick={() => {
                  setSelected(d);
                  if (!inMonth) setMonth(d.slice(0, 7));
                }}
                className={cn(
                  "flex min-h-14 flex-col items-stretch gap-1 bg-background p-1.5 text-left transition-colors hover:bg-accent/40 sm:min-h-24",
                  !inMonth && "bg-muted/30 text-muted-foreground/60",
                  isSelected && "bg-accent/50"
                )}
              >
                <span
                  className={cn(
                    "flex size-6 items-center justify-center self-start rounded-full text-xs",
                    isToday && "bg-foreground font-medium text-background",
                    isSelected && !isToday && "ring-1 ring-foreground"
                  )}
                >
                  {Number(d.slice(8))}
                </span>

                {/* จอใหญ่: แถบข้อความ จอเล็ก: จุดสี */}
                <span className="hidden flex-col gap-0.5 sm:flex">
                  {list.slice(0, 2).map((it) => (
                    <span
                      key={it.id}
                      className={cn(
                        "truncate rounded px-1.5 py-0.5 text-[11px]",
                        it.kind === "task" && it.task.done_at && "line-through opacity-50"
                      )}
                      style={{ backgroundColor: `${it.game.color}26` }}
                    >
                      {chipText(it)}
                    </span>
                  ))}
                  {list.length > 2 && (
                    <span className="px-1 text-[11px] text-muted-foreground">+{list.length - 2}</span>
                  )}
                </span>
                <span className="flex flex-wrap gap-0.5 sm:hidden">
                  {list.slice(0, 4).map((it) => (
                    <span key={it.id} className="size-1.5 rounded-full" style={{ backgroundColor: it.game.color }} />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <section className="space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-medium">
          {formatLong(selected)}
          {selected === today && (
            <span className="rounded-full bg-foreground px-2 py-0.5 text-[11px] font-normal text-background">วันนี้</span>
          )}
        </h3>

        {dayItems.length ? (
          <ul>
            {dayItems.map((it) =>
              it.kind === "task" ? (
                <TaskRow key={it.id} task={it.task} today={today} game={it.game} />
              ) : (
                <li key={it.id} className="flex items-center gap-3 rounded-lg px-2 py-2 text-sm">
                  <SparklesIcon className="size-5 shrink-0 text-muted-foreground" />
                  <GameIcon name={it.game.name} color={it.game.color} src={it.game.icon_url} size={16} className="rounded-sm" />
                  <span className="min-w-0 flex-1">
                    {it.game.name} · {it.title}
                  </span>
                </li>
              )
            )}
          </ul>
        ) : (
          <p className="px-2 text-sm text-muted-foreground">ไม่มีรายการในวันนี้</p>
        )}

        <QuickAddTask
          key={selected}
          games={games}
          today={today}
          tomorrow={addDays(today, 1)}
          defaultDue={selected}
        />
      </section>
    </div>
  );
}