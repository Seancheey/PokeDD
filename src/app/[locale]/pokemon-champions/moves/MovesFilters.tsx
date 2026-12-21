"use client";

import { useTranslations } from "next-intl";
import { clearFilters, toggleType, updateQuery } from "@/components/CatalogControls";
import { POKEMON_TYPES, TYPE_COLORS, type PokemonType } from "@/lib/types";
import { cn } from "@/lib/cn";

const CATS = ["physical", "special", "status"] as const;
type Cat = (typeof CATS)[number];

export function MovesFilters({
  selectedTypes,
  category,
}: {
  selectedTypes: PokemonType[];
  category: string | null;
}) {
  const t = useTranslations("Moves");
  const types = useTranslations("Types");

  return (
    <div className="mt-4 flex flex-wrap items-center gap-1.5">
      <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-zinc-500">
        {t("categoryLabel")}
      </span>
      <button
        type="button"
        aria-pressed={!category}
        onClick={() => updateQuery({ cat: null })}
        className={cn(
          "cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider",
          !category
            ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
            : "border-zinc-300 bg-white text-zinc-500 hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400",
        )}
      >
        {t("categoryAll")}
      </button>
      {CATS.map((c) => {
        const active = category === c;
        return (
          <button
            key={c}
            type="button"
            aria-pressed={active}
            onClick={() => updateQuery({ cat: active ? null : c })}
            className={cn(
              "cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider",
              active
                ? c === "physical"
                  ? "border-red-700 bg-red-600 text-white"
                  : c === "special"
                  ? "border-blue-700 bg-blue-600 text-white"
                  : "border-zinc-600 bg-zinc-500 text-white"
                : "border-zinc-300 bg-white text-zinc-500 hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400",
            )}
          >
            {t(`category${c.charAt(0).toUpperCase()}${c.slice(1)}` as `category${Capitalize<Cat>}`)}
          </button>
        );
      })}

      <span className="ml-3 mr-1 text-xs font-semibold uppercase tracking-wider text-zinc-500">
        {t("typeLabel")}
      </span>
      {POKEMON_TYPES.map((tp) => {
        const isOn = selectedTypes.includes(tp);
        const c = TYPE_COLORS[tp];
        return (
          <button
            key={tp}
            type="button"
            aria-pressed={isOn}
            onClick={() => toggleType(selectedTypes, tp)}
            className={cn(
              "cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider",
              isOn
                ? cn(c.bg, c.text, c.border, "shadow")
                : "border-zinc-300 bg-white text-zinc-500 hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400",
            )}
          >
            {types(tp)}
          </button>
        );
      })}

      {selectedTypes.length > 0 || category ? (
        <button
          type="button"
          onClick={clearFilters}
          className="ml-2 cursor-pointer text-xs font-medium text-zinc-600 underline hover:text-zinc-950 dark:text-zinc-400"
        >
          {t("clear")}
        </button>
      ) : null}
    </div>
  );
}
