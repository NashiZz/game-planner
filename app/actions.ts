"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { addDays, bangkokDate, bangkokMidnight, todayInBangkok } from "@/lib/dates";
import { PALETTE, RESET_COLUMNS, STATUSES } from "@/lib/games";
import { periodKey, type ResetConfig } from "@/lib/reset";
import { assertAuth } from "@/lib/auth";
import { isEventDone, isMissed, type EventRef } from "@/lib/events";
import { deliver } from "@/lib/notify";

function refresh() {
  revalidatePath("/", "layout");
}

function text(fd: FormData, key: string) {
  return String(fd.get(key) ?? "").trim();
}

// จัดระเบียบวัน/เวลาเริ่ม-จบให้สมเหตุสมผลก่อนบันทึก
function scheduleFields(fd: FormData) {
  let starts_on = text(fd, "starts_on") || null;
  let start_time = text(fd, "start_time") || null;
  let due_on = text(fd, "due_on") || null;
  let due_time = text(fd, "due_time") || null;

  if (start_time && !starts_on) starts_on = due_on;
  if (due_time && !due_on) due_on = starts_on;
  if (!starts_on) start_time = null;
  if (!due_on) due_time = null;

  if (starts_on && due_on) {
    if (due_on < starts_on) [starts_on, due_on] = [due_on, starts_on];
    if (starts_on === due_on && start_time && due_time && due_time < start_time) {
      [start_time, due_time] = [due_time, start_time];
    }
  }
  return { starts_on, start_time, due_on, due_time };
}

/* ---------- เกม ---------- */

export async function addGame(formData: FormData) {
  await assertAuth();
  const name = text(formData, "name");
  if (!name) return;
  const { count } = await supabase
    .from("games")
    .select("id", { count: "exact", head: true });
  const color = PALETTE[(count ?? 0) % PALETTE.length];
  const { error } = await supabase.from("games").insert({ name, color });
  if (error) throw new Error(error.message);
  refresh();
}

export async function updateGameStatus(id: string, status: string) {
  await assertAuth();
  if (!STATUSES.some((s) => s.value === status)) return;
  const { error } = await supabase.from("games").update({ status }).eq("id", id);
  if (error) throw new Error(error.message);
  refresh();
}

export async function deleteGame(id: string) {
  await assertAuth();
  await supabase.storage.from("game-icons").remove([`${id}.webp`]); // ลบรูปถ้ามี (ไม่มีก็ข้าม)
  const { error } = await supabase.from("games").delete().eq("id", id);
  if (error) throw new Error(error.message);
  refresh();
  redirect("/games");
}

export async function setGameIcon(gameId: string, formData: FormData) {
  await assertAuth();
  const file = formData.get("icon");
  if (!(file instanceof File) || file.size === 0) return;
  if (file.size > 500_000) throw new Error("ไฟล์ใหญ่เกินไป");

  const path = `${gameId}.webp`;
  const { error: uploadError } = await supabase.storage
    .from("game-icons")
    .upload(path, file, { upsert: true, contentType: "image/webp" });
  if (uploadError) throw new Error(uploadError.message);

  const { data } = supabase.storage.from("game-icons").getPublicUrl(path);
  const { error } = await supabase
    .from("games")
    .update({ icon_url: `${data.publicUrl}?v=${Date.now()}` }) // ?v= กันเบราว์เซอร์จำรูปเก่า
    .eq("id", gameId);
  if (error) throw new Error(error.message);
  refresh();
}

export async function removeGameIcon(gameId: string) {
  await assertAuth();
  await supabase.storage.from("game-icons").remove([`${gameId}.webp`]);
  const { error } = await supabase.from("games").update({ icon_url: null }).eq("id", gameId);
  if (error) throw new Error(error.message);
  refresh();
}

/* ---------- task ---------- */

export async function addTask(formData: FormData) {
  await assertAuth();
  const game_id = text(formData, "game_id");
  const title = text(formData, "title");
  if (!game_id || !title) return;

  const kindRaw = text(formData, "kind");
  const kind = kindRaw === "daily" || kindRaw === "weekly" ? kindRaw : "one_time";

  const row =
    kind === "one_time"
      ? {
          game_id,
          title,
          kind,
          event_id: text(formData, "event_id") || null,
          ...scheduleFields(formData),
        }
      : { game_id, title, kind };

  const { error } = await supabase.from("tasks").insert(row);
  if (error) throw new Error(error.message);
  refresh();
}

export async function updateTask(formData: FormData) {
  await assertAuth();
  const id = text(formData, "id");
  const title = text(formData, "title");
  if (!id || !title) return;
  const { error } = await supabase
    .from("tasks")
    .update({
      title,
      notes: text(formData, "notes") || null,
      priority: formData.get("important") ? 1 : 0,
      ...scheduleFields(formData),
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
  refresh();
}

export async function toggleTask(id: string, done: boolean) {
  await assertAuth();
  const { error } = await supabase
    .from("tasks")
    .update({ done_at: done ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) throw new Error(error.message);
  refresh();
}

export async function deleteTask(id: string) {
  await assertAuth();
  const { error } = await supabase.from("tasks").delete().eq("id", id);
  if (error) throw new Error(error.message);
  refresh();
}

/* ---------- อัปเดต / อีเวนต์ ---------- */

export async function addEvent(formData: FormData) {
  await assertAuth();
  const game_id = text(formData, "game_id");
  const title = text(formData, "title");
  const start = text(formData, "start");
  const end = text(formData, "end") || start;
  if (!game_id || !title || !start) return;
  const last = end < start ? start : end;
  const { error } = await supabase.from("game_events").insert({
    game_id,
    title,
    starts_at: bangkokMidnight(start),
    ends_at: bangkokMidnight(addDays(last, 1)),
  });
  if (error) throw new Error(error.message);
  refresh();
}

export async function addPatchCycle(formData: FormData) {
  await assertAuth();
  const game_id = text(formData, "game_id");
  const first = text(formData, "first");
  const title = text(formData, "title") || "อัปเดตเวอร์ชัน";
  const interval = Math.min(Math.max(parseInt(text(formData, "interval"), 10) || 42, 1), 365);
  const count = Math.min(Math.max(parseInt(text(formData, "count"), 10) || 6, 1), 24);
  if (!game_id || !first) return;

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

export async function deleteEstimatedEvents(formData: FormData) {
  await assertAuth();
  const game_id = text(formData, "game_id");
  const { error } = await supabase
    .from("game_events")
    .delete()
    .eq("game_id", game_id)
    .like("title", "%(ประมาณการ)");
  if (error) throw new Error(error.message);
  refresh();
}

// ย้าย task ที่เลยกำหนดและยังไม่เสร็จ มาเป็นวันนี้ (ไม่รวมงานพลาดของอีเวนต์ที่จบแล้ว)
export async function moveOverdueToToday() {
  await assertAuth();
  const today = await todayInBangkok();
  const { data, error } = await supabase
    .from("tasks")
    .select("id, game_events(ends_at)")
    .is("done_at", null)
    .eq("archived", false)
    .eq("kind", "one_time")
    .lt("due_on", today);
  if (error) throw new Error(error.message);

  const ids = (data ?? [])
    .filter(
      (t) =>
        !isMissed(
          { done_at: null, game_events: t.game_events as unknown as EventRef | EventRef[] | null },
          today
        )
    )
    .map((t) => t.id as string);

  if (ids.length) {
    const { error: e } = await supabase.from("tasks").update({ due_on: today }).in("id", ids);
    if (e) throw new Error(e.message);
  }
  refresh();
}

export async function deleteEvent(formData: FormData) {
  await assertAuth();
  const id = text(formData, "event_id");
  if (!id) return;
  const today = await todayInBangkok();

  // อีเวนต์ที่จบแล้ว: งานที่ยังไม่เสร็จคือ "พลาด" เก็บเข้าคลังก่อนลบ
  // (ถ้าลบอีเวนต์ที่ยังไม่จบ งานที่ผูกไว้จะยังอยู่เป็น task ทั่วไป)
  const { data: ev } = await supabase.from("game_events").select("ends_at").eq("id", id).maybeSingle();
  if (ev && bangkokDate(ev.ends_at) <= today) {
    await supabase.from("tasks").update({ archived: true }).eq("event_id", id).is("done_at", null);
  }

  const { error } = await supabase.from("game_events").delete().eq("id", id);
  if (error) throw new Error(error.message);
  refresh();
}

/* ---------- ไอคอนจาก App Store ---------- */

export async function searchAppIcons(query: string, country: string) {
  await assertAuth();
  const term = query.trim();
  if (!term) return [];
  const cc = /^[a-z]{2}$/i.test(country) ? country.toLowerCase() : "us";
  const res = await fetch(
    `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=software&country=${cc}&limit=8`,
    { cache: "no-store" }
  );
  if (!res.ok) return [];
  const json = (await res.json()) as {
    results?: { trackId: number; trackName: string; sellerName?: string; artworkUrl512?: string }[];
  };
  return (json.results ?? [])
    .filter((r) => r.artworkUrl512)
    .map((r) => ({
      id: r.trackId,
      name: r.trackName,
      seller: r.sellerName ?? "",
      artwork: r.artworkUrl512 as string,
    }));
}

export async function setGameIconFromUrl(gameId: string, artworkUrl: string) {
  await assertAuth();
  // รับเฉพาะรูปจาก CDN ของ Apple กันการสั่งให้เซิร์ฟเวอร์ดึงลิงก์อื่น
  let url: URL;
  try {
    url = new URL(artworkUrl);
  } catch {
    throw new Error("ลิงก์ไม่ถูกต้อง");
  }
  if (url.protocol !== "https:" || !url.hostname.endsWith(".mzstatic.com")) {
    throw new Error("รองรับเฉพาะรูปจาก App Store");
  }

  // ขอรูปขนาด 256px (เล็กลง โหลดเร็ว) ถ้าไม่ได้ให้ใช้ขนาดเดิม
  const small = artworkUrl.replace(/\/\d+x\d+(bb|cc)\.(jpg|png|webp)$/, "/256x256$1.$2");
  let res = await fetch(small);
  if (!res.ok) res = await fetch(artworkUrl);
  if (!res.ok) throw new Error("ดาวน์โหลดรูปไม่สำเร็จ");

  const bytes = await res.arrayBuffer();
  if (bytes.byteLength > 1_000_000) throw new Error("ไฟล์ใหญ่เกินไป");

  const path = `${gameId}.webp`; // ชื่อไฟล์เดียวกับที่อัปโหลดเอง (ประเภทจริงดูจาก contentType)
  const { error: uploadError } = await supabase.storage
    .from("game-icons")
    .upload(path, bytes, {
      upsert: true,
      contentType: res.headers.get("content-type") ?? "image/jpeg",
    });
  if (uploadError) throw new Error(uploadError.message);

  const { data } = supabase.storage.from("game-icons").getPublicUrl(path);
  const { error } = await supabase
    .from("games")
    .update({ icon_url: `${data.publicUrl}?v=${Date.now()}` })
    .eq("id", gameId);
  if (error) throw new Error(error.message);
  refresh();
}

/* ---------- daily / weekly ---------- */

function one<T>(v: T | T[] | null): T | null {
  return (Array.isArray(v) ? v[0] : v) ?? null;
}

export async function toggleRecurring(taskId: string, done: boolean) {
  await assertAuth();
  const { data, error } = await supabase
    .from("tasks")
    .select(`id, kind, games(${RESET_COLUMNS})`)
    .eq("id", taskId)
    .single();
  if (error || !data) throw new Error(error?.message ?? "ไม่พบ task");

  const cfg = one(data.games as unknown as ResetConfig | ResetConfig[] | null);
  if (!cfg || (data.kind !== "daily" && data.kind !== "weekly")) return;
  const key = periodKey(data.kind, cfg, new Date());

  if (done) {
    const { error: e } = await supabase
      .from("task_completions")
      .upsert({ task_id: taskId, period_key: key }, { onConflict: "task_id,period_key", ignoreDuplicates: true });
    if (e) throw new Error(e.message);
  } else {
    const { error: e } = await supabase
      .from("task_completions")
      .delete()
      .eq("task_id", taskId)
      .eq("period_key", key);
    if (e) throw new Error(e.message);
  }
  refresh();
}

// ติ๊ก daily ของเกมนั้นเสร็จทั้งหมดในรอบนี้
export async function completeAllDaily(formData: FormData) {
  await assertAuth();
  const game_id = text(formData, "game_id");
  if (!game_id) return;

  const { data: game, error: gErr } = await supabase
    .from("games")
    .select(RESET_COLUMNS)
    .eq("id", game_id)
    .single();
  if (gErr || !game) throw new Error(gErr?.message ?? "ไม่พบเกม");

  const { data: tasks, error: tErr } = await supabase
    .from("tasks")
    .select("id")
    .eq("game_id", game_id)
    .eq("kind", "daily")
    .eq("archived", false);
  if (tErr) throw new Error(tErr.message);

  const key = periodKey("daily", game as unknown as ResetConfig, new Date());
  const rows = (tasks ?? []).map((t) => ({ task_id: t.id as string, period_key: key }));
  if (rows.length) {
    const { error } = await supabase
      .from("task_completions")
      .upsert(rows, { onConflict: "task_id,period_key", ignoreDuplicates: true });
    if (error) throw new Error(error.message);
  }
  refresh();
}

export async function renameTask(id: string, title: string) {
  await assertAuth();
  const t = title.trim();
  if (!id || !t) return;
  const { error } = await supabase.from("tasks").update({ title: t }).eq("id", id);
  if (error) throw new Error(error.message);
  refresh();
}

export async function updateGameReset(formData: FormData) {
  await assertAuth();
  const id = text(formData, "game_id");
  const daily = text(formData, "daily_reset_time");
  const weekly = text(formData, "weekly_reset_time");
  const dow = Number(text(formData, "weekly_reset_dow"));
  const okTime = (t: string) => /^\d{2}:\d{2}$/.test(t);
  if (!id || !okTime(daily) || !okTime(weekly) || !Number.isInteger(dow) || dow < 0 || dow > 6) return;

  const { error } = await supabase
    .from("games")
    .update({ daily_reset_time: daily, weekly_reset_dow: dow, weekly_reset_time: weekly })
    .eq("id", id);
  if (error) throw new Error(error.message);
  refresh();
}

/* ---------- อีเวนต์ และความสะดวก ---------- */

export async function listUpcomingEvents(gameId: string) {
  await assertAuth();
  const today = await todayInBangkok();
  const { data, error } = await supabase
    .from("game_events")
    .select("id, title, starts_at, ends_at, tasks(done_at, archived)")
    .eq("game_id", gameId)
    .gt("ends_at", bangkokMidnight(today))
    .order("starts_at")
    .limit(30);
  if (error) throw new Error(error.message);
  return (data ?? []).map((e) => ({
    id: e.id as string,
    title: e.title as string,
    first: bangkokDate(e.starts_at),
    last: addDays(bangkokDate(e.ends_at), -1), // ends_at เก็บแบบ exclusive
    done: isEventDone(e.tasks as unknown as { done_at: string | null; archived: boolean }[] | null),
  }));
}

// เพิ่ม task ใต้อีเวนต์ (กำหนดส่ง = วันสุดท้ายของอีเวนต์)
// export async function addEventTask(formData: FormData) {
//   await assertAuth();
//   const event_id = text(formData, "event_id");
//   const title = text(formData, "title");
//   if (!event_id || !title) return;

//   const { data: ev, error: evErr } = await supabase
//     .from("game_events")
//     .select("game_id, starts_at, ends_at")
//     .eq("id", event_id)
//     .single();
//   if (evErr || !ev) throw new Error("ไม่พบอีเวนต์");

//   const first = bangkokDate(ev.starts_at);
//   const last = addDays(bangkokDate(ev.ends_at), -1);
//   const { error } = await supabase.from("tasks").insert({
//     game_id: ev.game_id,
//     title,
//     kind: "one_time",
//     event_id,
//     starts_on: first === last ? null : first,
//     due_on: last,
//   });
//   if (error) throw new Error(error.message);
//   refresh();
// }

// เลื่อน task 1 วัน (ถ้าเลยกำหนดหรือครบกำหนดวันนี้ จะเลื่อนเป็นพรุ่งนี้)
export async function snoozeTask(id: string) {
  await assertAuth();
  const today = await todayInBangkok();
  const { data: t, error: e1 } = await supabase
    .from("tasks")
    .select("starts_on, due_on")
    .eq("id", id)
    .single();
  if (e1 || !t || !t.due_on) return;

  const base = t.due_on > today ? t.due_on : today;
  const due_on = addDays(base, 1);
  const starts_on = t.starts_on && t.starts_on > due_on ? due_on : t.starts_on;
  const { error } = await supabase.from("tasks").update({ due_on, starts_on }).eq("id", id);
  if (error) throw new Error(error.message);
  refresh();
}

// ล้างอีเวนต์ที่จบนานกว่า 60 วันของเกมนั้น (งานที่ไม่ทันเก็บเข้าคลัง งานที่เสร็จแล้วยังอยู่)
export async function purgeOldEvents(formData: FormData) {
  await assertAuth();
  const game_id = text(formData, "game_id");
  if (!game_id) return;
  const today = await todayInBangkok();

  const { data, error } = await supabase
    .from("game_events")
    .select("id")
    .eq("game_id", game_id)
    .lt("ends_at", bangkokMidnight(addDays(today, -60)));
  if (error) throw new Error(error.message);

  const ids = (data ?? []).map((e) => e.id as string);
  if (!ids.length) return;

  await supabase.from("tasks").update({ archived: true }).in("event_id", ids).is("done_at", null);
  const { error: e } = await supabase.from("game_events").delete().in("id", ids);
  if (e) throw new Error(e.message);
  refresh();
}

/* ---------- แจ้งเตือน ---------- */

export async function savePushSubscription(sub: { endpoint: string; p256dh: string; auth: string }) {
  await assertAuth();
  if (!sub?.endpoint || !sub.p256dh || !sub.auth) return;
  const { error } = await supabase
    .from("push_subscriptions")
    .upsert({ endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth }, { onConflict: "endpoint" });
  if (error) throw new Error(error.message);
}

export async function removePushSubscription(endpoint: string) {
  await assertAuth();
  const { error } = await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  if (error) throw new Error(error.message);
}

export async function sendTestNotification() {
  await assertAuth();
  const result = await deliver({
    kind: "test",
    title: "ทดสอบการแจ้งเตือน",
    body: "ถ้าเห็นข้อความนี้ แปลว่าช่องทางนี้ใช้งานได้",
    url: "/notifications",
  });
  refresh();
  return result;
}

export async function clearNotifications() {
  await assertAuth();
  const { error } = await supabase.from("notifications").delete().not("id", "is", null);
  if (error) throw new Error(error.message);
  refresh();
}