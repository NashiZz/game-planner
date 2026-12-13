import "server-only";
import { supabase } from "@/lib/supabase";
import { bangkokMidnight } from "@/lib/date-utils";

// task ที่ยังไม่เสร็จของอีเวนต์ที่จบแล้ว → archived (ไม่ลบ ยังเห็นในประวัติของอีเวนต์)
export async function archiveMissedEventTasks(today: string) {
  try {
    const { data: ended } = await supabase
      .from("game_events")
      .select("id")
      .lte("ends_at", bangkokMidnight(today));
    const ids = (ended ?? []).map((e) => e.id as string);
    if (!ids.length) return;
    await supabase
      .from("tasks")
      .update({ archived: true })
      .in("event_id", ids)
      .is("done_at", null)
      .eq("archived", false);
  } catch {
    /* ไม่ให้การเก็บกวาดทำให้หน้าล้ม */
  }
}