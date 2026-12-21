"use client";

import { useTranslations } from "next-intl";
import { clearFilters, toggleType } from "@/components/CatalogControls";
import { POKEMON_TYPES, TYPE_COLORS, type PokemonType } from "@/lib/types";
import { cn } from "@/lib/cn";

export function TypeFilters({ selected }: { selected: PokemonType[] }) {
  const t = useTranslations("List");
  const types = useTranslations("Types");

  return (
    <div className="mt-4 flex flex-wrap items-center gap-1.5">
      <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-zinc-500">
        {t("typeLabel")}
      </span>
      {POKEMON_TYPES.map((tp) => {
        const isOn = selected.includes(tp);
        const c = TYPE_COLORS[tp];
        return (
          <button
            key={tp}
            type="button"
            aria-pressed={isOn}
            onClick={() => toggleType(selected, tp)}
            className={cn(
              "cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider transition-all",
              isOn
                ? cn(c.bg, c.text, c.border, "shadow")
                : "border-zinc-300 bg-white text-zinc-500 hover:border-zinc-400 hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100",
            )}
          >
            {types(tp)}
          </button>
        );
      })}
      {selected.length > 0 ? (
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
