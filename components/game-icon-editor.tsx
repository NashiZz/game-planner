"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import type { ChangeEvent } from "react";
import {
  removeGameIcon,
  searchAppIcons,
  setGameIcon,
  setGameIconFromUrl,
} from "@/app/actions";
import { GameIcon } from "@/components/game-icon";
import { ImageIcon, SearchIcon, TrashIcon } from "@/components/icons";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

type Found = { id: number; name: string; seller: string; artwork: string };

const COUNTRIES = [
  { code: "us", label: "สหรัฐฯ" },
  { code: "jp", label: "ญี่ปุ่น" },
  { code: "th", label: "ไทย" },
  { code: "kr", label: "เกาหลี" },
];

async function toSquareWebp(file: File, size = 160): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas ไม่พร้อมใช้งาน");
  const side = Math.min(bitmap.width, bitmap.height);
  const sx = (bitmap.width - side) / 2;
  const sy = (bitmap.height - side) / 2;
  ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, size, size);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("แปลงรูปไม่สำเร็จ"))),
      "image/webp",
      0.88
    )
  );
}

function AppIconPicker({
  gameId,
  gameName,
  onClose,
}: {
  gameId: string;
  gameName: string;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [pending, start] = useTransition();
  const [query, setQuery] = useState(gameName);
  const [country, setCountry] = useState("us");
  const [results, setResults] = useState<Found[] | null>(null);
  const [error, setError] = useState("");

  function run(q: string, c: string) {
    setError("");
    start(async () => {
      try {
        setResults(await searchAppIcons(q, c));
      } catch {
        setError("ค้นหาไม่สำเร็จ ลองใหม่อีกครั้ง");
      }
    });
  }

    useEffect(() => {
    dialogRef.current?.showModal();

    let cancelled = false;
    searchAppIcons(gameName, "us")
      .then((found) => {
        if (!cancelled) setResults(found);
      })
      .catch(() => {
        if (!cancelled) setError("ค้นหาไม่สำเร็จ ลองใหม่อีกครั้ง");
      });
    return () => {
      cancelled = true;
    };
  }, [gameName]);

  function pick(r: Found) {
    setError("");
    start(async () => {
      try {
        await setGameIconFromUrl(gameId, r.artwork);
        dialogRef.current?.close();
      } catch {
        setError("ตั้งไอคอนไม่สำเร็จ ลองรูปอื่น");
      }
    });
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border bg-background p-5 text-foreground shadow-xl backdrop:bg-black/40"
    >
      <div className="space-y-4">
        <h2 className="font-semibold">ค้นหาไอคอนจาก App Store</h2>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(query, country);
          }}
          className="flex gap-2"
        >
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ชื่อเกม"
            className="h-9 min-w-0 flex-1 rounded-md border bg-transparent px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          />
          <select
            value={country}
            onChange={(e) => {
              setCountry(e.target.value);
              run(query, e.target.value);
            }}
            className="h-9 rounded-md border bg-background px-2 text-sm"
          >
            {COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>{c.label}</option>
            ))}
          </select>
          <Button type="submit" size="sm" disabled={pending} aria-label="ค้นหา" className="h-9">
            <SearchIcon className="size-4" />
          </Button>
        </form>

        <p className="text-xs text-muted-foreground">
          เกมญี่ปุ่นให้เลือกประเทศ “ญี่ปุ่น” แล้วพิมพ์ชื่อภาษาญี่ปุ่น เช่น プリンセスコネクト
        </p>

        {results === null && !error && <p className="text-sm text-muted-foreground">กำลังค้นหา...</p>}
        {results && results.length === 0 && (
          <p className="text-sm text-muted-foreground">ไม่พบ ลองเปลี่ยนคำค้นหรือประเทศ</p>
        )}

        <ul className="grid grid-cols-4 gap-3">
          {results?.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                disabled={pending}
                onClick={() => pick(r)}
                title={`${r.name} — ${r.seller}`}
                className="flex w-full flex-col items-center gap-1 rounded-lg p-1.5 text-center hover:bg-accent disabled:opacity-50"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={r.artwork} alt="" className="size-16 rounded-xl" />
                <span className="line-clamp-2 text-[11px] leading-tight">{r.name}</span>
              </button>
            </li>
          ))}
        </ul>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <div className="flex justify-end">
          <Button type="button" variant="ghost" size="sm" onClick={() => dialogRef.current?.close()}>
            ปิด
          </Button>
        </div>
      </div>
    </dialog>
  );
}

export function GameIconEditor({
  gameId,
  name,
  color,
  src,
}: {
  gameId: string;
  name: string;
  color: string;
  src: string | null;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDetailsElement>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [picking, setPicking] = useState(false);

  // คลิกนอกเมนูแล้วปิด
  useEffect(() => {
    function onDown(e: MouseEvent) {
      const el = menuRef.current;
      if (el?.open && !el.contains(e.target as Node)) el.open = false;
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  function closeMenu() {
    if (menuRef.current) menuRef.current.open = false;
  }

  function onPick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    start(async () => {
      try {
        const blob = await toSquareWebp(file);
        const fd = new FormData();
        fd.append("icon", new File([blob], "icon.webp", { type: "image/webp" }));
        await setGameIcon(gameId, fd);
      } catch {
        setError("อัปโหลดไม่สำเร็จ ลองรูปอื่น");
      }
    });
  }

  const item =
    "flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm hover:bg-accent disabled:opacity-50";

  return (
    <div className="relative">
      <details ref={menuRef}>
        <summary
          aria-label="จัดการไอคอนเกม"
          className="relative block cursor-pointer list-none [&::-webkit-details-marker]:hidden"
        >
          <GameIcon
            name={name}
            color={color}
            src={src}
            size={64}
            className={cn("rounded-2xl transition-opacity", pending && "opacity-50")}
          />
          <span className="absolute -bottom-1 -right-1 rounded-full border bg-background p-1 text-muted-foreground">
            <ImageIcon className="size-3" />
          </span>
        </summary>

        <div className="absolute left-0 top-full z-20 mt-2 w-52 rounded-xl border bg-background p-1 shadow-lg">
          <button
            type="button"
            className={item}
            onClick={() => {
              closeMenu();
              inputRef.current?.click();
            }}
          >
            <ImageIcon className="size-4" />
            อัปโหลดรูป
          </button>
          <button
            type="button"
            className={item}
            onClick={() => {
              closeMenu();
              setPicking(true);
            }}
          >
            <SearchIcon className="size-4" />
            ค้นหาจาก App Store
          </button>
          {src && (
            <button
              type="button"
              disabled={pending}
              className={cn(item, "text-destructive")}
              onClick={() => {
                closeMenu();
                start(async () => {
                  await removeGameIcon(gameId);
                });
              }}
            >
              <TrashIcon className="size-4" />
              ลบรูป
            </button>
          )}
        </div>
      </details>

      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={onPick} />
      {error && <p className="mt-1 text-xs text-destructive">{error}</p>}

      {picking && (
        <AppIconPicker gameId={gameId} gameName={name} onClose={() => setPicking(false)} />
      )}
    </div>
  );
}