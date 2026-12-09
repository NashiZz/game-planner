import { Suspense } from "react";
import { revalidatePath } from "next/cache";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Link from "next/link";

async function addGame(formData: FormData) {
  "use server";
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return;
  const { error } = await supabase.from("games").insert({ name });
  if (error) throw new Error(error.message);
  revalidatePath("/games");
}

async function deleteGame(formData: FormData) {
  "use server";
  const id = String(formData.get("id"));
  const { error } = await supabase.from("games").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/games");
}

async function GameList() {
  const { data: games, error } = await supabase
    .from("games")
    .select("id, name, status")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);

  if (!games?.length) {
    return <p className="text-muted-foreground">ยังไม่มีเกม ลองเพิ่มด้านบนได้เลย</p>;
  }
  return (
    <ul className="space-y-2">
      {games.map((g) => (
        <li key={g.id} className="flex items-center justify-between rounded-lg border p-3">
          <div>
            <Link href={`/games/${g.id}`} className="font-medium hover:underline">{g.name}</Link>
            <p className="text-sm text-muted-foreground">{g.status}</p>
          </div>
          <form action={deleteGame}>
            <input type="hidden" name="id" value={g.id} />
            <Button type="submit" variant="outline" size="sm">ลบ</Button>
          </form>
        </li>
      ))}
    </ul>
  );
}

export default function GamesPage() {
  return (
    <main className="mx-auto max-w-xl space-y-6 p-6">
      <h1 className="text-2xl font-bold">เกมของฉัน</h1>
      <form action={addGame} className="flex gap-2">
        <Input name="name" placeholder="ชื่อเกม เช่น Genshin Impact" required />
        <Button type="submit">เพิ่ม</Button>
      </form>
      <Suspense fallback={<p>กำลังโหลด...</p>}>
        <GameList />
      </Suspense>
    </main>
  );
}