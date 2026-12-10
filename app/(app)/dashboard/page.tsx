import { Suspense } from "react";
import type { ReactNode } from "react";
import { supabase } from "@/lib/supabase";
import {
  todayInBangkok,
  addDays,
  bangkokDate,
  bangkokMidnight,
  daysBetween,
  relativeLabel,
  spanOf,
} from "@/lib/dates";
import { colorFor } from "@/lib/games";
import { logout } from "@/app/login/actions";
import { GameIcon } from "@/components/game-icon";
import { AlertIcon, ChartIcon, ClockIcon, SparklesIcon, CheckIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type GameRef = { id: string; name: string; color: string | null; icon_url: string | null };
type MaybeGame = GameRef | GameRef[] | null;
type DoneRow = { id: string; done_at: string; game_id: string };
type OpenRow = {
  id: string;
  title: string;
  created_at: string;
  starts_on: string | null;
  due_on: string | null;
  game_id: string;
  games: MaybeGame;
};
type EventRow = { id: string; title: string; starts_at: string; games: MaybeGame };

function chip(g: GameRef | null | undefined) {
  return g ? { id: g.id, name: g.name, color: colorFor(g.id, g.color), icon_url: g.icon_url } : null;
}
function one(g: MaybeGame): GameRef | null {
  return (Array.isArray(g) ? g[0] : g) ?? null;
}

function Stat({
  label,
  value,
  hint,
  danger,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  danger?: boolean;
}) {
  return (
    <div className="rounded-2xl border p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight">{value}</p>
      {hint && (
        <p className={cn("mt-0.5 text-xs", danger ? "text-destructive" : "text-muted-foreground")}>
          {hint}
        </p>
      )}
    </div>
  );
}

function Heading({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <h2 className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
      {icon}
      {children}
    </h2>
  );
}

async function DashboardContent() {
  const today = await todayInBangkok();
  const sinceIso = new Date(bangkokMidnight(addDays(today, -119))).toISOString();
  const todayIso = new Date(bangkokMidnight(today)).toISOString();
  const eventsEndIso = new Date(bangkokMidnight(addDays(today, 31))).toISOString();

  const [doneRes, openRes, gamesRes, eventsRes] = await Promise.all([
    supabase
      .from("tasks")
      .select("id, done_at, game_id")
      .not("done_at", "is", null)
      .gte("done_at", sinceIso),
    supabase
      .from("tasks")
      .select("id, title, created_at, starts_on, due_on, game_id, games(id, name, color, icon_url)")
      .is("done_at", null)
      .eq("archived", false),
    supabase
      .from("games")
      .select("id, name, color, icon_url")
      .in("status", ["playing", "backlog", "paused"])
      .order("created_at"),
    supabase
      .from("game_events")
      .select("id, title, starts_at, games(id, name, color, icon_url)")
      .gte("starts_at", todayIso)
      .lt("starts_at", eventsEndIso)
      .order("starts_at")
      .limit(6),
  ]);
  for (const r of [doneRes, openRes, gamesRes, eventsRes]) {
    if (r.error) throw new Error(r.error.message);
  }

  const done = (doneRes.data ?? []) as unknown as DoneRow[];
  const open = (openRes.data ?? []) as unknown as OpenRow[];
  const games = (gamesRes.data ?? []) as GameRef[];
  const events = (eventsRes.data ?? []) as unknown as EventRow[];

  // จำนวน task ที่เสร็จในแต่ละวัน (ตามเวลาไทย)
  const doneByDay = new Map<string, number>();
  for (const t of done) {
    const d = bangkokDate(t.done_at);
    doneByDay.set(d, (doneByDay.get(d) ?? 0) + 1);
  }
  const sum = (from: number, to: number) => {
    let n = 0;
    for (let i = from; i <= to; i++) n += doneByDay.get(addDays(today, i)) ?? 0;
    return n;
  };
  const last7 = sum(-6, 0);
  const prev7 = sum(-13, -7);
  const last30 = sum(-29, 0);
  const delta = last7 - prev7;

  // streak = จำนวนวันติดต่อกันที่มี task เสร็จอย่างน้อย 1 งาน (ถ้าวันนี้ยังไม่มี เริ่มนับจากเมื่อวาน)
  let streak = 0;
  let cursor = doneByDay.has(today) ? today : addDays(today, -1);
  while (doneByDay.has(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }

  const overdue = open.filter((t) => {
    const s = spanOf(t);
    return !!s && s.end < today;
  }).length;

  // กราฟ 14 วัน
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));
  const max = Math.max(1, ...days.map((d) => doneByDay.get(d) ?? 0));

  // สรุปรายเกม
  const perGame = new Map(
    games.map((g) => [g.id, { game: chip(g)!, done30: 0, open: 0 }])
  );
  const from30 = addDays(today, -29);
  for (const t of done) {
    if (bangkokDate(t.done_at) >= from30) {
      const s = perGame.get(t.game_id);
      if (s) s.done30++;
    }
  }
  for (const t of open) {
    const s = perGame.get(t.game_id);
    if (s) s.open++;
  }
  const rows = [...perGame.values()].sort((a, b) => b.done30 - a.done30 || b.open - a.open);

  const oldest = [...open].sort((a, b) => a.created_at.localeCompare(b.created_at)).slice(0, 5);

  return (
    <div className="space-y-8">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <ChartIcon className="size-5 text-muted-foreground" />
          สถิติ
        </h1>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat
          label="เสร็จ 7 วันล่าสุด"
          value={last7}
          hint={
            delta === 0
              ? "เท่ากับสัปดาห์ก่อน"
              : `${delta > 0 ? "+" : ""}${delta} จากสัปดาห์ก่อน`
          }
        />
        <Stat label="ทำต่อเนื่อง (วัน)" value={streak} hint={streak ? "มี task เสร็จทุกวัน" : "เริ่มใหม่ได้วันนี้"} />
        <Stat
          label="ค้างอยู่"
          value={open.length}
          hint={overdue ? `เลยกำหนด ${overdue}` : "ไม่มีงานเลยกำหนด"}
          danger={overdue > 0}
        />
        <Stat label="เสร็จ 30 วันล่าสุด" value={last30} />
      </div>

      <section className="space-y-3">
        <Heading icon={<CheckIcon className="size-4" />}>งานที่เสร็จ 14 วันล่าสุด</Heading>
        <div className="flex h-28 items-end gap-1.5">
          {days.map((d) => {
            const n = doneByDay.get(d) ?? 0;
            const h = n ? Math.max(Math.round((n / max) * 72), 6) : 2;
            return (
              <div key={d} className="flex flex-1 flex-col items-center justify-end gap-1">
                <span className="h-3 text-[10px] leading-3 text-muted-foreground">{n || ""}</span>
                <div
                  className={cn("w-full rounded-t", d === today ? "bg-foreground" : "bg-foreground/30")}
                  style={{ height: h }}
                />
                <span className="text-[10px] text-muted-foreground">{Number(d.slice(8))}</span>
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <Heading icon={<ChartIcon className="size-4" />}>รายเกม (เสร็จ 30 วัน / ค้างอยู่)</Heading>
        {rows.length ? (
          <ul className="space-y-3">
            {rows.map((r) => {
              const total = r.done30 + r.open;
              const pct = total ? Math.round((r.done30 / total) * 100) : 0;
              return (
                <li key={r.game.id} className="space-y-1.5">
                  <div className="flex items-center gap-2.5">
                    <GameIcon
                      name={r.game.name}
                      color={r.game.color}
                      src={r.game.icon_url}
                      size={22}
                      className="rounded"
                    />
                    <span className="min-w-0 flex-1 truncate text-sm">{r.game.name}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      เสร็จ {r.done30} · ค้าง {r.open}
                    </span>
                  </div>
                  <div className="h-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${pct}%`, backgroundColor: r.game.color }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">ยังไม่มีเกม</p>
        )}
      </section>

      <section className="space-y-2">
        <Heading icon={<AlertIcon className="size-4" />}>ดองนานสุด</Heading>
        {oldest.length ? (
          <ul>
            {oldest.map((t) => {
              const g = chip(one(t.games));
              const age = daysBetween(bangkokDate(t.created_at), today);
              return (
                <li key={t.id} className="flex items-center gap-3 px-1 py-2 text-sm">
                  {g && (
                    <GameIcon name={g.name} color={g.color} src={g.icon_url} size={18} className="rounded-sm" />
                  )}
                  <span className="min-w-0 flex-1 truncate">{t.title}</span>
                  <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                    <ClockIcon className="size-3" />
                    {age} วัน
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">ไม่มีงานค้าง</p>
        )}
      </section>

      <section className="space-y-2">
        <Heading icon={<SparklesIcon className="size-4" />}>อัปเดตและอีเวนต์ใน 30 วัน</Heading>
        {events.length ? (
          <ul>
            {events.map((e) => {
              const g = chip(one(e.games));
              return (
                <li key={e.id} className="flex items-center gap-3 px-1 py-2 text-sm">
                  {g && (
                    <GameIcon name={g.name} color={g.color} src={g.icon_url} size={18} className="rounded-sm" />
                  )}
                  <span className="min-w-0 flex-1 truncate">
                    {g?.name} · {e.title}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {relativeLabel(bangkokDate(e.starts_at), today)}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">ไม่มีอีเวนต์</p>
        )}
      </section>

      <div className="border-t pt-6">
        <form action={logout}>
          <Button type="submit" variant="outline" size="sm">ออกจากระบบ</Button>
        </form>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <Suspense fallback={<p className="text-muted-foreground">กำลังโหลด...</p>}>
        <DashboardContent />
      </Suspense>
    </div>
  );
}