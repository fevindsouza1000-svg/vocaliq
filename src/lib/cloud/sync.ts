"use client";
/**
 * Background sync between this browser and the signed-in user's cloud row.
 * Starts only for a signed-in user who consented at sign-up. Pull + merge on
 * sign-in, then push local changes (debounced). Measurements only.
 */
import type { Session } from "@supabase/supabase-js";
import { cloud } from "./client";
import { CONSENT_VERSION, clientInfo, mergeSnapshots, type Snapshot } from "./merge";
import { KEYS, read, subscribe, write } from "@/lib/storage/local-store";

export interface CloudState {
  configured: boolean;
  session: Session | null;
  status: "signed-out" | "syncing" | "synced" | "error";
  lastSync: string | null;
  error: string | null;
  consentedAt: string | null;
}

let state: CloudState = { configured: false, session: null, status: "signed-out", lastSync: null, error: null, consentedAt: null };
const listeners = new Set<() => void>();
const emit = (patch: Partial<CloudState>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};
export const cloudState = {
  get: () => state,
  subscribe: (l: () => void) => {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

function localSnapshot(): Snapshot {
  return { profile: read(KEYS.profile), assessments: read(KEYS.assessments) ?? [], results: read(KEYS.results) ?? [], practice: read(KEYS.practice) ?? [] };
}

let applying = false;
function applyLocal(s: Snapshot) {
  applying = true;
  try {
    if (s.profile) write(KEYS.profile, s.profile);
    write(KEYS.assessments, s.assessments);
    write(KEYS.results, s.results);
    write(KEYS.practice, s.practice);
  } finally {
    applying = false;
  }
}

async function push(userId: string, consentedAt: string) {
  const sb = cloud();
  if (!sb) return;
  emit({ status: "syncing", error: null });
  const s = localSnapshot();
  const { error } = await sb.from("user_data").upsert({
    user_id: userId,
    consent_version: CONSENT_VERSION,
    consented_at: consentedAt,
    profile: s.profile,
    assessments: s.assessments,
    results: s.results,
    practice: s.practice,
    client: clientInfo(navigator.userAgent),
  });
  if (error) emit({ status: "error", error: error.message });
  else emit({ status: "synced", lastSync: new Date().toISOString() });
}

/** Pull, merge into this browser, push the merged copy. */
export async function syncNow(): Promise<void> {
  const sb = cloud();
  const session = state.session;
  if (!sb || !session) return;
  emit({ status: "syncing", error: null });
  const { data, error } = await sb.from("user_data").select("profile, assessments, results, practice, consented_at").eq("user_id", session.user.id).maybeSingle();
  if (error) return emit({ status: "error", error: error.message });
  // Consent is recorded at sign-up (user metadata) and on the row.
  const consentedAt: string | null = data?.consented_at ?? (session.user.user_metadata?.consented_at as string | undefined) ?? null;
  if (!consentedAt) return emit({ status: "error", error: "Consent to store data hasn't been given for this account.", consentedAt: null });
  if (data) applyLocal(mergeSnapshots(localSnapshot(), { profile: data.profile, assessments: data.assessments ?? [], results: data.results ?? [], practice: data.practice ?? [] }));
  emit({ consentedAt });
  await push(session.user.id, consentedAt);
}

let started = false;
/** Call once from the app shell. */
export function startCloudSync(): void {
  if (started) return;
  started = true;
  const sb = cloud();
  emit({ configured: !!sb });
  if (!sb) return;
  let timer: ReturnType<typeof setTimeout> | null = null;
  subscribe(() => {
    if (applying || !state.session || !state.consentedAt) return;
    if (timer) clearTimeout(timer);
    const uid = state.session.user.id;
    const at = state.consentedAt;
    timer = setTimeout(() => void push(uid, at), 2500);
  });
  sb.auth.onAuthStateChange((event, session) => {
    emit({ session, status: session ? state.status : "signed-out", consentedAt: session ? state.consentedAt : null });
    if (session && (event === "SIGNED_IN" || event === "INITIAL_SESSION")) void syncNow();
  });
}

export async function deleteAccount(): Promise<string | null> {
  const sb = cloud();
  if (!sb) return "Accounts aren't configured.";
  const { error } = await sb.rpc("delete_my_account");
  if (error) return error.message;
  await sb.auth.signOut();
  return null;
}
