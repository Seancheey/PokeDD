import { timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import { invalidateCatalogCache } from "@/lib/cache";

export async function POST(request: Request) {
  const secret = process.env.REVALIDATION_SECRET;
  if (!secret) {
    return Response.json({ error: "Revalidation is not configured" }, { status: 503 });
  }

  const supplied = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const deleted = await invalidateCatalogCache();
    return Response.json({ revalidated: true, deleted });
  } catch {
    // Redis errors can contain connection details; never return or log them.
    console.error("[cache] Catalog invalidation failed; retry revalidation.");
    return Response.json({ error: "Revalidation failed" }, { status: 503 });
  } finally {
    // These pages read Postgres directly, so they can refresh even if Redis is down.
    // Match the internal route tree, including the English /en rewrite.
    revalidatePath("/[locale]/pokemon-champions", "layout");
  }
}
