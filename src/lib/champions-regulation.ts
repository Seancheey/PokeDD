// Official announcements and roster checked 2026-12-14. Ranked seasons and
// regulations have separate end dates; M-D continues after Season M-9 ends.
export const CURRENT_SEASON = "M-9";
export const CURRENT_SEASON_START = "2026-12-02T02:00:00Z";
export const CURRENT_SEASON_END = "2027-01-06T01:59:00Z";
export const CURRENT_SEASON_SOURCE = "https://champions-news.pokemon-home.com/en/page/884.html";
export const CURRENT_REGULATION = "M-D";
export const CURRENT_REGULATION_SLUG = "reg-m-d";
export const CURRENT_REGULATION_START = "2026-12-02T02:00:00Z";
export const CURRENT_REGULATION_END = "2027-03-03T01:59:00Z";
export const CURRENT_REGULATION_SOURCE = "https://champions-news.pokemon-home.com/en/page/878.html";

export const CHAMPIONS_MD_MEGAS = [
  "latias-mega", "latios-mega", "heatran-mega", "tatsugiri-curly-mega",
  "tatsugiri-droopy-mega", "tatsugiri-stretchy-mega",
] as const;

// 24 new roster entries, counting Battle Bond Greninja separately. Alternate
// Tatsugiri forms and Mega forms bring the database additions to 32.
export const CHAMPIONS_MD_ADDITIONS = [
  "grumpig", "flygon", "zangoose", "seviper", "kecleon", "regirock",
  "regice", "registeel", "latias", "latios", "porygon-z", "heatran",
  "regigigas", "cryogonal", "cobalion", "terrakion", "virizion",
  "greninja-battle-bond", "regieleki", "regidrago", "grafaiai", "flamigo",
  "dondozo", "tatsugiri-curly", "tatsugiri-droopy", "tatsugiri-stretchy",
  ...CHAMPIONS_MD_MEGAS,
] as const;

// Older teams may contain provisional names or compact Smogon IDs.
const legacyStones = new Map([
  ["staraptorite", "staraptite"], ["scolipedite", "scolipite"],
  ["scraftite", "scraftinite"], ["barbaraclite", "barbaracite"],
  ["raichunitex", "raichunite-x"], ["raichunitey", "raichunite-y"],
]);

export function championsItemSlug(slug: string): string {
  return legacyStones.get(slug) ?? slug;
}

// Include both genders, both Toxtricity forms and all four Squawkabilly colors.
export const CHAMPIONS_MC_ADDITIONS = [
  "wigglytuff",
  "persian",
  "persian-alola",
  "farfetchd",
  "mr-mime",
  "swalot",
  "salamence",
  "gogoat",
  "golisopod",
  "rillaboom",
  "cinderace",
  "inteleon",
  "thievul",
  "toxtricity-amped",
  "toxtricity-low-key",
  "grapploct",
  "perrserker",
  "sirfetchd",
  "pincurchin",
  "indeedee-male",
  "indeedee-female",
  "pawmot",
  "arboliva",
  "squawkabilly-green-plumage",
  "squawkabilly-blue-plumage",
  "squawkabilly-yellow-plumage",
  "squawkabilly-white-plumage",
  "mabosstiff",
  "baxcalibur",
  "absol-mega-z",
  "salamence-mega",
  "garchomp-mega-z",
  "lucario-mega-z",
  "golisopod-mega",
  "baxcalibur-mega"
] as const;

export const CHAMPIONS_MC_MEGAS = [
  "absol-mega-z",
  "salamence-mega",
  "garchomp-mega-z",
  "lucario-mega-z",
  "golisopod-mega",
  "baxcalibur-mega"
] as const;

// Read the actual imported source; historical statistics must retain their label.
export function usageRegulation(usageStats: string): string | null {
  try {
    const stats = JSON.parse(usageStats);
    const source = stats.doubles?.source ?? stats.singles?.source ?? stats.source;
    const match = typeof source === "string" ? source.match(/regm([a-z])/i) : null;
    return match ? `M-${match[1].toUpperCase()}` : null;
  } catch {
    return null;
  }
}
