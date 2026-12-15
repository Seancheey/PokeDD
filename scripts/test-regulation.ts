/** Run after db:import: node --import tsx scripts/test-regulation.ts */
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { CHAMPIONS_MC_ADDITIONS, CHAMPIONS_MD_ADDITIONS, usageRegulation } from "../src/lib/champions-regulation";
import { EMPTY_TEAM, encodeTeam, decodeTeam } from "../src/lib/team-share";
import { parseShowdownText } from "../src/lib/showdown-import";

const db = new PrismaClient();
async function main() {
  const [pokemon, moves, abilities, items, regulation] = await Promise.all([
    db.pokemon.findMany({ where: { games: { contains: '"pokemon-champions"' } } }),
    db.move.findMany({ select: { slug: true, accuracy: true, effectChance: true } }),
    db.ability.findMany({ select: { slug: true } }),
    db.item.findMany({ where: { games: { contains: '"pokemon-champions"' } } }),
    db.regulation.findUniqueOrThrow({ where: { slug: "reg-m-d" } }),
  ]);
  assert.equal(pokemon.length, 377);
  assert.equal(items.length, 178);
  const additions = new Set<string>([...CHAMPIONS_MC_ADDITIONS, ...CHAMPIONS_MD_ADDITIONS]);
  assert.equal(pokemon.filter((p) => additions.has(p.slug)).length, 67);
  const moveSlugs = new Set(moves.map((m) => m.slug));
  const abilitySlugs = new Set(abilities.map((a) => a.slug));
  for (const p of pokemon) {
    assert.ok(JSON.parse(p.games).includes("pokemon-champions"), p.slug);
    assert.ok(JSON.parse(p.regulations).includes("reg-m-d"), p.slug);
    if (additions.has(p.slug)) {
      for (const locale of ["en", "ja", "zh-Hans", "zh-Hant"]) assert.ok(JSON.parse(p.nameI18n)[locale], `${p.slug}: ${locale}`);
    }
    assert.ok([p.hp, p.atk, p.def, p.spa, p.spd, p.spe].every((stat) => stat > 0), p.slug);
    const learnset: string[] = JSON.parse(p.learnableMoves);
    assert.ok(learnset.length > 0, p.slug);
    assert.ok(learnset.every((move) => moveSlugs.has(move)), p.slug);
    assert.ok(JSON.parse(p.abilities).length > 0, p.slug);
    for (const ability of [...JSON.parse(p.abilities), p.hiddenAbility].filter(Boolean)) assert.ok(abilitySlugs.has(ability), `${p.slug}: ${ability}`);
  }
  const find = (slug: string) => pokemon.find((p) => p.slug === slug)!;
  assert.ok(find("banette") && find("meowstic-female"));
  assert.equal(find("heatran-mega").spa, 175);
  assert.deepEqual(JSON.parse(find("heatran-mega").abilities), ["water-compaction"]);
  assert.deepEqual(JSON.parse(find("greninja-battle-bond").abilities), ["battle-bond"]);
  assert.equal(find("greninja-battle-bond").hiddenAbility, null);
  const tatsugiri = pokemon.filter((p) => p.dexNo === 978);
  assert.equal(tatsugiri.length, 6);
  for (const locale of ["en", "ja", "zh-Hans", "zh-Hant"]) {
    assert.equal(new Set(tatsugiri.map((p) => JSON.parse(p.nameI18n)[locale])).size, 6);
  }
  for (const p of tatsugiri.filter((p) => p.slug.endsWith("-mega"))) {
    assert.deepEqual(JSON.parse(p.abilities), ["special-order"]);
    assert.equal(p.learnableMoves, find(p.slug.slice(0, -5)).learnableMoves);
  }
  for (const [mon, move] of [
    ["dondozo", "order-up"], ["emboar-mega", "slack-off"], ["hydreigon", "roost"],
    ["umbreon", "play-rough"], ["umbreon", "wonder-room"], ["rotom-wash", "psych-up"],
    ["emolga", "tailwind"], ["absol-mega-z", "psych-up"],
  ]) assert.ok(JSON.parse(find(mon).learnableMoves).includes(move), `${mon}: ${move}`);
  for (const slug of ["screech", "steel-wing", "metal-sound", "frost-breath"]) {
    assert.equal(moves.find((m) => m.slug === slug)?.accuracy, 100, slug);
  }
  assert.deepEqual(moves.find((m) => m.slug === "rock-slide"), { slug: "rock-slide", accuracy: 95, effectChance: 20 });
  assert.deepEqual(JSON.parse(find("lucario-mega-z").abilities), ["aura-guard"]);
  assert.equal(find("lucario-mega-z").spe, 151);
  assert.equal(find("garchomp-mega-z").type2, null);
  assert.deepEqual(JSON.parse(find("garchomp-mega-z").abilities), ["levitate"]);
  assert.equal(find("absol-mega-z").type2, "ghost");
  assert.equal(find("golisopod-mega").type2, "steel");
  assert.deepEqual(JSON.parse(find("golisopod-mega").abilities), ["tough-claws"]);
  assert.ok(JSON.parse(find("rillaboom").learnableMoves).includes("grassy-glide"));
  assert.ok(JSON.parse(find("indeedee-female").learnableMoves).includes("follow-me"));
  for (const slug of ["absolite-z", "salamencite", "garchompite-z", "lucarionite-z", "golisopite", "baxcalibrite", "stick", "rocky-helmet", "air-balloon", "red-card", "binding-band", "eject-button", "normal-gem", "terrain-extender", "electric-seed", "psychic-seed", "misty-seed", "grassy-seed"]) {
    assert.ok(items.some((item) => item.slug === slug), slug);
  }
  for (const slug of ["latiasite", "latiosite", "heatranite", "tatsugirinite", "choice-band", "choice-specs",
    "toxic-orb", "flame-orb", "weakness-policy", "assault-vest", "adrenaline-orb", "mirror-herb"]) {
    const item = items.find((i) => i.slug === slug);
    assert.ok(item, slug);
    for (const locale of ["en", "ja", "zh-Hans", "zh-Hant"]) assert.ok(JSON.parse(item.nameI18n)[locale], `${slug}: ${locale}`);
  }
  assert.equal(regulation.validFrom.toISOString(), "2026-12-02T02:00:00.000Z");
  assert.equal(regulation.validTo?.toISOString(), "2027-03-03T01:59:00.000Z");
  assert.equal(usageRegulation('{"doubles":{"source":"smogon-championsvgc2026regmb-0.json"}}'), "M-B");
  assert.equal(usageRegulation('{"doubles":{"source":"smogon-championsvgc2026regmc-0.json"}}'), "M-C");
  assert.equal(usageRegulation("invalid"), null);
  assert.equal(usageRegulation('{"singles":{"source":"smogon-championsbssregmd-0.json"}}'), "M-D");
  assert.equal(EMPTY_TEAM.reg, "M-D");
  const imported = parseShowdownText([
    "Lucario-Mega-Z @ Lucarionite Z\nAbility: Aura Guard\nTimid Nature\n- Aura Sphere\n- Protect",
    "Greninja @ Focus Sash\nAbility: Battle Bond\n- Water Shuriken",
    "Tatsugiri @ Tatsugirinite\nAbility: Commander\n- Muddy Water",
    "Heatran-Mega @ Heatranite\nAbility: Water Compaction\n- Heat Wave",
  ].join("\n\n"), {
    speciesSlugs: new Set(pokemon.map((p) => p.slug)), moveSlugs, abilitySlugs,
    itemSlugs: new Set(items.map((i) => i.slug)),
    learnableBySpecies: new Map(pokemon.map((p) => [p.slug, new Set<string>(JSON.parse(p.learnableMoves))])),
    validAbilitiesBySpecies: new Map(pokemon.map((p) => [p.slug, new Set<string>(JSON.parse(p.abilities))])),
  });
  assert.equal(imported.team.reg, "M-D");
  assert.deepEqual(imported.team.slots.map((s) => s.s), ["lucario-mega-z", "greninja-battle-bond", "tatsugiri-curly", "heatran-mega"]);
  assert.equal(imported.team.slots[0].s, "lucario-mega-z");
  assert.equal(imported.team.slots[0].i, "lucarionite-z");
  assert.deepEqual(imported.warnings, []);
  assert.deepEqual(await decodeTeam(await encodeTeam(imported.team)), imported.team);
  const old = { ...EMPTY_TEAM, reg: "M-C", slots: [{ s: "staraptor", i: "staraptorite" }] };
  const restored = await decodeTeam(await encodeTeam(old));
  assert.equal(restored?.reg, "M-C");
  assert.equal(restored?.slots[0].i, "staraptite");
  console.log("M-D passed: roster, held items, balance patch, locales, dates, imports and team sharing.");
}
main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => db.$disconnect());
