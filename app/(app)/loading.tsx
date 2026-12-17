import { PageSkeleton } from "@/components/skeleton";

export default function Loading() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageSkeleton />
    </div>
  );
}