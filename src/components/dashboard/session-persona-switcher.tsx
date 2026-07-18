"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { demoUsers } from "@/lib/auth/demoUsers";
import { fetchJson } from "@/lib/http/client";
import { Button } from "@/components/ui/button";

export function SessionPersonaSwitcher() {
  const router = useRouter();
  const [pendingUserId, setPendingUserId] = useState<string>("agent-1");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSwitch() {
    setIsSubmitting(true);

    try {
      await fetchJson("/api/session/impersonate", {
        method: "POST",
        body: JSON.stringify({ userId: pendingUserId })
      });
      router.push("/dashboard");
      router.refresh();
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-4 rounded-[28px] border border-white/70 bg-white/80 p-5 shadow-panel">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate">Demo Personas</p>
        <h2 className="mt-2 font-display text-2xl text-ink">Switch the workflow view instantly.</h2>
      </div>
      <select
        className="rounded-2xl border border-slate/20 bg-surface px-4 py-3 text-sm"
        onChange={(event) => setPendingUserId(event.target.value)}
        value={pendingUserId}
      >
        {demoUsers.map((user) => (
          <option key={user.id} value={user.id}>
            {user.name} ({user.role})
          </option>
        ))}
      </select>
      <Button disabled={isSubmitting} onClick={handleSwitch}>
        {isSubmitting ? "Switching..." : "Enter workspace"}
      </Button>
    </div>
  );
}
