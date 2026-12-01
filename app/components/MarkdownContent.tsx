"use client";

import { Markdown } from "@rascal/theme/ui/markdown";
import type { ComponentProps } from "react";

type MarkdownComponents = NonNullable<ComponentProps<typeof Markdown>["components"]>;

/**
 * Asiakassivuston blogikirjoitus markdownina (kirjaston Markdown: ei raakaa
 * HTML:ää, ulkoiset linkit nofollow, otsikot tasoa alemmas sivun h1:n alle).
 *
 * Asiakassivu ylikirjoittaa vain osan teemamuuttujista (--primary,
 * --foreground, --muted, --border …), ei `--primary-strong`ia. Siksi linkki
 * käyttää tässä asiakkaan omaa `text-primary`-väriä kirjaston
 * `text-primary-strong`in sijaan, jottei Rascalin oranssi vuoda asiakkaan
 * sivulle.
 *
 * Client-komponentti, koska `@rascal/theme/ui/markdown` on "use client" eikä
 * `components`-funktioita voi välittää palvelinkomponentista.
 */
const SITE_COMPONENTS: MarkdownComponents = {
  a: ({ node: _node, href, children, ...props }) => {
    const external = !!href && /^https?:\/\//i.test(href);
    return (
      <a
        {...props}
        href={href}
        className="font-medium text-primary underline underline-offset-2 hover:no-underline"
        {...(external ? { target: "_blank", rel: "noopener noreferrer nofollow" } : {})}
      >
        {children}
      </a>
    );
  },
};

export default function MarkdownContent({ content }: { content: string }) {
  return (
    <Markdown size="md" nofollow shiftHeadings components={SITE_COMPONENTS}>
      {content}
    </Markdown>
  );
}
