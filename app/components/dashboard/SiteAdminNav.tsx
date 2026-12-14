"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  ChevronLeft,
  ExternalLink,
  FileText,
  Layers,
  Newspaper,
  PencilRuler,
  Settings,
  type LucideIcon,
} from "lucide-react";
import { activeSiteAdminNavKey, siteAdminNavItems, type SiteAdminNavKey, type SiteAdminNavKind } from "@/src/lib/site-admin-nav";
import { NavTabs } from "@rascal/theme/ui";

export const SITE_ADMIN_NAV_ICONS: Record<SiteAdminNavKey, LucideIcon> = {
  editor: PencilRuler,
  pages: FileText,
  posts: Newspaper,
  overlay: Layers,
  analytics: BarChart3,
  settings: Settings,
};

export type SiteAdminNavProps = {
  siteId: string;
  kind: SiteAdminNavKind;
  /** Sivuston nimi otsikossa (verkkotunnus). */
  label: string;
  /** Julkinen osoite "Avaa sivusto" -linkille. */
  url: string;
};

/**
 * Sivuston hallintasivujen yläpalkki: paluu sivustolistaan, sivuston nimi ja
 * välilehdet (editori, sivut, blogi, analytiikka, asetukset).
 */
export default function SiteAdminNav({ siteId, kind, label, url }: SiteAdminNavProps) {
  const pathname = usePathname();
  const active = activeSiteAdminNavKey(pathname, siteId);

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80 md:px-6">
      <div className="mx-auto flex h-14 w-full max-w-page-full items-center gap-2 px-4 sm:px-6 lg:px-8">
        <Link
          href="/app/dashboard"
          className="-ml-2 inline-flex h-8 shrink-0 items-center gap-0.5 rounded-md px-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <ChevronLeft className="size-4" aria-hidden />
          <span className="sr-only sm:not-sr-only">Sivustot</span>
        </Link>
        <span className="h-5 w-px shrink-0 bg-border" aria-hidden />
        <p className="min-w-0 flex-1 truncate px-1 text-sm font-semibold">{label}</p>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <ExternalLink className="size-4" aria-hidden />
          <span className="sr-only sm:not-sr-only">Avaa sivusto</span>
        </a>
      </div>
      <div className="mx-auto w-full max-w-page-full px-4 pb-2.5 sm:px-6 lg:px-8">
        <NavTabs
          aria-label="Sivuston osiot"
          items={siteAdminNavItems(siteId, kind).map((item) => {
            const Icon = SITE_ADMIN_NAV_ICONS[item.key];
            return {
              href: item.href,
              label: item.label,
              icon: <Icon aria-hidden />,
              active: item.key === active,
            };
          })}
        />
      </div>
    </header>
  );
}
