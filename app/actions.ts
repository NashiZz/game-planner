"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { addDays, bangkokMidnight, todayInBangkok } from "@/lib/dates";
import { PALETTE, STATUSES } from "@/lib/games";
import { assertAuth } from "@/lib/auth";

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
  const { error } = await supabase
    .from("tasks")
    .insert({ game_id, title, kind: "one_time", ...scheduleFields(formData) });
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

// ย้าย task ที่เลยกำหนดและยังไม่เสร็จ มาเป็นวันนี้
export async function moveOverdueToToday() {
  await assertAuth();
  const today = await todayInBangkok();
  const { error } = await supabase
    .from("tasks")
    .update({ due_on: today })
    .is("done_at", null)
    .eq("archived", false)
    .lt("due_on", today);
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

export async function deleteEvent(formData: FormData) {
  await assertAuth();
  const id = text(formData, "event_id");
  const { error } = await supabase.from("game_events").delete().eq("id", id);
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