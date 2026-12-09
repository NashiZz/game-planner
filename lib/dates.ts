import { io } from "next/cache";

// วันนี้ตามเวลาไทย รูปแบบ YYYY-MM-DD
export async function todayInBangkok(): Promise<string> {
  await io();
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
}

export function formatDueDate(d: string): string {
  const [y, m, day] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day)).toLocaleDateString("th-TH", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

// บวกวันให้ string วันที่ YYYY-MM-DD
export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

// เที่ยงคืนเวลาไทยของวันที่นั้น (ใช้เก็บลง timestamptz)
export function bangkokMidnight(date: string): string {
  return `${date}T00:00:00+07:00`;
}

// แปลง timestamptz จาก DB กลับเป็นวันที่ตามเวลาไทย
export function bangkokDate(ts: string): string {
  return new Date(ts).toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
}