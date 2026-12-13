import type { ReactNode } from "react";
import { ChevronDownIcon } from "@/components/icons";

// แสดง limit รายการแรก ที่เหลือพับไว้ใน "ดูอีก n ..."
export function Capped({
  items,
  limit,
  noun,
}: {
  items: ReactNode[];
  limit: number;
  noun: string;
}) {
  if (items.length <= limit) return <>{items}</>;
  const rest = items.length - limit;
  return (
    <>
      {items.slice(0, limit)}
      <li>
        <details className="group">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 rounded-lg px-2 py-2 text-xs text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground [&::-webkit-details-marker]:hidden">
            <ChevronDownIcon className="size-3.5 transition-transform group-open:rotate-180" />
            <span className="group-open:hidden">
              ดูอีก {rest} {noun}
            </span>
            <span className="hidden group-open:inline">ซ่อน</span>
          </summary>
          <ul>{items.slice(limit)}</ul>
        </details>
      </li>
    </>
  );
}