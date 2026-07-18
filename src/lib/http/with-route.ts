/*
 * What this file does: Standardizes API route execution so auth context and error handling are applied consistently.
 * What calls it: Every route handler in src/app/api/.../route.ts.
 * What it calls: src/lib/http/route-context.ts and src/lib/http/responses.ts.
 * One thing a junior engineer would likely get wrong when writing something similar: Copy-paste try/catch and session parsing into every route until behavior diverges between endpoints.
 */

import type { NextRequest } from "next/server";

import { buildRouteContext } from "@/lib/http/route-context";
import { errorResponse } from "@/lib/http/responses";

export function withRoute<TParams = never>(
  handler: (context: Awaited<ReturnType<typeof buildRouteContext>>, params: TParams) => Promise<Response>
) {
  return async (request: NextRequest, routeArgs?: { params: TParams }) => {
    try {
      const context = await buildRouteContext(request);
      return await handler(context, routeArgs?.params as TParams);
    } catch (error) {
      return errorResponse(error);
    }
  };
}
