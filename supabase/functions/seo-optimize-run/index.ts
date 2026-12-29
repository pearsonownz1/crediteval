import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getAllowedCorsHeaders } from "../_shared/cors.ts";

function json(data: unknown, status: number, cors: Record<string, string>) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

type GscRow = {
  page: string;
  query: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
};

function pathFromPage(page: string) {
  try {
    return new URL(page).pathname.replace(/\/$/, "") || "/";
  } catch {
    return page;
  }
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  const cors = getAllowedCorsHeaders(origin);
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) {
    return json({ error: "Missing Supabase keys." }, 500, cors);
  }

  const authHeader = req.headers.get("Authorization") || "";
  const userClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY") || "", {
    global: { headers: { Authorization: authHeader } },
  });
  const {
    data: { user },
  } = await userClient.auth.getUser();
  if (!user) return json({ error: "Sign in required." }, 401, cors);

  const body = await req.json().catch(() => ({}));
  const apply = Boolean(body.apply);
  const admin = createClient(supabaseUrl, serviceKey);
  const { data: metrics } = await admin
    .from("gsc_page_metrics")
    .select("page, query, clicks, impressions, ctr, position")
    .gte("impressions", 20)
    .order("impressions", { ascending: false })
    .limit(500);

  const proposals: Array<{
    path: string;
    reason: string;
    override: Record<string, unknown>;
    applied: boolean;
  }> = [];

  for (const row of (metrics ?? []) as GscRow[]) {
    const path = pathFromPage(row.page);
    if (
      !path.includes("/certified-translations/") &&
      !path.includes("/credential-evaluation-services/") &&
      !path.includes("/expert-opinion-letters/")
    ) {
      continue;
    }
    if (row.position <= 10 || row.clicks >= 5) continue;
    if (/best in /i.test(row.query)) continue;

    const override: Record<string, unknown> = {};
    if (
      path.includes("/credential-evaluation-services/") &&
      /naces|teacher|ctc/i.test(row.query)
    ) {
      override.hero =
        "This is a U.S. equivalency report for a job or school application. It is not a state teacher-certification evaluation and we do not claim NACES membership.";
    } else if (
      path.includes("/expert-opinion-letters/") &&
      /o-?1|h-?1b/i.test(row.query)
    ) {
      override.hero =
        "This letter is for a National Interest Waiver. It is not an O-1 extraordinary-ability packet and it is not a walk-in office. O-1 and H-1B stay on /pricing.";
    }

    proposals.push({
      path,
      reason: `“${row.query}” has ${row.impressions} impressions at position ${Number(row.position).toFixed(1)}.`,
      override,
      applied: false,
    });
    if (proposals.length >= 40) break;
  }

  if (apply) {
    for (const proposal of proposals) {
      if (Object.keys(proposal.override).length === 0) continue;
      const { error } = await admin.from("page_copy_overrides").upsert({
        path: proposal.path,
        ...proposal.override,
        status: "published",
        updated_by: user.id,
        updated_at: new Date().toISOString(),
      });
      proposal.applied = !error;
    }
  }

  const source = (metrics ?? []).length ? "gsc" : "audit";
  const summary = (metrics ?? []).length
    ? `Reviewed ${metrics?.length ?? 0} GSC rows and opened ${proposals.length} city-page proposals.`
    : "No GSC rows yet. Connect Search Console and sync before the run can rank pages.";

  const run = {
    created_by: user.id,
    status: "completed",
    source,
    summary,
    proposals,
  };
  const { data: saved } = await admin
    .from("agent_runs")
    .insert(run)
    .select("id, created_at, status, source, summary, proposals")
    .single();

  return json(
    {
      id: saved?.id ?? crypto.randomUUID(),
      createdAt: saved?.created_at ?? new Date().toISOString(),
      status: "completed",
      source,
      summary,
      proposals,
    },
    200,
    cors
  );
});
