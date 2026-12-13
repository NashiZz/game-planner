export const PALETTE = [
  "#6366f1", "#ec4899", "#f59e0b", "#10b981",
  "#06b6d4", "#ef4444", "#8b5cf6", "#84cc16",
];

// ถ้าเกมไม่มีสี ให้สุ่มจาก id (ได้สีเดิมทุกครั้ง)
export function colorFor(gameId: string, color: string | null): string {
  if (color) return color;
  let h = 0;
  for (const c of gameId) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

export const STATUSES = [
  { value: "playing", label: "กำลังเล่น" },
  { value: "backlog", label: "รอเล่น" },
  { value: "paused", label: "พักไว้" },
  { value: "completed", label: "เล่นจบแล้ว" },
  { value: "dropped", label: "เลิกเล่น" },
] as const;

export const TASK_COLUMNS =
  "id, title, notes, priority, kind, starts_on, start_time, due_on, due_time, done_at, event_id, game_events(title, ends_at)";

export const RESET_COLUMNS = "timezone, daily_reset_time, weekly_reset_dow, weekly_reset_time";

export const WEEKDAY_NAMES = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];