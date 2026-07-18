/*
 * What this file does: Provides a tiny typed fetch helper for the React Query hooks so client components stay focused on view logic.
 * What calls it: src/hooks/use-dashboard.ts, src/hooks/use-transaction.ts, and src/hooks/use-transaction-actions.ts.
 * What it calls: browser fetch only.
 * One thing a junior engineer would likely get wrong when writing something similar: Ignore non-2xx responses and make the UI treat rejected requests as successful empty states.
 */

export async function fetchJson<T>(input: RequestInfo, init?: RequestInit): Promise<T> {
  const response = await fetch(input, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {})
    }
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({
      error: {
        message: "Request failed"
      }
    }));

    throw new Error(error.error?.message ?? "Request failed");
  }

  return response.json() as Promise<T>;
}
