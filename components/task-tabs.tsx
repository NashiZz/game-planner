"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type TabDef = { key: string; label: string; count: number; content: ReactNode };

export function TaskTabs({ tabs }: { tabs: TabDef[] }) {
  const [active, setActive] = useState(tabs[0].key);
  const current = tabs.find((t) => t.key === active) ?? tabs[0];

  return (
    <div>
      <div role="tablist" className="mx-1 mb-1.5 flex gap-1 overflow-x-auto rounded-full bg-background/70 p-0.5">
        {tabs.map((t) => {
          const on = t.key === current.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setActive(t.key)}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs transition-colors",
                on
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
                !on && t.count === 0 && "opacity-60"
              )}
            >
              {t.label}
              <span className={cn("text-[11px]", on ? "opacity-80" : "opacity-70")}>{t.count}</span>
            </button>
          );
        })}
      </div>
      <div role="tabpanel">{current.content}</div>
    </div>
  );
}