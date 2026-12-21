"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useCatalogSearch } from "@/components/CatalogControls";
import { matchesName, type CatalogName } from "@/lib/catalog";

type Row = CatalogName & { description: string; usagePct: number };

export function AbilitiesList({ rows }: { rows: Row[] }) {
  const t = useTranslations("Abilities");
  const cols = useTranslations("Abilities.columns");
  const { params, searchForm } = useCatalogSearch(t("search"));
  const abilities = rows.filter(matchesName(params));

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{t("title")}</h1>
          <p className="mt-1 text-sm text-zinc-500">{t("subtitle", { count: abilities.length })}</p>
        </div>
        {searchForm}
      </div>

      <div className="mt-4 overflow-x-auto rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <table className="min-w-full text-sm">
          <thead className="bg-zinc-50 text-xs uppercase tracking-wider text-zinc-500 dark:bg-zinc-950">
            <tr>
              <th className="px-3 py-2 text-left">{cols("name")}</th>
              <th className="px-3 py-2 text-left">{cols("desc")}</th>
              <th className="px-3 py-2 text-right">{cols("usage")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {abilities.length === 0 ? (
              <tr>
                <td colSpan={3} className="px-3 py-8 text-center text-zinc-500">
                  {t("empty")}
                </td>
              </tr>
            ) : null}
            {abilities.map((a) => (
              <tr key={a.slug} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
                <td className="px-3 py-2 whitespace-nowrap">
                  <Link
                    href={`/pokemon-champions/abilities/${a.slug}`}
                    className="font-semibold text-zinc-950 hover:text-red-600 dark:text-zinc-50"
                  >
                    {a.label}
                  </Link>
                </td>
                <td className="px-3 py-2 text-zinc-600 dark:text-zinc-400">
                  {a.description}
                </td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">
                  {a.usagePct.toFixed(1)}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
