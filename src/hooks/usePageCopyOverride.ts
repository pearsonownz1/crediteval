import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import type { CityPageOverride } from "@/lib/cityPageCopy";

let overridesTableMissing = false;

const LOCAL_KEY = "crediteval.pageCopyOverrides";

function readLocal(path: string): CityPageOverride | null {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return null;
    const all = JSON.parse(raw) as Record<string, CityPageOverride>;
    return all[path] ?? null;
  } catch {
    return null;
  }
}

export function writeLocalOverride(path: string, override: CityPageOverride) {
  const raw = localStorage.getItem(LOCAL_KEY);
  const all = raw ? (JSON.parse(raw) as Record<string, CityPageOverride>) : {};
  all[path] = { ...all[path], ...override };
  localStorage.setItem(LOCAL_KEY, JSON.stringify(all));
}

export function readAllLocalOverrides() {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    return raw ? (JSON.parse(raw) as Record<string, CityPageOverride>) : {};
  } catch {
    return {};
  }
}

export function usePageCopyOverride(path: string) {
  const [override, setOverride] = useState<CityPageOverride | null>(() =>
    typeof window === "undefined" ? null : readLocal(path)
  );

  useEffect(() => {
    setOverride(readLocal(path));
    let cancelled = false;
    // The overrides table is optional; skip the request when it is known missing
    // so city pages don't log a 404 on every load.
    if (overridesTableMissing) return;
    supabase
      .from("page_copy_overrides")
      .select("title, description, h1, hero, section_heading, paragraphs")
      .eq("path", path)
      .eq("status", "published")
      .maybeSingle()
      .then(({ data, error, status }) => {
        if (status === 404 || error?.code === "PGRST205" || error?.code === "42P01") {
          overridesTableMissing = true;
        }
        if (cancelled || error || !data) return;
        setOverride({
          title: data.title ?? undefined,
          description: data.description ?? undefined,
          h1: data.h1 ?? undefined,
          hero: data.hero ?? undefined,
          sectionHeading: data.section_heading ?? undefined,
          paragraphs: data.paragraphs ?? undefined,
        });
      });
    return () => {
      cancelled = true;
    };
  }, [path]);

  return override;
}
