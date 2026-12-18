import Link from "next/link";
import { assertAuth } from "@/lib/auth";

export const instant = false;

type PageProps = {
  searchParams: Promise<{ discord?: string }>;
};

const messages: Record<string, string> = {
  connected: "เชื่อมต่อ Discord สำเร็จแล้ว",
  oauth_error: "เชื่อมต่อ Discord ไม่สำเร็จ กรุณาลองใหม่",
  config_error: "การตั้งค่า Discord OAuth ยังไม่ครบ",
};

export default async function DiscordSettingsPage({
  searchParams,
}: PageProps) {
  await assertAuth();

  const params = await searchParams;
  const message = params.discord ? messages[params.discord] : undefined;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col gap-6 p-6">
      <div className="space-y-2">
        <Link
          href="/today"
          className="text-sm text-muted-foreground hover:underline"
        >
          ← กลับหน้า Game Planner
        </Link>

        <h1 className="text-2xl font-semibold">Discord Integration</h1>

        <p className="text-sm text-muted-foreground">
          เชื่อมบัญชี Discord เพื่อบันทึกประวัติการเล่นเกมลง Game Planner
        </p>
      </div>

      {message && (
        <p role="status" className="rounded-md border p-3 text-sm">
          {message}
        </p>
      )}

      <section className="space-y-3 rounded-xl border p-4">
        <h2 className="font-medium">เชื่อมต่อบัญชี Discord</h2>

        <p className="text-sm text-muted-foreground">
          ระบบจะขอสิทธิ์ identify เท่านั้น เพื่ออ่าน Discord User ID และชื่อบัญชี
          โดยไม่ขออ่านข้อความหรือสิทธิ์จัดการ Server
        </p>

        <a
          href="/api/integrations/discord/connect"
          className="inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          Connect Discord
        </a>
      </section>
    </main>
  );
}