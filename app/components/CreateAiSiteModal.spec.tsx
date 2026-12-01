// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/app/actions/create-ai-site", () => ({ createAiSite: vi.fn() }));
vi.mock("@/app/components/providers/ToastProvider", () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));
vi.mock("@/app/components/PortfolioInterview", () => ({ default: () => null }));

import CreateAiSiteModal from "./CreateAiSiteModal";

// The dashboard has a dark mode. The modal's icons, info box and borders use
// theme roles, which turn light in dark mode, so the modal surface and its
// text must follow the theme too. A fixed white surface with fixed dark text
// leaves the back and close icons near-white on white.
const FIXED_LIGHT_PALETTE =
  /(^|\s|:)(bg-white|text-brand-dark|border-brand-dark|bg-brand-light)(\/\d+)?(\s|$)/;

function fixedLightClasses(root: Element): string[] {
  return [root, ...root.querySelectorAll("*")]
    .map((el) => el.getAttribute("class") ?? "")
    .filter((c) => FIXED_LIGHT_PALETTE.test(c));
}

describe("CreateAiSiteModal in dark mode", () => {
  it("the choice view follows the theme", () => {
    const { container } = render(
      <CreateAiSiteModal isOpen onClose={() => {}} />,
    );
    expect(fixedLightClasses(container)).toEqual([]);
  });

  it("the form view with the back icon follows the theme", () => {
    const { container } = render(
      <CreateAiSiteModal isOpen onClose={() => {}} />,
    );
    fireEvent.click(screen.getByText("Landing page"));
    expect(screen.getByRole("button", { name: "Takaisin" })).toBeTruthy();
    expect(fixedLightClasses(container)).toEqual([]);
  });
});
