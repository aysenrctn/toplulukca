import { Skeleton } from "@/components/ui";

/* Yönetim çerçevesi (başlık ve sekmeler) yerinde kalır; yalnızca içerik yüklenir. */
export default function Loading() {
  return (
    <div role="status" aria-label="Yükleniyor" className="grid gap-6 lg:grid-cols-[340px_1fr]">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-10 w-64 rounded-full" />
        <Skeleton className="mt-2 h-20 w-full rounded-2xl" />
        <Skeleton className="h-20 w-full rounded-2xl" />
        <Skeleton className="h-20 w-full rounded-2xl" />
      </div>
      <Skeleton className="h-80 w-full rounded-2xl max-lg:hidden" />
    </div>
  );
}
