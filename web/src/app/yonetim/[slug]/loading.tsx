import { Skeleton } from "@/components/ui";

export default function Loading() {
  return (
    <div role="status" aria-label="Yükleniyor">
      <Skeleton className="h-8 w-56" />
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} className="mt-4 h-10 w-full" />
      ))}
    </div>
  );
}
