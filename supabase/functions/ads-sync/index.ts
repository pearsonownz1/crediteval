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
  const developerToken = Deno.env.get("GOOGLE_ADS_DEVELOPER_TOKEN");
  const customerId = (Deno.env.get("GOOGLE_ADS_CUSTOMER_ID") || "").replace(/-/g, "");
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
    .eq("provider", "ads")
    .maybeSingle();
  if (!connection?.refresh_token) {
    return json({ error: "Connect Google Ads first." }, 400, cors);
  }
  if (!developerToken || !customerId) {
    return json(
      {
        error:
          "Set GOOGLE_ADS_DEVELOPER_TOKEN and GOOGLE_ADS_CUSTOMER_ID on the ads-sync function.",
      },
      400,
      cors
    );
  }

  const tokens = await refreshAccessToken(connection.refresh_token);
  if (!tokens.access_token) {
    return json({ error: "Could not refresh the Google Ads token." }, 400, cors);
  }

  const query = `
    SELECT campaign.id, campaign.name, campaign.status,
           metrics.impressions, metrics.clicks, metrics.cost_micros, metrics.conversions
    FROM campaign
    WHERE segments.date DURING LAST_30_DAYS
  `;
  const adsRes = await fetch(
    `https://googleads.googleapis.com/v17/customers/${customerId}/googleAds:search`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokens.access_token}`,
        "developer-token": developerToken,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query }),
    }
  );
  const payload = await adsRes.json();
  if (!adsRes.ok) {
    return json(
      { error: payload.error?.message || "Google Ads query failed." },
      400,
      cors
    );
  }

  const rows = (payload.results || []).map((row: {
    campaign?: { id?: string; name?: string; status?: string };
    metrics?: {
      impressions?: string;
      clicks?: string;
      costMicros?: string;
      conversions?: number;
    };
  }) => ({
    campaign_id: String(row.campaign?.id || ""),
    campaign_name: row.campaign?.name || "Untitled",
    status: row.campaign?.status || "",
    impressions: Number(row.metrics?.impressions || 0),
    clicks: Number(row.metrics?.clicks || 0),
    cost_micros: Number(row.metrics?.costMicros || 0),
    conversions: Number(row.metrics?.conversions || 0),
    synced_at: new Date().toISOString(),
  }));

  if (rows.length) {
    await admin
      .from("ads_campaign_metrics")
      .upsert(rows, { onConflict: "campaign_id" });
  }
  await admin
    .from("google_connections")
    .update({
      status: "connected",
      last_synced_at: new Date().toISOString(),
      error: null,
    })
    .eq("id", connection.id);

  return json(
    {
      rows: rows.map((row) => ({
        campaignId: row.campaign_id,
        campaignName: row.campaign_name,
        status: row.status,
        impressions: row.impressions,
        clicks: row.clicks,
        costMicros: row.cost_micros,
        conversions: row.conversions,
      })),
      syncedAt: new Date().toISOString(),
    },
    200,
    cors
  );
});
