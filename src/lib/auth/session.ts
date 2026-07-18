/*
 * What this file does: Resolves the acting demo user from the request cookie and turns it into a stable authenticated session object.
 * What calls it: src/lib/http/route-context.ts and server-rendered pages that need the current persona.
 * What it calls: src/lib/auth/demoUsers.ts to map the cookie value to a user record and src/lib/http/errors.ts when no session exists.
 * One thing a junior engineer would likely get wrong when writing something similar: Trust any arbitrary cookie value without mapping it to a known user shape.
 */

import { cookies } from "next/headers";
import type { NextRequest } from "next/server";

import type { AuthenticatedSession } from "@/domain/models";
import { findDemoUser } from "@/lib/auth/demoUsers";
import { UnauthorizedError } from "@/lib/http/errors";

export const DEMO_SESSION_COOKIE = "closinghub-demo-user";

export async function getOptionalSession(request?: NextRequest): Promise<AuthenticatedSession | null> {
  const headerUserId = request?.headers.get("x-demo-user-id") ?? undefined;

  if (headerUserId) {
    const headerUser = findDemoUser(headerUserId);
    return headerUser ? { user: headerUser } : null;
  }

  const cookieStore = await cookies();
  const userId = cookieStore.get(DEMO_SESSION_COOKIE)?.value;
  const user = findDemoUser(userId);

  if (!user) {
    return null;
  }

  return { user };
}

export async function requireSession(): Promise<AuthenticatedSession> {
  const session = await getOptionalSession();

  if (!session) {
    throw new UnauthorizedError();
  }

  // ⚠️ SENIOR NOTE: Session resolution should stay tiny and deterministic; if this grows business logic, every route becomes harder to reason about.
  return session;
}
