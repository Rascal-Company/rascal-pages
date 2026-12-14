"use client";

import { createContext, useContext } from "react";

const SitePrivacyContext = createContext<string | null>(null);

export const SitePrivacyProvider = SitePrivacyContext.Provider;

/** Lomakkeen alle linkki sivuston omaan tietosuojaselosteeseen, jos se on asetettu. */
export function FormPrivacyNote({ className }: { className: string }) {
  const privacyUrl = useContext(SitePrivacyContext);
  if (!privacyUrl) return null;
  return (
    <p className={className}>
      Lue, miten käsittelemme tietojasi:{" "}
      <a href={privacyUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
        tietosuojaseloste
      </a>
      .
    </p>
  );
}
