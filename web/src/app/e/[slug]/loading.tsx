import { Skeleton } from "@/components/ui";

export default function Loading() {
  return (
    <div role="status" aria-label="Etkinlik yükleniyor" className="mx-auto max-w-6xl px-5 pt-6 pb-20">
      <Skeleton className="h-5 w-32" />
      <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_340px]">
        <div>
          <Skeleton className="h-5 w-48" />
          <Skeleton className="mt-5 h-12 w-4/5" />
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-20 rounded-2xl" />
            <Skeleton className="h-20 rounded-2xl" />
          </div>
          <Skeleton className="mt-10 h-5 w-40" />
          <Skeleton className="mt-4 h-4 w-full" />
          <Skeleton className="mt-2 h-4 w-11/12" />
        </div>
        <Skeleton className="hidden h-64 rounded-2xl lg:block" />
      </div>
    </div>
  );
}
