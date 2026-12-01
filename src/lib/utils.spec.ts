import { describe, expect, it } from "vitest";
import { cn } from "./utils";

// cn must know @rascal/theme's own tokens. A plain tailwind-merge treats
// `text-body-sm` as a colour and `shadow-overlay` as a shadow colour, so it
// drops the wrong class or keeps both.
describe("cn with @rascal/theme tokens", () => {
  it("keeps the text size next to a text colour", () => {
    expect(cn("text-body-sm", "text-muted-foreground")).toBe(
      "text-body-sm text-muted-foreground",
    );
  });

  it("lets an explicit radius replace the card radius", () => {
    expect(cn("rounded-card", "rounded-2xl")).toBe("rounded-2xl");
  });

  it("lets an explicit radius replace the field radius", () => {
    expect(cn("rounded-field", "rounded-2xl")).toBe("rounded-2xl");
  });

  it("keeps the overlay shadow when the caller sets a shadow colour", () => {
    expect(cn("shadow-overlay", "shadow-black/20")).toBe(
      "shadow-overlay shadow-black/20",
    );
  });

  it("keeps the raised shadow when the caller sets a shadow colour", () => {
    expect(cn("shadow-raised", "shadow-black/20")).toBe(
      "shadow-raised shadow-black/20",
    );
  });
});
