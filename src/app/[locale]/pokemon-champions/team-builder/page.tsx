import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ClientTranslations } from "@/i18n/ClientTranslations";
import { prisma } from "@/lib/db";
import { nameSelect, toolMoveSelect, toolPokemonSelect } from "@/lib/catalog-select";
import type { Locale } from "@/i18n/routing";
import {
  localizedPokemonName,
  localizedMoveName,
  localizedAbilityName,
  localizedItemName,
} from "@/lib/i18n-pokemon";
import { TeamBuilderClient, type RawRefPokemon, type RefMove, type RefAbility, type RefItem, type PokemonUsage } from "./TeamBuilderClient";

export const revalidate = 86400;

export default async function TeamBuilderPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("TeamBuilder");
  const loc = locale as Locale;

  const [pokemon, moves, abilities, items] = await Promise.all([
    prisma.pokemon.findMany({
      where: { games: { contains: '"pokemon-champions"' } },
      select: toolPokemonSelect,
    }),
    prisma.move.findMany({ select: toolMoveSelect }),
    prisma.ability.findMany({ select: nameSelect }),
    prisma.item.findMany({
      where: { games: { contains: '"pokemon-champions"' } },
      select: nameSelect,
    }),
  ]);

  // usageByFormat carries both Singles + Doubles slices; client picks one
  // reactively based on the Nav format toggle.
  const refPokemon: RawRefPokemon[] = pokemon.map((p) => {
    let usageByFormat: RawRefPokemon["usageByFormat"] = null;
    try {
      const parsed = JSON.parse(p.usageStats);
      if (parsed && (parsed.singles || parsed.doubles)) {
        usageByFormat = {
          singles: (parsed.singles ?? null) as PokemonUsage | null,
          doubles: (parsed.doubles ?? null) as PokemonUsage | null,
        };
      } else if (parsed && Array.isArray(parsed.topMoves)) {
        // Legacy pre-migration shape — treat as doubles only.
        usageByFormat = { singles: null, doubles: parsed as PokemonUsage };
      }
    } catch {
      /* leave null */
    }
    return {
      slug: p.slug,
      name: localizedPokemonName(p, loc),
      type1: p.type1,
      type2: p.type2,
      spriteUrl: p.spriteUrl,
      abilities: JSON.parse(p.abilities) as string[],
      hiddenAbility: p.hiddenAbility,
      hp: p.hp, atk: p.atk, def: p.def, spa: p.spa, spd: p.spd, spe: p.spe,
      learnableMoves: JSON.parse(p.learnableMoves) as string[],
      usagePct: p.usagePct,
      usageByFormat,
    };
  });
  const refMoves: RefMove[] = moves.map((m) => ({
    slug: m.slug,
    name: localizedMoveName(m, loc),
    type: m.type,
    category: m.category,
    power: m.power ?? null,
  }));
  const refAbilities: RefAbility[] = abilities.map((a) => ({
    slug: a.slug,
    name: localizedAbilityName(a, loc),
  }));
  const refItems: RefItem[] = items.map((i) => ({
    slug: i.slug,
    name: localizedItemName(i, loc),
  }));

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <Suspense fallback={<p className="p-12 text-center text-sm text-zinc-500">{t("loading")}</p>}>
        <ClientTranslations tool="TeamBuilder">
          <TeamBuilderClient
            pokemonRaw={refPokemon}
            moves={refMoves}
            abilities={refAbilities}
            items={refItems}
          />
        </ClientTranslations>
      </Suspense>
    </main>
  );
}
