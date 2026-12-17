"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { useFormStatus } from "react-dom";
import { addTask, listUpcomingEvents } from "@/app/actions";
import { AddGameButton } from "@/components/add-game-button";
import { CalendarIcon, ClockIcon, PlusIcon, SparklesIcon, XIcon } from "@/components/icons";
import { MiniCalendar } from "@/components/mini-calendar";
import { daysBetween, formatShort } from "@/lib/date-utils";
import { cn } from "@/lib/utils";

type G = { id: string; name: string };
type Props = { games: G[]; today: string; tomorrow: string; defaultDue?: string };
type Kind = "one_time" | "daily" | "weekly";
type Ev = { id: string; title: string; first: string; last: string; done: boolean };

const LAST_GAME_KEY = "gp:lastGame";
const KIND_LABEL: Record<Kind, string> = {
  one_time: "ครั้งเดียว",
  daily: "ทุกวัน",
  weekly: "ทุกสัปดาห์",
};

const pill = "inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-sm transition-colors";
const pillOff = "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground";
const pillOn = "bg-primary text-primary-foreground";
const linkBtn = "text-xs text-muted-foreground hover:text-foreground";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <p className="px-0.5 text-xs text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
    >
      <PlusIcon className="size-4" />
      {pending ? "กำลังเพิ่ม..." : "เพิ่ม task"}
    </button>
  );
}

function DateField({
  label,
  date,
  time,
  active,
  disabled,
  onSelect,
  onTime,
}: {
  label: string;
  date: string;
  time: string;
  active: boolean;
  disabled: boolean;
  onSelect: () => void;
  onTime: (v: string) => void;
}) {
  return (
    <div
      className={cn(
        "rounded-xl bg-background p-2.5 transition-shadow",
        active ? "ring-2 ring-primary/60" : "ring-1 ring-border"
      )}
    >
      <button type="button" onClick={onSelect} className="block w-full text-left">
        <span className="text-[11px] text-muted-foreground">{label}</span>
        <span className={cn("block text-sm font-medium", !date && "font-normal text-muted-foreground")}>
          {date ? formatShort(date) : "ยังไม่เลือก"}
        </span>
      </button>
      <label className="mt-1.5 flex items-center gap-1.5 text-muted-foreground">
        <ClockIcon className="size-3.5 shrink-0" />
        <input
          type="time"
          value={time}
          disabled={disabled}
          onChange={(e) => onTime(e.target.value)}
          aria-label={`เวลา${label}`}
          className="h-7 w-full min-w-0 rounded-md bg-muted/60 px-1.5 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-40"
        />
      </label>
    </div>
  );
}

function AddDialog({
  games,
  today,
  tomorrow,
  defaultDue = "",
  onClose,
}: Props & { onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<Kind>("one_time");
  const [gameId, setGameId] = useState(() => {
    if (games.length === 1) return games[0].id;
    try {
      const saved = localStorage.getItem(LAST_GAME_KEY);
      if (saved && games.some((g) => g.id === saved)) return saved;
    } catch {
      /* ignore */
    }
    return games[0].id;
  });
  const [startDate, setStartDate] = useState(""); // วันเริ่ม (เว้นว่าง = มีแต่วันจบ)
  const [due, setDue] = useState(defaultDue); // วันจบ/กำหนด
  const [startTime, setStartTime] = useState("");
  const [dueTime, setDueTime] = useState("");
  const [target, setTarget] = useState<"start" | "end">("start"); // แตะวันในปฏิทินจะไปที่ช่องไหน
  const [eventId, setEventId] = useState("");
  const [loaded, setLoaded] = useState<{ gameId: string; list: Ev[] } | null>(null);
  const [panel, setPanel] = useState<"" | "date" | "event">("");
  const [keepOpen, setKeepOpen] = useState(false);

  useEffect(() => {
    dialogRef.current?.showModal();
    titleRef.current?.focus();
  }, []);

  // โหลดอีเวนต์ของเกมที่เลือกไว้ล่วงหน้า เพื่อให้กดเลือกได้ทันที
  useEffect(() => {
    let cancelled = false;
    listUpcomingEvents(gameId)
      .then((list) => {
        if (!cancelled) setLoaded({ gameId, list });
      })
      .catch(() => {
        if (!cancelled) setLoaded({ gameId, list: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [gameId]);

  const events = loaded && loaded.gameId === gameId ? loaded.list : null;
  const picked = events?.find((e) => e.id === eventId);
  const openCount = events?.filter((e) => !e.done).length ?? 0;

  const noDate = !startDate && !due;
  const hasTime = !!(startTime || dueTime);
  const isRange = !!startDate && startDate !== due;

  // ปุ่ม "เลือกวัน" แสดงวันที่เฉพาะเมื่อเป็นวันอื่น ช่วงวัน หรือมีเวลา (วันนี้/พรุ่งนี้มีปุ่มของตัวเอง)
  const custom = isRange || hasTime || (!!due && due !== today && due !== tomorrow);
  const rangeText = isRange
    ? `${formatShort(startDate)} – ${due ? formatShort(due) : "?"}`
    : due
      ? formatShort(due)
      : startDate
        ? formatShort(startDate)
        : "";
  const timeText = [startTime, dueTime].filter(Boolean).join("–");
  const dateLabel = custom && rangeText ? (timeText ? `${rangeText} · ${timeText}` : rangeText) : "เลือกวัน";

  const groups = events
    ? [
        { label: "กำลังเปิดอยู่ช่วงนี้", items: events.filter((e) => !e.done && e.first <= today) },
        { label: "กำลังจะมา", items: events.filter((e) => !e.done && e.first > today) },
        { label: "สำเร็จแล้ว · เลือกเพื่อเพิ่ม task และเปิดใหม่", items: events.filter((e) => e.done) },
      ]
    : [];

  function changeGame(id: string) {
    setGameId(id);
    setEventId("");
    if (panel === "event") setPanel("");
  }

  function toggleDatePanel() {
    if (panel === "date") return setPanel("");
    setTarget("start");
    setPanel("date");
  }

  function pickEvent(ev: Ev) {
    setEventId(ev.id);
    setStartDate(ev.first === ev.last ? "" : ev.first); // task คลุมช่วงเดียวกับอีเวนต์
    setDue(ev.last);
    setPanel("");
  }

  // แตะวันแรก = วันเริ่ม (วันจบเป็นวันเดียวกันไปก่อน) แตะวันที่สอง = วันจบ
  function pick(d: string) {
    if (target === "start" || (startDate && d < startDate)) {
      setStartDate(d);
      setDue(d);
      setTarget("end");
    } else {
      setDue(d);
      setTarget("start");
    }
  }

  function clearDates() {
    setStartDate("");
    setDue("");
    setStartTime("");
    setDueTime("");
    setTarget("start");
  }

  // กดซ้ำเพื่อยกเลิกวัน
  const quick = (label: string, value: string) => (
    <button
      type="button"
      onClick={() => {
        setDue(due === value && !isRange ? "" : value);
        setStartDate("");
        setPanel("");
      }}
      className={cn(pill, due === value && !isRange ? pillOn : pillOff)}
    >
      {label}
    </button>
  );

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) dialogRef.current?.close();
      }}
      className="m-0 mt-auto max-h-[90dvh] w-full max-w-none overflow-y-auto rounded-t-3xl bg-background p-0 text-foreground shadow-2xl backdrop:bg-black/40 open:animate-in open:fade-in open:slide-in-from-bottom-4 sm:m-auto sm:w-[28rem] sm:rounded-3xl sm:border"
    >
      <form
        action={async (fd) => {
          await addTask(fd);
          try {
            localStorage.setItem(LAST_GAME_KEY, gameId);
          } catch {
            /* ignore */
          }
          if (keepOpen) {
            setStartDate("");
            setStartTime("");
            setDueTime("");
            setTarget("start");
            setPanel("");
            if (titleRef.current) {
              titleRef.current.value = "";
              titleRef.current.focus();
            }
          } else {
            dialogRef.current?.close();
          }
        }}
        className="space-y-5 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold tracking-tight">เพิ่ม task</h2>
          <button
            type="button"
            aria-label="ปิด"
            onClick={() => dialogRef.current?.close()}
            className="rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <XIcon className="size-4" />
          </button>
        </div>

        <input
          ref={titleRef}
          name="title"
          required
          autoComplete="off"
          placeholder="ชื่อ task"
          className="w-full rounded-xl bg-muted/50 px-4 py-3 text-base outline-none placeholder:text-muted-foreground/70 focus-visible:ring-2 focus-visible:ring-ring/50"
        />

        {games.length === 1 ? (
          <input type="hidden" name="game_id" value={games[0].id} />
        ) : (
          <Field label="เกม">
            <select
              name="game_id"
              value={gameId}
              onChange={(e) => changeGame(e.target.value)}
              className="h-10 w-full rounded-xl bg-muted/50 px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              {games.map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
          </Field>
        )}

        <Field label="ความถี่">
          <div className="flex rounded-full bg-muted/60 p-0.5 text-sm">
            {(["one_time", "daily", "weekly"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setKind(k);
                  setPanel("");
                }}
                className={cn(
                  "flex-1 rounded-full py-1.5 transition-colors",
                  kind === k ? "bg-background shadow-sm" : "text-muted-foreground"
                )}
              >
                {KIND_LABEL[k]}
              </button>
            ))}
          </div>
        </Field>

        {kind !== "one_time" ? (
          <p className="text-xs text-muted-foreground">
            รีเซ็ตตามเวลาของเกม ติ๊กเสร็จได้ทุกรอบ ตั้งเวลารีเซ็ตได้ที่หน้าเกม
          </p>
        ) : (
          <>
            <Field label="กำหนด">
              <div className="flex flex-wrap items-center gap-2">
                {quick("วันนี้", today)}
                {quick("พรุ่งนี้", tomorrow)}
                <button
                  type="button"
                  onClick={toggleDatePanel}
                  className={cn(pill, custom || panel === "date" ? pillOn : pillOff)}
                >
                  <CalendarIcon className="size-4" />
                  <span className="max-w-44 truncate">{dateLabel}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPanel(panel === "event" ? "" : "event")}
                  className={cn(pill, picked || panel === "event" ? pillOn : pillOff)}
                >
                  <SparklesIcon className="size-4" />
                  <span className="max-w-32 truncate">{picked ? picked.title : "อีเวนต์"}</span>
                  {!picked && openCount > 0 && (
                    <span className="rounded-full bg-background/70 px-1.5 text-[11px] text-foreground">
                      {openCount}
                    </span>
                  )}
                </button>
              </div>
            </Field>

            {panel === "date" && (
              <div className="space-y-3 rounded-2xl bg-muted/40 p-3">
                <div className="grid grid-cols-2 gap-2">
                  <DateField
                    label="เริ่ม"
                    date={startDate}
                    time={startTime}
                    active={target === "start"}
                    disabled={noDate}
                    onSelect={() => setTarget("start")}
                    onTime={setStartTime}
                  />
                  <DateField
                    label="จบ"
                    date={due}
                    time={dueTime}
                    active={target === "end"}
                    disabled={noDate}
                    onSelect={() => setTarget("end")}
                    onTime={setDueTime}
                  />
                </div>

                <p className="px-1 text-xs text-muted-foreground">
                  {target === "start"
                    ? "แตะวันที่เริ่ม (ถ้าเป็นวันเดียว เลือกแล้วกด “เสร็จ”)"
                    : "แตะวันที่จบ"}
                </p>

                <MiniCalendar start={startDate} end={due} today={today} onChange={pick} />

                <div className="flex items-center justify-between px-1">
                  <button type="button" className={linkBtn} onClick={clearDates}>
                    ล้างทั้งหมด
                  </button>
                  <button
                    type="button"
                    className="text-xs font-medium text-primary"
                    onClick={() => setPanel("")}
                  >
                    เสร็จ
                  </button>
                </div>
              </div>
            )}

            {panel === "event" && (
              <div className="rounded-2xl bg-muted/40 p-2">
                {events === null ? (
                  <p className="px-2 py-2 text-sm text-muted-foreground">กำลังโหลด...</p>
                ) : events.length === 0 ? (
                  <p className="px-2 py-2 text-sm text-muted-foreground">
                    เกมนี้ยังไม่มีอีเวนต์ที่กำลังจะมา{" "}
                    <Link href={`/games/${gameId}`} className="text-primary hover:underline">
                      เพิ่มที่หน้าเกม
                    </Link>
                  </p>
                ) : (
                  <div className="max-h-60 space-y-2 overflow-y-auto">
                    {groups.map(
                      (g) =>
                        g.items.length > 0 && (
                          <div key={g.label}>
                            <p className="px-2 pb-1 pt-1 text-[11px] text-muted-foreground">{g.label}</p>
                            <ul>
                              {g.items.map((ev) => {
                                const active = ev.first <= today;
                                const left = daysBetween(today, ev.last);
                                return (
                                  <li key={ev.id}>
                                    <button
                                      type="button"
                                      onClick={() => pickEvent(ev)}
                                      className={cn(
                                        "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-accent",
                                        ev.id === eventId && "bg-accent",
                                        ev.done && "text-muted-foreground"
                                      )}
                                    >
                                      <span className="min-w-0 flex-1">
                                        <span className="block truncate">{ev.title}</span>
                                        {active && !ev.done && (
                                          <span className="block text-[11px] text-muted-foreground">
                                            {left === 0 ? "จบวันนี้" : `จบอีก ${left} วัน`}
                                          </span>
                                        )}
                                      </span>
                                      <span className="shrink-0 text-xs text-muted-foreground">
                                        {ev.first === ev.last
                                          ? formatShort(ev.first)
                                          : `${formatShort(ev.first)} – ${formatShort(ev.last)}`}
                                      </span>
                                    </button>
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
                        )
                    )}
                  </div>
                )}
                {eventId && (
                  <button
                    type="button"
                    className={cn(linkBtn, "mt-1 px-2")}
                    onClick={() => {
                      setEventId("");
                      setPanel("");
                    }}
                  >
                    ไม่ผูกกับอีเวนต์
                  </button>
                )}
              </div>
            )}
          </>
        )}

        <div className="space-y-3">
          <SubmitButton />
          <label className="flex cursor-pointer items-center justify-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={keepOpen}
              onChange={(e) => setKeepOpen(e.target.checked)}
              className="size-3.5 accent-primary"
            />
            เพิ่มต่อเนื่อง (ไม่ปิดหน้าต่าง)
          </label>
        </div>

        <input type="hidden" name="kind" value={kind} />
        <input type="hidden" name="event_id" value={eventId} />
        <input type="hidden" name="starts_on" value={startDate === due && !startTime ? "" : startDate} />
        <input type="hidden" name="start_time" value={startTime} />
        <input type="hidden" name="due_on" value={due} />
        <input type="hidden" name="due_time" value={dueTime} />
      </form>
    </dialog>
  );
}

export function QuickAddTask(props: Props) {
  const [open, setOpen] = useState(false);

  // กด N เพื่อเปิดหน้าต่างเพิ่ม task (เมื่อไม่ได้พิมพ์อยู่ที่อื่น)
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const el = e.target as HTMLElement;
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable;
      if (e.key.toLowerCase() === "n" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setOpen(true);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (props.games.length === 0) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-dashed p-4 text-sm text-muted-foreground">
        เพิ่มเกมก่อน ถึงจะเพิ่ม task ได้
        <AddGameButton variant="default" />
      </div>
    );
  }

  const label =
    props.defaultDue && props.defaultDue !== props.today
      ? `เพิ่ม task วันที่ ${formatShort(props.defaultDue)}`
      : "เพิ่ม task ใหม่…";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-3 rounded-2xl bg-muted/50 px-4 py-3 text-left text-sm text-muted-foreground transition-colors hover:bg-muted/80"
      >
        <PlusIcon className="size-4" />
        {label}
        <kbd className="ml-auto hidden rounded border px-1.5 text-[10px] sm:inline">N</kbd>
      </button>
      {open && <AddDialog {...props} onClose={() => setOpen(false)} />}
    </>
  );
}