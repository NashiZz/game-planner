import { Suspense } from "react";
import type { ReactNode } from "react";
import { Sidebar } from "@/components/sidebar";
import { BottomNav } from "@/components/nav";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="flex min-h-screen">
        <aside className="sticky top-0 hidden h-screen w-60 shrink-0 border-r bg-background p-4 md:block">
          <Sidebar />
        </aside>
        <main className="min-w-0 flex-1 px-4 pb-28 pt-6 md:px-10 md:py-10">
          <div className="mx-auto max-w-4xl">{children}</div>
        </main>
      </div>
      <Suspense fallback={null}>
        <BottomNav />
      </Suspense>
    </>
  );
}