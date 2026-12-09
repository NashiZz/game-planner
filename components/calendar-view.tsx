"use client";

import { useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/react/daygrid";
import listPlugin from "@fullcalendar/react/list";
import themePlugin from "@fullcalendar/react/themes/classic";

import "@fullcalendar/react/skeleton.css";
import "@fullcalendar/react/themes/classic/theme.css";
import "@fullcalendar/react/themes/classic/palette.css";

export type CalEvent = {
  id: string;
  title: string;
  start: string; // YYYY-MM-DD
  end?: string; // YYYY-MM-DD (exclusive)
  color: string;
  href: string;
  done?: boolean;
};

export function CalendarView({ events }: { events: CalEvent[] }) {
  const router = useRouter();
  // วาดปฏิทินเฉพาะฝั่งเบราว์เซอร์ (ตัว FullCalendar อ่านเวลาปัจจุบันเอง)
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  if (!mounted) return <p className="text-muted-foreground">กำลังโหลดปฏิทิน...</p>;

  return (
    <FullCalendar
      plugins={[themePlugin, dayGridPlugin, listPlugin]}
      initialView="dayGridMonth"
      headerToolbar={{
        start: "title",
        end: "dayGridMonth,listMonth today prev,next",
      }}
      buttons={{
        today: { text: "วันนี้" },
        dayGridMonth: { text: "เดือน" },
        listMonth: { text: "รายการ" },
      }}
      height="auto"
      dayMaxEvents={3}
      events={events.map((e) => ({
        id: e.id,
        title: e.title,
        start: e.start,
        end: e.end,
        allDay: true,
        color: e.color,
        className: e.done ? "opacity-50 line-through" : "",
        extendedProps: { href: e.href },
      }))}
      eventClick={(info) => {
        info.jsEvent.preventDefault();
        const href = info.event.extendedProps.href as string | undefined;
        if (href) router.push(href);
      }}
    />
  );
}