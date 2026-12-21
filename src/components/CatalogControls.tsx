"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { cn } from "@/lib/cn";
import type { PokemonType } from "@/lib/types";

// Only this listener needs a request URL. Prerender the complete, unfiltered
// table (including entity links), then apply bookmarked filters on hydration.
function QueryListener({ onChange }: { onChange: (query: string) => void }) {
  const query = useSearchParams().toString();
  useEffect(() => onChange(query), [query, onChange]);
  return null;
}

// History updates sync with Next's router without requesting another RSC payload.
// Buttons avoid exposing every permutation of filters as a crawlable URL.
export function updateQuery(changes: Record<string, string | null>) {
  const url = new URL(window.location.href);
  for (const [key, value] of Object.entries(changes)) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  if (url.href !== window.location.href) window.history.pushState(null, "", url);
}

export function clearFilters() {
  updateQuery({ q: null, type: null, cat: null, sort: null, dir: null });
}

export function toggleType(selected: PokemonType[], type: PokemonType) {
  const next = selected.includes(type) ? selected.filter((t) => t !== type) : [...selected, type];
  updateQuery({ type: next.join(",") });
}

export function useCatalogSearch(placeholder: string) {
  const [query, setQuery] = useState("");
  const params = new URLSearchParams(query);
  const q = params.get("q") ?? "";
  const searchForm = (
    <form
      className="flex gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        updateQuery({ q: String(new FormData(event.currentTarget).get("q") ?? "").trim() });
      }}
    >
      <Suspense fallback={null}>
        <QueryListener onChange={setQuery} />
      </Suspense>
      <input
        key={q}
        type="search"
        name="q"
        defaultValue={q}
        placeholder={placeholder}
        className="w-56 rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm shadow-sm focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500 dark:border-zinc-700 dark:bg-zinc-900"
      />
    </form>
  );
  return { params, searchForm };
}

export function SortHeader({
  sort, dir, field, label, align = "right",
}: {
  sort: string;
  dir: "asc" | "desc";
  field: string;
  label: string;
  align?: "left" | "right";
}) {
  const isActive = sort === field;
  const defaultDir = ["name", "type", "category", "dex"].includes(field) ? "asc" : "desc";
  const nextDir = isActive ? (dir === "asc" ? "desc" : "asc") : defaultDir;
  return (
    <th
      className={cn("px-3 py-2", align === "left" ? "text-left" : "text-right")}
      aria-sort={isActive ? (dir === "asc" ? "ascending" : "descending") : undefined}
    >
      <button
        type="button"
        onClick={() => updateQuery({ sort: field, dir: nextDir })}
        className={cn(
          "inline-flex cursor-pointer items-center gap-1 font-semibold transition-colors",
          isActive
            ? "text-zinc-950 dark:text-zinc-50"
            : "hover:text-zinc-900 dark:hover:text-zinc-200",
        )}
      >
        <span>{label}</span>
        <span aria-hidden className="text-[10px]">
          {isActive ? (dir === "asc" ? "▲" : "▼") : "↕"}
        </span>
      </button>
    </th>
  );
}
