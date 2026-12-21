# pokeDD

A Pokémon Champions competitive companion — Pokémon / move / ability / item
database, team builder with URL sharing, single-mon analyzer, and a
damage calculator that knows the meta.

🎮 **Live site:** **[www.pokedd.com](https://www.pokedd.com)**
⭐ **If pokeDD is useful, please star this repo!**

## What it does

- **Pokédex** — every Champions-legal Pokémon (`/pokemon-champions/pokemon`)
  with localized names, stats, learnsets, type matchups, and per-mon
  usage % drawn from monthly Smogon ladder dumps.
- **Move / ability / item catalogs** with sortable tables, multi-language
  search, and competitive usage badges.
- **Team Builder** — six slots, no account, share a team via URL. Type
  coverage + defense / offense matrices update live as you tweak.
- **Pokémon Builder** — focus on a single mon: speed tier vs the top 30,
  OHKO probability against the meta (your moves vs theirs), 1v1 outcome
  badges, custom comparison list.
- **Damage Calculator** — full damage formula with weather / terrain /
  screens / status / hazards / ~25 ability modifiers / item modifiers /
  always-crit + multi-hit handling.
- **My Pokémon** — localStorage stash of saved builds, surfaced as a
  floating Poké Ball bottom-left of every page. Load saved builds into
  either builder in one click.
- **Singles + Doubles** — the Nav toggle switches every usage stat
  (top moves / items / abilities / spreads) between the Champions BSS
  and VGC chaos dumps.
- **i18n** — full English / 日本語 / 简体中文 / 繁體中文 support, including
  hand-curated translations for Gen 9 abilities and moves that
  PokeAPI hasn't catalogued.

## Tech stack

| Layer | Choice |
|---|---|
| Framework | [Next.js 16](https://nextjs.org) App Router + Turbopack |
| Language | TypeScript strict |
| Styling | Tailwind v4 |
| i18n | [next-intl v4](https://next-intl.dev/) |
| DB | [Neon Postgres](https://neon.tech) accessed via Prisma 6 |
| Deploy | [Vercel](https://vercel.com) (pdx1 region, co-located with Neon) |
| Data sources | [PokeAPI](https://pokeapi.co) CSV dump + [Smogon](https://www.smogon.com/stats/) chaos JSON |

## Getting started locally

```bash
# 1. Install
npm install

# 2. Set up DB credentials
cp .env.example .env
#   ... then fill in DATABASE_URL (pooled) + DIRECT_URL (unpooled) for Neon

# 3. Pull the public data (PokeAPI CSVs + Smogon Champions chaos JSON)
bash scripts/refresh-data.sh

# 4. Apply migrations + seed
npx prisma migrate deploy
npm run db:import

# 5. Run the dev server
npm run dev
```

Visit `http://localhost:3000` — the app redirects `/` → `/pokemon-champions`.

For deeper architectural notes (framework gotchas, data import pipeline,
debugging recipes), see [`AGENTS.md`](./AGENTS.md).

## Catalog caching

`npm run build` reads Postgres to render the hub, four catalogs, both builders,
and damage calculator in all four languages. Detail pages render on their first
visit. After 24 hours the next visit triggers a background refresh.

Each catalog prerenders the unfiltered table with links to detail pages. The
browser applies searches, filters and sorts from the URL after hydration.
Changing filters updates browser history without a server request. Team Builder
also decodes `?share=` in the browser. Neither search terms nor team payloads
become part of cached HTML. Upstash still caches short links and Poképastes.

To refresh immediately after a catalog import, set a random server-only
`REVALIDATION_SECRET` on the deployment and in the importer's ignored
`.env.local`. Set `REVALIDATION_URL` on the importer to the canonical URL
of that deployment, e.g. `https://www.pokedd.com/api/revalidate`. Use a
different secret and URL for each environment. Leave both unset for an
isolated local database without a running site.

After the database transaction commits, `npm run db:import` sends an
authenticated POST to invalidate catalog entries in Upstash and expire the
rendered pages. Pages regenerate on their next visit. A failed refresh exits
with an error after commit. Retry just the refresh with `npm run cache:revalidate`.
Dry runs skip the hook. To check the cache locally, run `npm run build` followed
by `npm run test:cache`. The test uses a local Redis stub and reads the catalog.

## Contributing

Issues and PRs welcome. Translation fixes especially — Gen 9 abilities
and Champions-specific moves still need community review for accuracy.
If you spot something off in the live site, file an issue with a
screenshot and the page URL.

## Star me

If pokeDD has helped you build a team or won you a game, give the repo
a ⭐ — it helps me prioritize features and translations.

[![Star on GitHub](https://img.shields.io/github/stars/Seancheey/PokeDD?style=social)](https://github.com/Seancheey/PokeDD)

## License

MIT.

## Season M-9 and Regulation M-D

[Ranked Season M-9](https://champions-news.pokemon-home.com/en/page/884.html)
runs from December 2, 2026 at 02:00 UTC through January 6, 2027 at 01:59 UTC.
[Regulation M-D](https://champions-news.pokemon-home.com/en/page/878.html)
runs through March 3, 2027 at 01:59 UTC. Update the season dates separately
in `src/lib/champions-regulation.ts` when the ladder resets.

`prisma/data/champions-md.json` records the [eligible Pokémon](https://web-view.app.pokemonchampions.jp/battle/pages/events/rs179440087330payxlf/en/pokemon.html)
and [178 held items](https://web-view.app.pokemonchampions.jp/battle/pages/events/rs179440087330payxlf/en/item.html).
The app lists 377 Pokémon entries, including separate Mega forms and all four
Squawkabilly colors. The file includes Champions learnsets and Mega stats
for the new additions, plus the [December balance changes](https://champions-news.pokemon-home.com/en/page/882.html).
The importer still uses the M-C form and learnset overrides.

```bash
npm run db:import -- --dry-run  # check catalog inputs without writing
npm run db:import              # replace the catalog in one transaction, keeping short links
node --import tsx scripts/test-regulation.ts
```

The importer prefers M-D singles and doubles statistics independently, then
falls back to the newest available earlier regulation. The UI identifies
the source regulation for rankings. Eligibility is independent of usage.
Use `STATS_ONLY=1 bash scripts/refresh-data.sh` for monthly refreshes on
a configured database to preserve the curated PokeAPI CSVs.
