import { cn } from "@/lib/utils";

export function Badge({
  children,
  tone = "default"
}: {
  children: React.ReactNode;
  tone?: "default" | "success" | "warning";
}) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em]",
        tone === "default" && "bg-surface text-slate",
        tone === "success" && "bg-pine/10 text-pine",
        tone === "warning" && "bg-ember/10 text-ember"
      )}
    >
      {children}
    </span>
  );
}
