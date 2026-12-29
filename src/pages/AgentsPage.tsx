import { lazy, Suspense, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const AGENTS_AUTH_URL = "/api/agents-auth";
const AgentsDashboard = lazy(() => import("./AgentsDashboard"));

const loadingScreen = (
  <div className="flex min-h-screen items-center justify-center text-slate-600">
    Loading dashboard…
  </div>
);

const AgentsPage = () => {
  const [checking, setChecking] = useState(true);
  const [unlocked, setUnlocked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  // The HttpOnly cookie is the source of truth, so ask the server on mount.
  useEffect(() => {
    let active = true;
    fetch(AGENTS_AUTH_URL, { credentials: "include" })
      .then((response) => response.json())
      .then((result) => {
        if (active) setUnlocked(result?.ok === true);
      })
      .catch(() => {
        // Unreachable or not JSON (e.g. local vite dev): stay locked.
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const signIn = async () => {
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch(AGENTS_AUTH_URL, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (response.status === 401) {
        setError("Wrong password.");
        return;
      }
      const result = await response.json();
      if (!response.ok || result?.ok !== true) throw new Error();
      setPassword("");
      setUnlocked(true);
    } catch {
      setError("Could not check the password. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (checking) return loadingScreen;

  if (!unlocked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <form
          className="w-full max-w-sm rounded-xl border bg-white p-6 shadow-sm"
          onSubmit={(event) => {
            event.preventDefault();
            void signIn();
          }}
        >
          <p className="text-xs uppercase tracking-wide text-slate-500">
            CreditEval agents
          </p>
          <h1 className="mt-1 text-xl font-semibold">Sign in</h1>
          <p className="mt-2 mb-5 text-sm text-slate-600">
            Enter the agents password to open the city-page dashboard.
          </p>
          <div className="space-y-2">
            <Label htmlFor="agents-password">Password</Label>
            <Input
              id="agents-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                setError("");
              }}
              autoFocus
            />
          </div>
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
          <Button type="submit" className="mt-5 w-full" disabled={submitting}>
            Open dashboard
          </Button>
        </form>
      </div>
    );
  }

  return (
    <Suspense fallback={loadingScreen}>
      <AgentsDashboard />
    </Suspense>
  );
};

export default AgentsPage;
