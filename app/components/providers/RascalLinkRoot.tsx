"use client";

import { RascalLinkProvider } from "@rascal/theme/ui";
import NextLink from "next/link";
import type { ReactNode } from "react";

/**
 * Kirjaston linkkikomponentit (NavTabs ym.) käyttävät next/linkiä.
 * Oma client-tiedosto, koska komponenttia ei voi välittää propina
 * palvelinkomponentista (juuren layout).
 */
export function RascalLinkRoot({ children }: { children: ReactNode }) {
  return <RascalLinkProvider component={NextLink}>{children}</RascalLinkProvider>;
}
