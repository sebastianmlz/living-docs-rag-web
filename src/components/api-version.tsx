"use client";

import { useHealth } from "@/components/health/use-health";
import { cn } from "@/lib/utils";

type ApiVersionProps = {
  unavailableLabel: string;
};

export function ApiVersion({ unavailableLabel }: ApiVersionProps) {
  const health = useHealth();

  if (health.kind === "pending" || health.kind === "waking") {
    return null;
  }

  const isAvailable = health.kind === "ready";

  return (
    <p
      data-testid="api-version"
      className="flex items-center gap-2 text-sm text-muted-foreground"
    >
      <span
        aria-hidden="true"
        className={cn(
          "size-2 shrink-0 rounded-full",
          isAvailable ? "bg-emerald-500" : "bg-destructive",
        )}
      />
      {isAvailable ? `API: ${health.version}` : `API: ${unavailableLabel}`}
    </p>
  );
}
