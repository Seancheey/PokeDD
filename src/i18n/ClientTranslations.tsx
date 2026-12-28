import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import type { ReactNode } from "react";

type Tool = "TeamBuilder" | "PokemonBuilder" | "DamageCalc";

// Keep the tool dictionaries out of every catalog response. A nested
// next-intl provider replaces its parent's messages, so include shared
// strings for components like the type chips and saved Pokémon controls.
export async function ClientTranslations({
  children,
  tool,
}: {
  children: ReactNode;
  tool?: Tool;
}) {
  const { TeamBuilder, PokemonBuilder, DamageCalc, Natures, ...shared } = await getMessages();
  const messages = {
    ...shared,
    ...(tool && { Natures }),
    // The Pokémon builder also uses TeamBuilder.evStat.
    ...((tool === "TeamBuilder" || tool === "PokemonBuilder") && { TeamBuilder }),
    ...(tool === "PokemonBuilder" && { PokemonBuilder }),
    ...(tool === "DamageCalc" && { DamageCalc }),
  };

  return <NextIntlClientProvider messages={messages}>{children}</NextIntlClientProvider>;
}
