// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import LeadsTable from "./LeadsTable";

afterEach(cleanup);

const leads = [
  { id: "1", email: "a@example.com", name: "Aino", marketing_consent: true, created_at: "2026-11-30T10:00:00Z" },
  { id: "2", email: "b@example.com", name: null, marketing_consent: false, created_at: "2026-11-29T10:00:00Z" },
];

describe("LeadsTable", () => {
  it("näyttää liidit, määrän ja Helsingin ajan", () => {
    render(<LeadsTable leads={leads} />);
    expect(screen.getByRole("heading", { name: "Liidit (2)" })).toBeTruthy();
    expect(screen.getAllByRole("row")).toHaveLength(3);
    expect(screen.getByText("a@example.com")).toBeTruthy();
    expect(screen.getByText("-")).toBeTruthy();
    expect(screen.getByText(new Date(leads[0].created_at).toLocaleString("fi-FI", { timeZone: "Europe/Helsinki" }))).toBeTruthy();
  });

  it("suodattaa markkinointiluvalliset ja näyttää kokonaismäärän", () => {
    render(<LeadsTable leads={leads} />);
    fireEvent.click(screen.getByRole("checkbox"));
    expect(screen.getByRole("heading", { name: "Liidit (1 / 2)" })).toBeTruthy();
    expect(screen.queryByText("b@example.com")).toBeNull();
  });

  it("tyhjä lista näyttää ohjeen ja estää CSV-latauksen", () => {
    render(<LeadsTable leads={[]} />);
    expect(screen.getByText(/Ei vielä liidejä/)).toBeTruthy();
    expect((screen.getByRole("button", { name: /Lataa CSV/ }) as HTMLButtonElement).disabled).toBe(true);
  });
});
