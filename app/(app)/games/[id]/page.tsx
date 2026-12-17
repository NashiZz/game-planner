import { Suspense } from "react";
import { after } from "next/server";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { supabase } from "@/lib/supabase";
import {
  addPatchCycle,
  completeAllDaily,
  deleteEvent,
  deleteEstimatedEvents,
  purgeOldEvents,
  updateGameReset,
} from "@/app/actions";
import { AddEventButton } from "@/components/add-event-dialog";
import { Capped } from "@/components/capped";
import { QuickAddTask } from "@/components/quick-add-task";
import { TaskRow, type TaskData } from "@/components/task-row";
import { RecurringRow } from "@/components/recurring-row";
import { Countdown } from "@/components/countdown";
import { GameStatusSelect, GameMenu } from "@/components/game-controls";
import { GameIconEditor } from "@/components/game-icon-editor";
import { SubmitButton } from "@/components/submit-button";
import {
  AlertIcon,
  CalendarIcon,
  CheckCircleIcon,
  CheckIcon,
  ChevronDownIcon,
  ClockIcon,
  ListIcon,
  RepeatIcon,
  SparklesIcon,
  TrashIcon,
  XIcon,
} from "@/components/icons";
import { Input } from "@/components/ui/input";
import { colorFor, RESET_COLUMNS, TASK_COLUMNS, WEEKDAY_NAMES } from "@/lib/games";
import { nextReset, periodKey, type ResetConfig } from "@/lib/reset";
import { archiveMissedEventTasks } from "@/lib/event-tasks";
import { isEventDone } from "@/lib/events";
import { cn } from "@/lib/utils";
import {
  todayInBangkok,
  nowInstant,
  addDays,
  bangkokDate,
  daysBetween,
  formatShort,
  compareTasks,
  hm,
} from "@/lib/dates";
import { GameSkeleton } from "@/components/skeleton";

type EventRow = { id: string; title: string; starts_at: string; ends_at: string };
type GameTask = TaskData & { archived: boolean };
type EState = "active" | "upcoming" | "done" | "ended";
type Ev = EventRow & {
  first: string;
  last: string;
  linked: GameTask[]; // task ที่ผูกไว้ทั้งหมด (รวมที่ถูกเก็บเข้าคลัง)
  live: GameTask[]; // ที่ยังไม่ถูกเก็บเข้าคลัง
  state: EState;
};

function rel(date: string, today: string) {
  const n = daysBetween(today, date);
  if (n === 0) return "วันนี้";
  if (n === 1) return "พรุ่งนี้";
  if (n === -1) return "เมื่อวาน";
  if (n > 1 && n <= 6) return `อีก ${n} วัน`;
  return null;
}

// ข้อความใต้ชื่ออีเวนต์ (ไม่ซ้ำวันที่สองรอบ)
function eventMeta(first: string, last: string, today: string) {
  const range = first === last ? formatShort(first) : `${formatShort(first)} – ${formatShort(last)}`;
  if (last < today) {
    const r = rel(last, today);
    return r ? `${range} · จบ${r}` : range;
  }
  if (first > today) {
    const r = rel(first, today);
    return r ? `${range} · เริ่ม${r}` : range;
  }
  if (first === last) return `${range} · วันนี้`;
  if (last === today) return `${range} · วันสุดท้าย`;
  const total = daysBetween(first, last) + 1;
  return `${range} · วันที่ ${daysBetween(first, today) + 1}/${total}`;
}

function Panel({
  icon,
  title,
  count,
  right,
  children,
}: {
  icon: ReactNode;
  title: string;
  count?: number;
  right?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl bg-muted/50 p-2">
      <div className="flex items-center justify-between gap-3 px-2 py-1.5">
        <h2 className="flex items-center gap-2 text-sm font-medium">
          <span className="text-primary/70 [&>svg]:size-4">{icon}</span>
          {title}
          {count !== undefined && (
            <span className="rounded-full bg-background px-1.5 text-[11px] font-normal text-muted-foreground">
              {count}
            </span>
          )}
        </h2>
        {right}
      </div>
      {children}
    </section>
  );
}

function Tool({
  icon,
  label,
  hint,
  children,
}: {
  icon: ReactNode;
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <details className="group">
      <summary className="flex cursor-pointer list-none items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground [&::-webkit-details-marker]:hidden">
        <span className="[&>svg]:size-4">{icon}</span>
        <span className="flex-1">{label}</span>
        {hint && <span className="text-xs">{hint}</span>}
        <ChevronDownIcon className="size-4 transition-transform group-open:rotate-180" />
      </summary>
      <div className="p-1.5">{children}</div>
    </details>
  );
}

function Chip({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-muted/60 px-3 py-1.5 text-xs text-muted-foreground">
      <span className="shrink-0 [&>svg]:size-3.5">{icon}</span>
      <span className="truncate">{children}</span>
    </span>
  );
}

function SubHead({ count, children }: { count: number; children: ReactNode }) {
  return (
    <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-medium text-muted-foreground">
      {children}
      <span className="ml-1.5 rounded-full bg-background px-1.5 font-normal">{count}</span>
    </p>
  );
}

const subSummary =
  "flex cursor-pointer list-none items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground [&::-webkit-details-marker]:hidden";

// แถวอีเวนต์ (กำลังเปิด / กำลังจะมา / สำเร็จแล้ว) กดเพื่อดู task ที่ผูกไว้
function EventItem({ e, today }: { e: Ev; today: string }) {
  const total = daysBetween(e.first, e.last) + 1;
  const elapsed = Math.min(Math.max(daysBetween(e.first, today) + 1, 0), total);
  const doneCount = e.live.filter((t) => t.done_at).length;
  const hasTasks = e.live.length > 0;
  const tasks = [...e.live].sort(
    (a, b) => Number(!!a.done_at) - Number(!!b.done_at) || compareTasks(a, b)
  );

  const head = (
    <div className="flex items-start gap-2.5 py-2.5 pl-3 pr-10">
      {e.state === "done" ? (
        <CheckCircleIcon className="mt-0.5 size-4 shrink-0 text-emerald-500" />
      ) : e.state === "active" ? (
        <SparklesIcon className="mt-0.5 size-4 shrink-0 text-primary" />
      ) : (
        <CalendarIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      )}
      <div className="min-w-0 flex-1">
        <p className={cn("truncate text-sm font-medium", e.state === "done" && "text-muted-foreground")}>
          {e.title}
        </p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          {eventMeta(e.first, e.last, today)}
        </p>
        {e.state === "active" && total > 1 && (
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary/50"
              style={{ width: `${(elapsed / total) * 100}%` }}
            />
          </div>
        )}
      </div>
      {hasTasks && (
        <>
          <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
            {doneCount}/{e.live.length}
          </span>
          <ChevronDownIcon className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-open/ev:rotate-180" />
        </>
      )}
    </div>
  );

  return (
    <li className="group relative rounded-xl bg-background">
      {hasTasks ? (
        <details className="group/ev">
          <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">{head}</summary>
          <ul className="px-1 pb-1.5">
            {tasks.map((t) => (
              <TaskRow key={t.id} task={t} today={today} />
            ))}
          </ul>
        </details>
      ) : (
        head
      )}
      <form action={deleteEvent} className="absolute right-2 top-2">
        <input type="hidden" name="event_id" value={e.id} />
        <button
          type="submit"
          aria-label="ลบอีเวนต์"
          className="rounded p-1 text-muted-foreground hover:text-destructive md:opacity-0 md:focus-visible:opacity-100 md:group-hover:opacity-100"
        >
          <TrashIcon className="size-4" />
        </button>
      </form>
    </li>
  );
}

async function GameContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const today = await todayInBangkok();
  const now = await nowInstant();

  // เก็บ task ที่พลาดของอีเวนต์ที่จบแล้วเข้าคลัง หลังตอบหน้าเว็บไปแล้ว
  after(() => archiveMissedEventTasks(today));

  // ดึงทุกอย่างพร้อมกันรอบเดียว
  const [gameRes, tasksRes, eventsRes, compRes] = await Promise.all([
    supabase
      .from("games")
      .select(`id, name, color, status, icon_url, ${RESET_COLUMNS}`)
      .eq("id", id)
      .maybeSingle(),
    // ไม่กรอง archived ที่นี่ เพราะประวัติของอีเวนต์ต้องเห็นงานที่พลาด (ซึ่งถูกเก็บเข้าคลังแล้ว)
    supabase
      .from("tasks")
      .select(`${TASK_COLUMNS}, archived`)
      .eq("game_id", id)
      .order("created_at", { ascending: true }),
    supabase
      .from("game_events")
      .select("id, title, starts_at, ends_at")
      .eq("game_id", id)
      .order("starts_at", { ascending: true }),
    supabase
      .from("task_completions")
      .select("task_id, period_key, tasks!inner(game_id)")
      .eq("tasks.game_id", id)
      .gte("period_key", addDays(today, -10)),
  ]);
  const game = gameRes.data;
  if (gameRes.error || !game) notFound();
  if (tasksRes.error) throw new Error(tasksRes.error.message);
  if (eventsRes.error) throw new Error(eventsRes.error.message);
  if (compRes.error) throw new Error(compRes.error.message);

  const allTasks = (tasksRes.data ?? []) as unknown as GameTask[];
  const visible = allTasks.filter((t) => !t.archived);
  const events = ((eventsRes.data ?? []) as EventRow[]).map((e) => ({
    ...e,
    first: bangkokDate(e.starts_at),
    last: addDays(bangkokDate(e.ends_at), -1), // ends_at เก็บแบบ exclusive
  }));
  const eventById = new Map(events.map((e) => [e.id, e]));

  // ---- วงจรอีเวนต์: กำลังเปิด / กำลังจะมา / สำเร็จแล้ว (task ครบ) / จบแล้ว (พ้นวันจบ) ----
  const evs: Ev[] = events.map((e) => {
    const linked = allTasks.filter(
      (t) => t.event_id === e.id && t.kind !== "daily" && t.kind !== "weekly"
    );
    const state: EState =
      e.last < today ? "ended" : isEventDone(linked) ? "done" : e.first <= today ? "active" : "upcoming";
    return { ...e, linked, live: linked.filter((t) => !t.archived), state };
  });
  const active = evs.filter((e) => e.state === "active").sort((a, b) => a.last.localeCompare(b.last));
  const upcoming = evs.filter((e) => e.state === "upcoming").sort((a, b) => a.first.localeCompare(b.first));
  const doneEvents = evs.filter((e) => e.state === "done").sort((a, b) => b.last.localeCompare(a.last));
  const past = evs.filter((e) => e.state === "ended").sort((a, b) => b.last.localeCompare(a.last));
  const oldCount = past.filter((e) => e.last < addDays(today, -60)).length;
  const openEvents = active.length + upcoming.length;

  // ---- daily / weekly ----
  const cfg: ResetConfig = {
    timezone: game.timezone,
    daily_reset_time: game.daily_reset_time,
    weekly_reset_dow: game.weekly_reset_dow,
    weekly_reset_time: game.weekly_reset_time,
  };
  const recurring = visible.filter((t) => t.kind === "daily" || t.kind === "weekly");
  const doneKeys = new Set((compRes.data ?? []).map((c) => `${c.task_id}:${c.period_key}`));

  const recurItems = recurring
    .map((t) => {
      const kind = t.kind as "daily" | "weekly";
      return { t, kind, done: doneKeys.has(`${t.id}:${periodKey(kind, cfg, now)}`) };
    })
    .sort(
      (a, b) =>
        Number(a.done) - Number(b.done) || Number(a.kind === "weekly") - Number(b.kind === "weekly")
    );
  const dailies = recurItems.filter((i) => i.kind === "daily");
  const weeklies = recurItems.filter((i) => i.kind === "weekly");
  const dailyDone = dailies.filter((i) => i.done).length;
  const weeklyDone = weeklies.filter((i) => i.done).length;
  const dailyResetAt = nextReset("daily", cfg, now).toISOString();
  const weeklyResetAt = nextReset("weekly", cfg, now).toISOString();

  // ---- task ครั้งเดียว: ที่ผูกอีเวนต์จะอยู่ใต้อีเวนต์นั้น ----
  const oneTime = visible.filter((t) => t.kind !== "daily" && t.kind !== "weekly");
  const underEvent = (t: TaskData) => !!t.event_id && eventById.has(t.event_id);
  const inPastEvent = (t: TaskData) => {
    const e = t.event_id ? eventById.get(t.event_id) : undefined;
    return !!e && e.last < today;
  };
  const open = oneTime.filter((t) => !t.done_at && !underEvent(t)).sort(compareTasks);
  const done = oneTime
    .filter((t) => t.done_at && !underEvent(t))
    .sort((a, b) => (b.done_at ?? "").localeCompare(a.done_at ?? ""));
  const openTotal = oneTime.filter((t) => !t.done_at && !inPastEvent(t)).length;

  const color = colorFor(game.id, game.color);
  const soonest = active[0]; // จบเร็วสุด
  const soonestLeft = soonest ? daysBetween(today, soonest.last) : 0;

  return (
    <div className="space-y-4">
      <header className="space-y-4">
        <Link href="/games" className="text-sm text-muted-foreground hover:text-foreground md:hidden">
          ← เกม
        </Link>
        <div className="flex items-center gap-4">
          <GameIconEditor gameId={game.id} name={game.name} color={color} src={game.icon_url} />
          <div className="min-w-0 flex-1 space-y-1.5">
            <h1 className="truncate text-2xl font-semibold tracking-tight">{game.name}</h1>
            <GameStatusSelect id={game.id} status={game.status} />
          </div>
          <GameMenu id={game.id} name={game.name} />
        </div>

        <div className="flex flex-wrap gap-2">
          {dailies.length > 0 && (
            <Chip icon={<RepeatIcon />}>
              ประจำวัน {dailyDone}/{dailies.length}
            </Chip>
          )}
          {weeklies.length > 0 && (
            <Chip icon={<CalendarIcon />}>
              สัปดาห์ {weeklyDone}/{weeklies.length}
            </Chip>
          )}
          <Chip icon={<ListIcon />}>task ค้าง {openTotal}</Chip>
          {openEvents > 0 && (
            <Chip icon={<SparklesIcon />}>
              {active.length > 0
                ? `อีเวนต์เปิดอยู่ ${active.length} · ใกล้จบสุด ${soonestLeft === 0 ? "วันนี้" : `อีก ${soonestLeft} วัน`}`
                : `อีเวนต์ที่กำลังจะมา ${upcoming.length}`}
            </Chip>
          )}
        </div>
      </header>

      <QuickAddTask
        games={[{ id: game.id, name: game.name }]}
        today={today}
        tomorrow={addDays(today, 1)}
      />

      <Panel
        icon={<RepeatIcon />}
        title="ประจำวัน / สัปดาห์"
        count={recurring.length}
        right={
          <span className="flex items-center gap-2">
            <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <ClockIcon className="size-3" />
              <Countdown to={dailyResetAt} prefix="รีเซ็ตอีก" />
            </span>
            {dailies.length - dailyDone > 0 && (
              <form action={completeAllDaily}>
                <input type="hidden" name="game_id" value={game.id} />
                <button
                  type="submit"
                  title="ติ๊ก daily ทั้งหมด"
                  className="flex items-center gap-1 rounded-full bg-background px-2 py-0.5 text-[11px] transition-colors hover:bg-accent"
                >
                  <CheckIcon className="size-3" />
                  ติ๊กหมด
                </button>
              </form>
            )}
          </span>
        }
      >
        {recurItems.length ? (
          <ul>
            {recurItems.map(({ t, kind, done: isDone }) => (
              <RecurringRow
                key={t.id}
                task={{ id: t.id, title: t.title, kind }}
                done={isDone}
                resetAt={kind === "weekly" ? weeklyResetAt : undefined}
              />
            ))}
          </ul>
        ) : (
          <p className="px-2 py-3 text-sm text-muted-foreground">
            ยังไม่มี task ประจำ กดเพิ่มด้านบนแล้วเลือก “ทุกวัน” หรือ “ทุกสัปดาห์”
          </p>
        )}

        <Tool
          icon={<ClockIcon />}
          label="เวลารีเซ็ต"
          hint={`${hm(game.daily_reset_time)} · ${WEEKDAY_NAMES[game.weekly_reset_dow]} ${hm(game.weekly_reset_time)}`}
        >
          <form action={updateGameReset} className="grid gap-3 rounded-xl bg-background p-3">
            <input type="hidden" name="game_id" value={game.id} />
            <label className="text-xs text-muted-foreground">
              รีเซ็ตรายวัน (เวลาไทย)
              <Input name="daily_reset_time" type="time" defaultValue={hm(game.daily_reset_time)} required className="mt-1" />
            </label>
            <div className="flex gap-2">
              <label className="flex-1 text-xs text-muted-foreground">
                รีเซ็ตรายสัปดาห์: วัน
                <select
                  name="weekly_reset_dow"
                  defaultValue={game.weekly_reset_dow}
                  className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-sm"
                >
                  {WEEKDAY_NAMES.map((n, i) => (
                    <option key={n} value={i}>{n}</option>
                  ))}
                </select>
              </label>
              <label className="flex-1 text-xs text-muted-foreground">
                เวลา
                <Input name="weekly_reset_time" type="time" defaultValue={hm(game.weekly_reset_time)} required className="mt-1" />
              </label>
            </div>
            <p className="text-xs text-muted-foreground">
              “คืนวันอาทิตย์ ตี 3” คือเช้ามืดวันจันทร์ 03:00 ให้เลือก จันทร์ + 03:00
            </p>
            <SubmitButton>บันทึก</SubmitButton>
          </form>
        </Tool>
      </Panel>

      <Panel icon={<ListIcon />} title="Task" count={open.length}>
        {open.length ? (
          <ul>
            {open.map((t) => (
              <TaskRow key={t.id} task={t} today={today} />
            ))}
          </ul>
        ) : (
          <p className="px-2 py-3 text-sm text-muted-foreground">ไม่มี task ค้าง</p>
        )}

        {done.length > 0 && (
          <details className="group">
            <summary className={subSummary}>
              <CheckIcon className="size-3.5" />
              เสร็จแล้ว ({done.length})
              <ChevronDownIcon className="ml-auto size-3.5 transition-transform group-open:rotate-180" />
            </summary>
            <ul>
              {done.map((t) => (
                <TaskRow key={t.id} task={t} today={today} />
              ))}
            </ul>
          </details>
        )}
      </Panel>

      <Panel
        icon={<SparklesIcon />}
        title="อัปเดตและอีเวนต์"
        count={openEvents}
        right={<AddEventButton gameId={game.id} gameName={game.name} today={today} />}
      >
        {evs.length === 0 && (
          <p className="px-2 py-3 text-sm text-muted-foreground">ยังไม่มีอัปเดตหรืออีเวนต์</p>
        )}
        {evs.length > 0 && openEvents === 0 && (
          <p className="px-2 py-3 text-sm text-muted-foreground">ไม่มีอีเวนต์ที่เปิดอยู่หรือกำลังจะมา</p>
        )}

        {active.length > 0 && (
          <div>
            <SubHead count={active.length}>กำลังเปิด</SubHead>
            <ul className="space-y-1.5">
              <Capped
                limit={4}
                noun="อีเวนต์"
                items={active.map((e) => (
                  <EventItem key={e.id} e={e} today={today} />
                ))}
              />
            </ul>
          </div>
        )}

        {upcoming.length > 0 && (
          <div>
            <SubHead count={upcoming.length}>กำลังจะมา</SubHead>
            <ul className="space-y-1.5">
              <Capped
                limit={3}
                noun="อีเวนต์"
                items={upcoming.map((e) => (
                  <EventItem key={e.id} e={e} today={today} />
                ))}
              />
            </ul>
          </div>
        )}

        {doneEvents.length > 0 && (
          <details className="group">
            <summary className={subSummary}>
              <CheckCircleIcon className="size-3.5 text-emerald-500" />
              สำเร็จแล้ว ({doneEvents.length})
              <ChevronDownIcon className="ml-auto size-3.5 transition-transform group-open:rotate-180" />
            </summary>
            <ul className="space-y-1.5 p-1">
              {doneEvents.map((e) => (
                <EventItem key={e.id} e={e} today={today} />
              ))}
            </ul>
          </details>
        )}

        {past.length > 0 && (
          <details className="group">
            <summary className={subSummary}>
              <ClockIcon className="size-3.5" />
              จบแล้ว ({past.length})
              <ChevronDownIcon className="ml-auto size-3.5 transition-transform group-open:rotate-180" />
            </summary>

            <ul className="space-y-1 p-1">
              {past.map((e) => {
                const gotDone = e.linked.filter((t) => t.done_at).length;
                const missed = e.linked.length - gotDone;
                return (
                  <li key={e.id} className="group rounded-xl bg-background/60 px-2.5 py-2">
                    <div className="flex items-start gap-2.5">
                      {e.linked.length === 0 ? (
                        <SparklesIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground/60" />
                      ) : missed > 0 ? (
                        <AlertIcon className="mt-0.5 size-4 shrink-0 text-amber-500" />
                      ) : (
                        <CheckCircleIcon className="mt-0.5 size-4 shrink-0 text-emerald-500" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm text-muted-foreground">{e.title}</p>
                        <p className="text-xs text-muted-foreground/80">
                          {eventMeta(e.first, e.last, today)}
                          {e.linked.length > 0 &&
                            ` · ${missed > 0 ? `พลาด ${missed}/${e.linked.length}` : `ทำครบ ${gotDone}/${e.linked.length}`}`}
                        </p>
                      </div>
                      <form action={deleteEvent}>
                        <input type="hidden" name="event_id" value={e.id} />
                        <button
                          type="submit"
                          aria-label="ลบอีเวนต์"
                          className="rounded p-1 text-muted-foreground hover:text-destructive md:opacity-0 md:focus-visible:opacity-100 md:group-hover:opacity-100"
                        >
                          <TrashIcon className="size-4" />
                        </button>
                      </form>
                    </div>

                    {e.linked.length > 0 && (
                      <ul className="mt-1.5 space-y-0.5 pl-7">
                        {e.linked.map((t) => (
                          <li key={t.id} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            {t.done_at ? (
                              <CheckIcon className="size-3 shrink-0 text-emerald-500" />
                            ) : (
                              <XIcon className="size-3 shrink-0 text-amber-500" />
                            )}
                            <span className={t.done_at ? "" : "line-through"}>{t.title}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>

            {oldCount > 0 && (
              <form action={purgeOldEvents} className="px-1 pb-1">
                <input type="hidden" name="game_id" value={game.id} />
                <SubmitButton variant="ghost" size="sm" className="text-muted-foreground">
                  ล้างอีเวนต์ที่จบนานกว่า 60 วัน ({oldCount})
                </SubmitButton>
              </form>
            )}
          </details>
        )}

        <Tool icon={<RepeatIcon />} label="สร้างรอบอัปเดตอัตโนมัติ">
          <div className="space-y-3 rounded-xl bg-background p-3">
            <form action={addPatchCycle} className="grid gap-2">
              <input type="hidden" name="game_id" value={game.id} />
              <Input name="title" placeholder="ชื่อ เช่น HSR 4.8" />
              <label className="text-xs text-muted-foreground">
                วันอัปเดตครั้งแรก (ที่ประกาศแล้ว)
                <Input name="first" type="date" required className="mt-1" />
              </label>
              <div className="flex gap-2">
                <label className="flex-1 text-xs text-muted-foreground">
                  ทุกกี่วัน
                  <Input name="interval" type="number" defaultValue={42} min={1} className="mt-1" />
                </label>
                <label className="flex-1 text-xs text-muted-foreground">
                  สร้างกี่รอบ
                  <Input name="count" type="number" defaultValue={6} min={1} max={24} className="mt-1" />
                </label>
              </div>
              <SubmitButton>สร้างรอบอัปเดต</SubmitButton>
            </form>
            <form action={deleteEstimatedEvents}>
              <input type="hidden" name="game_id" value={game.id} />
              <SubmitButton variant="ghost" size="sm">
                ลบรอบที่เป็นประมาณการทั้งหมด
              </SubmitButton>
            </form>
          </div>
        </Tool>
      </Panel>
    </div>
  );
}

export default function GamePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="mx-auto max-w-2xl">
      <Suspense fallback={<GameSkeleton />}>
        <GameContent params={params} />
      </Suspense>
    </div>
  );
}