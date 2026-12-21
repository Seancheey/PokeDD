// Prisma projections shared by the tools and detail pages. Descriptions,
// learnsets and usage distributions account for most of the catalog bytes.
export const nameSelect = { slug: true, name: true, nameI18n: true } as const;

export const pokemonLinkSelect = {
  ...nameSelect, id: true, spriteUrl: true,
} as const;

export const toolPokemonSelect = {
  ...nameSelect,
  type1: true, type2: true, spriteUrl: true, abilities: true, hiddenAbility: true,
  hp: true, atk: true, def: true, spa: true, spd: true, spe: true,
  learnableMoves: true, usagePct: true, usageStats: true,
} as const;

export const toolMoveSelect = {
  ...nameSelect, type: true, category: true, power: true,
} as const;
