const DAY = 86_400_000;

function parse(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

export function addDays(date: string, n: number): string {
  return new Date(parse(date) + n * DAY).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((parse(to) - parse(from)) / DAY);
}

export function formatShort(date: string): string {
  return new Date(parse(date)).toLocaleDateString("th-TH", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}
export const formatDueDate = formatShort;

export function formatLong(date: string): string {
  return new Date(parse(date)).toLocaleDateString("th-TH", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}

// "วันนี้" / "พรุ่งนี้" / "เลยมา 2 วัน" / "อีก 3 วัน" / "12 ธ.ค."
export function relativeLabel(date: string, today: string): string {
  const n = daysBetween(today, date);
  if (n === 0) return "วันนี้";
  if (n === 1) return "พรุ่งนี้";
  if (n === -1) return "เมื่อวาน";
  if (n < 0) return `เลยมา ${-n} วัน`;
  if (n <= 7) return `อีก ${n} วัน`;
  return formatShort(date);
}

// ป้ายวันสำหรับ task (ไม่ใช้คำว่า "เลยมา" เพราะมีคำว่า เริ่ม/กำหนด นำหน้าอยู่แล้ว)
export function dayLabel(date: string, today: string): string {
  const n = daysBetween(today, date);
  if (n === 0) return "วันนี้";
  if (n === 1) return "พรุ่งนี้";
  if (n === -1) return "เมื่อวาน";
  if (n > 1 && n <= 6) return `อีก ${n} วัน`;
  return formatShort(date);
}

// Postgres ส่ง time มาเป็น "14:00:00" ตัดเหลือ "14:00"
export function hm(time: string | null | undefined): string {
  return time ? time.slice(0, 5) : "";
}

export type Schedule = {
  starts_on: string | null;
  start_time: string | null;
  due_on: string | null;
  due_time: string | null;
};

export function scheduleLabel(s: Schedule, today: string, opts?: { day?: string }): string {
  const day = opts?.day;
  const sd = s.starts_on;
  const dd = s.due_on;
  const st = hm(s.start_time);
  const dt = hm(s.due_time);

  // โหมดปฏิทิน: ดูของ "วันที่เลือก" จึงใช้วันที่จริง ไม่ใช้เมื่อวาน/พรุ่งนี้ (ซึ่งนับจากวันนี้)
  if (day) {
    const abs = (d: string, t: string) => (t ? `${formatShort(d)} ${t}` : formatShort(d));
    if (sd && dd) {
      if (sd === dd) return [st, dt].filter(Boolean).join("–");
      return `${abs(sd, st)} → ${abs(dd, dt)}`;
    }
    if (dd) return dd === day ? (dt ? `กำหนด ${dt}` : "ครบกำหนด") : `กำหนด ${abs(dd, dt)}`;
    if (sd) return sd === day ? (st ? `เริ่ม ${st}` : "เริ่ม") : `เริ่ม ${abs(sd, st)}`;
    return "";
  }

  const withTime = (d: string, t: string) =>
    t ? `${dayLabel(d, today)} ${t}` : dayLabel(d, today);

  if (sd && dd) {
    if (sd === dd) {
      const range = [st, dt].filter(Boolean).join("–");
      return range ? `${dayLabel(sd, today)} ${range}` : dayLabel(sd, today);
    }
    return `${withTime(sd, st)} → ${withTime(dd, dt)}`;
  }
  if (dd) return `กำหนด ${withTime(dd, dt)}`;
  if (sd) return `เริ่ม ${withTime(sd, st)}`;
  return "";
}

// วันแรก/วันสุดท้ายที่ task ครอบคลุม (null = ไม่มีวันที่เลย)
export function spanOf(s: Pick<Schedule, "starts_on" | "due_on">) {
  const start = s.starts_on ?? s.due_on;
  const end = s.due_on ?? s.starts_on;
  if (!start || !end) return null;
  return end < start ? { start: end, end: start } : { start, end };
}

// เรียง: ดาวสำคัญก่อน แล้วตามวันเริ่ม แล้วตามเวลา
export function compareTasks(
  a: Schedule & { priority: number },
  b: Schedule & { priority: number }
): number {
  if (a.priority !== b.priority) return b.priority - a.priority;
  const sa = spanOf(a)?.start ?? "9999-99-99";
  const sb = spanOf(b)?.start ?? "9999-99-99";
  if (sa !== sb) return sa.localeCompare(sb);
  return (a.start_time ?? a.due_time ?? "99").localeCompare(b.start_time ?? b.due_time ?? "99");
}

/* ---------- ปฏิทิน ---------- */

export function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("th-TH", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function shiftMonth(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}

// รายการวันที่ในตารางเดือน (เริ่มวันอาทิตย์) รวมวันของเดือนก่อน/หลังที่เติมช่อง
export function monthGrid(month: string): string[] {
  const [y, m] = month.split("-").map(Number);
  const first = Date.UTC(y, m - 1, 1);
  const lead = new Date(first).getUTCDay();
  const total = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells = Math.ceil((lead + total) / 7) * 7;
  const startDate = new Date(first - lead * DAY).toISOString().slice(0, 10);
  return Array.from({ length: cells }, (_, i) => addDays(startDate, i));
}

export function dateRange(start: string, end: string, cap = 62): string[] {
  const n = Math.min(daysBetween(start, end), cap);
  return Array.from({ length: n + 1 }, (_, i) => addDays(start, i));
}

export function bangkokMidnight(date: string): string {
  return `${date}T00:00:00+07:00`;
}

export function bangkokDate(ts: string): string {
  return new Date(ts).toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
}