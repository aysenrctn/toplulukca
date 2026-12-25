"use client";

import { PREVIEW } from "@/config/preview";
import { loadClubs } from "@/lib/communities";
import type { ClubSummary } from "@/lib/types";
import { useLoad } from "@/lib/use-load";

export type Clubs = { list?: ClubSummary[]; error?: unknown; retry: () => void };

/** Bütün topluluklar (GET /communities). Tasarım incelemesinde istek atılmaz, örnek liste gösterilir. */
export function useClubs(sample: ClubSummary[]): Clubs {
  const { data, error, retry } = useLoad(PREVIEW ? null : "communities", loadClubs);
  return PREVIEW ? { list: sample, retry } : { list: data, error, retry };
}
