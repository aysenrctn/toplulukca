import { Skeleton } from "@/components/ui";
import { WaveHero } from "@/components/wave";

export default function Loading() {
  return (
    <div role="status" aria-label="Etkinlik yükleniyor">
      <WaveHero compact tint="sand">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="mt-5 h-12 w-4/5 max-w-lg" />
        <Skeleton className="mt-5 h-9 w-56" />
      </WaveHero>
      <div className="mx-auto grid max-w-6xl gap-10 px-5 pb-20 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div>
          <div className="grid gap-4 sm:grid-cols-2">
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
