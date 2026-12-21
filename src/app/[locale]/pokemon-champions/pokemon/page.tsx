import { setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { catalogName } from "@/lib/catalog";
import { usageRegulation } from "@/lib/champions-regulation";
import { prisma } from "@/lib/db";
import { localizedPokemonName } from "@/lib/i18n-pokemon";
import { PokemonList } from "./PokemonList";

export const revalidate = 86400;

export default async function PokemonListPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const pokemon = await prisma.pokemon.findMany({
    where: { games: { contains: '"pokemon-champions"' } },
    select: {
      name: true, nameI18n: true, slug: true, dexNo: true, spriteUrl: true,
      type1: true, type2: true, usagePct: true, rank: true, usageStats: true,
      hp: true, atk: true, def: true, spa: true, spd: true, spe: true,
    },
    orderBy: { id: "asc" },
  });
  const rows = pokemon.map(({ name, nameI18n, slug, usageStats, ...stats }) => {
    const p = { name, nameI18n, slug };
    return {
      ...catalogName(p, localizedPokemonName(p, locale as Locale)),
      ...stats,
      source: usageRegulation(usageStats),
      bst: stats.hp + stats.atk + stats.def + stats.spa + stats.spd + stats.spe,
    };
  });
  return <PokemonList rows={rows} />;
}
