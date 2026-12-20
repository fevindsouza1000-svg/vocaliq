"use client";
import { useEffect } from "react";
import { startCloudSync } from "@/lib/cloud/sync";

/** Starts background sync (no-op unless a consenting user is signed in). */
export function CloudSync() {
  useEffect(() => startCloudSync(), []);
  return null;
}
