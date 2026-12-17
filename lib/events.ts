import { bangkokDate } from "@/lib/date-utils";

export type EventRef = { title: string; ends_at?: string };

export function eventOf(t: { game_events?: EventRef | EventRef[] | null }): EventRef | null {
  const e = t.game_events;
  return (Array.isArray(e) ? e[0] : e) ?? null;
}

// ends_at เก็บแบบ exclusive (เที่ยงคืนหลังวันสุดท้าย) → จบแล้วเมื่อ "วันของ ends_at" <= วันนี้
export function isEnded(endsAt: string, today: string) {
  return bangkokDate(endsAt) <= today;
}

// task ที่ยังไม่เสร็จ แต่อีเวนต์ที่ผูกไว้จบไปแล้ว
export function isMissed(
  t: { done_at: string | null; game_events?: EventRef | EventRef[] | null },
  today: string
) {
  const e = eventOf(t);
  return !t.done_at && !!e?.ends_at && isEnded(e.ends_at, today);
}

export type LinkedTask = { done_at: string | null; archived?: boolean | null };

// อีเวนต์ "สำเร็จ" = มี task ผูกอยู่ (ที่ยังไม่ถูกเก็บเข้าคลัง) และติ๊กเสร็จครบทุกอัน
export function isEventDone(tasks: LinkedTask[] | null | undefined): boolean {
  const live = (tasks ?? []).filter((t) => !t.archived);
  return live.length > 0 && live.every((t) => !!t.done_at);
}