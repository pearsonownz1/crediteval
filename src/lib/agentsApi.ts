import { supabase } from "@/lib/supabaseClient";
import { publicEnv } from "@/lib/publicEnv";
import type { CityPageOverride } from "@/lib/cityPageCopy";

export type GoogleConnection = {
  provider: "gsc" | "ads";
  status: "connected" | "disconnected" | "error";
  accountLabel?: string | null;
  lastSyncedAt?: string | null;
  error?: string | null;
};

export type GscRow = {
  page: string;
  query: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
};

export type AdsRow = {
  campaignId: string;
  campaignName: string;
  status: string;
  impressions: number;
  clicks: number;
  costMicros: number;
  conversions: number;
};

export type AgentRun = {
  id: string;
  createdAt: string;
  status: "queued" | "running" | "completed" | "failed";
  source: "gsc" | "ads" | "audit";
  summary: string;
  proposals: AgentProposal[];
};

export type AgentProposal = {
  path: string;
  reason: string;
  override: CityPageOverride;
  applied: boolean;
};

const RUNS_KEY = "crediteval.agentRuns";
const CONNECTIONS_KEY = "crediteval.googleConnections";

function functionsUrl(name: string) {
  return `${publicEnv.supabaseUrl}/functions/v1/${name}`;
}

async function invoke(name: string, body?: Record<string, unknown>) {
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  const response = await fetch(functionsUrl(name), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: publicEnv.supabaseAnonKey,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body ?? {}),
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(json.error || `Request failed (${response.status})`);
  }
  return json;
}

export async function startGoogleOAuth(provider: "gsc" | "ads") {
  return invoke("google-oauth", {
    action: "start",
    provider,
    returnTo: `${window.location.origin}/agents`,
  }) as Promise<{ url: string }>;
}

export async function syncGsc() {
  return invoke("gsc-sync") as Promise<{ rows: GscRow[]; syncedAt: string }>;
}

export async function syncAds() {
  return invoke("ads-sync") as Promise<{ rows: AdsRow[]; syncedAt: string }>;
}

export async function runOptimization(apply = false) {
  return invoke("seo-optimize-run", { apply }) as Promise<AgentRun>;
}

export function readLocalConnections(): GoogleConnection[] {
  try {
    const raw = localStorage.getItem(CONNECTIONS_KEY);
    return raw ? (JSON.parse(raw) as GoogleConnection[]) : [];
  } catch {
    return [];
  }
}

export function writeLocalConnections(connections: GoogleConnection[]) {
  localStorage.setItem(CONNECTIONS_KEY, JSON.stringify(connections));
}

export function readLocalRuns(): AgentRun[] {
  try {
    const raw = localStorage.getItem(RUNS_KEY);
    return raw ? (JSON.parse(raw) as AgentRun[]) : [];
  } catch {
    return [];
  }
}

export function writeLocalRuns(runs: AgentRun[]) {
  localStorage.setItem(RUNS_KEY, JSON.stringify(runs));
}

export async function fetchConnections() {
  const { data, error } = await supabase
    .from("google_connections")
    .select("provider, status, account_label, last_synced_at, error");
  if (error) return readLocalConnections();
  return (data ?? []).map((row) => ({
    provider: row.provider as "gsc" | "ads",
    status: row.status as GoogleConnection["status"],
    accountLabel: row.account_label,
    lastSyncedAt: row.last_synced_at,
    error: row.error,
  }));
}

export async function fetchGscRows() {
  const { data, error } = await supabase
    .from("gsc_page_metrics")
    .select("page, query, clicks, impressions, ctr, position")
    .order("impressions", { ascending: false })
    .limit(200);
  if (error) return [] as GscRow[];
  return (data ?? []) as GscRow[];
}

export async function fetchAdsRows() {
  const { data, error } = await supabase
    .from("ads_campaign_metrics")
    .select(
      "campaign_id, campaign_name, status, impressions, clicks, cost_micros, conversions"
    )
    .order("impressions", { ascending: false })
    .limit(100);
  if (error) return [] as AdsRow[];
  return (data ?? []).map((row) => ({
    campaignId: row.campaign_id,
    campaignName: row.campaign_name,
    status: row.status,
    impressions: row.impressions,
    clicks: row.clicks,
    costMicros: row.cost_micros,
    conversions: row.conversions,
  }));
}

export async function fetchRuns() {
  const { data, error } = await supabase
    .from("agent_runs")
    .select("id, created_at, status, source, summary, proposals")
    .order("created_at", { ascending: false })
    .limit(25);
  if (error) return readLocalRuns();
  return (data ?? []).map((row) => ({
    id: row.id,
    createdAt: row.created_at,
    status: row.status,
    source: row.source,
    summary: row.summary,
    proposals: row.proposals ?? [],
  })) as AgentRun[];
}
