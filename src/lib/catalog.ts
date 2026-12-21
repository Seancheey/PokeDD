import { POKEMON_TYPES, type PokemonType } from "./types";

export type CatalogName = {
  slug: string;
  label: string;
  search: string;
};

// Keep all four languages searchable, without matching JSON keys like "en".
export function catalogName(
  row: { slug: string; name: string; nameI18n: string },
  label: string,
): CatalogName {
  const names = new Set([row.slug, row.name, label]);
  try {
    for (const name of Object.values(JSON.parse(row.nameI18n))) {
      if (typeof name === "string" && name) names.add(name);
    }
  } catch {
    // Missing translations still leave the slug and fallback name searchable.
  }
  return { slug: row.slug, label, search: [...names].join("\n").toLowerCase() };
}

export function selectedTypes(params: URLSearchParams): PokemonType[] {
  const values = (params.get("type") ?? "").split(",").map((type) => type.trim());
  return POKEMON_TYPES.filter((type) => values.includes(type));
}

export function matchesName(params: URLSearchParams) {
  const q = (params.get("q") ?? "").trim().toLowerCase();
  return (row: CatalogName) => row.search.includes(q);
}

export type CatalogPokemon = CatalogName & {
  dexNo: number;
  spriteUrl: string;
  type1: string;
  type2: string | null;
  usagePct: number;
  rank: number | null;
  source: string | null;
  hp: number;
  atk: number;
  def: number;
  spa: number;
  spd: number;
  spe: number;
  bst: number;
};

export type CatalogMove = CatalogName & {
  type: string;
  category: string;
  power: number | null;
  accuracy: number | null;
  pp: number;
  priority: number;
  usagePct: number;
};

const pokemonFields = {
  dex: "dexNo", name: "label", usage: "usagePct", hp: "hp", atk: "atk",
  def: "def", spa: "spa", spd: "spd", spe: "spe", bst: "bst",
} as const;
const moveFields = {
  name: "label", type: "type", category: "category", power: "power",
  accuracy: "accuracy", pp: "pp", priority: "priority", usage: "usagePct",
} as const;

type Direction = "asc" | "desc";

function compare(a: number | string | null, b: number | string | null, dir: Direction) {
  // Match PostgreSQL's default NULLS LAST (ASC) and NULLS FIRST (DESC).
  if (a === b) return 0;
  const order = a === null || (b !== null && a > b) ? 1 : -1;
  return dir === "asc" ? order : -order;
}

export function filterPokemon(rows: CatalogPokemon[], params: URLSearchParams) {
  const types = selectedTypes(params);
  const key = params.get("sort") ?? "";
  const sort = Object.hasOwn(pokemonFields, key) ? key as keyof typeof pokemonFields : "dex";
  const field = pokemonFields[sort];
  const direction = params.get("dir");
  const dir: Direction = direction === "asc" || direction === "desc"
    ? direction : sort === "dex" || sort === "name" ? "asc" : "desc";
  const pokemon = rows.filter(matchesName(params))
    .filter((p) => types.every((type) => p.type1 === type || p.type2 === type))
    .sort((a, b) => compare(a[field], b[field], dir));
  return { pokemon, types, sort, dir };
}

export function filterMoves(rows: CatalogMove[], params: URLSearchParams) {
  const types = selectedTypes(params);
  const cat = params.get("cat");
  const category = cat === "physical" || cat === "special" || cat === "status" ? cat : null;
  const key = params.get("sort") ?? "";
  const sort = Object.hasOwn(moveFields, key) ? key as keyof typeof moveFields : "usage";
  const field = moveFields[sort];
  const dir: Direction = params.get("dir") === "asc" ? "asc" : "desc";
  const moves = rows.filter(matchesName(params))
    .filter((m) => !category || m.category === category)
    .filter((m) => !types.length || types.some((type) => m.type === type))
    .sort((a, b) => compare(a[field], b[field], dir));
  return { moves, types, category, sort, dir };
}
