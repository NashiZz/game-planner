"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { addTask } from "@/app/actions";
import { AddGameButton } from "@/components/add-game-button";
import { CalendarIcon, ClockIcon, PlusIcon, XIcon } from "@/components/icons";
import { MiniCalendar } from "@/components/mini-calendar";
import { formatShort } from "@/lib/date-utils";
import { cn } from "@/lib/utils";

type G = { id: string; name: string };
type Props = { games: G[]; today: string; tomorrow: string; defaultDue?: string };

const pill = "inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-sm transition-colors";
const pillOff = "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground";
const pillOn = "bg-foreground text-background";
const timeField =
  "h-9 rounded-lg bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50";
const linkBtn = "text-xs text-muted-foreground hover:text-foreground";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-foreground text-sm font-medium text-background transition-opacity hover:opacity-85 disabled:opacity-50"
    >
      <PlusIcon className="size-4" />
      {pending ? "กำลังเพิ่ม..." : "เพิ่ม task"}
    </button>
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
  const [due, setDue] = useState(defaultDue); // วันที่จบ/กำหนด
  const [startDate, setStartDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [dueTime, setDueTime] = useState("");
  const [panel, setPanel] = useState<"" | "date" | "time">("");
  const [pickStart, setPickStart] = useState(false);
  const [keepOpen, setKeepOpen] = useState(false);

  useEffect(() => {
    dialogRef.current?.showModal();
    titleRef.current?.focus();
  }, []);

  const customDue = !!due && due !== today && due !== tomorrow;
  const hasTime = !!(startDate || startTime || dueTime);

  // กดซ้ำเพื่อยกเลิกวัน
  const quick = (label: string, value: string) => (
    <button
      type="button"
      onClick={() => {
        setDue(due === value ? "" : value);
        setPanel("");
      }}
      className={cn(pill, due === value ? pillOn : pillOff)}
    >
      {label}
    </button>
  );

  function clearTimes() {
    setStartDate("");
    setStartTime("");
    setDueTime("");
    setPickStart(false);
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) dialogRef.current?.close(); // คลิกพื้นหลังเพื่อปิด
      }}
      className="m-0 mt-auto max-h-[90dvh] w-full max-w-none overflow-y-auto rounded-t-3xl bg-background p-0 text-foreground shadow-2xl backdrop:bg-black/40 open:animate-in open:fade-in open:slide-in-from-bottom-4 sm:m-auto sm:w-[28rem] sm:rounded-3xl sm:border"
    >
      <form
        action={async (fd) => {
          await addTask(fd);
          if (keepOpen) {
            clearTimes();
            setPanel("");
            if (titleRef.current) {
              titleRef.current.value = "";
              titleRef.current.focus();
            }
          } else {
            dialogRef.current?.close();
          }
        }}
        className="space-y-4 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
      >
        <div className="flex items-start gap-2">
          <input
            ref={titleRef}
            name="title"
            required
            autoComplete="off"
            placeholder="ชื่อ task"
            className="min-w-0 flex-1 bg-transparent py-1 text-lg outline-none placeholder:text-muted-foreground/70"
          />
          <button
            type="button"
            aria-label="ปิด"
            onClick={() => dialogRef.current?.close()}
            className="rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <XIcon className="size-4" />
          </button>
        </div>

        {games.length === 1 ? (
          <input type="hidden" name="game_id" value={games[0].id} />
        ) : (
          <select
            name="game_id"
            defaultValue={games[0].id}
            className="h-8 w-full rounded-full bg-muted/60 px-3.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            {games.map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </select>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {quick("วันนี้", today)}
          {quick("พรุ่งนี้", tomorrow)}
          <button
            type="button"
            onClick={() => setPanel(panel === "date" ? "" : "date")}
            className={cn(pill, customDue || panel === "date" ? pillOn : pillOff)}
          >
            <CalendarIcon className="size-4" />
            {customDue ? formatShort(due) : "เลือกวัน"}
          </button>
          <button
            type="button"
            onClick={() => setPanel(panel === "time" ? "" : "time")}
            className={cn(pill, "ml-auto", panel === "time" || hasTime ? pillOn : pillOff)}
          >
            <ClockIcon className="size-4" />
            เวลา
          </button>
        </div>

        {panel === "date" && (
          <div className="rounded-2xl bg-muted/40 p-3">
            <MiniCalendar
              value={due}
              today={today}
              onChange={(d) => {
                setDue(d);
                setPanel("");
              }}
            />
            <div className="mt-1 flex justify-between px-1">
              <button
                type="button"
                className={linkBtn}
                onClick={() => {
                  setDue(today);
                  setPanel("");
                }}
              >
                วันนี้
              </button>
              <button
                type="button"
                className={linkBtn}
                onClick={() => {
                  setDue("");
                  setPanel("");
                }}
              >
                ล้างวัน
              </button>
            </div>
          </div>
        )}

        {panel === "time" && (
          <div className="space-y-3 rounded-2xl bg-muted/40 p-3">
            <div className="flex items-center gap-2">
              <span className="w-10 shrink-0 text-sm text-muted-foreground">เริ่ม</span>
              <button
                type="button"
                onClick={() => setPickStart((v) => !v)}
                className={cn(
                  "flex h-9 flex-1 items-center gap-1.5 rounded-lg bg-background px-3 text-sm",
                  !startDate && "text-muted-foreground"
                )}
              >
                <CalendarIcon className="size-4" />
                {startDate ? formatShort(startDate) : "วันที่เริ่ม"}
              </button>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                aria-label="เวลาเริ่ม"
                className={timeField}
              />
            </div>

            {pickStart && (
              <div className="rounded-xl bg-background p-2">
                <MiniCalendar
                  value={startDate}
                  today={today}
                  onChange={(d) => {
                    setStartDate(d);
                    setPickStart(false);
                  }}
                />
                <div className="mt-1 flex justify-end px-1">
                  <button
                    type="button"
                    className={linkBtn}
                    onClick={() => {
                      setStartDate("");
                      setPickStart(false);
                    }}
                  >
                    ล้างวันเริ่ม
                  </button>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2">
              <span className="w-10 shrink-0 text-sm text-muted-foreground">จบ</span>
              <span className="flex-1 truncate text-sm text-muted-foreground">
                {due ? formatShort(due) : "ยังไม่ได้เลือกวัน"}
              </span>
              <input
                type="time"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                aria-label="เวลาจบ"
                className={timeField}
              />
            </div>

            {hasTime && (
              <button type="button" className={linkBtn} onClick={clearTimes}>
                ล้างเวลาทั้งหมด
              </button>
            )}
          </div>
        )}

        <SubmitButton />

        <label className="flex cursor-pointer items-center justify-center gap-2 text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={keepOpen}
            onChange={(e) => setKeepOpen(e.target.checked)}
            className="size-3.5 accent-foreground"
          />
          เพิ่มต่อเนื่อง (ไม่ปิดหน้าต่าง)
        </label>

        <input type="hidden" name="starts_on" value={startDate} />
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
        className="flex w-full items-center gap-3 rounded-2xl bg-muted/40 px-4 py-3 text-left text-sm text-muted-foreground transition-colors hover:bg-muted/70"
      >
        <PlusIcon className="size-4" />
        {label}
        <kbd className="ml-auto hidden rounded border px-1.5 text-[10px] sm:inline">N</kbd>
      </button>
      {open && <AddDialog {...props} onClose={() => setOpen(false)} />}
    </>
  );
}