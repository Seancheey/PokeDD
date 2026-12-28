/** Run after npm run build. Uses read-only catalog queries and a local fake Redis. */
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { createServer, type Server } from "node:http";
import { getRevalidationConfig, revalidateCatalog } from "../prisma/revalidate-cache";

const secret = randomBytes(32).toString("hex");
const prefix = "pokedd:cache:v1:";
const catalogKeys = ["pokemon:list:a", "pokemon-detail:forms:b", "move:all:c", "ability:list:d", "item:list:e"]
  .map((key) => prefix + key);
const keptKeys = [prefix + "short-link:by-id:f", prefix + "pokepaste:raw:g"];
const deleted = new Set<string>();
let redisFails = false;
let redisCalls = 0;

function commandResult(command: string[]) {
  redisCalls++;
  if (redisFails) return { error: "Simulated Redis outage" };
  const [name, ...args] = command;
  switch (name.toLowerCase()) {
    case "scan":
      return { result: args[0] === "0"
        ? ["1", [...catalogKeys.slice(0, 2), keptKeys[0]]]
        : ["0", [...catalogKeys.slice(2), keptKeys[1]]] };
    case "del":
      args.forEach((key) => deleted.add(key));
      return { result: args.length };
    case "get":
      return { result: null };
    case "set": return { result: "OK" };
    default: return { error: `Unexpected command: ${name}` };
  }
}

const redis = createServer(async (req, res) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  const command = JSON.parse(body);
  const result = Array.isArray(command[0]) ? command.map(commandResult) : commandResult(command);
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify(result));
});

async function listen(server: Server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  return address.port;
}

async function stop(child: ChildProcess) {
  if (child.exitCode !== null) return;
  const exited = once(child, "exit");
  child.kill("SIGTERM");
  await exited;
}

async function main() {
  assert.throws(() => getRevalidationConfig({ REVALIDATION_SECRET: secret }), /Set REVALIDATION_URL/);
  for (const url of ["http://example.com/api/revalidate", "https://example.com/wrong", "https://example.com/api/revalidate?secret=x"]) {
    assert.throws(() => getRevalidationConfig({ REVALIDATION_URL: url, REVALIDATION_SECRET: secret }));
  }

  const redisPort = await listen(redis);
  const portReservation = createServer();
  const appPort = await listen(portReservation);
  await new Promise<void>((resolve) => portReservation.close(() => resolve()));
  // NextURL normalizes loopback IPs to localhost. Use the same origin for
  // next-intl rewrites so the internal English path stays inside the server.
  const origin = `http://localhost:${appPort}`;
  function start(configuredSecret: string) {
    const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", `${appPort}`, "-H", "localhost"], {
      env: {
        ...process.env,
        REVALIDATION_SECRET: configuredSecret,
        UPSTASH_REDIS_REST_URL: `http://127.0.0.1:${redisPort}`,
        UPSTASH_REDIS_REST_TOKEN: "local-test-only",
      },
      stdio: "ignore",
    });
    return child;
  }
  async function ready(child: ChildProcess) {
    for (let attempt = 0; attempt < 100; attempt++) {
      assert.equal(child.exitCode, null, "Production server exited before becoming ready");
      try {
        if ((await fetch(`${origin}/icon.svg`)).ok) return;
      } catch { /* Wait for the local listener. */ }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error("Production server did not start");
  }
  async function page(path: string) {
    const response = await fetch(origin + path, { redirect: "manual", headers: { "accept-language": "en" } })
      .catch((error: unknown) => {
        throw new Error(`Could not fetch ${path}`, { cause: error });
      });
    const html = await response.text();
    return { response, html };
  }
  const endpoint = `${origin}/api/revalidate`;
  let app = start(secret);
  try {
    await ready(app);
    assert.equal((await fetch(endpoint, { method: "POST" })).status, 401);
    assert.equal((await fetch(endpoint, { method: "POST", headers: { authorization: "Bearer wrong" } })).status, 401);
    assert.equal((await fetch(endpoint)).status, 405);
    assert.equal(redisCalls, 0, "Unauthorized requests must not touch Redis");

    const lists = ["/pokemon", "/moves", "/abilities", "/items"];
    const routes = [
      "", ...lists, "/team-builder", "/pokemon/incineroar", "/moves/earthquake",
      "/abilities/intimidate", "/items/leftovers", "/damage-calc", "/pokemon-builder?mon=incineroar",
    ];
    const locales = ["en", "ja", "zh-Hans", "zh-Hant"];
    for (const locale of locales) {
      const base = `${locale === "en" ? "" : `/${locale}`}/pokemon-champions`;
      for (const route of routes) {
        const path = base + route;
        const first = await page(path);
        assert.equal(first.response.status, 200, `${path}: ${first.response.headers.get("location")}`);
        // Check the message dictionaries in the embedded React payload, including
        // the shared stat labels used by both builders.
        const hasMessages = (name: string) => first.html.includes(String.raw`\"${name}\":{`);
        const pokemonBuilder = route.startsWith("/pokemon-builder");
        const teamBuilder = route === "/team-builder";
        const calculator = route === "/damage-calc";
        assert.equal(hasMessages("TeamBuilder"), teamBuilder || pokemonBuilder, path);
        assert.equal(hasMessages("PokemonBuilder"), pokemonBuilder, path);
        assert.equal(hasMessages("DamageCalc"), calculator, path);
        assert.equal(hasMessages("Natures"), teamBuilder || pokemonBuilder || calculator, path);
        assert.match(first.html, new RegExp(`<html[^>]+lang="${locale}"`), path);
        if (route.startsWith("/pokemon-builder")) {
          assert.match(first.html, /<main[^>]*>[\s\S]*?<h1\b/, "Builder must prerender its UI");
        }
        assert.match(first.response.headers.get("cache-control") ?? "", /s-maxage=86400/, path);
        if (lists.includes(route) || route === "/team-builder") {
          const query = route === "/team-builder" ? "share=test-share" : "q=test-query&type=fire,water&sort=power";
          const variant = await page(path + "?" + query);
          assert.equal(variant.response.headers.get("x-nextjs-cache"), "HIT", path);
          assert.ok(variant.html === first.html, `${path}: user input changed cached HTML`);
          if (lists.includes(route)) {
            assert.match(first.html, /<tbody[^>]*>[\s\S]*?<a [^>]*href=/, "Prerender catalog links");
            assert.doesNotMatch(first.html, /href="[^"]+\?(type|sort|cat)=/, "Avoid crawlable filter permutations");
          }
        }
        const second = await page(path);
        assert.equal(second.response.headers.get("x-nextjs-cache"), "HIT", path);
      }
      const missing = await page(base + "/pokemon/__cache-test-missing__");
      assert.equal(missing.response.status, 404);
      console.log(`${locale}: ${routes.length} cached routes and entity 404 passed`);
    }
    assert.equal(redisCalls, 0, "ISR pages should read fresh Postgres data, not Redis");

    redisFails = true;
    await assert.rejects(revalidateCatalog({ url: endpoint, secret }), /HTTP 503/);
    assert.equal(deleted.size, 0);
    const hub = await page("/pokemon-champions");
    assert.equal(hub.response.headers.get("x-nextjs-cache"), "MISS", "Refresh pages even if Redis fails");
    redisFails = false;
    await revalidateCatalog(getRevalidationConfig({ REVALIDATION_URL: endpoint, REVALIDATION_SECRET: secret }));
    assert.deepEqual([...deleted].sort(), [...catalogKeys].sort());
    for (const key of keptKeys) assert.ok(!deleted.has(key), "Shared link/Poképaste cache must survive");

    for (const locale of locales) {
      const base = `${locale === "en" ? "" : `/${locale}`}/pokemon-champions`;
      for (const route of routes) {
        const path = base + route;
        const refreshed = await page(path);
        assert.equal(refreshed.response.status, 200, path);
        assert.notEqual(refreshed.response.headers.get("x-nextjs-cache"), "HIT", `Revalidation missed ${path}`);
        assert.equal((await page(path)).response.headers.get("x-nextjs-cache"), "HIT", path);
      }
    }

    await stop(app);
    app = start("");
    await ready(app);
    assert.equal((await fetch(endpoint, { method: "POST", headers: { authorization: `Bearer ${secret}` } })).status, 503);
    console.log("Passed: cache hits, four locales, query-independent pages, authentication, Redis failure, scoped deletion, and page invalidation.");
  } finally {
    await stop(app);
    await new Promise<void>((resolve) => redis.close(() => resolve()));
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error : "Cache test failed");
  process.exitCode = 1;
});
