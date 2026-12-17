import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Skeleton({
  className,
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div
      aria-hidden="true"
      style={style}
      className={cn("animate-pulse rounded-md bg-muted motion-reduce:animate-none", className)}
    />
  );
}

const WIDTHS = ["w-2/3", "w-1/2", "w-3/4", "w-5/12"];
const BAR_HEIGHTS = [40, 64, 28, 72, 52, 36, 60, 44, 68, 32, 56, 48];

function Loading({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div role="status" aria-busy="true" aria-label="กำลังโหลด" className={className}>
      <span className="sr-only">กำลังโหลด...</span>
      {children}
    </div>
  );
}

export function RowsSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <ul className="space-y-1">
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className="flex items-center gap-3 px-2 py-2">
          <Skeleton className="size-5 shrink-0 rounded-full" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className={cn("h-3.5", WIDTHS[i % WIDTHS.length])} />
            <Skeleton className="h-3 w-24" />
          </div>
        </li>
      ))}
    </ul>
  );
}

function PanelSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="rounded-2xl bg-muted/50 p-2">
      <div className="flex items-center gap-2 px-2 py-2">
        <Skeleton className="size-4 rounded" />
        <Skeleton className="h-4 w-28" />
      </div>
      <RowsSkeleton rows={rows} />
    </div>
  );
}

export function SidebarGamesSkeleton() {
  return (
    <Loading className="space-y-1">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="flex items-center gap-2.5 px-3 py-1.5">
          <Skeleton className="size-5 rounded" />
          <Skeleton className={cn("h-3.5", i % 2 ? "w-20" : "w-28")} />
        </div>
      ))}
    </Loading>
  );
}

export function TodaySkeleton() {
  return (
    <Loading className="space-y-8">
      <div className="space-y-3">
        <Skeleton className="h-3.5 w-40" />
        <div className="flex items-end justify-between">
          <Skeleton className="h-8 w-28" />
          <Skeleton className="h-4 w-14" />
        </div>
        <Skeleton className="h-1 w-full rounded-full" />
      </div>
      <Skeleton className="h-12 w-full rounded-2xl" />
      <div className="grid gap-3 sm:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-2xl bg-muted/50 p-2">
            <div className="flex items-center gap-2.5 px-2 py-2">
              <Skeleton className="size-7 rounded-lg" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3.5 w-28" />
                <Skeleton className="h-3 w-20" />
              </div>
            </div>
            <RowsSkeleton rows={2} />
          </div>
        ))}
      </div>
      <div className="space-y-2">
        <Skeleton className="h-4 w-24" />
        <RowsSkeleton rows={3} />
      </div>
    </Loading>
  );
}

export function GamesSkeleton() {
  return (
    <Loading className="space-y-8">
      {[4, 2].map((n, s) => (
        <div key={s} className="space-y-2">
          <Skeleton className="h-4 w-24" />
          <div className="grid gap-2 sm:grid-cols-2">
            {Array.from({ length: n }, (_, i) => (
              <div key={i} className="flex items-center gap-3 rounded-2xl border p-3">
                <Skeleton className="size-11 shrink-0 rounded-xl" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </Loading>
  );
}

export function GameSkeleton() {
  return (
    <Loading className="space-y-4">
      <div className="flex items-center gap-4">
        <Skeleton className="size-16 shrink-0 rounded-2xl" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-7 w-24 rounded-full" />
        </div>
      </div>
      <div className="flex gap-2">
        <Skeleton className="h-8 w-28 rounded-full" />
        <Skeleton className="h-8 w-24 rounded-full" />
        <Skeleton className="h-8 w-32 rounded-full" />
      </div>
      <Skeleton className="h-12 w-full rounded-2xl" />
      <PanelSkeleton rows={2} />
      <PanelSkeleton rows={3} />
      <PanelSkeleton rows={2} />
    </Loading>
  );
}

export function CalendarSkeleton() {
  return (
    <Loading className="space-y-8">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-6 w-24" />
        </div>
        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: 35 }, (_, i) => (
            <Skeleton key={i} className="h-16 rounded-xl sm:h-24" />
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <Skeleton className="h-4 w-40" />
        <RowsSkeleton rows={3} />
      </div>
    </Loading>
  );
}

export function DashboardSkeleton() {
  return (
    <Loading className="space-y-8">
      <div className="space-y-4">
        <Skeleton className="h-8 w-28" />
        <div className="flex gap-1.5">
          <Skeleton className="h-7 w-16 rounded-full" />
          <Skeleton className="h-7 w-20 rounded-full" />
          <Skeleton className="h-7 w-24 rounded-full" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-24 rounded-2xl" />
        ))}
      </div>
      <div className="space-y-3">
        <Skeleton className="h-4 w-28" />
        <div className="flex h-28 items-end gap-1">
          {BAR_HEIGHTS.map((h, i) => (
            <Skeleton key={i} className="flex-1 rounded-t" style={{ height: h }} />
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <Skeleton className="h-4 w-36" />
        <RowsSkeleton rows={5} />
      </div>
    </Loading>
  );
}

export function NotificationsSkeleton() {
  return (
    <Loading className="space-y-8">
      <Skeleton className="h-40 rounded-2xl" />
      <div className="space-y-3">
        <div className="flex gap-1.5">
          {["w-16", "w-14", "w-16", "w-12", "w-12"].map((w, i) => (
            <Skeleton key={i} className={cn("h-7 rounded-full", w)} />
          ))}
        </div>
        <ul className="space-y-1">
          {Array.from({ length: 4 }, (_, i) => (
            <li key={i} className="flex items-start gap-3 px-2 py-2.5">
              <Skeleton className="size-6 shrink-0 rounded-md" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-5/6" />
                <Skeleton className="h-3 w-20" />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </Loading>
  );
}

export function PageSkeleton() {
  return (
    <Loading className="space-y-6">
      <Skeleton className="h-8 w-40" />
      <RowsSkeleton rows={5} />
    </Loading>
  );
}