import { loadEnvConfig } from "@next/env";
import { getRevalidationConfig, revalidateCatalog } from "../prisma/revalidate-cache";

loadEnvConfig(process.cwd());

Promise.resolve()
  .then(() => revalidateCatalog(getRevalidationConfig()))
  .then(() => console.log("Catalog caches invalidated. Pages regenerate on their next visit."))
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "Cache revalidation failed.");
    process.exitCode = 1;
  });
