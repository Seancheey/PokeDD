"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useCatalogSearch, SortHeader, clearFilters } from "@/components/CatalogControls";
import Image from "next/image";
import { TypeChip } from "@/components/TypeChip";
import type { PokemonType } from "@/lib/types";
import { CURRENT_REGULATION } from "@/lib/champions-regulation";
import { filterPokemon, type CatalogPokemon } from "@/lib/catalog";
import { TypeFilters } from "./TypeFilters";

export function PokemonList({ rows }: { rows: CatalogPokemon[] }) {
  const t = useTranslations("List");
  const cols = useTranslations("List.columns");
  const { params, searchForm } = useCatalogSearch(t("search"));
  const { pokemon, types, sort, dir } = filterPokemon(rows, params);
  const usageSources = new Set(pokemon.map((p) => p.source).filter(Boolean));
  const usageLabel = [cols("usage"), ...usageSources].join(" · ");

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{t("title")}</h1>
          <p className="mt-1 text-sm text-zinc-500">
            {t("subtitle", { count: pokemon.length, regulation: CURRENT_REGULATION })}
          </p>
        </div>
        {searchForm}
      </div>

      <TypeFilters selected={types} />

      <div className="mt-4 overflow-x-auto rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <table className="min-w-full text-sm">
          <thead className="bg-zinc-50 text-xs uppercase tracking-wider text-zinc-500 dark:bg-zinc-950">
            <tr>
              <th className="px-3 py-2 text-left">{cols("dex")}</th>
              <th className="px-3 py-2 text-left">{cols("sprite")}</th>
              <SortHeader sort={sort} dir={dir} field="name" label={cols("name")} align="left" />
              <th className="px-3 py-2 text-left">{cols("types")}</th>
              <SortHeader sort={sort} dir={dir} field="usage" label={usageLabel} />
              <SortHeader sort={sort} dir={dir} field="hp" label={cols("hp")} />
              <SortHeader sort={sort} dir={dir} field="atk" label={cols("atk")} />
              <SortHeader sort={sort} dir={dir} field="def" label={cols("def")} />
              <SortHeader sort={sort} dir={dir} field="spa" label={cols("spa")} />
              <SortHeader sort={sort} dir={dir} field="spd" label={cols("spd")} />
              <SortHeader sort={sort} dir={dir} field="spe" label={cols("spe")} />
              <SortHeader sort={sort} dir={dir} field="bst" label={cols("bst")} />
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {pokemon.length === 0 ? (
              <tr>
                <td colSpan={12} className="px-3 py-8 text-center text-zinc-500">
                  {t("empty")}{" "}
                  <button type="button" onClick={clearFilters} className="cursor-pointer font-medium underline">
                    {t("clearFilters")}
                  </button>
                </td>
              </tr>
            ) : null}
            {pokemon.map((p) => (
              <tr key={p.slug} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
                <td className="px-3 py-2 font-mono text-xs text-zinc-500">
                  {p.dexNo.toString().padStart(3, "0")}
                </td>
                <td className="px-3 py-1">
                  <Image
                    src={p.spriteUrl}
                    alt={p.label}
                    width={48}
                    height={48}
                    className="h-10 w-10 object-contain"
                  />
                </td>
                <td className="px-3 py-2">
                  <Link
                    href={`/pokemon-champions/pokemon/${p.slug}`}
                    className="font-semibold text-zinc-950 hover:text-red-600 dark:text-zinc-50"
                  >
                    {p.label}
                  </Link>
                </td>
                <td className="px-3 py-2">
                  <div className="flex flex-wrap gap-1">
                    <TypeChip type={p.type1 as PokemonType} size="sm" />
                    {p.type2 ? <TypeChip type={p.type2 as PokemonType} size="sm" /> : null}
                  </div>
                </td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">
                  {p.rank == null ? "—" : `${p.usagePct.toFixed(1)}%`}
                </td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">{p.hp}</td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">{p.atk}</td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">{p.def}</td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">{p.spa}</td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">{p.spd}</td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">{p.spe}</td>
                <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">
                  {p.bst}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
