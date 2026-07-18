/*
 * What this file does: Lets the practice app switch between demo personas by setting the session cookie.
 * What calls it: src/components/dashboard/session-persona-switcher.tsx.
 * What it calls: src/lib/auth/demoUsers.ts and src/lib/auth/session.ts for cookie naming.
 * One thing a junior engineer would likely get wrong when writing something similar: Ship an impersonation endpoint into production auth without hard environment boundaries.
 */

import { NextResponse } from "next/server";
import { z } from "zod";

import { findDemoUser } from "@/lib/auth/demoUsers";
import { DEMO_SESSION_COOKIE } from "@/lib/auth/session";
import { withRoute } from "@/lib/http/with-route";

const schema = z.object({
  userId: z.string().min(1)
});

export const POST = withRoute(async ({ request }) => {
  const body = schema.parse(await request.json());
  const user = findDemoUser(body.userId);

  if (!user) {
    return NextResponse.json(
      {
        error: {
          code: "UNKNOWN_USER",
          message: "Unknown demo user"
        }
      },
      { status: 404 }
    );
  }

  const response = NextResponse.json({
    user
  });

  response.cookies.set(DEMO_SESSION_COOKIE, user.id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/"
  });

  return response;
});
