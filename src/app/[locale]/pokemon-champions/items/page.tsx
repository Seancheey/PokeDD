import { setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { catalogName } from "@/lib/catalog";
import { prisma } from "@/lib/db";
import { localizedItemName, localizedItemDesc } from "@/lib/i18n-pokemon";
import { ItemsList } from "./ItemsList";

export const revalidate = 86400;

export default async function ItemsListPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const items = await prisma.item.findMany({
    where: { games: { contains: '"pokemon-champions"' } },
    select: {
      name: true, nameI18n: true, slug: true, category: true,
      description: true, descI18n: true, usagePct: true,
    },
    orderBy: { usagePct: "desc" },
  });
  const rows = items.map((item) => ({
    ...catalogName(item, localizedItemName(item, locale as Locale)),
    description: localizedItemDesc(item, locale as Locale),
    category: item.category,
    usagePct: item.usagePct,
  }));
  return <ItemsList rows={rows} />;
}
