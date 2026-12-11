import { Skeleton } from "@/components/ui";

export default function Loading() {
  return (
    <div role="status" aria-label="Kulüp yükleniyor">
      <Skeleton className="h-36 rounded-none sm:h-44" />
      <div className="mx-auto grid max-w-6xl gap-10 px-5 pb-24 lg:grid-cols-[330px_1fr]">
        <div className="-mt-14 rounded-2xl border border-line bg-surface p-6">
          <Skeleton className="-mt-16 mb-4 size-24 rounded-[28px] border-4 border-surface" />
          <Skeleton className="h-7 w-4/5" />
          <Skeleton className="mt-3 h-4 w-2/5" />
          <Skeleton className="mt-5 h-4 w-full" />
          <Skeleton className="mt-2 h-4 w-3/4" />
          <Skeleton className="mt-6 h-12 w-full rounded-full" />
        </div>
        <div className="flex flex-col gap-3 lg:pt-8">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="mt-4 h-28 w-full rounded-2xl" />
          <Skeleton className="h-28 w-full rounded-2xl" />
        </div>
      </div>
    </div>
  );
}
