/** Run with node --import tsx scripts/test-catalog.ts. No database needed. */
import assert from "node:assert/strict";
import {
  catalogName, filterMoves, filterPokemon, matchesName, type CatalogMove, type CatalogPokemon,
} from "../src/lib/catalog";

const name = catalogName({
  slug: "incineroar", name: "Incineroar",
  nameI18n: JSON.stringify({ en: "Incineroar", ja: "ガオガエン", "zh-Hans": "炽焰咆哮虎", "zh-Hant": "熾焰咆哮虎" }),
}, "ガオガエン");
for (const q of ["INCINEROAR", "ガオガエン", "炽焰咆哮虎", "熾焰咆哮虎"]) {
  assert.ok(matchesName(new URLSearchParams({ q }))(name));
}
assert.ok(!matchesName(new URLSearchParams("q=zh-Hans"))(name));
const fallback = catalogName({ name: "Mr. Mime", nameI18n: "{", slug: "mr-mime" }, "Mr. Mime");
assert.ok(matchesName(new URLSearchParams("q=mr-mime"))(fallback));

const mon: CatalogPokemon = {
  ...name, dexNo: 727, type1: "fire", type2: "dark", hp: 95, atk: 115, def: 90,
  spa: 80, spd: 90, spe: 60, bst: 530, usagePct: 1, rank: 1, source: null, spriteUrl: "",
};
const pokemon = [mon, { ...mon, dexNo: 4, type2: null, bst: 309 }];
const mons = (query: string) => filterPokemon(pokemon, new URLSearchParams(query)).pokemon;
assert.deepEqual(mons("type=fire,dark,dark"), [mon]);
assert.deepEqual(mons("type=fire,dark,water"), []);
assert.equal(mons("sort=bst")[0].dexNo, 727);
assert.equal(mons("sort=bst&dir=asc")[0].dexNo, 4);
assert.equal(mons("sort=constructor")[0].dexNo, 4);

const move: CatalogMove = {
  slug: "earthquake", label: "Earthquake", search: "earthquake", type: "ground",
  category: "physical", power: 100, accuracy: 100, pp: 10, priority: 0, usagePct: 4,
};
const moves = [move, { ...move, type: "fire", power: 30 }, { ...move, category: "status", power: null }];
const filtered = (query: string) => filterMoves(moves, new URLSearchParams(query)).moves;
assert.deepEqual(filtered("type=fire,ground&cat=physical&sort=power&dir=asc"), [moves[1], move]);
assert.deepEqual(filtered("type=ground&cat=physical&q=EARTH"), [move]);
assert.deepEqual(filtered("cat=special"), []);
assert.equal(filtered("sort=power&dir=asc").at(-1)?.power, null);
assert.equal(filtered("sort=power&dir=desc")[0].power, null);
assert.equal(moves[0], move, "Sorting must not mutate the shared catalog");
console.log("Catalog searches, multilingual aliases, type filters, categories and sorting passed.");
