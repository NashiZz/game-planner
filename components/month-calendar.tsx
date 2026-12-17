"use client";

import { useMemo, useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon, SparklesIcon } from "@/components/icons";
import { GameIcon } from "@/components/game-icon";
import { QuickAddTask } from "@/components/quick-add-task";
import { TaskRow, type GameChip, type TaskData } from "@/components/task-row";
import {
  addDays,
  dateRange,
  daysBetween,
  formatLong,
  formatShort,
  hm,
  monthGrid,
  monthLabel,
  shiftMonth,
} from "@/lib/date-utils";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
const MAX_LANES = 3; // จำนวนชั้นของแถบยาวต่อสัปดาห์
const MAX_CHIPS = 2; // จำนวนแถบเล็ก (งานวันเดียว) ต่อวัน

export type CalItem =
  | { kind: "task"; id: string; game: GameChip; task: TaskData; start: string; end: string; hidden?: boolean }
  | { kind: "event"; id: string; game: GameChip; title: string; start: string; end: string };

type Seg = { it: CalItem; col: number; span: number; lane: number; left: boolean; right: boolean };

function titleOf(it: CalItem) {
  return it.kind === "task" ? it.task.title : it.title;
}

function chipText(it: CalItem) {
  if (it.kind === "event") return it.title;
  const t = hm(it.task.start_time);
  return t ? `${t} ${it.task.title}` : it.task.title;
}

function rank(it: CalItem) {
  return it.kind === "event" ? "0" : `1${it.task.start_time ?? it.task.due_time ?? "99"}`;
}

function dimClass(it: CalItem, today: string) {
  if (it.kind === "task" && it.task.done_at) return "line-through opacity-50";
  return it.end < today ? "opacity-50" : "";
}

function chunk<T>(arr: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}

// จัดแถบยาวของสัปดาห์หนึ่งลงชั้น (lane) ไม่ให้ซ้อนกัน
function layoutWeek(days: string[], spanning: CalItem[]) {
  const wStart = days[0];
  const wEnd = days[6];
  const raw = spanning
    .filter((it) => it.start <= wEnd && it.end >= wStart)
    .map((it) => {
      const s = it.start < wStart ? wStart : it.start;
      const e = it.end > wEnd ? wEnd : it.end;
      return {
        it,
        col: days.indexOf(s),
        end: days.indexOf(e),
        left: it.start < wStart,
        right: it.end > wEnd,
      };
    })
    .sort(
      (a, b) =>
        a.col - b.col || b.end - b.col - (a.end - a.col) || a.it.start.localeCompare(b.it.start)
    );

  const laneEnds: number[] = [];
  const segs: Seg[] = [];
  const hidden = Array.from({ length: 7 }, () => 0);

  for (const r of raw) {
    let lane = laneEnds.findIndex((e) => e < r.col);
    if (lane === -1) lane = laneEnds.length;
    if (lane >= MAX_LANES) {
      for (let c = r.col; c <= r.end; c++) hidden[c]++; // เกินชั้นที่โชว์ ไปรวมเป็น +n
      continue;
    }
    laneEnds[lane] = r.end;
    segs.push({ it: r.it, col: r.col, span: r.end - r.col + 1, lane, left: r.left, right: r.right });
  }
  return { segs, lanes: laneEnds.length, hidden };
}

function eventNote(it: { start: string; end: string }, selected: string, today: string) {
  const parts: string[] = [];
  if (it.start !== it.end) {
    parts.push(`${formatShort(it.start)} – ${formatShort(it.end)}`);
    parts.push(`วันที่ ${daysBetween(it.start, selected) + 1}/${daysBetween(it.start, it.end) + 1}`);
  }
  if (it.end < today) parts.push("จบแล้ว");
  else if (it.start > today) parts.push("ยังไม่เริ่ม");
  return parts.join(" · ");
}

function Week({
  days,
  month,
  today,
  selected,
  onSelect,
  spanning,
  singles,
}: {
  days: string[];
  month: string;
  today: string;
  selected: string;
  onSelect: (d: string) => void;
  spanning: CalItem[];
  singles: Map<string, CalItem[]>;
}) {
  const { segs, lanes, hidden } = layoutWeek(days, spanning);
  const rows = lanes + 2; // แถวตัวเลขวัน + ชั้นของแถบยาว + แถวแถบเล็ก
  const template = [
    "auto",
    ...Array.from({ length: lanes }, () => "auto"),
    "minmax(2.5rem, auto)",
  ].join(" ");

  return (
    <div className="grid grid-cols-7 gap-x-1" style={{ gridTemplateRows: template }}>
      {/* พื้นหลังของแต่ละวัน (ปุ่มกดเลือกวัน) ครอบทุกแถว */}
      {days.map((d, i) => (
        <button
          key={d}
          type="button"
          aria-label={formatLong(d)}
          onClick={() => onSelect(d)}
          style={{ gridColumn: i + 1, gridRow: `1 / span ${rows}` }}
          className={cn(
            "rounded-xl transition-colors hover:bg-accent/50",
            !d.startsWith(month) && "bg-muted/20",
            d === selected && "bg-accent"
          )}
        />
      ))}

      {/* เลขวัน */}
      {days.map((d, i) => {
        const inMonth = d.startsWith(month);
        const isToday = d === today;
        return (
          <span
            key={`n-${d}`}
            style={{ gridColumn: i + 1, gridRow: 1 }}
            className="pointer-events-none z-10 p-1.5"
          >
            <span
              className={cn(
                "flex size-6 items-center justify-center rounded-full text-xs",
                !inMonth && "text-muted-foreground/50",
                isToday && "bg-primary font-medium text-primary-foreground",
                d === selected && !isToday && "ring-1 ring-primary"
              )}
            >
              {Number(d.slice(8))}
            </span>
          </span>
        );
      })}

      {/* แถบยาวข้ามวัน */}
      {segs.map((s) => (
        <div
          key={`${s.it.id}-${s.col}`}
          style={{
            gridColumn: `${s.col + 1} / span ${s.span}`,
            gridRow: 2 + s.lane,
            backgroundColor: `${s.it.game.color}${s.it.kind === "event" ? "40" : "33"}`,
          }}
          className={cn(
            "pointer-events-none z-10 my-px flex h-1.5 items-center overflow-hidden sm:h-5",
            !s.left && "ml-1 rounded-l-full sm:rounded-l-md",
            !s.right && "mr-1 rounded-r-full sm:rounded-r-md",
            dimClass(s.it, today)
          )}
        >
          <span className="hidden truncate px-1.5 text-[11px] sm:block">{titleOf(s.it)}</span>
        </div>
      ))}

      {/* งาน/อีเวนต์วันเดียว */}
      {days.map((d, i) => {
        const list = singles.get(d) ?? [];
        const more = Math.max(list.length - MAX_CHIPS, 0) + hidden[i];
        return (
          <div
            key={`c-${d}`}
            style={{ gridColumn: i + 1, gridRow: rows }}
            className="pointer-events-none z-10 px-1 pb-1"
          >
            <div className="hidden flex-col gap-0.5 sm:flex">
              {list.slice(0, MAX_CHIPS).map((it) => (
                <span
                  key={it.id}
                  className={cn("truncate rounded px-1.5 py-0.5 text-[11px]", dimClass(it, today))}
                  style={{ backgroundColor: `${it.game.color}26` }}
                >
                  {chipText(it)}
                </span>
              ))}
              {more > 0 && <span className="px-1 text-[11px] text-muted-foreground">+{more}</span>}
            </div>
            <div className="flex flex-wrap gap-0.5 px-0.5 sm:hidden">
              {list.slice(0, 4).map((it) => (
                <span
                  key={it.id}
                  className="size-1.5 rounded-full"
                  style={{ backgroundColor: it.game.color }}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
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
  const [only, setOnly] = useState<string | null>(null);

  const gamesIn = useMemo(() => {
    const m = new Map<string, GameChip>();
    for (const it of items) m.set(it.game.id, it.game);
    return [...m.values()];
  }, [items]);

  const shown = useMemo(
    () => (only ? items.filter((i) => i.game.id === only) : items),
    [items, only]
  );

  const { byDay, singles, spanning } = useMemo(() => {
    const byDay = new Map<string, CalItem[]>();
    const singles = new Map<string, CalItem[]>();
    const spanning: CalItem[] = [];
    const push = (map: Map<string, CalItem[]>, d: string, it: CalItem) => {
      const list = map.get(d);
      if (list) list.push(it);
      else map.set(d, [it]);
    };
    for (const it of shown) {
      for (const d of dateRange(it.start, it.end)) push(byDay, d, it);
      if (it.kind === "task" && it.hidden) continue; // ยังอยู่ในรายการของวัน แต่ไม่วาดบนตาราง
      if (it.start === it.end) push(singles, it.start, it);
      else spanning.push(it);
    }
    for (const list of [...byDay.values(), ...singles.values()]) {
      list.sort((a, b) => rank(a).localeCompare(rank(b)));
    }
    return { byDay, singles, spanning };
  }, [shown]);

  const weeks = chunk(monthGrid(month), 7);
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

        {gamesIn.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setOnly(null)}
              className={cn(
                "h-7 rounded-full px-3 text-xs transition-colors",
                only === null
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              ทั้งหมด
            </button>
            {gamesIn.map((g) => (
              <button
                key={g.id}
                type="button"
                title={g.name}
                aria-pressed={only === g.id}
                onClick={() => setOnly(only === g.id ? null : g.id)}
                className={cn("rounded-lg p-0.5 transition-opacity", only && only !== g.id && "opacity-35")}
              >
                <GameIcon name={g.name} color={g.color} src={g.icon_url} size={26} className="rounded-md" />
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-7 text-center text-xs text-muted-foreground">
          {WEEKDAYS.map((w) => (
            <div key={w} className="py-1">{w}</div>
          ))}
        </div>

        <div className="space-y-1">
          {weeks.map((days) => (
            <Week
              key={days[0]}
              days={days}
              month={month}
              today={today}
              selected={selected}
              onSelect={(d) => {
                setSelected(d);
                if (!d.startsWith(month)) setMonth(d.slice(0, 7));
              }}
              spanning={spanning}
              singles={singles}
            />
          ))}
        </div>
      </div>

      <section className="space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-medium">
          {formatLong(selected)}
          {selected === today && (
            <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-normal text-primary-foreground">วันนี้</span>
          )}
        </h3>

        {dayItems.length ? (
          <ul>
            {dayItems.map((it) =>
              it.kind === "task" ? (
                <TaskRow key={it.id} task={it.task} today={today} game={it.game} day={selected} />
              ) : (
                <li
                  key={it.id}
                  className={cn("flex items-center gap-3 rounded-lg px-2 py-2 text-sm", it.end < today && "opacity-60")}
                >
                  <SparklesIcon className="size-5 shrink-0 text-muted-foreground" />
                  <GameIcon name={it.game.name} color={it.game.color} src={it.game.icon_url} size={16} className="rounded-sm" />
                  <span className="min-w-0 flex-1">
                    {it.game.name} · {it.title}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {eventNote(it, selected, today)}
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