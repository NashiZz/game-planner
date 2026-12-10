"use client";

import { useTransition } from "react";
import { deleteGame, updateGameStatus } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { STATUSES } from "@/lib/games";

export function GameStatusSelect({ id, status }: { id: string; status: string }) {
  const [pending, start] = useTransition();
  return (
    <select
      defaultValue={status}
      disabled={pending}
      onChange={(e) => {
        const value = e.target.value;
        start(async () => {
          await updateGameStatus(id, value);
        });
      }}
      className="h-8 rounded-md border bg-background px-2 text-sm"
    >
      {STATUSES.map((s) => (
        <option key={s.value} value={s.value}>{s.label}</option>
      ))}
    </select>
  );
}

export function DeleteGameButton({ id, name }: { id: string; name: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={pending}
      onClick={() => {
        if (!confirm(`ลบ "${name}" และ task/อีเวนต์ทั้งหมดของเกมนี้?`)) return;
        start(async () => {
          await deleteGame(id);
        });
      }}
    >
      ลบเกมนี้
    </Button>
  );
}