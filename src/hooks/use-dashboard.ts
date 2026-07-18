/*
 * What this file does: Loads the current user's dashboard payload through React Query.
 * What calls it: src/components/dashboard/dashboard-shell.tsx.
 * What it calls: src/lib/http/client.ts and /api/dashboard.
 * One thing a junior engineer would likely get wrong when writing something similar: Fetch inside the component body instead of giving the request a cache key and invalidation story.
 */

"use client";

import { useQuery } from "@tanstack/react-query";

import type { DashboardSummary, User } from "@/domain/models";
import { fetchJson } from "@/lib/http/client";

export interface DashboardResponse {
  user: User;
  dashboard: DashboardSummary;
}

export function useDashboard() {
  return useQuery({
    queryKey: ["dashboard"],
    queryFn: () => fetchJson<DashboardResponse>("/api/dashboard")
  });
}
