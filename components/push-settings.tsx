"use client";

import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import {
  removePushSubscription,
  savePushSubscription,
  sendTestNotification,
} from "@/app/actions";
import { BellIcon, CheckCircleIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

function toKey(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

const noop = () => () => {};

export function PushSettings({ discordConfigured }: { discordConfigured: boolean }) {
  const supported = useSyncExternalStore(
    noop,
    () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window,
    () => false
  );
  const ios = useSyncExternalStore(noop, () => /iPad|iPhone|iPod/.test(navigator.userAgent), () => false);
  const standalone = useSyncExternalStore(
    noop,
    () =>
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
    () => false
  );

  const [subscribed, setSubscribed] = useState<boolean | null>(null);
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!supported) return;
    let cancelled = false;
    navigator.serviceWorker
      .register("/sw.js")
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => {
        if (!cancelled) setSubscribed(!!sub);
      })
      .catch(() => {
        if (!cancelled) setSubscribed(false);
      });
    return () => {
      cancelled = true;
    };
  }, [supported]);

  function enable() {
    setMsg("");
    start(async () => {
      try {
        if (!PUBLIC_KEY) throw new Error("ยังไม่ได้ตั้งค่า NEXT_PUBLIC_VAPID_PUBLIC_KEY");
        const perm = await Notification.requestPermission();
        if (perm !== "granted") {
          setMsg("ไม่ได้รับอนุญาต ให้เปิดการแจ้งเตือนของเว็บนี้ในการตั้งค่าของเครื่อง");
          return;
        }
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: toKey(PUBLIC_KEY),
        });
        const j = sub.toJSON();
        await savePushSubscription({
          endpoint: j.endpoint as string,
          p256dh: j.keys?.p256dh as string,
          auth: j.keys?.auth as string,
        });
        setSubscribed(true);
        setMsg("เปิดแจ้งเตือนบนเครื่องนี้แล้ว");
      } catch (e) {
        setMsg(e instanceof Error ? e.message : "เปิดไม่สำเร็จ");
      }
    });
  }

  function disable() {
    setMsg("");
    start(async () => {
      try {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          await removePushSubscription(sub.endpoint);
          await sub.unsubscribe();
        }
        setSubscribed(false);
        setMsg("ปิดแจ้งเตือนบนเครื่องนี้แล้ว");
      } catch {
        setMsg("ปิดไม่สำเร็จ");
      }
    });
  }

  function test() {
    setMsg("");
    start(async () => {
      try {
        const r = await sendTestNotification();
        if (!r.sent) {
          setMsg("ส่งไม่สำเร็จ ตรวจสอบว่ารัน SQL สร้างตาราง notifications แล้ว");
          return;
        }
        const parts = [
          r.discordConfigured
            ? r.discord
              ? "Discord: ส่งแล้ว"
              : "Discord: ส่งไม่สำเร็จ (เช็ค webhook)"
            : "Discord: ยังไม่ได้ตั้ง webhook",
          r.pushConfigured
            ? r.push > 0
              ? `มือถือ: ส่งแล้ว ${r.push} เครื่อง`
              : "มือถือ: ยังไม่มีเครื่องที่เปิดแจ้งเตือน"
            : "มือถือ: ยังไม่ได้ตั้งค่า VAPID",
        ];
        setMsg(parts.join(" · "));
      } catch {
        setMsg("ส่งทดสอบไม่สำเร็จ");
      }
    });
  }

  const status = !supported
    ? ios && !standalone
      ? "บน iPhone ให้กดแชร์ → เพิ่มลงในหน้าจอโฮม แล้วเปิดจากไอคอนแอป (iOS 16.4 ขึ้นไป) จึงจะเปิดแจ้งเตือนได้"
      : "เบราว์เซอร์นี้ไม่รองรับการแจ้งเตือนแบบ push"
    : subscribed === null
      ? "กำลังตรวจสอบ..."
      : subscribed
        ? "เปิดอยู่บนเครื่องนี้"
        : "ยังไม่ได้เปิดบนเครื่องนี้";

  return (
    <section className="space-y-4 rounded-2xl bg-muted/30 p-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">แจ้งเตือนบนมือถือ / เบราว์เซอร์</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{status}</p>
        </div>
        {supported &&
          (subscribed ? (
            <Button variant="outline" size="sm" onClick={disable} disabled={pending}>
              ปิด
            </Button>
          ) : (
            <Button size="sm" onClick={enable} disabled={pending || subscribed === null}>
              เปิดบนเครื่องนี้
            </Button>
          ))}
      </div>

      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">Discord</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {discordConfigured ? "ตั้งค่า webhook แล้ว" : "ยังไม่ได้ตั้ง DISCORD_WEBHOOK_URL"}
          </p>
        </div>
        {discordConfigured && <CheckCircleIcon className="size-4 text-emerald-500" />}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" size="sm" onClick={test} disabled={pending}>
          <BellIcon className="size-4" />
          ส่งทดสอบ
        </Button>
        {msg && <p className="text-xs text-muted-foreground">{msg}</p>}
      </div>
    </section>
  );
}