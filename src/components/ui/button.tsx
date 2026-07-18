import * as React from "react";

import { cn } from "@/lib/utils";

export function Button({
  className,
  variant = "primary",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost";
}) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center rounded-full px-4 py-2 text-sm font-semibold transition",
        variant === "primary" && "bg-pine text-white hover:bg-ink",
        variant === "secondary" && "bg-gold text-ink hover:bg-ember hover:text-white",
        variant === "ghost" && "border border-slate/30 bg-white/70 text-ink hover:bg-white",
        className
      )}
      {...props}
    />
  );
}
