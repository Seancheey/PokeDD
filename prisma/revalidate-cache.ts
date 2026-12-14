export type RevalidationConfig = { url: string; secret: string };

/** Validate a configured hook before committing the catalog transaction. */
export function getRevalidationConfig(
  env: Record<string, string | undefined> = process.env,
): RevalidationConfig {
  const url = env.REVALIDATION_URL;
  const secret = env.REVALIDATION_SECRET;
  if (!url || !secret) {
    throw new Error("Set REVALIDATION_URL and REVALIDATION_SECRET together.");
  }

  if (!URL.canParse(url)) throw new Error("Invalid REVALIDATION_URL.");
  const target = new URL(url);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(target.hostname);
  if ((target.protocol !== "https:" && !(local && target.protocol === "http:")) ||
      target.username || target.password || target.search || target.hash ||
      target.pathname !== "/api/revalidate") {
    throw new Error("REVALIDATION_URL must be an HTTPS /api/revalidate URL (HTTP is allowed on localhost).");
  }
  return { url, secret };
}

export async function revalidateCatalog(config: RevalidationConfig): Promise<void> {
  let response: Response;
  try {
    response = await fetch(config.url, {
      method: "POST",
      headers: { authorization: `Bearer ${config.secret}` },
      // Never forward the secret to a redirect target. Use the canonical URL.
      redirect: "error",
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    throw new Error("Cache revalidation could not be reached. Retry with npm run cache:revalidate.");
  }
  if (!response.ok) {
    throw new Error(`Cache revalidation failed (HTTP ${response.status}). Retry with npm run cache:revalidate.`);
  }
  const result = await response.json().catch(() => null);
  if (result?.revalidated !== true) {
    throw new Error("Cache revalidation was not acknowledged. Retry with npm run cache:revalidate.");
  }
}
