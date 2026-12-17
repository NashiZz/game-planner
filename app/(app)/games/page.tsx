import { Suspense } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { todayInBangkok, bangkokMidnight, bangkokDate, relativeLabel } from "@/lib/dates";
import { colorFor, STATUSES } from "@/lib/games";
import { AddGameButton } from "@/components/add-game-button";
import { GameIcon } from "@/components/game-icon";
import { GamepadIcon, SparklesIcon } from "@/components/icons";
import { TodaySkeleton } from "@/components/skeleton";

type Game = { id: string; name: string; color: string | null; status: string; icon_url: string | null };
type Ev = { game_id: string; title: string; starts_at: string };

async function GameList() {
  const today = await todayInBangkok();
  const [gamesRes, tasksRes, eventsRes] = await Promise.all([
    supabase.from("games").select("id, name, color, status, icon_url").order("created_at"),
    supabase.from("tasks").select("game_id").is("done_at", null).eq("archived", false).eq("kind", "one_time"),
    supabase
      .from("game_events")
      .select("game_id, title, starts_at")
      .gte("ends_at", bangkokMidnight(today))
      .order("starts_at"),
  ]);
  for (const r of [gamesRes, tasksRes, eventsRes]) {
    if (r.error) throw new Error(r.error.message);
  }

  const games = (gamesRes.data ?? []) as Game[];
  if (!games.length) {
    return (
      <div className="space-y-4 rounded-2xl border border-dashed p-8 text-center">
        <p className="text-muted-foreground">ยังไม่มีเกม เริ่มจากเพิ่มเกมแรกของคุณ</p>
        <AddGameButton variant="default" />
      </div>
    );
  }

  const openCount = new Map<string, number>();
  for (const t of tasksRes.data ?? []) {
    openCount.set(t.game_id, (openCount.get(t.game_id) ?? 0) + 1);
  }
  const nextEvent = new Map<string, Ev>();
  for (const e of (eventsRes.data ?? []) as Ev[]) {
    if (!nextEvent.has(e.game_id)) nextEvent.set(e.game_id, e);
  }

  return (
    <div className="space-y-8">
      {STATUSES.map((s) => {
        const list = games.filter((g) => g.status === s.value);
        if (!list.length) return null;
        return (
          <section key={s.value} className="space-y-2">
            <h2 className="text-sm font-medium text-muted-foreground">
              {s.label} <span className="ml-1 text-xs font-normal">{list.length}</span>
            </h2>
            <div className="grid gap-2 sm:grid-cols-2">
              {list.map((g) => {
                const open = openCount.get(g.id) ?? 0;
                const ev = nextEvent.get(g.id);
                const evStart = ev ? bangkokDate(ev.starts_at) : null;
                const evLabel = evStart
                  ? evStart <= today
                    ? "ตอนนี้"
                    : relativeLabel(evStart, today)
                  : null;
                return (
                  <Link
                    key={g.id}
                    href={`/games/${g.id}`}
                    className="flex items-center gap-3 rounded-2xl border p-3 transition-colors hover:bg-accent/50"
                  >
                    <GameIcon
                      name={g.name}
                      color={colorFor(g.id, g.color)}
                      src={g.icon_url}
                      size={44}
                      className="rounded-xl"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{g.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {open ? `ค้าง ${open} task` : "ไม่มี task ค้าง"}
                      </p>
                      {ev && (
                        <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground">
                          <SparklesIcon className="size-3 shrink-0" />
                          {ev.title} · {evLabel}
                        </p>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export default function GamesPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <GamepadIcon className="size-5 text-primary" />
          เกม
        </h1>
        <AddGameButton />
      </div>
      <Suspense fallback={<TodaySkeleton />}>
        <GameList />
      </Suspense>
    </div>
  );
}