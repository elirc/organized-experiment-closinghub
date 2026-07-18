/*
 * What this file does: Returns the persona-scoped dashboard payload for the currently impersonated user.
 * What calls it: src/hooks/use-dashboard.ts from the dashboard page.
 * What it calls: src/lib/http/with-route.ts, src/lib/permissions/guards.ts, and src/services/dashboard-service.ts.
 * One thing a junior engineer would likely get wrong when writing something similar: Return dashboard data without requiring a session because it "only shows summaries."
 */

import { ok } from "@/lib/http/responses";
import { requireAuthenticated } from "@/lib/permissions/guards";
import { withRoute } from "@/lib/http/with-route";
import { createServices } from "@/services/service-factory";

export const GET = withRoute(async ({ session }) => {
  const authenticated = requireAuthenticated(session);
  const services = createServices();
  const dashboard = await services.dashboardService.getDashboard(authenticated);

  return ok({
    user: authenticated.user,
    dashboard
  });
});
