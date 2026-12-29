import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Activity,
  ArrowUpRight,
  Link2,
  Play,
  RefreshCw,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { writeLocalOverride } from "@/hooks/usePageCopyOverride";
import {
  CITY_MARKETS,
  cityPagePath,
  type CityService,
} from "@/lib/markets";
import {
  fetchAdsRows,
  fetchConnections,
  fetchGscRows,
  fetchRuns,
  runOptimization,
  startGoogleOAuth,
  syncAds,
  syncGsc,
  writeLocalRuns,
  type AdsRow,
  type AgentRun,
  type GoogleConnection,
  type GscRow,
} from "@/lib/agentsApi";
import { localAuditRun } from "@/lib/seoAudit";

const SERVICE_OPTIONS: { id: CityService | "all"; label: string }[] = [
  { id: "all", label: "All services" },
  { id: "translation", label: "Translations" },
  { id: "evaluation", label: "Evaluations" },
  { id: "expertOpinion", label: "Expert opinion" },
];

function moneyFromMicros(value: number) {
  return `$${(value / 1_000_000).toFixed(2)}`;
}

const AgentsDashboard = () => {
  const [params] = useSearchParams();
  const [connections, setConnections] = useState<GoogleConnection[]>([]);
  const [gscRows, setGscRows] = useState<GscRow[]>([]);
  const [adsRows, setAdsRows] = useState<AdsRow[]>([]);
  const [runs, setRuns] = useState<AgentRun[]>([]);
  const [query, setQuery] = useState("");
  const [tier, setTier] = useState("A");
  const [service, setService] = useState<CityService | "all">("all");
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = async () => {
    try {
      const [nextConnections, nextGsc, nextAds, nextRuns] = await Promise.all([
        fetchConnections(),
        fetchGscRows(),
        fetchAdsRows(),
        fetchRuns(),
      ]);
      setConnections(nextConnections);
      setGscRows(nextGsc);
      setAdsRows(nextAds);
      setRuns(nextRuns);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not refresh Search Console or Ads data."
      );
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  useEffect(() => {
    const connected = params.get("connected");
    if (connected) {
      setNotice(
        connected === "gsc"
          ? "Search Console connected. Run a sync to pull rankings."
          : "Google Ads connected. Run a sync to pull campaigns."
      );
    }
  }, [params]);

  const gsc = connections.find((item) => item.provider === "gsc");
  const ads = connections.find((item) => item.provider === "ads");

  const pages = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return CITY_MARKETS.filter((market) => {
      if (tier !== "all" && market.tier !== tier) return false;
      if (!needle) return true;
      return (
        market.displayName.toLowerCase().includes(needle) ||
        market.st.toLowerCase().includes(needle) ||
        market.slug.includes(needle)
      );
    }).slice(0, 80);
  }, [query, tier]);

  const connect = async (provider: "gsc" | "ads") => {
    setBusy(provider);
    setError(null);
    try {
      const { url } = await startGoogleOAuth(provider);
      window.location.href = url;
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message} Add GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET, and the matching redirect URI on the google-oauth function.`
          : "Could not start Google OAuth."
      );
    } finally {
      setBusy(null);
    }
  };

  const handleSyncGsc = async () => {
    setBusy("gsc-sync");
    setError(null);
    try {
      const result = await syncGsc();
      setGscRows(result.rows);
      setNotice(`Search Console synced ${result.rows.length} query rows.`);
      await refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Search Console sync failed. Connect GSC first."
      );
    } finally {
      setBusy(null);
    }
  };

  const handleSyncAds = async () => {
    setBusy("ads-sync");
    setError(null);
    try {
      const result = await syncAds();
      setAdsRows(result.rows);
      setNotice(`Ads synced ${result.rows.length} campaigns.`);
      await refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ads sync failed. Connect Google Ads and set GOOGLE_ADS_DEVELOPER_TOKEN."
      );
    } finally {
      setBusy(null);
    }
  };

  const handleRun = async (apply: boolean) => {
    setBusy(apply ? "apply" : "run");
    setError(null);
    try {
      const run = await runOptimization(apply);
      setRuns((current) => [run, ...current]);
      setNotice(run.summary);
    } catch {
      const run = localAuditRun();
      if (apply) {
        for (const proposal of run.proposals) {
          if (Object.keys(proposal.override).length > 0) {
            writeLocalOverride(proposal.path, proposal.override);
            proposal.applied = true;
          }
        }
        run.summary = `${run.summary} Applied ${run.proposals.filter((item) => item.applied).length} local overrides.`;
      }
      const next = [run, ...runs].slice(0, 25);
      writeLocalRuns(next);
      setRuns(next);
      setNotice(
        `${run.summary} Server run was unavailable, so this used the local page auditor.`
      );
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">
              CreditEval agents
            </p>
            <h1 className="text-xl font-semibold">City page optimization</h1>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <button
              type="button"
              className="text-slate-500 underline"
              onClick={async () => {
                try {
                  const response = await fetch("/api/agents-auth", {
                    method: "DELETE",
                    credentials: "include",
                  });
                  if (!response.ok) throw new Error();
                  window.location.assign("/agents");
                } catch {
                  setError("Could not sign out. Please try again.");
                }
              }}
            >
              Sign out
            </button>
            <Link to="/markets" className="text-primary underline">
              City index
            </Link>
            <Link to="/admin" className="text-slate-600 underline">
              Admin
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
        {notice && (
          <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            {notice}
          </div>
        )}
        {error && (
          <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}

        <section className="grid gap-4 md:grid-cols-4">
          <Stat
            label="City markets"
            value={CITY_MARKETS.length.toLocaleString()}
          />
          <Stat label="Landing pages" value={(CITY_MARKETS.length * 3).toLocaleString()} />
          <Stat
            label="Search Console"
            value={gsc?.status === "connected" ? "Connected" : "Not connected"}
          />
          <Stat
            label="Google Ads"
            value={ads?.status === "connected" ? "Connected" : "Not connected"}
          />
        </section>

        <section className="grid gap-4 md:grid-cols-2">
          <ConnectionCard
            title="Google Search Console"
            body="Pull impressions, clicks, and average position for every city URL, then feed those rows into an optimization run."
            status={gsc}
            busy={busy === "gsc" || busy === "gsc-sync"}
            onConnect={() => void connect("gsc")}
            onSync={() => void handleSyncGsc()}
          />
          <ConnectionCard
            title="Google Ads"
            body="Connect the AdWords API to review city-intent campaigns, wasted spend, and landing-page alignment."
            status={ads}
            busy={busy === "ads" || busy === "ads-sync"}
            onConnect={() => void connect("ads")}
            onSync={() => void handleSyncAds()}
          />
        </section>

        <section className="rounded-xl border bg-white p-4">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold">Optimization runs</h2>
              <p className="text-sm text-slate-600">
                A run reads GSC + Ads, then proposes title/H1/hero edits. It will
                not add an office or a “best in [city]” claim.
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => void handleRun(false)}
                disabled={busy !== null}
              >
                <Play className="mr-2 h-4 w-4" />
                {busy === "run" ? "Running…" : "Run audit"}
              </Button>
              <Button
                onClick={() => void handleRun(true)}
                disabled={busy !== null}
              >
                {busy === "apply" ? "Applying…" : "Run and apply"}
              </Button>
            </div>
          </div>
          {runs.length === 0 ? (
            <p className="text-sm text-slate-500">No runs yet.</p>
          ) : (
            <ul className="space-y-3">
              {runs.map((run) => (
                <li key={run.id} className="rounded-md border px-3 py-3 text-sm">
                  <div className="flex justify-between gap-4">
                    <p className="font-medium">{run.summary}</p>
                    <span className="shrink-0 text-slate-500">
                      {new Date(run.createdAt).toLocaleString()}
                    </span>
                  </div>
                  {run.proposals.length > 0 && (
                    <ul className="mt-2 space-y-1 text-slate-600">
                      {run.proposals.slice(0, 8).map((proposal) => (
                        <li key={`${run.id}-${proposal.path}`}>
                          <Link
                            to={proposal.path}
                            className="text-primary underline"
                          >
                            {proposal.path}
                          </Link>
                          {": "}
                          {proposal.reason}
                          {proposal.applied ? " · applied" : ""}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <Tabs defaultValue="markets">
          <TabsList>
            <TabsTrigger value="markets">Markets</TabsTrigger>
            <TabsTrigger value="gsc">Search Console</TabsTrigger>
            <TabsTrigger value="ads">Ads</TabsTrigger>
          </TabsList>

          <TabsContent value="markets" className="rounded-xl border bg-white p-4">
            <div className="mb-4 flex flex-wrap gap-3">
              <div className="relative min-w-[240px] flex-1">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  className="pl-9"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Filter cities"
                />
              </div>
              <select
                className="rounded-md border px-3 text-sm"
                value={tier}
                onChange={(event) => setTier(event.target.value)}
              >
                <option value="all">All tiers</option>
                <option value="A">Tier A</option>
                <option value="B">Tier B</option>
                <option value="C">Tier C</option>
                <option value="D">Tier D</option>
              </select>
              <select
                className="rounded-md border px-3 text-sm"
                value={service}
                onChange={(event) =>
                  setService(event.target.value as CityService | "all")
                }
              >
                {SERVICE_OPTIONS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Market</TableHead>
                  <TableHead>Tier</TableHead>
                  <TableHead>Pages</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pages.map((market) => {
                  const kinds: CityService[] =
                    service === "all"
                      ? ["translation", "evaluation", "expertOpinion"]
                      : [service];
                  return (
                    <TableRow key={market.slug}>
                      <TableCell>
                        <div className="font-medium">
                          {market.displayName}, {market.st}
                        </div>
                        <div className="text-xs text-slate-500">
                          {market.agentId}
                        </div>
                      </TableCell>
                      <TableCell>{market.tier}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-3">
                          {kinds.map((kind) => (
                            <Link
                              key={kind}
                              to={cityPagePath(kind, market.slug)}
                              className="inline-flex items-center text-primary underline"
                            >
                              {kind === "translation"
                                ? "Translations"
                                : kind === "evaluation"
                                  ? "Evaluations"
                                  : "Expert opinion"}
                              <ArrowUpRight className="ml-1 h-3 w-3" />
                            </Link>
                          ))}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TabsContent>

          <TabsContent value="gsc" className="rounded-xl border bg-white p-4">
            {gscRows.length === 0 ? (
              <p className="text-sm text-slate-500">
                No Search Console rows yet. Connect GSC and sync the last 28
                days.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Page</TableHead>
                    <TableHead>Query</TableHead>
                    <TableHead>Impr.</TableHead>
                    <TableHead>Clicks</TableHead>
                    <TableHead>Pos.</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {gscRows.slice(0, 80).map((row) => (
                    <TableRow key={`${row.page}-${row.query}`}>
                      <TableCell className="max-w-[280px] truncate">
                        {row.page}
                      </TableCell>
                      <TableCell>{row.query}</TableCell>
                      <TableCell>{row.impressions}</TableCell>
                      <TableCell>{row.clicks}</TableCell>
                      <TableCell>{row.position.toFixed(1)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </TabsContent>

          <TabsContent value="ads" className="rounded-xl border bg-white p-4">
            {adsRows.length === 0 ? (
              <p className="text-sm text-slate-500">
                No campaign rows yet. Connect Google Ads and sync. The function
                needs GOOGLE_ADS_DEVELOPER_TOKEN and GOOGLE_ADS_CUSTOMER_ID.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Campaign</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Impr.</TableHead>
                    <TableHead>Clicks</TableHead>
                    <TableHead>Cost</TableHead>
                    <TableHead>Conv.</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {adsRows.map((row) => (
                    <TableRow key={row.campaignId}>
                      <TableCell>{row.campaignName}</TableCell>
                      <TableCell>{row.status}</TableCell>
                      <TableCell>{row.impressions}</TableCell>
                      <TableCell>{row.clicks}</TableCell>
                      <TableCell>{moneyFromMicros(row.costMicros)}</TableCell>
                      <TableCell>{row.conversions}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border bg-white p-4">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </div>
  );
}

function ConnectionCard({
  title,
  body,
  status,
  busy,
  onConnect,
  onSync,
}: {
  title: string;
  body: string;
  status?: GoogleConnection;
  busy: boolean;
  onConnect: () => void;
  onSync: () => void;
}) {
  const connected = status?.status === "connected";
  return (
    <div className="rounded-xl border bg-white p-5">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-semibold">{title}</h2>
        <span
          className={`inline-flex items-center gap-1 text-xs ${
            connected ? "text-emerald-700" : "text-slate-500"
          }`}
        >
          <Activity className="h-3 w-3" />
          {connected ? status?.accountLabel || "Connected" : "Disconnected"}
        </span>
      </div>
      <p className="mb-4 text-sm text-slate-600">{body}</p>
      <div className="flex gap-2">
        <Button variant="outline" onClick={onConnect} disabled={busy}>
          <Link2 className="mr-2 h-4 w-4" />
          {connected ? "Reconnect" : "Connect"}
        </Button>
        <Button variant="secondary" onClick={onSync} disabled={busy}>
          <RefreshCw className="mr-2 h-4 w-4" />
          Sync
        </Button>
      </div>
      {status?.lastSyncedAt && (
        <p className="mt-3 text-xs text-slate-500">
          Last sync {new Date(status.lastSyncedAt).toLocaleString()}
        </p>
      )}
    </div>
  );
}

export default AgentsDashboard;
