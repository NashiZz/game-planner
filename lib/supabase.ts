import "server-only"; // กันไม่ให้ไฟล์นี้ถูก import ไปฝั่งเบราว์เซอร์โดยไม่ตั้งใจ
import { createClient } from "@supabase/supabase-js";

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY!,
  { auth: { persistSession: false } }
);