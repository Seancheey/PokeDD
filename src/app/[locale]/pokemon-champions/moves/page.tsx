import { setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { catalogName } from "@/lib/catalog";
import { prisma } from "@/lib/db";
import { localizedMoveName } from "@/lib/i18n-pokemon";
import { MovesList } from "./MovesList";

export const revalidate = 86400;

export default async function MovesListPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const moves = await prisma.move.findMany({
    select: {
      name: true, nameI18n: true, slug: true, type: true, category: true,
      power: true, accuracy: true, pp: true, priority: true, usagePct: true,
    },
    orderBy: { id: "asc" },
  });
  const rows = moves.map(({ name, nameI18n, slug, ...stats }) => {
    const move = { name, nameI18n, slug };
    return { ...catalogName(move, localizedMoveName(move, locale as Locale)), ...stats };
  });
  return <MovesList rows={rows} />;
}
