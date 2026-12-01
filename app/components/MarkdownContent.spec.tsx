// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import MarkdownContent from "./MarkdownContent";

afterEach(cleanup);

describe("MarkdownContent", () => {
  it("laskee otsikot tasolla, koska sivulla on oma h1", () => {
    const { container } = render(<MarkdownContent content={"# Otsikko\n\n## Alaotsikko"} />);
    expect(container.querySelector("h1")).toBeNull();
    expect(container.querySelector("h2")?.textContent).toBe("Otsikko");
    expect(container.querySelector("h3")?.textContent).toBe("Alaotsikko");
  });

  it("ulkoinen linkki on nofollow ja asiakkaan primary-värinen", () => {
    const { container } = render(
      <MarkdownContent content={"[Lähde](https://example.com) ja [sisäinen](/blog/toinen)"} />,
    );
    const [external, internal] = Array.from(container.querySelectorAll("a"));
    expect(external.getAttribute("rel")).toBe("noopener noreferrer nofollow");
    expect(external.getAttribute("target")).toBe("_blank");
    // Asiakassivu ei ylikirjoita --primary-strongia, joten linkki käyttää --primarya.
    expect(external.className).toContain("text-primary");
    expect(external.className).not.toContain("text-primary-strong");
    expect(internal.getAttribute("rel")).toBeNull();
    expect(internal.getAttribute("target")).toBeNull();
  });

  it("ei renderöi raakaa HTML:ää", () => {
    const { container } = render(<MarkdownContent content={'<script>alert(1)</script>\n\nTeksti'} />);
    expect(container.querySelector("script")).toBeNull();
  });
});
