"use client";

import { useRef } from "react";
import { addGame } from "@/app/actions";
import { PlusIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";

export function AddGameButton({
  className,
  variant = "outline",
}: {
  className?: string;
  variant?: "default" | "outline" | "ghost";
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size="sm"
        className={className}
        onClick={() => dialogRef.current?.showModal()}
      >
        <PlusIcon className="size-4" />
        เพิ่มเกม
      </Button>

      <dialog
        ref={dialogRef}
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-xl border bg-background p-5 text-foreground shadow-xl backdrop:bg-black/40"
      >
        <form
          ref={formRef}
          action={async (fd) => {
            await addGame(fd);
            formRef.current?.reset();
            dialogRef.current?.close();
          }}
          className="space-y-4"
        >
          <h2 className="font-semibold">เพิ่มเกมใหม่</h2>
          <input
            name="name"
            required
            autoFocus
            autoComplete="off"
            placeholder="ชื่อเกม เช่น Genshin Impact"
            className="h-9 w-full rounded-md border bg-transparent px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => dialogRef.current?.close()}>
              ยกเลิก
            </Button>
            <Button type="submit" size="sm">เพิ่ม</Button>
          </div>
        </form>
      </dialog>
    </>
  );
}