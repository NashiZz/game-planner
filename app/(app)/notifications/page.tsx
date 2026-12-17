import { Suspense } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { addDays, bangkokDate, formatLong, todayInBangkok } from "@/lib/dates";
import { colorFor } from "@/lib/games";
import { clearNotifications } from "@/app/actions";
import { PushSettings } from "@/components/push-settings";
import { GameIcon } from "@/components/game-icon";
import { BellIcon, ClockIcon, RepeatIcon, SparklesIcon, SunIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { TodaySkeleton } from "@/components/skeleton";

type GameRef = { id: string; name: string; color: string | null; icon_url: string | null };
type Row = {
  id: string;
  kind: string;
  title: string;
  body: string;
  url: string | null;
  sent_discord: boolean;
  push_count: number;
  created_at: string;
  games: GameRef | GameRef[] | null;
};

const KINDS = [
  { v: "all", label: "ทั้งหมด" },
  { v: "reset", label: "รีเซ็ต" },
  { v: "event", label: "อีเวนต์" },
  { v: "task", label: "งาน" },
  { v: "digest", label: "สรุป" },
];

const KIND_ICON: Record<string, ReactNode> = {
  reset: <RepeatIcon className="size-4" />,
  event: <SparklesIcon className="size-4" />,
  task: <ClockIcon className="size-4" />,
  digest: <SunIcon className="size-4" />,
  test: <BellIcon className="size-4" />,
};

function first(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

function timeOf(ts: string) {
  return new Date(ts).toLocaleTimeString("th-TH", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Bangkok",
  });
}

async function History({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const kindParam = first(sp.kind);
  const kind = KINDS.some((k) => k.v === kindParam) ? (kindParam as string) : "all";
  const limit = Math.min(Math.max(Number(first(sp.limit)) || 30, 30), 300);
  const today = await todayInBangkok();

  let q = supabase
    .from("notifications")
    .select("id, kind, title, body, url, sent_discord, push_count, created_at, games(id, name, color, icon_url)")
    .order("created_at", { ascending: false })
    .limit(limit + 1);
  if (kind !== "all") q = q.eq("kind", kind);
  const { data, error } = await q;
  if (error) throw new Error(error.message);

  const all = (data ?? []) as unknown as Row[];
  const more = all.length > limit;
  const rows = all.slice(0, limit);

  const groups: { label: string; items: Row[] }[] = [];
  for (const r of rows) {
    const day = bangkokDate(r.created_at);
    const label = day === today ? "วันนี้" : day === addDays(today, -1) ? "เมื่อวาน" : formatLong(day);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(r);
    else groups.push({ label, items: [r] });
  }

  return (
    <div className="space-y-8">
      <PushSettings discordConfigured={Boolean(process.env.DISCORD_WEBHOOK_URL)} />

      <section className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {KINDS.map((k) => (
            <Link
              key={k.v}
              href={`/notifications?kind=${k.v}`}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-xs transition-colors",
                k.v === kind
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              {k.label}
            </Link>
          ))}
        </div>

        {groups.length === 0 ? (
          <p className="px-2 py-6 text-sm text-muted-foreground">
            ยังไม่มีประวัติแจ้งเตือน ลองกด “ส่งทดสอบ” ด้านบน หรือรอให้ระบบเช็คตามเวลา
          </p>
        ) : (
          groups.map((g) => (
            <div key={g.label} className="space-y-1">
              <h2 className="px-2 pt-2 text-xs font-medium text-muted-foreground">{g.label}</h2>
              <ul>
                {g.items.map((r) => {
                  const game = Array.isArray(r.games) ? r.games[0] : r.games;
                  const inner = (
                    <div className="flex items-start gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-accent/50">
                      <span className="mt-0.5 shrink-0 text-muted-foreground">
                        {game ? (
                          <GameIcon
                            name={game.name}
                            color={colorFor(game.id, game.color)}
                            src={game.icon_url}
                            size={24}
                            className="rounded-md"
                          />
                        ) : (
                          (KIND_ICON[r.kind] ?? <BellIcon className="size-4" />)
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium">{r.title}</p>
                        <p className="mt-0.5 whitespace-pre-line text-xs text-muted-foreground">{r.body}</p>
                        <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                          <span>{timeOf(r.created_at)}</span>
                          {r.sent_discord && <span className="rounded-full bg-muted px-2 py-0.5">Discord</span>}
                          {r.push_count > 0 && (
                            <span className="rounded-full bg-muted px-2 py-0.5">มือถือ ×{r.push_count}</span>
                          )}
                          {!r.sent_discord && r.push_count === 0 && <span>ยังไม่ได้ส่งออกช่องทางใด</span>}
                        </p>
                      </div>
                    </div>
                  );
                  return <li key={r.id}>{r.url ? <Link href={r.url}>{inner}</Link> : inner}</li>;
                })}
              </ul>
            </div>
          ))
        )}

        {more && (
          <Link
            href={`/notifications?kind=${kind}&limit=${limit + 30}`}
            className="block rounded-lg px-2 py-2 text-center text-xs text-muted-foreground hover:bg-accent/50 hover:text-foreground"
          >
            โหลดเพิ่ม
          </Link>
        )}
      </section>

      {rows.length > 0 && (
        <details className="group">
          <summary className="cursor-pointer list-none px-2 py-2 text-xs text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
            จัดการประวัติ
          </summary>
          <form action={clearNotifications} className="px-2">
            <Button type="submit" variant="outline" size="sm">
              ล้างประวัติทั้งหมด
            </Button>
          </form>
        </details>
      )}
    </div>
  );
}

export default function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
        <BellIcon className="size-5 text-primary" />
        แจ้งเตือน
      </h1>
      <Suspense fallback={<TodaySkeleton />}>
        <History searchParams={searchParams} />
      </Suspense>
    </div>
  );
}