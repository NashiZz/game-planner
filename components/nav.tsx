"use client";

import type { ComponentType } from "react";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import {
  BellIcon,
  CalendarIcon,
  ChartIcon,
  GamepadIcon,
  SunIcon,
} from "@/components/icons";
import { cn } from "@/lib/utils";

type IconType = ComponentType<{ className?: string }>;

const ITEMS: { href: string; label: string; Icon: IconType }[] = [
  { href: "/today", label: "วันนี้", Icon: SunIcon },
  { href: "/calendar", label: "ปฏิทิน", Icon: CalendarIcon },
  { href: "/games", label: "เกม", Icon: GamepadIcon },
  { href: "/dashboard", label: "สถิติ", Icon: ChartIcon },
  { href: "/notifications", label: "แจ้งเตือน", Icon: BellIcon },
];

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + "/");
}

// ต้องอยู่ข้างใน <Link> ถึงรู้สถานะว่ากำลังเปลี่ยนหน้าอยู่ไหม
function NavIcon({ Icon, className }: { Icon: IconType; className: string }) {
  const { pending } = useLinkStatus();
  return <Icon className={cn(className, pending && "animate-pulse")} />;
}

export function SideNav() {
  const pathname = usePathname();
  return (
    <nav className="space-y-1">
      {ITEMS.map(({ href, label, Icon }) => (
        <Link
          key={href}
          href={href}
          className={cn(
            "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors",
            isActive(pathname, href)
              ? "bg-accent font-medium text-accent-foreground"
              : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
          )}
        >
          <NavIcon Icon={Icon} className="size-4" />
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      <ul className="grid grid-cols-5">
        {ITEMS.map(({ href, label, Icon }) => (
          <li key={href}>
            <Link
              href={href}
              className={cn(
                "flex flex-col items-center gap-1 py-2.5 text-[11px]",
                isActive(pathname, href) ? "font-medium text-foreground" : "text-muted-foreground"
              )}
            >
              <NavIcon Icon={Icon} className="size-5" />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}