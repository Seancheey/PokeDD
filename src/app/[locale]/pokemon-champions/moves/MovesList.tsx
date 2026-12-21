"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useCatalogSearch, SortHeader } from "@/components/CatalogControls";
import { TypeChip } from "@/components/TypeChip";
import type { PokemonType } from "@/lib/types";
import { filterMoves, type CatalogMove } from "@/lib/catalog";
import { CategoryBadge } from "@/components/CategoryBadge";
import { MovesFilters } from "./MovesFilters";

export function MovesList({ rows }: { rows: CatalogMove[] }) {
  const t = useTranslations("Moves");
  const cols = useTranslations("Moves.columns");
  const { params, searchForm } = useCatalogSearch(t("search"));
  const { moves, types, category, sort, dir } = filterMoves(rows, params);

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{t("title")}</h1>
          <p className="mt-1 text-sm text-zinc-500">{t("subtitle", { count: moves.length })}</p>
        </div>
        {searchForm}
      </div>

      <MovesFilters selectedTypes={types} category={category} />

      <div className="mt-4 overflow-x-auto rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <table className="min-w-full text-sm">
          <thead className="bg-zinc-50 text-xs uppercase tracking-wider text-zinc-500 dark:bg-zinc-950">
            <tr>
              <SortHeader sort={sort} dir={dir} field="name" label={cols("name")} align="left" />
              <th className="px-3 py-2 text-left">{cols("type")}</th>
              <SortHeader sort={sort} dir={dir} field="category" label={cols("category")} align="left" />
              <SortHeader sort={sort} dir={dir} field="power" label={cols("power")} />
              <SortHeader sort={sort} dir={dir} field="accuracy" label={cols("accuracy")} />
              <SortHeader sort={sort} dir={dir} field="pp" label={cols("pp")} />
              <SortHeader sort={sort} dir={dir} field="priority" label={cols("priority")} />
              <SortHeader sort={sort} dir={dir} field="usage" label={cols("usage")} />
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {moves.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-3 py-8 text-center text-zinc-500">
                  {t("empty")}
                </td>
              </tr>
            ) : null}
            {moves.map((m) => (
              <tr key={m.slug} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
                <td className="px-3 py-2">
                  <Link
                    href={`/pokemon-champions/moves/${m.slug}`}
                    className="font-semibold text-zinc-950 hover:text-red-600 dark:text-zinc-50"
                  >
                    {m.label}
                  </Link>
                </td>
                <td className="px-3 py-2">
                  <TypeChip type={m.type as PokemonType} size="sm" />
                </td>
                <td className="px-3 py-2 text-xs">
                  <CategoryBadge cat={m.category} />
                </td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">
                  {m.power ?? "—"}
                </td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">
                  {m.accuracy ?? "—"}
                </td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">{m.pp}</td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">
                  {m.priority > 0 ? `+${m.priority}` : m.priority}
                </td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">
                  {m.usagePct.toFixed(1)}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
