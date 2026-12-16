"use client";

import { useEffect, useSyncExternalStore } from "react";

import { fetchApiVersion } from "@/lib/api/health";
import { createHealthStore, type HealthStatus } from "@/lib/api/health-status";

// Referencia estable para SSR e hidratación, como exige useSyncExternalStore.
const SERVER_SNAPSHOT: HealthStatus = { kind: "pending" };

const healthStore = createHealthStore(() => fetchApiVersion());

function getServerSnapshot(): HealthStatus {
  return SERVER_SNAPSHOT;
}

export function useHealth(): HealthStatus {
  const status = useSyncExternalStore(
    healthStore.subscribe,
    healthStore.getSnapshot,
    getServerSnapshot,
  );

  useEffect(() => {
    healthStore.start();
  }, []);

  return status;
}
