"use server";

import { revalidatePath } from "next/cache";
import { supabase } from "@/lib/supabase";
import { addDays, bangkokMidnight } from "@/lib/dates";

function refresh() {
  revalidatePath("/", "layout"); // รีเฟรชทุกหน้า เพราะ task โผล่ทั้งหน้าเกมและ Today
}

export async function addTask(formData: FormData) {
  const game_id = String(formData.get("game_id"));
  const title = String(formData.get("title") ?? "").trim();
  const due_on = String(formData.get("due_on") ?? "");
  if (!title) return;
  const { error } = await supabase
    .from("tasks")
    .insert({ game_id, title, kind: "one_time", due_on: due_on || null });
  if (error) throw new Error(error.message);
  refresh();
}

export async function toggleTask(formData: FormData) {
  const id = String(formData.get("task_id"));
  const isDone = formData.get("is_done") === "true";
  const { error } = await supabase
    .from("tasks")
    .update({ done_at: isDone ? null : new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(error.message);
  refresh();
}

export async function deleteTask(formData: FormData) {
  const id = String(formData.get("task_id"));
  const { error } = await supabase.from("tasks").delete().eq("id", id);
  if (error) throw new Error(error.message);
  refresh();
}

export async function addEvent(formData: FormData) {
  const game_id = String(formData.get("game_id"));
  const title = String(formData.get("title") ?? "").trim();
  const start = String(formData.get("start") ?? "");
  const end = String(formData.get("end") ?? "") || start;
  if (!title || !start) return;
  const last = end < start ? start : end;
  const { error } = await supabase.from("game_events").insert({
    game_id,
    title,
    starts_at: bangkokMidnight(start),
    ends_at: bangkokMidnight(addDays(last, 1)), // วันสุดท้ายนับรวมทั้งวัน
  });
  if (error) throw new Error(error.message);
  refresh();
}

export async function addPatchCycle(formData: FormData) {
  const game_id = String(formData.get("game_id"));
  const first = String(formData.get("first") ?? "");
  const title = String(formData.get("title") ?? "").trim() || "อัปเดตเวอร์ชัน";
  const interval = Math.min(Math.max(parseInt(String(formData.get("interval")), 10) || 42, 1), 365);
  const count = Math.min(Math.max(parseInt(String(formData.get("count")), 10) || 6, 1), 24);
  if (!first) return;

  const rows = Array.from({ length: count }, (_, i) => {
    const day = addDays(first, i * interval);
    return {
      game_id,
      title: i === 0 ? title : `${title} (ประมาณการ)`,
      starts_at: bangkokMidnight(day),
      ends_at: bangkokMidnight(addDays(day, 1)),
    };
  });
  const { error } = await supabase.from("game_events").insert(rows);
  if (error) throw new Error(error.message);
  refresh();
}

export async function deleteEvent(formData: FormData) {
  const id = String(formData.get("event_id"));
  const { error } = await supabase.from("game_events").delete().eq("id", id);
  if (error) throw new Error(error.message);
  refresh();
}

export async function deleteEstimatedEvents(formData: FormData) {
  const game_id = String(formData.get("game_id"));
  const { error } = await supabase
    .from("game_events")
    .delete()
    .eq("game_id", game_id)
    .like("title", "%(ประมาณการ)");
  if (error) throw new Error(error.message);
  refresh();
}