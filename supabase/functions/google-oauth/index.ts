import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getAllowedCorsHeaders } from "../_shared/cors.ts";

const GSC_SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";
const ADS_SCOPE = "https://www.googleapis.com/auth/adwords";

function json(data: unknown, status: number, cors: Record<string, string>) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  const cors = getAllowedCorsHeaders(origin);
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: cors });
  }

  const clientId = Deno.env.get("GOOGLE_OAUTH_CLIENT_ID");
  const clientSecret = Deno.env.get("GOOGLE_OAUTH_CLIENT_SECRET");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const redirectUri =
    Deno.env.get("GOOGLE_OAUTH_REDIRECT_URI") ||
    `${supabaseUrl}/functions/v1/google-oauth`;

  if (!clientId || !clientSecret || !supabaseUrl || !serviceKey) {
    return json(
      {
        error:
          "Missing GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET, or Supabase keys.",
      },
      500,
      cors
    );
  }

  const url = new URL(req.url);
  const action = url.searchParams.get("action");
  if (action === "callback" || url.searchParams.get("code")) {
    const code = url.searchParams.get("code") || "";
    const stateRaw = url.searchParams.get("state") || "{}";
    let state: { provider?: string; userId?: string; returnTo?: string } = {};
    try {
      state = JSON.parse(stateRaw);
    } catch {
      state = {};
    }
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });
    const tokens = await tokenRes.json();
    const admin = createClient(supabaseUrl, serviceKey);
    const provider = state.provider === "ads" ? "ads" : "gsc";
    if (state.userId && tokens.refresh_token) {
      await admin.from("google_connections").upsert({
        user_id: state.userId,
        provider,
        status: "connected",
        refresh_token: tokens.refresh_token,
        access_token: tokens.access_token,
        token_expires_at: tokens.expires_in
          ? new Date(Date.now() + tokens.expires_in * 1000).toISOString()
          : null,
        account_label: provider === "ads" ? "Google Ads" : "Search Console",
        error: null,
        updated_at: new Date().toISOString(),
      });
    }
    const returnTo = state.returnTo || "https://www.crediteval.com/agents";
    return Response.redirect(`${returnTo}?connected=${provider}`, 302);
  }

  if (req.method !== "POST") {
    return json({ error: "Use POST to start OAuth." }, 405, cors);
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
  const provider = body.provider === "ads" ? "ads" : "gsc";
  const scope = provider === "ads" ? ADS_SCOPE : GSC_SCOPE;
  const state = JSON.stringify({
    provider,
    userId: user.id,
    returnTo: body.returnTo || "https://www.crediteval.com/agents",
  });
  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("access_type", "offline");
  authUrl.searchParams.set("prompt", "consent");
  authUrl.searchParams.set("scope", scope);
  authUrl.searchParams.set("state", state);
  return json({ url: authUrl.toString() }, 200, cors);
});
