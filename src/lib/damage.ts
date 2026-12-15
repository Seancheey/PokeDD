/**
 * Damage formula for Pokémon Champions (Gen 6+ shape).
 *
 * Covers:
 *   - STAB
 *   - Type effectiveness (incl. ability-driven immunities/resistances)
 *   - Stat stages (-6..+6), with crit-ignores semantics
 *   - Nature multipliers (×1.1 / ×0.9)
 *   - Status conditions (burn × 0.5 on physical, paralysis speed handled separately)
 *   - Weather (sun/rain/sand/snow) and Terrain (electric/grassy/psychic/misty)
 *   - Screens (Reflect / Light Screen / Aurora Veil) with doubles 2/3 modifier
 *   - Helping Hand × 1.5
 *   - Spread (doubles, multi-target) × 0.75
 *   - Crit × 1.5 with Gen 6+ rules (ignores adverse stat changes)
 *   - 16-roll variance (85–100%)
 *   - Selected ability modifiers — Intimidate (passive lookup elsewhere; here
 *     we accept the resulting Atk stage), Adaptability, Tough Claws (treated as
 *     "contact-ish"), Strong Jaw / Mega Launcher / Iron Fist / Punk Rock /
 *     Technician / Tinted Lens / Sheer Force / Transistor / Dragon's Maw /
 *     Fire Mane (Mega Pyroar, always-on ×1.5 Fire) / Eelevate (Mega Eelektross,
 *     Levitate-like Ground immunity) /
 *     Aerilate-family / Filter / Solid Rock / Prism Armor / Multiscale /
 *     Ice Scales / Punk Rock (def) / Fluffy / Heatproof / Thick Fat /
 *     Water Absorb / Volt Absorb / Flash Fire / Storm Drain / Lightning Rod /
 *     Sap Sipper / Motor Drive / Levitate / Dry Skin / Wonder Guard
 *   - Mold Breaker / Teravolt / Turboblaze — ignores the defender's ability
 *     (Multiscale, Levitate, Thick Fat, Filter, Wonder Guard, absorbs, …)
 *   - Item modifiers — Life Orb / Choice Band / Choice Specs / Expert Belt /
 *     Assault Vest / Eviolite / type-boost plates (×1.2 if matching attacker
 *     move type) / Muscle Band / Wise Glasses / Metronome (×1.0–2.0 by
 *     consecutive use) / Iron Ball (grounds defender → Ground hits Flying/Levitate)
 *   - Defender hazard chip (Stealth Rock + Spikes layers + Toxic Spikes)
 *
 * Deliberately NOT modeled (yet):
 *   - Tera type (Champions disables Terastallization in PRD)
 *   - Z-moves / Dynamax (Champions doesn't ship these)
 *   - Move flags (punch/bite/sound/pulse) — approximated by hardcoded slug lists
 */

import type { PokemonType } from "./types";
import { effectivenessAgainst } from "./type-chart";

const LEVEL = 50;

// ─── Natures ─────────────────────────────────────────────────────────────────

export type Nature =
  | "Hardy" | "Lonely" | "Adamant" | "Naughty" | "Brave"
  | "Bold" | "Docile" | "Impish" | "Lax" | "Relaxed"
  | "Modest" | "Mild" | "Bashful" | "Rash" | "Quiet"
  | "Calm" | "Gentle" | "Careful" | "Sassy" | "Quirky"
  | "Timid" | "Hasty" | "Jolly" | "Naive" | "Serious";

type StatKey = "atk" | "def" | "spa" | "spd" | "spe";

// Each entry: [up, down]
const NATURE_TABLE: Record<Nature, [StatKey | null, StatKey | null]> = {
  Hardy: [null, null], Docile: [null, null], Bashful: [null, null],
  Quirky: [null, null], Serious: [null, null],

  Lonely:  ["atk", "def"], Adamant: ["atk", "spa"], Naughty: ["atk", "spd"], Brave:   ["atk", "spe"],
  Bold:    ["def", "atk"], Impish:  ["def", "spa"], Lax:     ["def", "spd"], Relaxed: ["def", "spe"],
  Modest:  ["spa", "atk"], Mild:    ["spa", "def"], Rash:    ["spa", "spd"], Quiet:   ["spa", "spe"],
  Calm:    ["spd", "atk"], Gentle:  ["spd", "def"], Careful: ["spd", "spa"], Sassy:   ["spd", "spe"],
  Timid:   ["spe", "atk"], Hasty:   ["spe", "def"], Jolly:   ["spe", "spa"], Naive:   ["spe", "spd"],
};

export const NATURES: readonly Nature[] = Object.keys(NATURE_TABLE) as Nature[];

/** Returns the stat raised (+10%) and lowered (-10%) by a nature, or nulls for neutral. */
export function natureEffect(nat: Nature): { up: StatKey | null; down: StatKey | null } {
  const [up, down] = NATURE_TABLE[nat];
  return { up, down };
}

function natureMult(nat: Nature, stat: StatKey): number {
  const [up, down] = NATURE_TABLE[nat];
  if (up === stat) return 1.1;
  if (down === stat) return 0.9;
  return 1;
}

// ─── Stat computation ────────────────────────────────────────────────────────

/**
 * Stat at level 50 with Champions' Stat Point system.
 * Champions has no editable IVs; neutral non-HP stats are base + 20 + SP,
 * and HP is base + 75 + SP. Nature applies after Stat Points for non-HP.
 */
export function computeStat(
  base: number,
  vp: number,
  nature: Nature,
  stat: StatKey,
  isHp = false,
): number {
  const statPoints = Math.max(0, Math.min(32, Math.floor(vp)));
  if (isHp) return base + 75 + statPoints;
  return Math.floor((base + 20 + statPoints) * natureMult(nature, stat));
}

// Show the entry boost as an editable stage so it can be reset after Haze.
export function initialSpAttackStage(ability: string): number {
  return ability === "special-order" ? 1 : 0;
}

/** Stat-stage multiplier per Gen 6+ rules. */
export function stageFactor(stage: number): number {
  const s = Math.max(-6, Math.min(6, stage));
  if (s >= 0) return (2 + s) / 2;
  return 2 / (2 - s);
}

// ─── Field types ─────────────────────────────────────────────────────────────

export type Weather = "none" | "sun" | "rain" | "sand" | "snow";
export type Terrain = "none" | "electric" | "grassy" | "psychic" | "misty";
export type Status = "none" | "burn" | "paralysis" | "poison" | "toxic" | "sleep" | "freeze";
export type Screens = { reflect: boolean; lightScreen: boolean; auroraVeil: boolean };
export type Hazards = {
  stealthRock: boolean;
  spikes: 0 | 1 | 2 | 3;
  toxicSpikes: 0 | 1 | 2;
};

// ─── Move flag heuristics ────────────────────────────────────────────────────
// We don't yet ingest move flags. Approximate via slug patterns.

const CONTACT_MOVES = new Set<string>([
  "flare-blitz", "knock-off", "fake-out", "u-turn", "close-combat", "wild-charge",
  "dragon-claw", "play-rough", "iron-head", "double-edge", "outrage",
  // ... not exhaustive
]);
const PUNCH_MOVES = new Set([
  "ice-punch", "fire-punch", "thunder-punch", "drain-punch", "focus-punch",
  "mach-punch", "bullet-punch", "shadow-punch", "sky-uppercut", "dynamic-punch",
  "hammer-arm", "meteor-mash", "comet-punch", "power-up-punch",
]);
const BITE_MOVES = new Set([
  "crunch", "fire-fang", "ice-fang", "thunder-fang", "poison-fang", "bite",
  "psychic-fangs", "hyper-fang", "jaw-lock",
]);
const PULSE_MOVES = new Set([
  "water-pulse", "dragon-pulse", "dark-pulse", "aura-sphere", "origin-pulse",
  "heal-pulse", "terrain-pulse",
]);
const SOUND_MOVES = new Set([
  "hyper-voice", "boomburst", "overdrive", "snarl", "round", "echoed-voice",
  "uproar", "growl", "screech", "sing", "supersonic", "perish-song",
  "metal-sound", "chatter", "relic-song", "noble-roar",
]);
// Slicing moves — boosted ×1.5 by the Sharpness ability (Gen 9).
const SLICING_MOVES = new Set([
  "aerial-ace", "air-cutter", "air-slash", "aqua-cutter", "behemoth-blade",
  "bitter-blade", "ceaseless-edge", "cross-poison", "cut", "fury-cutter",
  "kowtow-cleave", "leaf-blade", "night-slash", "population-bomb", "psyblade",
  "psycho-cut", "razor-leaf", "razor-shell", "sacred-sword", "secret-sword",
  "slash", "solar-blade", "stone-axe", "x-scissor",
]);
const SECONDARY_EFFECT_MOVES = new Set([
  // moves with non-100% secondary effects that benefit Sheer Force
  "ice-beam", "thunderbolt", "flamethrower", "shadow-ball", "sludge-bomb",
  "earth-power", "iron-head", "fire-blast", "psychic", "ancient-power",
  "rock-slide", "air-slash", "play-rough", "moonblast", "discharge", "ominous-wind",
]);
const RECOIL_MOVES = new Set([
  "double-edge", "flare-blitz", "wild-charge", "head-charge", "head-smash",
  "submission", "take-down", "wood-hammer", "volt-tackle",
]);
// Moves that always land a critical hit (1.5× damage built in).
const ALWAYS_CRIT_MOVES = new Set([
  "flower-trick",     // 千变万花 — Hisuian Lilligant signature
  "surging-strikes",  // Urshifu-Rapid-Strike signature
  "wicked-blow",      // Urshifu-Single-Strike signature
  "frost-breath",
  "storm-throw",
  "zippy-zap",
]);

// Multi-hit moves. `hits` is the strike count for the `fixed` kind (the
// increasing-power 3-hitters are modeled as N equal strikes). Variable-hit
// kinds (`twoToFive`, `tenStop`) derive their full hit-count distribution in
// multiHitDistribution(); calc() then convolves it with each strike's
// independent damage roll to get the true total-damage distribution.
type MultiHitKind = "fixed" | "twoToFive" | "tenStop";
const MULTI_HIT_MOVES: Record<string, { kind: MultiHitKind; hits: number }> = {
  // Always 2 hits (multiplier 2)
  "double-hit":       { kind: "fixed", hits: 2 },
  "double-kick":      { kind: "fixed", hits: 2 },
  "bonemerang":       { kind: "fixed", hits: 2 },
  "gear-grind":       { kind: "fixed", hits: 2 },
  "dual-chop":        { kind: "fixed", hits: 2 },
  "dual-wingbeat":    { kind: "fixed", hits: 2 },
  "dragon-darts":     { kind: "fixed", hits: 2 },
  "twin-beam":        { kind: "fixed", hits: 2 },
  "tachyon-cutter":   { kind: "fixed", hits: 2 },
  "double-iron-bash": { kind: "fixed", hits: 2 },
  // Always 3 hits
  "surging-strikes":  { kind: "fixed", hits: 3 },
  "triple-dive":      { kind: "fixed", hits: 3 },
  "water-shuriken":   { kind: "fixed", hits: 3 },
  // Increasing-power 3-hit moves: per-hit BP = base × (1, 2, 3) → effective ×6
  "triple-axel":      { kind: "fixed", hits: 6 }, // 三旋击 — 20 + 40 + 60 = 120
  "triple-kick":      { kind: "fixed", hits: 6 }, // 10 + 20 + 30 = 60
  // 2-5 hit distribution. Expected hits without Skill Link:
  // 35% × 2 + 35% × 3 + 15% × 4 + 15% × 5 = 3.1
  "bullet-seed":      { kind: "twoToFive", hits: 0 },
  "icicle-spear":     { kind: "twoToFive", hits: 0 },
  "pin-missile":      { kind: "twoToFive", hits: 0 },
  "rock-blast":       { kind: "twoToFive", hits: 0 },
  "bone-rush":        { kind: "twoToFive", hits: 0 },
  "scale-shot":       { kind: "twoToFive", hits: 0 },
  "tail-slap":        { kind: "twoToFive", hits: 0 },
  "fury-attack":      { kind: "twoToFive", hits: 0 },
  "arm-thrust":       { kind: "twoToFive", hits: 0 },
  "fury-swipes":      { kind: "twoToFive", hits: 0 },
  "spike-cannon":     { kind: "twoToFive", hits: 0 },
  "barrage":          { kind: "twoToFive", hits: 0 },
  "comet-punch":      { kind: "twoToFive", hits: 0 },
  "double-slap":      { kind: "twoToFive", hits: 0 },
  // 1-10 hits, 90% per-hit accuracy, stop-on-miss — Population Bomb.
  "population-bomb":  { kind: "tenStop", hits: 0 },
};

// Hit-count probability distribution, conditional on the move connecting.
// Returns null for single-strike moves. Each entry is [hitCount, probability]
// and the probabilities sum to 1. This replaces the old "expected hits ×
// single roll" shortcut so the caller can build the true damage distribution.
function multiHitDistribution(
  slug: string,
  ability?: string,
  item?: string,
): Array<[number, number]> | null {
  const m = MULTI_HIT_MOVES[slug];
  if (!m) return null;
  const skillLink = ability === "skill-link";
  const loadedDice = item === "loaded-dice";

  // Fixed-hit moves (incl. the increasing-power 3-hitters modeled as N equal
  // strikes — same expected total, and each strike still rolls independently).
  if (m.kind === "fixed") return [[m.hits, 1]];

  if (m.kind === "twoToFive") {
    if (skillLink) return [[5, 1]];
    if (loadedDice) return [[4, 0.5], [5, 0.5]]; // always 4-5
    // Canonical Gen 5+ distribution → E = 3.0.
    return [[2, 0.375], [3, 0.375], [4, 0.125], [5, 0.125]];
  }

  // tenStop: Population Bomb — up to 10 strikes, each rolling its own accuracy
  // check, stopping on the first miss.
  if (skillLink) return [[10, 1]];
  if (loadedDice) {
    // Loaded Dice ignores the accuracy checks and lands 4-10 strikes; modeled
    // as uniform over 4-10 (E = 7).
    return Array.from({ length: 7 }, (_, i) => [i + 4, 1 / 7] as [number, number]);
  }
  // Per-hit accuracy is 90%, lifted to 99% by Wide Lens (×1.1). Conditional on
  // the first strike landing, the number of strikes k follows
  //   P(k) = p^(k-1)·(1-p)  for k = 1..9,   P(10) = p^9.
  // Its mean Σ_{m=0..9} p^m = (1-p^10)/(1-p) is 6.51 at p=0.9 and 9.56 at 0.99.
  const p = item === "wide-lens" ? 0.99 : 0.9;
  const dist: Array<[number, number]> = [];
  for (let k = 1; k <= 9; k++) dist.push([k, Math.pow(p, k - 1) * (1 - p)]);
  dist.push([10, Math.pow(p, 9)]);
  return dist;
}

// Discrete convolution of two integer-valued probability mass functions.
function convolvePmf(a: Map<number, number>, b: Map<number, number>): Map<number, number> {
  const out = new Map<number, number>();
  for (const [va, pa] of a) {
    for (const [vb, pb] of b) {
      const v = va + vb;
      out.set(v, (out.get(v) ?? 0) + pa * pb);
    }
  }
  return out;
}

// Build the total-damage distribution from the single-hit damage and a
// hit-count distribution. Each strike rolls its own independent 85-100%
// variance, so the sum of several strikes concentrates around its mean far
// more tightly than a single ±15% band would suggest. Returns 16 ascending
// stratified quantiles (preserving the existing 16-bar UI and the
// "fraction of rolls that KO" estimate) plus the true min/max of the sum.
function buildRollDistribution(
  singleHitDmg: number,
  hitDist: Array<[number, number]> | null,
): { rolls: number[]; min: number; max: number } {
  // Single strike (or non-multi-hit): the 16 rolls ARE the damage values.
  if (!hitDist || (hitDist.length === 1 && hitDist[0][0] === 1)) {
    const rolls: number[] = [];
    for (let r = 85; r <= 100; r++) rolls.push(Math.floor((singleHitDmg * r) / 100));
    return { rolls, min: rolls[0], max: rolls[rolls.length - 1] };
  }

  // Per-hit damage pmf — 16 equally likely values (ties merged).
  const perHit = new Map<number, number>();
  for (let r = 85; r <= 100; r++) {
    const v = Math.floor((singleHitDmg * r) / 100);
    perHit.set(v, (perHit.get(v) ?? 0) + 1 / 16);
  }

  // Total pmf = Σ_h P(h) · (h-fold convolution of the per-hit pmf).
  const maxHits = Math.max(...hitDist.map(([h]) => h));
  const probByHits = new Map(hitDist);
  let conv = new Map<number, number>([[0, 1]]);
  const total = new Map<number, number>();
  for (let h = 1; h <= maxHits; h++) {
    conv = convolvePmf(conv, perHit);
    const ph = probByHits.get(h);
    if (ph) for (const [dmg, pr] of conv) total.set(dmg, (total.get(dmg) ?? 0) + pr * ph);
  }

  // Cumulative distribution, then 16 stratified quantiles at q = (i+0.5)/16.
  const sorted = [...total.entries()].sort((a, b) => a[0] - b[0]);
  let acc = 0;
  const cdf: Array<[number, number]> = sorted.map(([v, pr]) => [v, (acc += pr)]);
  const rolls: number[] = [];
  let j = 0;
  for (let i = 0; i < 16; i++) {
    const q = (i + 0.5) / 16;
    while (j < cdf.length - 1 && cdf[j][1] < q) j++;
    rolls.push(cdf[j][0]);
  }
  return { rolls, min: sorted[0][0], max: sorted[sorted.length - 1][0] };
}

function isContact(slug: string): boolean { return CONTACT_MOVES.has(slug); }
function isPunch(slug: string): boolean { return PUNCH_MOVES.has(slug); }
function isBite(slug: string): boolean { return BITE_MOVES.has(slug); }
function isPulse(slug: string): boolean { return PULSE_MOVES.has(slug); }
function isSound(slug: string): boolean { return SOUND_MOVES.has(slug); }
function isSlicing(slug: string): boolean { return SLICING_MOVES.has(slug); }
function hasSecondary(slug: string): boolean { return SECONDARY_EFFECT_MOVES.has(slug); }
function isRecoil(slug: string): boolean { return RECOIL_MOVES.has(slug); }

// ─── Item → boosted type tables ──────────────────────────────────────────────
// Type-enhancing items and plates: ×1.2 to damage when the move type matches.
// Mirrors Smogon damage calc (TypeEnhancingItems). Applied as a final damage
// multiplier, not a base-power one — for our integer-floor numbers the two are
// equivalent within ±1 at typical scales.

const TYPE_BOOST_ITEMS: Record<string, PokemonType> = {
  // Type-specific items
  "silk-scarf":     "normal",
  "charcoal":       "fire",
  "mystic-water":   "water",
  "magnet":         "electric",
  "miracle-seed":   "grass",
  "never-melt-ice": "ice",
  "black-belt":     "fighting",
  "poison-barb":    "poison",
  "soft-sand":      "ground",
  "sharp-beak":     "flying",
  "twisted-spoon":  "psychic",
  "silver-powder":  "bug",
  "hard-stone":     "rock",
  "spell-tag":      "ghost",
  "dragon-fang":    "dragon",
  "black-glasses":  "dark",
  "metal-coat":     "steel",
  "fairy-feather":  "fairy",
  // Plates (Arceus + Judgment; +1.2 to held type for any user)
  "flame-plate":   "fire",
  "splash-plate":  "water",
  "zap-plate":     "electric",
  "meadow-plate":  "grass",
  "icicle-plate":  "ice",
  "fist-plate":    "fighting",
  "toxic-plate":   "poison",
  "earth-plate":   "ground",
  "sky-plate":     "flying",
  "mind-plate":    "psychic",
  "insect-plate":  "bug",
  "stone-plate":   "rock",
  "spooky-plate":  "ghost",
  "draco-plate":   "dragon",
  "dread-plate":   "dark",
  "iron-plate":    "steel",
  "pixie-plate":   "fairy",
};

/**
 * Species-locked orbs / dews / similar gear that boosts specific types by ×1.2
 * but only when the rightful holder is wielding them.
 *
 * Each entry is `{ types, holders }`: any of these types on a move, by any of
 * those species, yields ×1.2.
 */
const SPECIES_TYPE_ORBS: Array<{
  item: string;
  types: PokemonType[];
  holders: Set<string>;
}> = [
  {
    item: "adamant-orb",
    types: ["dragon", "steel"],
    holders: new Set(["dialga", "dialga-origin"]),
  },
  {
    item: "lustrous-orb",
    types: ["dragon", "water"],
    holders: new Set(["palkia", "palkia-origin"]),
  },
  {
    item: "griseous-orb",
    types: ["dragon", "ghost"],
    holders: new Set(["giratina-origin"]),
  },
  {
    item: "soul-dew",
    types: ["dragon", "psychic"],
    holders: new Set(["latios", "latias"]),
  },
];

/**
 * Doubles a base offensive stat for the rightful holder.
 * Light Ball doubles BOTH Atk and SpA for Pikachu.
 * Thick Club doubles Atk for Cubone/Marowak (incl. Alolan).
 * Deep Sea Tooth doubles SpA for Clamperl.
 */
function speciesStatItem(
  item: string | undefined,
  slug: string | undefined,
  kind: "atk" | "spa",
): number {
  if (!item || !slug) return 1;
  if (item === "light-ball" && slug === "pikachu") return 2;
  if (item === "thick-club" && (slug === "cubone" || slug === "marowak" || slug === "marowak-alola")) {
    return kind === "atk" ? 2 : 1;
  }
  if (item === "deep-sea-tooth" && slug === "clamperl") {
    return kind === "spa" ? 2 : 1;
  }
  return 1;
}

/** Defender-side Deep Sea Scale: ×2 SpD for Clamperl. */
function speciesDefenseItem(
  item: string | undefined,
  slug: string | undefined,
  kind: "def" | "spd",
): number {
  if (!item || !slug) return 1;
  if (item === "deep-sea-scale" && slug === "clamperl") {
    return kind === "spd" ? 2 : 1;
  }
  return 1;
}

// ─── Type-resist berries (defender-side, ×0.5 on SE matching-type hit) ───────
// Chilan Berry is special: always halves Normal-type damage regardless of
// effectiveness. All others trigger only when the move is super-effective.
// (Ripen ability quarters instead of halves, but Bounsweet line isn't in Reg
// M-A — skipping that case until it matters.)

const TYPE_RESIST_BERRIES: Record<string, PokemonType> = {
  "occa-berry":    "fire",
  "passho-berry":  "water",
  "wacan-berry":   "electric",
  "rindo-berry":   "grass",
  "yache-berry":   "ice",
  "chople-berry":  "fighting",
  "kebia-berry":   "poison",
  "shuca-berry":   "ground",
  "coba-berry":    "flying",
  "payapa-berry":  "psychic",
  "tanga-berry":   "bug",
  "charti-berry":  "rock",
  "kasib-berry":   "ghost",
  "haban-berry":   "dragon",
  "colbur-berry":  "dark",
  "babiri-berry":  "steel",
  "roseli-berry":  "fairy",
  "chilan-berry":  "normal", // always; not SE-gated
};

// ─── Variable-BP / stat-target move tables ───────────────────────────────────
// Stat-target overrides — the move uses a different stat than its category implies.

/** Special moves that hit the defender's *Def* (not SpD). */
const SPECIAL_USE_DEF_FOR_DEFENDER = new Set([
  "psyshock", "psystrike", "secret-sword",
]);

/** Physical move that uses the user's *Def* in place of Atk. */
const PHYS_USE_USER_DEF = new Set(["body-press"]);

/** Physical move that uses the *defender's* Atk in place of user's Atk. */
const PHYS_USE_DEFENDER_ATK = new Set(["foul-play"]);

// ─── Inputs / outputs ────────────────────────────────────────────────────────

export type CalcInput = {
  attacker: {
    /** Species slug — optional; needed only for species-specific items
     *  (Light Ball / Thick Club / Deep Sea Tooth / Adamant Orb / Soul Dew / …). */
    slug?: string;
    types: [PokemonType, PokemonType | null];
    atk: number;   // base
    spa: number;   // base
    /** Optional — needed only for Body Press (uses user's Def for offense). */
    def?: number;
    spd?: number;
    /** Optional — needed only for speed-ratio moves (Electro Ball, Gyro Ball). */
    spe?: number;
    vpAtk: number;
    vpSpa: number;
    vpDef?: number;
    vpSpd?: number;
    vpSpe?: number;
    /** Hectograms (PokeAPI native). Needed for Heavy Slam / Heat Crash. */
    weight?: number;
    nature: Nature;
    ability?: string;
    item?: string;
    /** Consecutive-use count for the Metronome item (0 = first use → ×1.0,
     *  capped at 5 → ×2.0). Ignored unless item === "metronome". */
    metronomeStacks?: number;
    /** Flash Fire's activated boost remains after Mega Evolution in Champions. */
    fireBoost?: boolean;
    status: Status;
    stageAtk: number; // -6..+6
    stageSpa: number;
    stageDef?: number;
    stageSpd?: number;
  };
  defender: {
    slug?: string;
    types: [PokemonType, PokemonType | null];
    hp: number;    // base
    def: number;   // base
    spd: number;   // base
    /** Optional — needed only for Foul Play (uses defender's Atk for offense). */
    atk?: number;
    spa?: number;
    /** Optional — needed only for speed-ratio moves (Electro Ball, Gyro Ball). */
    spe?: number;
    vpHp: number;
    vpDef: number;
    vpSpd: number;
    vpAtk?: number;
    vpSpa?: number;
    vpSpe?: number;
    /** Hectograms (PokeAPI native). Needed for Low Kick / Grass Knot / Heavy Slam. */
    weight?: number;
    nature: Nature;
    ability?: string;
    item?: string;
    /** Optional — needed only for Hex / Wake-Up Slap / Smelling Salts. */
    status?: Status;
    stageDef: number;
    stageSpd: number;
    stageAtk?: number;
    stageSpa?: number;
    hpPct: number;     // 1-100; affects Multiscale, hazard chip
  };
  move: {
    slug: string;
    type: PokemonType;
    category: "physical" | "special";
    power: number;
    targetShape: string; // "all-adjacent" etc.
  };
  field: {
    weather: Weather;
    terrain: Terrain;
    format: "singles" | "doubles";
    spread?: boolean;
    crit: boolean;
    helpingHand: boolean;
    screens: Screens;
    hazards: Hazards;
  };
};

export type CalcOutput = {
  rolls: number[];
  min: number;
  max: number;
  defenderMaxHp: number;
  minPct: number;
  maxPct: number;
  stab: number;
  effectiveness: number;
  hazardChipPct: number;
  /** Human-readable trace of applied modifiers */
  notes: string[];
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

const SPREAD_SHAPES = new Set(["all-adjacent", "spread"]);

function isGrounded(types: [PokemonType, PokemonType | null], ability?: string): boolean {
  if (types[0] === "flying" || types[1] === "flying") return false;
  if (ability === "levitate") return false;
  if (ability === "eelevate") return false; // Champions Mega Eelektross — Levitate-like
  return true;
}

function hazardChipPct(defender: CalcInput["defender"], hazards: Hazards): number {
  let pct = 0;
  if (hazards.stealthRock) {
    const eff = effectivenessAgainst("rock", defender.types.filter((t): t is PokemonType => !!t));
    // SR damage: 12.5% × effectiveness multiplier
    pct += 12.5 * eff;
  }
  const grounded = isGrounded(defender.types, defender.ability);
  if (grounded) {
    const spikesPct = [0, 12.5, 16.6, 25][hazards.spikes];
    pct += spikesPct;
  }
  return Math.min(pct, 100);
}

// ─── Mold Breaker family ─────────────────────────────────────────────────────
// These attacker abilities ignore the defender's ability while the move lands —
// so Multiscale, Levitate, Thick Fat, Flash Fire, Filter, Wonder Guard, etc.
// all stop applying. Every defender ability the calc models defensively is
// bypassable, so we simply blank the defender ability when one is active.
const MOLD_BREAKER_ABILITIES = new Set(["mold-breaker", "teravolt", "turboblaze"]);

// ─── Variable base-power resolver ────────────────────────────────────────────
// Moves whose BP depends on attacker/defender state. PokeAPI lists these with
// NULL power; we compute the in-battle BP here. Returns null if the move's BP
// isn't state-dependent (caller falls back to move.power).

/** Slugs whose base power is computed from battle state (see resolveVariableBP). */
export const VARIABLE_POWER_MOVES = new Set<string>([
  "heavy-slam", "heat-crash",
  "low-kick", "grass-knot",
  "hard-press", "crush-grip", "wring-out",
  "gyro-ball", "electro-ball",
  "return", "frustration", "pika-papow", "veevee-volley",
  "stored-power", "power-trip", "punishment",
  "flail", "reversal",
]);

/** True if the move's BP is state-dependent (PokeAPI ships it with NULL power). */
export function isVariablePowerMove(slug: string): boolean {
  return VARIABLE_POWER_MOVES.has(slug);
}

function resolveVariableBP(input: CalcInput): { bp: number; note: string } | null {
  const { attacker: a, defender: d, move } = input;
  const slug = move.slug;

  // ── Weight-based: attacker / defender ratio ──
  if (slug === "heavy-slam" || slug === "heat-crash") {
    if (!a.weight || !d.weight) return null;
    const ratio = a.weight / d.weight;
    let bp = 40;
    if (ratio >= 5) bp = 120;
    else if (ratio >= 4) bp = 100;
    else if (ratio >= 3) bp = 80;
    else if (ratio >= 2) bp = 60;
    return { bp, note: `${slug === "heavy-slam" ? "Heavy Slam" : "Heat Crash"} BP ${bp} (weight ratio ${ratio.toFixed(2)}×)` };
  }

  // ── Weight-based: defender weight in kg ──
  if (slug === "low-kick" || slug === "grass-knot") {
    if (!d.weight) return null;
    const kg = d.weight / 10;
    let bp = 20;
    if (kg >= 200) bp = 120;
    else if (kg >= 100) bp = 100;
    else if (kg >= 50) bp = 80;
    else if (kg >= 25) bp = 60;
    else if (kg >= 10) bp = 40;
    return { bp, note: `${slug === "low-kick" ? "Low Kick" : "Grass Knot"} BP ${bp} (defender ${kg.toFixed(1)} kg)` };
  }

  // ── Defender HP %: Hard Press / Crush Grip / Wring Out ──
  // Hard Press: 1..100 BP. Crush Grip / Wring Out: 1..120 BP.
  if (slug === "hard-press") {
    const bp = Math.max(1, Math.floor((100 * d.hpPct) / 100));
    return { bp, note: `Hard Press BP ${bp} (defender ${d.hpPct}% HP)` };
  }
  if (slug === "crush-grip" || slug === "wring-out") {
    const bp = Math.max(1, Math.floor((120 * d.hpPct) / 100));
    return { bp, note: `${slug === "crush-grip" ? "Crush Grip" : "Wring Out"} BP ${bp} (defender ${d.hpPct}% HP)` };
  }

  // ── Speed-based ──
  // Gyro Ball: 25 × (defender Spe / attacker Spe), capped 150.
  // Electro Ball: tiered by Spe ratio.
  const speedFor = (s: CalcInput["attacker"] | CalcInput["defender"]): number | null => {
    if (s.spe == null) return null;
    const vp = s.vpSpe ?? 0;
    return computeStat(s.spe, vp, s.nature, "spe");
  };
  if (slug === "gyro-ball") {
    const aSpe = speedFor(a); const dSpe = speedFor(d);
    if (!aSpe || dSpe == null) return null;
    const bp = Math.max(1, Math.min(150, Math.floor((25 * dSpe) / aSpe)));
    return { bp, note: `Gyro Ball BP ${bp} (Spe ${dSpe}/${aSpe})` };
  }
  if (slug === "electro-ball") {
    const aSpe = speedFor(a); const dSpe = speedFor(d);
    if (aSpe == null || !dSpe) return null;
    const ratio = aSpe / dSpe;
    let bp = 40;
    if (ratio >= 4) bp = 150;
    else if (ratio >= 3) bp = 120;
    else if (ratio >= 2) bp = 80;
    else if (ratio >= 1) bp = 60;
    return { bp, note: `Electro Ball BP ${bp} (Spe ratio ${ratio.toFixed(2)}×)` };
  }

  // ── Friendship-based (competitive always assumes max friendship = 102 BP) ──
  if (slug === "return" || slug === "frustration" || slug === "pika-papow" || slug === "veevee-volley") {
    return { bp: 102, note: `${slug} BP 102 (max friendship)` };
  }

  // ── Stat-stage based ──
  // Stored Power / Power Trip: 20 + 20 × attacker positive stages (atk/def/spa/spd only — UI doesn't track spe/acc/eva stages).
  if (slug === "stored-power" || slug === "power-trip") {
    const boosts =
      Math.max(0, a.stageAtk) + Math.max(0, a.stageSpa) +
      Math.max(0, a.stageDef ?? 0) + Math.max(0, a.stageSpd ?? 0);
    const bp = Math.min(860, 20 + 20 * boosts);
    return { bp, note: `${slug === "stored-power" ? "Stored Power" : "Power Trip"} BP ${bp} (+${boosts} stages)` };
  }
  // Punishment: 60 + 20 × defender positive stages, capped 200.
  if (slug === "punishment") {
    const boosts =
      Math.max(0, d.stageAtk ?? 0) + Math.max(0, d.stageSpa ?? 0) +
      Math.max(0, d.stageDef) + Math.max(0, d.stageSpd);
    const bp = Math.min(200, 60 + 20 * boosts);
    return { bp, note: `Punishment BP ${bp} (+${boosts} defender stages)` };
  }

  // ── Attacker HP %: Flail / Reversal ──
  // UI doesn't track attacker HP %. Default to 100% → minimum 20 BP. The
  // resulting damage shown is the "full HP" floor; users with a pinch-HP setup
  // can mentally bump it.
  if (slug === "flail" || slug === "reversal") {
    const hpPct = 100;
    let bp = 20;
    if (hpPct <= 4) bp = 200;
    else if (hpPct <= 9) bp = 150;
    else if (hpPct <= 20) bp = 100;
    else if (hpPct <= 35) bp = 80;
    else if (hpPct <= 68) bp = 40;
    return { bp, note: `${slug === "flail" ? "Flail" : "Reversal"} BP ${bp} (attacker assumed full HP)` };
  }

  return null;
}

// ─── Main ────────────────────────────────────────────────────────────────────

export function calc(input: CalcInput): CalcOutput | null {
  const { attacker: a, defender: d, move } = input;
  const variableBp = resolveVariableBP(input);
  if (move.power <= 0 && !variableBp) return null;

  // Some moves are scripted to always crit. Auto-set field.crit so the 1.5×
  // gets baked in everywhere — UI doesn't have to remember to toggle it.
  const field = ALWAYS_CRIT_MOVES.has(move.slug)
    ? { ...input.field, crit: true }
    : input.field;

  const notes: string[] = [];
  const isPhysical = move.category === "physical";

  // ── Mold Breaker family ──────────────────────────────────────────────────
  // When the attacker has Mold Breaker / Teravolt / Turboblaze, the defender's
  // ability is ignored for this hit. `dAbility` is the effective defender
  // ability used by every defensive check below; the raw `d.ability` is still
  // used for hazard chip (which isn't part of the attack).
  const moldBreaker = !!a.ability && MOLD_BREAKER_ABILITIES.has(a.ability);
  const dAbility = moldBreaker ? undefined : d.ability;
  if (moldBreaker && d.ability) {
    notes.push(`${a.ability} ignores ${d.ability}`);
  }

  // ── Ability/Item-based type immunities or absorption ─────────────────────
  // If defender has Water/Volt/Storm Drain/etc., the move is nullified.
  if (dAbility === "water-absorb" && move.type === "water") return zeroResult(d);
  if (dAbility === "storm-drain" && move.type === "water") return zeroResult(d);
  if (dAbility === "volt-absorb" && move.type === "electric") return zeroResult(d);
  if (dAbility === "lightning-rod" && move.type === "electric") return zeroResult(d);
  if (dAbility === "motor-drive" && move.type === "electric") return zeroResult(d);
  if (dAbility === "flash-fire" && move.type === "fire") return zeroResult(d);
  if (dAbility === "well-baked-body" && move.type === "fire") return zeroResult(d);
  if (dAbility === "sap-sipper" && move.type === "grass") return zeroResult(d);
  // Iron Ball grounds the holder, so Ground moves are no longer nullified by
  // Levitate (or our Champions Eelevate clone) nor by a Flying typing (handled
  // in the effectiveness section below).
  const ironBallGrounded = d.item === "iron-ball" && move.type === "ground";
  if (dAbility === "levitate" && move.type === "ground" && !ironBallGrounded) return zeroResult(d);
  if (dAbility === "eelevate" && move.type === "ground" && !ironBallGrounded) return zeroResult(d);
  if (dAbility === "earth-eater" && move.type === "ground") return zeroResult(d);
  if (dAbility === "dry-skin" && move.type === "water") return zeroResult(d);

  // ── Effective stats ──────────────────────────────────────────────────────
  // Most moves use Atk/Def (physical) or SpA/SpD (special), but a handful
  // diverge:
  //   - Body Press: physical, uses *user's Def* in place of Atk.
  //   - Foul Play:  physical, uses *defender's Atk* in place of user's Atk.
  //   - Psyshock & co.: special move, but uses *defender's Def* (not SpD).
  // We keep `isPhysical` reflecting the move's *category* (so screens, STAB
  // and category-keyed item checks behave correctly) and instead override the
  // *source* of A and D below. `aStatIsAtk` tracks whether burn / Choice Band
  // / etc. should still apply (those mods touch the Atk stat specifically).

  const useUserDef = PHYS_USE_USER_DEF.has(move.slug);
  const useOppAtk = PHYS_USE_DEFENDER_ATK.has(move.slug);
  const useOppDef = SPECIAL_USE_DEF_FOR_DEFENDER.has(move.slug);

  const aStatKey: StatKey = useUserDef ? "def" : isPhysical ? "atk" : "spa";
  const dStatKey: StatKey = useOppDef ? "def" : isPhysical ? "def" : "spd";

  const aBaseStat = useUserDef
    ? (a.def ?? 1)
    : useOppAtk
    ? (d.atk ?? 1)
    : isPhysical ? a.atk : a.spa;
  const aVp = useUserDef
    ? (a.vpDef ?? 0)
    : useOppAtk
    ? (d.vpAtk ?? 0)
    : isPhysical ? a.vpAtk : a.vpSpa;
  const aNatureForOff = useOppAtk ? d.nature : a.nature;
  const aStageRaw = useUserDef
    ? (a.stageDef ?? 0)
    : useOppAtk
    ? (d.stageAtk ?? 0)
    : isPhysical ? a.stageAtk : a.stageSpa;

  const dBaseStat = useOppDef ? d.def : isPhysical ? d.def : d.spd;
  const dVp = useOppDef ? d.vpDef : isPhysical ? d.vpDef : d.vpSpd;
  const dStageRaw = useOppDef ? d.stageDef : isPhysical ? d.stageDef : d.stageSpd;

  // Burn / Choice Band only apply when the offensive stat is actually Atk.
  // Body Press uses Def (not Atk), Foul Play uses opponent's Atk — burn check
  // would need defender's status, which we don't propagate for burn on Foul
  // Play (uncommon enough to defer).
  const aStatIsAtk = aStatKey === "atk";

  const A0 = computeStat(aBaseStat, aVp, aNatureForOff, aStatKey);
  const D0 = computeStat(dBaseStat, dVp, d.nature, dStatKey);
  const HP = computeStat(d.hp, d.vpHp, d.nature, "atk", true);

  // Crit ignores adverse stat changes (and screens, and burn).
  const aStage = field.crit ? Math.max(aStageRaw, 0) : aStageRaw;
  const dStage = field.crit ? Math.min(dStageRaw, 0) : dStageRaw;
  let A = Math.floor(A0 * stageFactor(aStage));
  let D = Math.floor(D0 * stageFactor(dStage));

  // ── Atk/Def boosts from items + abilities applied to stats ───────────────
  // Choice Band/Specs boost Atk/SpA specifically — Body Press uses Def, so
  // Choice Band shouldn't multiply it; same for Foul Play (Band stays with
  // the defender who isn't wielding the move).
  if (a.item === "choice-band" && isPhysical && aStatIsAtk) {
    A = Math.floor(A * 1.5); notes.push("Choice Band ×1.5 Atk");
  }
  if (a.item === "choice-specs" && !isPhysical) {
    A = Math.floor(A * 1.5); notes.push("Choice Specs ×1.5 SpA");
  }
  if (d.item === "assault-vest" && dStatKey === "spd") { D = Math.floor(D * 1.5); notes.push("Assault Vest ×1.5 SpD"); }
  if (d.item === "eviolite") { D = Math.floor(D * 1.5); notes.push("Eviolite ×1.5"); }

  // Species-specific stat doublers
  const offMult = speciesStatItem(a.item, a.slug, isPhysical ? "atk" : "spa");
  if (offMult > 1) { A = Math.floor(A * offMult); notes.push(`${a.item} ×${offMult} ${isPhysical ? "Atk" : "SpA"}`); }
  const defMult = speciesDefenseItem(d.item, d.slug, isPhysical ? "def" : "spd");
  if (defMult > 1) { D = Math.floor(D * defMult); notes.push(`${d.item} ×${defMult} ${isPhysical ? "Def" : "SpD"}`); }

  // Huge Power / Pure Power: ×2 Atk (Atk only — not Body Press's Def).
  if (isPhysical && aStatIsAtk && (a.ability === "huge-power" || a.ability === "pure-power")) {
    A = Math.floor(A * 2); notes.push(`${a.ability} ×2 Atk`);
  }
  // Guts: ×1.5 Atk when statused.
  if (isPhysical && aStatIsAtk && a.ability === "guts" && a.status !== "none") {
    A = Math.floor(A * 1.5); notes.push("Guts ×1.5 Atk");
  }
  // Defeatist: halves Atk + SpA below 50% HP — attacker hpPct isn't modeled;
  // skip until we add it. (Common opponent Archeops doesn't appear in Reg M-A.)

  // Hadron Engine (Miraidon): in Electric Terrain, SpA ×1.33
  if (a.ability === "hadron-engine" && field.terrain === "electric" && !isPhysical) {
    A = Math.floor(A * (5461 / 4096));
    notes.push("Hadron Engine ×1.33 SpA");
  }
  // Orichalcum Pulse (Koraidon): in Sun, Atk ×1.33
  if (a.ability === "orichalcum-pulse" && field.weather === "sun" && isPhysical) {
    A = Math.floor(A * (5461 / 4096));
    notes.push("Orichalcum Pulse ×1.33 Atk");
  }
  // Solar Power: SpA ×1.5 in sun
  if (a.ability === "solar-power" && field.weather === "sun" && !isPhysical) {
    A = Math.floor(A * 1.5);
    notes.push("Solar Power ×1.5 SpA");
  }
  if (a.fireBoost && move.type === "fire") {
    A = Math.floor(A * 1.5);
    notes.push("Fire Boost ×1.5");
  }
  // Sand-boosted SpD on Rock-types
  if (field.weather === "sand" && (d.types[0] === "rock" || d.types[1] === "rock") && !isPhysical) {
    D = Math.floor(D * 1.5);
    notes.push("Sand ×1.5 SpD on Rock");
  }
  // Snow-boosted Def on Ice-types
  if (field.weather === "snow" && (d.types[0] === "ice" || d.types[1] === "ice") && isPhysical) {
    D = Math.floor(D * 1.5);
    notes.push("Snow ×1.5 Def on Ice");
  }

  // ── Type tweaks via attacker abilities (e.g. Refrigerate makes Normal→Ice) ─
  let moveType: PokemonType = move.type;
  let basePower = variableBp ? variableBp.bp : move.power;
  if (variableBp) notes.push(variableBp.note);
  const aetherKind: Record<string, PokemonType> = {
    "refrigerate": "ice", "pixilate": "fairy", "galvanize": "electric",
    "aerilate": "flying", "normalize": "normal", "dragonize": "dragon",
  };
  if (a.ability && aetherKind[a.ability] && move.type === "normal") {
    moveType = aetherKind[a.ability];
    basePower = Math.floor(basePower * 1.2);
    notes.push(`${a.ability} → ${moveType} & ×1.2`);
  }

  // ── Variable base-power moves ────────────────────────────────────────────
  // Slug-keyed BP overrides that depend on attacker/defender state.
  if (move.slug === "knock-off" && d.item) {
    basePower = Math.floor(basePower * 1.5);
    notes.push("Knock Off ×1.5 (defender has item)");
  }
  if (move.slug === "acrobatics" && !a.item) {
    basePower = basePower * 2;
    notes.push("Acrobatics ×2 (no item)");
  }
  if (move.slug === "facade" && a.status !== "none") {
    basePower = basePower * 2;
    notes.push("Facade ×2 (statused)");
  }
  if (move.slug === "hex" && d.status && d.status !== "none") {
    basePower = basePower * 2;
    notes.push("Hex ×2 (defender statused)");
  }
  if (move.slug === "wake-up-slap" && d.status === "sleep") {
    basePower = basePower * 2;
    notes.push("Wake-Up Slap ×2 (asleep)");
  }
  if (move.slug === "smelling-salts" && d.status === "paralysis") {
    basePower = basePower * 2;
    notes.push("Smelling Salts ×2 (paralyzed)");
  }
  // Weather Ball — 50 BP, doubles + retypes under weather.
  if (move.slug === "weather-ball") {
    if (field.weather === "sun") { basePower = 100; moveType = "fire"; notes.push("Weather Ball → Fire, 100 BP"); }
    else if (field.weather === "rain") { basePower = 100; moveType = "water"; notes.push("Weather Ball → Water, 100 BP"); }
    else if (field.weather === "sand") { basePower = 100; moveType = "rock"; notes.push("Weather Ball → Rock, 100 BP"); }
    else if (field.weather === "snow") { basePower = 100; moveType = "ice"; notes.push("Weather Ball → Ice, 100 BP"); }
  }

  // ── Base damage ──────────────────────────────────────────────────────────
  // ((2L/5 + 2) × power × A / D) / 50 + 2
  let dmg = Math.floor((Math.floor(((2 * LEVEL) / 5 + 2) * basePower * A) / D) / 50) + 2;

  // ── Modifier chain (Gen 6+ multiplier-aware order) ───────────────────────
  // Spread (doubles, multi-target)
  const isSpread =
    field.spread ??
    (field.format === "doubles" && SPREAD_SHAPES.has(move.targetShape));
  if (isSpread) { dmg = Math.floor(dmg * 0.75); notes.push("Spread ×0.75"); }

  // Helping Hand
  if (field.helpingHand) { dmg = Math.floor(dmg * 1.5); notes.push("Helping Hand ×1.5"); }

  // Weather move boosts
  if (field.weather === "sun") {
    if (moveType === "fire") { dmg = Math.floor(dmg * 1.5); notes.push("Sun ×1.5 Fire"); }
    else if (moveType === "water") { dmg = Math.floor(dmg * 0.5); notes.push("Sun ×0.5 Water"); }
  } else if (field.weather === "rain") {
    if (moveType === "water") { dmg = Math.floor(dmg * 1.5); notes.push("Rain ×1.5 Water"); }
    else if (moveType === "fire") { dmg = Math.floor(dmg * 0.5); notes.push("Rain ×0.5 Fire"); }
  }

  // Terrain (must be grounded for grounded-only effects)
  const defenderGrounded = isGrounded(d.types, dAbility);
  const attackerGrounded = isGrounded(a.types, a.ability);
  if (field.terrain === "electric" && attackerGrounded && moveType === "electric") {
    dmg = Math.floor(dmg * 1.3); notes.push("Electric Terrain ×1.3");
  }
  if (field.terrain === "grassy" && attackerGrounded && moveType === "grass") {
    dmg = Math.floor(dmg * 1.3); notes.push("Grassy Terrain ×1.3");
  }
  if (field.terrain === "psychic" && attackerGrounded && moveType === "psychic") {
    dmg = Math.floor(dmg * 1.3); notes.push("Psychic Terrain ×1.3");
  }
  if (field.terrain === "misty" && defenderGrounded && moveType === "dragon") {
    dmg = Math.floor(dmg * 0.5); notes.push("Misty Terrain ×0.5 Dragon");
  }
  // Grassy Terrain halves Earthquake/Bulldoze/Magnitude vs grounded
  if (field.terrain === "grassy" && defenderGrounded &&
      (move.slug === "earthquake" || move.slug === "bulldoze" || move.slug === "magnitude")) {
    dmg = Math.floor(dmg * 0.5); notes.push("Grassy Terrain ×0.5 ground");
  }

  // Screens (defender side) — ignored by crits, in doubles ×2/3 not ×0.5
  if (!field.crit) {
    const screen = isPhysical
      ? field.screens.reflect || field.screens.auroraVeil
      : field.screens.lightScreen || field.screens.auroraVeil;
    if (screen) {
      const mult = field.format === "doubles" ? 2 / 3 : 0.5;
      dmg = Math.floor(dmg * mult);
      notes.push(`Screens ×${mult.toFixed(2)}`);
    }
  }

  // Crit
  if (field.crit) { dmg = Math.floor(dmg * 1.5); notes.push("Crit ×1.5"); }

  // Attacker ability boosts on move type / kind
  if (a.ability === "tough-claws" && isContact(move.slug)) {
    dmg = Math.floor(dmg * 1.3); notes.push("Tough Claws ×1.3");
  }
  if (a.ability === "strong-jaw" && isBite(move.slug)) {
    dmg = Math.floor(dmg * 1.5); notes.push("Strong Jaw ×1.5");
  }
  if (a.ability === "mega-launcher" && isPulse(move.slug)) {
    dmg = Math.floor(dmg * 1.5); notes.push("Mega Launcher ×1.5");
  }
  if (a.ability === "iron-fist" && isPunch(move.slug)) {
    dmg = Math.floor(dmg * 1.2); notes.push("Iron Fist ×1.2");
  }
  if (a.ability === "sharpness" && isSlicing(move.slug)) {
    dmg = Math.floor(dmg * 1.5); notes.push("Sharpness ×1.5");
  }
  if (a.ability === "punk-rock" && isSound(move.slug)) {
    dmg = Math.floor(dmg * 1.3); notes.push("Punk Rock atk ×1.3");
  }
  if (a.ability === "sheer-force" && hasSecondary(move.slug)) {
    dmg = Math.floor(dmg * 1.3); notes.push("Sheer Force ×1.3");
  }
  if (a.ability === "technician" && basePower <= 60) {
    dmg = Math.floor(dmg * 1.5); notes.push("Technician ×1.5");
  }
  if (a.ability === "transistor" && moveType === "electric") {
    dmg = Math.floor(dmg * 1.3); notes.push("Transistor ×1.3");
  }
  if (a.ability === "fire-mane" && moveType === "fire") {
    dmg = Math.floor(dmg * 1.5); notes.push("Fire Mane ×1.5"); // Champions Mega Pyroar — always-on, unlike Blaze
  }
  if (a.ability === "dragons-maw" && moveType === "dragon") {
    dmg = Math.floor(dmg * 1.5); notes.push("Dragon's Maw ×1.5");
  }
  if (a.ability === "steely-spirit" && moveType === "steel") {
    dmg = Math.floor(dmg * 1.5); notes.push("Steely Spirit ×1.5");
  }
  if (a.ability === "sand-force" && field.weather === "sand"
      && (moveType === "rock" || moveType === "ground" || moveType === "steel")) {
    dmg = Math.floor(dmg * 1.3); notes.push("Sand Force ×1.3");
  }
  if (a.ability === "reckless" && isRecoil(move.slug)) {
    dmg = Math.floor(dmg * 1.2); notes.push("Reckless ×1.2");
  }

  // Defender ability damping (bypassed entirely under Mold Breaker via dAbility)
  if (dAbility === "punk-rock" && isSound(move.slug)) {
    dmg = Math.floor(dmg * 0.5); notes.push("Punk Rock def ×0.5");
  }
  if (dAbility === "ice-scales" && !isPhysical) {
    dmg = Math.floor(dmg * 0.5); notes.push("Ice Scales ×0.5");
  }
  if (dAbility === "fluffy") {
    if (isContact(move.slug)) { dmg = Math.floor(dmg * 0.5); notes.push("Fluffy contact ×0.5"); }
    if (moveType === "fire")  { dmg = Math.floor(dmg * 2);   notes.push("Fluffy fire ×2"); }
  }
  if (dAbility === "heatproof" && moveType === "fire") {
    dmg = Math.floor(dmg * 0.5); notes.push("Heatproof ×0.5");
  }
  if (dAbility === "water-bubble" && moveType === "fire") {
    dmg = Math.floor(dmg * 0.5); notes.push("Water Bubble ×0.5");
  }
  if (dAbility === "thick-fat" && (moveType === "fire" || moveType === "ice")) {
    dmg = Math.floor(dmg * 0.5); notes.push("Thick Fat ×0.5");
  }
  if (dAbility === "purifying-salt" && moveType === "ghost") {
    dmg = Math.floor(dmg * 0.5); notes.push("Purifying Salt ×0.5");
  }
  if (dAbility === "dry-skin" && moveType === "fire") {
    dmg = Math.floor(dmg * 1.25); notes.push("Dry Skin ×1.25");
  }
  if (dAbility === "multiscale" && d.hpPct >= 99.5) {
    dmg = Math.floor(dmg * 0.5); notes.push("Multiscale ×0.5");
  }

  // Item boosts that apply AFTER base modifiers
  if (a.item === "life-orb")     { dmg = Math.floor(dmg * 1.3); notes.push("Life Orb ×1.3"); }
  if (a.item === "muscle-band" && isPhysical) {
    dmg = Math.floor(dmg * 1.1); notes.push("Muscle Band ×1.1");
  }
  if (a.item === "wise-glasses" && !isPhysical) {
    dmg = Math.floor(dmg * 1.1); notes.push("Wise Glasses ×1.1");
  }
  // Metronome (item): +20% per consecutive use of the same move, capping at
  // ×2.0 after 5 prior uses. stacks 0 = first use (×1.0, no boost shown).
  if (a.item === "metronome") {
    const stacks = Math.max(0, Math.min(5, Math.floor(a.metronomeStacks ?? 0)));
    if (stacks > 0) {
      const mult = 1 + 0.2 * stacks;
      dmg = Math.floor(dmg * mult); notes.push(`Metronome ×${mult.toFixed(1)}`);
    }
  }
  // Type-enhancing items + plates: ×1.2 when the move type matches.
  if (a.item && TYPE_BOOST_ITEMS[a.item] === moveType) {
    dmg = Math.floor(dmg * 1.2);
    notes.push(`${a.item} ×1.2 ${moveType}`);
  }
  // Species-locked orbs / Soul Dew: ×1.2 on matching type for matching species.
  if (a.item && a.slug) {
    for (const orb of SPECIES_TYPE_ORBS) {
      if (orb.item === a.item && orb.holders.has(a.slug) && orb.types.includes(moveType)) {
        dmg = Math.floor(dmg * 1.2);
        notes.push(`${a.item} ×1.2 ${moveType}`);
        break;
      }
    }
  }
  // Punching Glove: ×1.1 to punching moves (and removes contact, which we
  // don't otherwise model side-effects of, so it's pure damage here).
  if (a.item === "punching-glove" && isPunch(move.slug)) {
    dmg = Math.floor(dmg * 1.1);
    notes.push("Punching Glove ×1.1");
  }

  // STAB
  let stab = 1;
  if (a.types.includes(moveType)) {
    stab = a.ability === "adaptability" ? 2 : 1.5;
    dmg = Math.floor(dmg * stab);
    if (a.ability === "adaptability") notes.push("Adaptability STAB ×2");
    else notes.push("STAB ×1.5");
  }

  // Type effectiveness
  const defTypes = d.types.filter((t): t is PokemonType => !!t);
  // Iron Ball grounding: a grounded Flying-type takes neutral damage from
  // Ground moves, so drop the Flying typing from the effectiveness lookup
  // (a pure Flying-type then resolves to ×1).
  let effTypes = defTypes;
  if (ironBallGrounded && defTypes.includes("flying")) {
    effTypes = defTypes.filter((t) => t !== "flying");
    notes.push("Iron Ball grounded");
  }
  let eff = effectivenessAgainst(moveType, effTypes);

  // Wonder Guard: only super-effective hits land.
  if (dAbility === "wonder-guard" && eff <= 1) return zeroResult(d, notes.concat("Wonder Guard"));

  // Filter / Solid Rock / Prism Armor: SE hits ×0.75
  if (eff > 1 && (dAbility === "filter" || dAbility === "solid-rock" || dAbility === "prism-armor")) {
    eff *= 0.75;
    notes.push(`${dAbility} ×0.75 SE`);
  }
  // Tinted Lens: NVE hits ×2
  if (eff > 0 && eff < 1 && a.ability === "tinted-lens") {
    eff *= 2;
    notes.push("Tinted Lens ×2 NVE");
  }
  if (eff === 0) return zeroResult(d, notes.concat("Immune"));
  dmg = Math.floor(dmg * eff);

  // Type-resist berries — defender-side ×0.5 on matching type. Chilan halves
  // any Normal-type hit; the rest only halve super-effective hits.
  if (d.item && TYPE_RESIST_BERRIES[d.item] === moveType) {
    const isChilan = d.item === "chilan-berry";
    if (isChilan || eff > 1) {
      dmg = Math.floor(dmg * 0.5);
      notes.push(`${d.item} ×0.5 ${moveType}`);
    }
  }

  // Expert Belt — SE only
  if (a.item === "expert-belt" && eff > 1) {
    dmg = Math.floor(dmg * 1.2); notes.push("Expert Belt ×1.2 SE");
  }

  // Burn halves physical Atk-based damage. Body Press uses Def, so burn
  // doesn't apply. Facade is unaffected by burn (handled in BP boost below).
  // Guts ignores the burn drop.
  if (isPhysical && aStatIsAtk && a.status === "burn" && a.ability !== "guts" && move.slug !== "facade") {
    dmg = Math.floor(dmg * 0.5); notes.push("Burn ×0.5");
  }

  // ── Multi-hit moves + damage distribution ────────────────────────────────
  // `dmg` is now the SINGLE-strike damage. Rather than collapse a multi-hit
  // move to "expected hits × one shared roll", we keep the hit-count
  // distribution and convolve it with each strike's independent 85-100% roll,
  // so both the spread and the KO odds reflect the real distribution.
  // Skill Link / Loaded Dice / Wide Lens overrides live in the dist function.
  const hitDist = multiHitDistribution(move.slug, a.ability, a.item);
  if (hitDist) {
    const expected = hitDist.reduce((s, [h, pr]) => s + h * pr, 0);
    const minH = Math.min(...hitDist.map(([h]) => h));
    const maxH = Math.max(...hitDist.map(([h]) => h));
    const label = minH === maxH ? `${minH}` : `${minH}–${maxH}, avg ${expected.toFixed(2)}`;
    notes.push(`Multi-hit: ${label} hits (${move.slug})`);
    if (a.item === "wide-lens" && move.slug === "population-bomb") {
      notes.push("Wide Lens ×1.1 acc → more hits");
    }
  }

  // ── Damage distribution (per-strike independent rolls) ────────────────────
  const { rolls, min, max } = buildRollDistribution(dmg, hitDist);

  // Hazard chip (informational — affects "is OHKO?" mentally, doesn't enter the formula)
  const hazardPct = hazardChipPct(d, field.hazards);

  return {
    rolls,
    min, max,
    defenderMaxHp: HP,
    minPct: +((100 * min) / HP).toFixed(1),
    maxPct: +((100 * max) / HP).toFixed(1),
    stab,
    effectiveness: eff,
    hazardChipPct: +hazardPct.toFixed(1),
    notes,
  };
}

function zeroResult(d: CalcInput["defender"], notes: string[] = []): CalcOutput {
  const HP = computeStat(d.hp, d.vpHp, d.nature, "atk", true);
  return {
    rolls: Array(16).fill(0),
    min: 0, max: 0,
    defenderMaxHp: HP,
    minPct: 0, maxPct: 0,
    stab: 1,
    effectiveness: 0,
    hazardChipPct: 0,
    notes,
  };
}
