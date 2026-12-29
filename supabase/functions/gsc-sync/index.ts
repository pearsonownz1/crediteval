import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getAllowedCorsHeaders } from "../_shared/cors.ts";

function json(data: unknown, status: number, cors: Record<string, string>) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

async function refreshAccessToken(refreshToken: string) {
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: Deno.env.get("GOOGLE_OAUTH_CLIENT_ID") || "",
      client_secret: Deno.env.get("GOOGLE_OAUTH_CLIENT_SECRET") || "",
      grant_type: "refresh_token",
    }),
  });
  return tokenRes.json();
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  const cors = getAllowedCorsHeaders(origin);
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const siteUrl =
    Deno.env.get("GSC_SITE_URL") || "https://www.crediteval.com/";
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

  const admin = createClient(supabaseUrl, serviceKey);
  const { data: connection } = await admin
    .from("google_connections")
    .select("*")
    .eq("user_id", user.id)
    .eq("provider", "gsc")
    .maybeSingle();
  if (!connection?.refresh_token) {
    return json({ error: "Connect Google Search Console first." }, 400, cors);
  }

  const tokens = await refreshAccessToken(connection.refresh_token);
  if (!tokens.access_token) {
    await admin
      .from("google_connections")
      .update({ status: "error", error: "Refresh token failed" })
      .eq("id", connection.id);
    return json({ error: "Could not refresh the Search Console token." }, 400, cors);
  }

  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - 28);
  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  const analytics = await fetch(
    `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokens.access_token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        startDate: fmt(start),
        endDate: fmt(end),
        dimensions: ["page", "query"],
        rowLimit: 5000,
      }),
    }
  );
  const payload = await analytics.json();
  if (!analytics.ok) {
    return json({ error: payload.error?.message || "GSC query failed." }, 400, cors);
  }

  const rows = (payload.rows || []).map((row: {
    keys: string[];
    clicks: number;
    impressions: number;
    ctr: number;
    position: number;
  }) => ({
    page: row.keys[0],
    query: row.keys[1],
    clicks: row.clicks || 0,
    impressions: row.impressions || 0,
    ctr: row.ctr || 0,
    position: row.position || 0,
    synced_at: new Date().toISOString(),
  }));

  if (rows.length) {
    await admin.from("gsc_page_metrics").upsert(rows, { onConflict: "page,query" });
  }
  await admin
    .from("google_connections")
    .update({
      status: "connected",
      access_token: tokens.access_token,
      last_synced_at: new Date().toISOString(),
      error: null,
    })
    .eq("id", connection.id);

  return json({ rows, syncedAt: new Date().toISOString() }, 200, cors);
});
