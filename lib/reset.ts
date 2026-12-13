import { addDays } from "@/lib/date-utils";

export type ResetConfig = {
  timezone: string;
  daily_reset_time: string; // "03:00" หรือ "03:00:00"
  weekly_reset_dow: number; // 0 = อาทิตย์ ... 6 = เสาร์
  weekly_reset_time: string;
};

type Kind = "daily" | "weekly";

function toMinutes(t: string) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + (m || 0);
}

function dowOf(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function partsOf(at: Date, timeZone: string, withSeconds = false) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    ...(withSeconds ? { second: "2-digit" as const } : {}),
    hourCycle: "h23",
  }).formatToParts(at);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    second: withSeconds ? get("second") : 0,
  };
}

function localParts(at: Date, timeZone: string) {
  const p = partsOf(at, timeZone);
  const pad = (n: number) => String(n).padStart(2, "0");
  return { date: `${p.year}-${pad(p.month)}-${pad(p.day)}`, minutes: p.hour * 60 + p.minute };
}

function offsetMinutes(at: Date, timeZone: string) {
  const p = partsOf(at, timeZone, true);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - Math.floor(at.getTime() / 1000) * 1000) / 60_000);
}

// วันที่ + เวลา (ท้องถิ่นของ timeZone) → จุดเวลาจริง
export function zonedToUtc(date: string, time: string, timeZone: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm || 0);
  let utc = guess - offsetMinutes(new Date(guess), timeZone) * 60_000;
  utc = guess - offsetMinutes(new Date(utc), timeZone) * 60_000;
  return new Date(utc);
}

// รหัสรอบปัจจุบัน = วันที่ที่การรีเซ็ตล่าสุดเกิดขึ้น
export function periodKey(kind: Kind, cfg: ResetConfig, now: Date): string {
  const p = localParts(now, cfg.timezone);
  if (kind === "daily") {
    return p.minutes >= toMinutes(cfg.daily_reset_time) ? p.date : addDays(p.date, -1);
  }
  const d = p.minutes >= toMinutes(cfg.weekly_reset_time) ? p.date : addDays(p.date, -1);
  const back = (dowOf(d) - cfg.weekly_reset_dow + 7) % 7;
  return addDays(d, -back);
}

export function nextReset(kind: Kind, cfg: ResetConfig, now: Date): Date {
  const next = addDays(periodKey(kind, cfg, now), kind === "daily" ? 1 : 7);
  return zonedToUtc(next, kind === "daily" ? cfg.daily_reset_time : cfg.weekly_reset_time, cfg.timezone);
}