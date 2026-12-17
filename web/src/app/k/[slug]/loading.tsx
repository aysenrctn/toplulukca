import { Skeleton } from "@/components/ui";
import { WaveHero } from "@/components/wave";

export default function Loading() {
  return (
    <div role="status" aria-label="Topluluk yükleniyor">
      <WaveHero compact tint="sand">
        <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:gap-7">
          <Skeleton className="size-24 shrink-0 rounded-3xl sm:size-28" />
          <div className="w-full">
            <Skeleton className="h-12 w-4/5 max-w-lg" />
            <Skeleton className="mt-3 h-6 w-40" />
          </div>
        </div>
      </WaveHero>
      <div className="mx-auto grid max-w-6xl gap-10 px-5 pb-24 lg:grid-cols-[330px_minmax(0,1fr)]">
        <div className="rounded-2xl border border-line bg-surface p-6">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="mt-2 h-4 w-3/4" />
          <Skeleton className="mt-6 h-12 w-full rounded-full" />
        </div>
        <div className="flex flex-col gap-3">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="mt-4 h-28 w-full rounded-2xl" />
          <Skeleton className="h-28 w-full rounded-2xl" />
        </div>
      </div>
    </div>
  );
}
