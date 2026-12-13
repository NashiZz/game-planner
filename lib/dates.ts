import { io } from "next/cache";

export * from "./date-utils";

// วันนี้ตามเวลาไทย YYYY-MM-DD (ใช้ได้เฉพาะฝั่งเซิร์ฟเวอร์)
export async function todayInBangkok(): Promise<string> {
  await io();
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
}

// เวลาปัจจุบัน (ใช้ฝั่งเซิร์ฟเวอร์หลัง io() เหมือน todayInBangkok)
export async function nowInstant(): Promise<Date> {
  await io();
  return new Date();
}