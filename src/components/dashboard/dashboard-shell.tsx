"use client";

import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Panel } from "@/components/ui/panel";
import { SessionPersonaSwitcher } from "@/components/dashboard/session-persona-switcher";
import { useDashboard } from "@/hooks/use-dashboard";
import { formatDate, formatMoney } from "@/lib/utils";

export function DashboardShell() {
  const { data, isLoading, error } = useDashboard();

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-6 py-10">
      <div className="grid gap-6 lg:grid-cols-[1.45fr_0.8fr]">
        <Panel className="overflow-hidden bg-[radial-gradient(circle_at_top_left,_rgba(220,192,140,0.5),_transparent_40%),linear-gradient(135deg,#16393c,#101418)] text-white">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-white/70">ClosingHub</p>
          <h1 className="mt-4 max-w-2xl font-display text-5xl leading-tight">
            One transaction workspace, four persona-specific views, zero hidden workflow rules.
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-white/75">
            Agents and brokers can steer the deal, buyers and sellers can track their milestones, and each step stays
            permission-scoped on the backend.
          </p>
        </Panel>
        <SessionPersonaSwitcher />
      </div>

      {isLoading ? (
        <Panel>
          <p className="text-sm text-slate">Loading dashboard...</p>
        </Panel>
      ) : error ? (
        <Panel>
          <p className="font-semibold text-ink">Choose a persona to load the workspace.</p>
          <p className="mt-2 text-sm text-slate">{error.message}</p>
        </Panel>
      ) : data ? (
        <>
          <div className="grid gap-4 md:grid-cols-4">
            <MetricCard label="Persona" value={data.user.role} />
            <MetricCard label="Active Listings" value={String(data.dashboard.counts.activeListings)} />
            <MetricCard label="Open Transactions" value={String(data.dashboard.counts.openTransactions)} />
            <MetricCard label="Pending Milestones" value={String(data.dashboard.counts.pendingMilestones)} />
          </div>

          <div className="grid gap-6 xl:grid-cols-[0.9fr_1.3fr]">
            <Panel>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate">Listings</p>
                  <h2 className="mt-2 font-display text-2xl text-ink">Inventory in motion</h2>
                </div>
                <Badge tone="warning">{data.dashboard.listings.length} tracked</Badge>
              </div>

              <div className="mt-6 space-y-4">
                {data.dashboard.listings.map((listing) => (
                  <div className="rounded-3xl border border-slate/10 bg-surface/70 p-4" key={listing.id}>
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="font-semibold text-ink">{listing.streetAddress}</p>
                        <p className="text-sm text-slate">
                          {listing.city}, {listing.state} {listing.postalCode}
                        </p>
                      </div>
                      <Badge>{listing.status.replaceAll("_", " ")}</Badge>
                    </div>
                    <p className="mt-3 text-sm text-slate">Seller: {listing.sellerName}</p>
                    <p className="mt-1 text-lg font-semibold text-ink">{formatMoney(listing.listPrice)}</p>
                  </div>
                ))}
              </div>
            </Panel>

            <Panel>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate">Transactions</p>
                  <h2 className="mt-2 font-display text-2xl text-ink">Deal pipeline</h2>
                </div>
                <Badge tone="success">{data.dashboard.counts.pendingDocuments} docs in flight</Badge>
              </div>

              <div className="mt-6 space-y-4">
                {data.dashboard.transactions.map((aggregate) => (
                  <Link
                    className="block rounded-3xl border border-slate/10 bg-white p-5 transition hover:border-pine/40 hover:shadow-panel"
                    href={`/transactions/${aggregate.transaction.id}`}
                    key={aggregate.transaction.id}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="font-semibold text-ink">{aggregate.listing.streetAddress}</p>
                        <p className="text-sm text-slate">
                          Buyer: {aggregate.buyer.name} | Seller: {aggregate.seller.name}
                        </p>
                      </div>
                      <Badge tone={aggregate.transaction.status === "CLOSED" ? "success" : "warning"}>
                        {aggregate.transaction.status.replaceAll("_", " ")}
                      </Badge>
                    </div>
                    <div className="mt-4 grid gap-3 md:grid-cols-3">
                      <SummaryLine label="Closing date" value={formatDate(aggregate.transaction.closingDate)} />
                      <SummaryLine
                        label="Next milestone"
                        value={
                          aggregate.milestones.find((milestone) => milestone.status === "PENDING")?.type.replaceAll("_", " ") ??
                          "None"
                        }
                      />
                      <SummaryLine label="Documents" value={String(aggregate.documents.length)} />
                    </div>
                  </Link>
                ))}
              </div>
            </Panel>
          </div>
        </>
      ) : null}
    </div>
  );
}

function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <Panel className="bg-white/90">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate">{label}</p>
      <p className="mt-3 font-display text-4xl text-ink">{value}</p>
    </Panel>
  );
}

function SummaryLine({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate">{label}</p>
      <p className="mt-2 text-sm font-semibold text-ink">{value}</p>
    </div>
  );
}
