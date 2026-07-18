/*
 * What this file does: Builds the per-request context that all route handlers and services use for auth-aware decisions.
 * What calls it: src/lib/http/with-route.ts wraps every route handler with this context.
 * What it calls: src/lib/auth/session.ts for session resolution.
 * One thing a junior engineer would likely get wrong when writing something similar: Read auth in every route handler separately, which creates subtle drift between endpoints.
 */

import type { NextRequest } from "next/server";

import type { AuthenticatedSession } from "@/domain/models";
import { getOptionalSession } from "@/lib/auth/session";

export interface RouteContext {
  request: NextRequest;
  session: AuthenticatedSession | null;
}

export async function buildRouteContext(request: NextRequest): Promise<RouteContext> {
  const session = await getOptionalSession(request);
  return { request, session };
}
