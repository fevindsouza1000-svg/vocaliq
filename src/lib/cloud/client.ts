"use client";
/**
 * Optional cloud account (Supabase). The URL and publishable key are public by
 * design: row-level security restricts every user to their own row. When the
 * env vars are missing the app runs local-only and says so.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

let client: SupabaseClient | null = null;

export function cloudConfigured(): boolean {
  return Boolean(URL && KEY);
}

export function cloud(): SupabaseClient | null {
  if (!cloudConfigured() || typeof window === "undefined") return null;
  client ??= createClient(URL!, KEY!, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  return client;
}
