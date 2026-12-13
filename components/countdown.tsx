"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";

const TICK = 30_000;

function subscribe(cb: () => void) {
  const id = setInterval(cb, TICK);
  return () => clearInterval(id);
}
const snapshot = () => Math.floor(Date.now() / TICK) * TICK;

export function formatLeft(ms: number) {
  const mins = Math.max(0, Math.ceil(ms / 60_000));
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  if (d > 0) return h ? `${d} วัน ${h} ชม.` : `${d} วัน`;
  if (h > 0) return m ? `${h} ชม. ${m} น.` : `${h} ชม.`;
  return `${m} นาที`;
}

export function Countdown({
  to,
  prefix = "รีเซ็ตอีก",
  className,
}: {
  to: string; // ISO
  prefix?: string;
  className?: string;
}) {
  const router = useRouter();
  const now = useSyncExternalStore(subscribe, snapshot, () => 0);
  const target = Date.parse(to);
  const firedFor = useRef("");

  useEffect(() => {
    if (now && now >= target && firedFor.current !== to) {
      firedFor.current = to;
      router.refresh(); // ถึงเวลารีเซ็ตแล้ว ดึงสถานะรอบใหม่
    }
  }, [now, target, to, router]);

  if (!now) return <span className={className}>&nbsp;</span>;
  return (
    <span className={className}>
      {prefix} {formatLeft(target - now)}
    </span>
  );
}