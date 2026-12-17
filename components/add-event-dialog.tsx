"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { addEvent } from "@/app/actions";
import { MinusIcon, PlusIcon, XIcon } from "@/components/icons";
import { MiniCalendar } from "@/components/mini-calendar";
import { addDays, dayLabel, daysBetween, formatShort } from "@/lib/date-utils";
import { cn } from "@/lib/utils";

const PRESETS = [1, 7, 14, 21, 28, 42];
const MAX_DAYS = 366;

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
      {pending ? "กำลังเพิ่ม..." : "เพิ่มอีเวนต์"}
    </button>
  );
}

function DateCard({
  label,
  date,
  today,
  active,
  onClick,
}: {
  label: string;
  date: string;
  today: string;
  active: boolean;
  onClick: () => void;
}) {
  const text = formatShort(date);
  const tag = dayLabel(date, today);
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-xl bg-muted/40 p-3 text-left transition-shadow",
        active ? "ring-2 ring-primary/60" : "ring-1 ring-border"
      )}
    >
      <span className="text-[11px] text-muted-foreground">{label}</span>
      <span className="mt-0.5 flex items-baseline gap-1.5">
        <span className="text-base font-medium">{text}</span>
        {tag !== text && <span className="text-xs text-muted-foreground">{tag}</span>}
      </span>
    </button>
  );
}

function EventDialog({
  gameId,
  gameName,
  today,
  onClose,
}: {
  gameId: string;
  gameName: string;
  today: string;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [estimated, setEstimated] = useState(false);
  const [start, setStart] = useState(today);
  const [daysText, setDaysText] = useState("1");
  const [panel, setPanel] = useState<"" | "start" | "end">("");
  const [keepOpen, setKeepOpen] = useState(false);

  useEffect(() => {
    dialogRef.current?.showModal();
    titleRef.current?.focus();
  }, []);

  const days = Math.min(Math.max(parseInt(daysText, 10) || 1, 1), MAX_DAYS);
  const end = addDays(start, days - 1); // นับวันเริ่มเป็นวันที่ 1

  function pick(d: string) {
    if (panel === "start") {
      setStart(d); // เปลี่ยนวันเริ่ม วันจบเลื่อนตามจำนวนวันเดิม
    } else if (d >= start) {
      setDaysText(String(Math.min(daysBetween(start, d) + 1, MAX_DAYS)));
    } else {
      setStart(d);
      setDaysText("1");
    }
    setPanel("");
  }

  const stepBtn =
    "flex size-10 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground";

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
          await addEvent(fd);
          if (keepOpen) {
            setTitle("");
            setPanel("");
            titleRef.current?.focus();
          } else {
            dialogRef.current?.close();
          }
        }}
        className="space-y-5 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold tracking-tight">เพิ่มอีเวนต์</h2>
            <p className="text-xs text-muted-foreground">{gameName}</p>
          </div>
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
          required
          autoComplete="off"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="ชื่ออีเวนต์ เช่น แบนเนอร์ใหม่"
          className="w-full rounded-xl bg-muted/50 px-4 py-3 text-base outline-none placeholder:text-muted-foreground/70 focus-visible:ring-2 focus-visible:ring-ring/50"
        />

        <Field label="ระยะเวลา">
          <div className="space-y-2.5">
            <div className="flex items-center gap-3">
              <div className="flex items-center rounded-full bg-muted/50">
                <button
                  type="button"
                  aria-label="ลดหนึ่งวัน"
                  onClick={() => setDaysText(String(Math.max(1, days - 1)))}
                  className={stepBtn}
                >
                  <MinusIcon className="size-4" />
                </button>
                <input
                  inputMode="numeric"
                  aria-label="จำนวนวัน"
                  value={daysText}
                  onChange={(e) => setDaysText(e.target.value.replace(/\D/g, "").slice(0, 3))}
                  onBlur={() => setDaysText(String(days))}
                  className="w-12 bg-transparent text-center text-lg font-medium outline-none"
                />
                <button
                  type="button"
                  aria-label="เพิ่มหนึ่งวัน"
                  onClick={() => setDaysText(String(Math.min(MAX_DAYS, days + 1)))}
                  className={stepBtn}
                >
                  <PlusIcon className="size-4" />
                </button>
              </div>
              <span className="text-sm text-muted-foreground">วัน</span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setDaysText(String(n))}
                  className={cn(
                    "rounded-full px-3 py-1 text-xs transition-colors",
                    days === n
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        </Field>

        <Field label="ช่วงวันที่">
          <div className="grid grid-cols-2 gap-2">
            <DateCard
              label="เริ่ม"
              date={start}
              today={today}
              active={panel === "start"}
              onClick={() => setPanel(panel === "start" ? "" : "start")}
            />
            <DateCard
              label="จบ"
              date={end}
              today={today}
              active={panel === "end"}
              onClick={() => setPanel(panel === "end" ? "" : "end")}
            />
          </div>
          <p className="px-0.5 pt-1.5 text-xs text-muted-foreground">
            {days === 1 ? "วันเดียว" : `ทั้งหมด ${days} วัน · นับวันเริ่มเป็นวันที่ 1`}
          </p>
        </Field>

        {panel && (
          <div className="rounded-2xl bg-muted/40 p-3">
            <p className="mb-2 px-1 text-xs text-muted-foreground">
              {panel === "start" ? "แตะวันที่เริ่ม" : "แตะวันที่จบ (ระบบคำนวณจำนวนวันให้)"}
            </p>
            <MiniCalendar
              key={panel}
              start={start}
              end={panel === "start" ? "" : end}
              today={today}
              onChange={pick}
            />
          </div>
        )}

        <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={estimated}
            onChange={(e) => setEstimated(e.target.checked)}
            className="size-3.5 accent-primary"
          />
          ยังไม่ยืนยันวัน (เติม “ประมาณการ” ต่อท้ายชื่อ)
        </label>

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

        <input type="hidden" name="game_id" value={gameId} />
        <input type="hidden" name="title" value={estimated ? `${title.trim()} (ประมาณการ)` : title} />
        <input type="hidden" name="start" value={start} />
        <input type="hidden" name="end" value={end} />
      </form>
    </dialog>
  );
}

export function AddEventButton(props: { gameId: string; gameName: string; today: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-1 rounded-full bg-background px-2.5 py-1 text-xs transition-colors hover:bg-accent"
      >
        <PlusIcon className="size-3.5" />
        เพิ่มอีเวนต์
      </button>
      {open && <EventDialog {...props} onClose={() => setOpen(false)} />}
    </>
  );
}