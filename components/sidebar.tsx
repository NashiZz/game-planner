import Link from "next/link";
import { Suspense } from "react";
import { supabase } from "@/lib/supabase";
import { colorFor } from "@/lib/games";
import { GameIcon } from "@/components/game-icon";
import { SideNav } from "@/components/nav";
import { AddGameButton } from "@/components/add-game-button";
import { logout } from "@/app/login/actions";
import { Button } from "@/components/ui/button";
import { SidebarGamesSkeleton } from "./skeleton";

async function GameShortcuts() {
  const { data, error } = await supabase
    .from("games")
    .select("id, name, color, icon_url")
    .in("status", ["playing", "backlog", "paused"])
    .order("created_at");

  if (error) return <p className="px-3 text-sm text-muted-foreground">โหลดรายการเกมไม่ได้</p>;
  if (!data?.length) return <p className="px-3 text-sm text-muted-foreground">ยังไม่มีเกม</p>;

  return (
    <ul className="space-y-0.5">
      {data.map((g) => (
        <li key={g.id}>
          <Link
            href={`/games/${g.id}`}
            className="flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
          >
            <GameIcon name={g.name} color={colorFor(g.id, g.color)} src={g.icon_url} size={20} className="rounded" />
            <span className="truncate">{g.name}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function Sidebar() {
  return (
    <div className="flex h-full flex-col gap-6">
      <Link href="/today" className="px-3 text-base font-semibold tracking-tight">
        Game Planner
      </Link>

      <Suspense fallback={null}>
        <SideNav />
      </Suspense>

      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto">
        <p className="px-3 text-xs font-medium text-muted-foreground">เกมของฉัน</p>
        <Suspense fallback={<SidebarGamesSkeleton />}>
          <GameShortcuts />
        </Suspense>
      </div>

      <AddGameButton className="w-full" />
      <form action={logout}>
        <Button type="submit" variant="ghost" size="sm" className="w-full justify-start text-muted-foreground">
          ออกจากระบบ
        </Button>
      </form>
    </div>
  );
}