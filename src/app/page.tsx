import { SessionPersonaSwitcher } from "@/components/dashboard/session-persona-switcher";

export default function HomePage() {
  return (
    <main className="mx-auto grid min-h-screen w-full max-w-7xl gap-10 px-6 py-12 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
      <section>
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate">Practice Project</p>
        <h1 className="mt-4 max-w-3xl font-display text-6xl leading-[1.05] text-ink">
          A backend-heavy real estate deal room designed to teach production CRUD architecture.
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-8 text-slate">
          ClosingHub models listings, parties, offers, documents, milestones, contingencies, and commission splits
          behind explicit auth, validation, and workflow boundaries.
        </p>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <Feature title="4 Personas" text="Agent, broker, buyer, and seller each see a different slice of the same transaction." />
          <Feature title="Workflow Rules" text="Status transitions live in the service layer instead of in UI event handlers." />
          <Feature title="Code-Anchored Docs" text="Architecture notes point to real files and function boundaries." />
        </div>
      </section>
      <SessionPersonaSwitcher />
    </main>
  );
}

function Feature({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-[28px] border border-white/70 bg-white/80 p-5 shadow-panel">
      <p className="font-display text-2xl text-ink">{title}</p>
      <p className="mt-3 text-sm leading-7 text-slate">{text}</p>
    </div>
  );
}
