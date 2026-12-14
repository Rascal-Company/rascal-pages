import { Markdown } from "@rascal/theme/ui/markdown";

/**
 * Asiakassivuston blogikirjoitus markdownina (kirjaston Markdown: ei raakaa
 * HTML:ää, ulkoiset linkit nofollow, otsikot tasoa alemmas sivun h1:n alle).
 *
 * `linkTone="primary"`: asiakassivu ylikirjoittaa vain osan teemamuuttujista
 * (--primary, --foreground, --muted, --border …), ei `--primary-strong`ia,
 * joten linkki käyttää asiakkaan omaa primary-väriä.
 */
export default function MarkdownContent({ content }: { content: string }) {
  return (
    <Markdown size="md" nofollow shiftHeadings linkTone="primary">
      {content}
    </Markdown>
  );
}
