"use client";

import { useEffect, useState } from "react";

import { fetchApiVersion } from "@/lib/api/health";
import { cn } from "@/lib/utils";

type ApiVersionState =
  | { status: "loading" }
  | { status: "ok"; version: string }
  | { status: "error" };

type ApiVersionProps = {
  unavailableLabel: string;
};

export function ApiVersion({ unavailableLabel }: ApiVersionProps) {
  const [state, setState] = useState<ApiVersionState>({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();

    // El setState queda en el `.then` para evitar actualizaciones sincrónicas en el efecto
    // y se ignora si la petición fue abortada (p. ej. doble montaje en StrictMode).
    void fetchApiVersion(controller.signal).then((version) => {
      if (controller.signal.aborted) {
        return;
      }

      setState(
        version !== null ? { status: "ok", version } : { status: "error" },
      );
    });

    return () => {
      controller.abort();
    };
  }, []);

  if (state.status === "loading") {
    return null;
  }

  const isAvailable = state.status === "ok";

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
      {isAvailable ? `API: ${state.version}` : `API: ${unavailableLabel}`}
    </p>
  );
}
