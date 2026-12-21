import { setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { catalogName } from "@/lib/catalog";
import { prisma } from "@/lib/db";
import { localizedAbilityName, localizedAbilityShortDesc } from "@/lib/i18n-pokemon";
import { AbilitiesList } from "./AbilitiesList";

export const revalidate = 86400;

export default async function AbilitiesListPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const abilities = await prisma.ability.findMany({
    select: {
      name: true, nameI18n: true, slug: true, shortDesc: true, shortDescI18n: true, usagePct: true,
    },
    orderBy: { usagePct: "desc" },
  });
  const rows = abilities.map((ability) => ({
    ...catalogName(ability, localizedAbilityName(ability, locale as Locale)),
    description: localizedAbilityShortDesc(ability, locale as Locale),
    usagePct: ability.usagePct,
  }));
  return <AbilitiesList rows={rows} />;
}
