// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

const libraryShowToast = vi.fn();
vi.mock("@rascal/theme/ui/toast", () => ({
  Toaster: () => null,
  showToast: (...args: unknown[]) => libraryShowToast(...args),
}));

const { ToastProvider, useToast } = await import("./ToastProvider");

type Api = ReturnType<typeof useToast>;

function renderWithApi(): { api: () => Api } {
  let api: Api | null = null;
  function Capture() {
    api = useToast();
    return null;
  }
  render(
    <ToastProvider>
      <Capture />
    </ToastProvider>,
  );
  return { api: () => api as unknown as Api };
}

afterEach(() => {
  cleanup();
  libraryShowToast.mockReset();
});

describe("ToastProvider / useToast", () => {
  it("showToast välittää viestin ja tyypin kirjaston showToastille (oletus info)", () => {
    const { api } = renderWithApi();
    api().showToast("Tallennettu", "success");
    api().showToast("Huomio");
    expect(libraryShowToast).toHaveBeenNthCalledWith(1, "Tallennettu", "success");
    expect(libraryShowToast).toHaveBeenNthCalledWith(2, "Huomio", "info");
  });

  it("showConfirm näyttää vahvistuksen ja Vahvista ratkaisee true:ksi", async () => {
    const { api } = renderWithApi();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    let promise!: Promise<boolean>;
    act(() => {
      promise = api().showConfirm("Poistetaanko sivu?", onConfirm, onCancel);
    });

    expect(screen.getByRole("alertdialog")).toBeTruthy();
    expect(screen.getByText("Vahvista toiminto")).toBeTruthy();
    expect(screen.getByText("Poistetaanko sivu?")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Vahvista" }));
    await expect(promise).resolves.toBe(true);
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("Peruuta ratkaisee false:ksi ja kutsuu onCancelia", async () => {
    const { api } = renderWithApi();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    let promise!: Promise<boolean>;
    act(() => {
      promise = api().showConfirm("Poistetaanko?", onConfirm, onCancel);
    });

    fireEvent.click(screen.getByRole("button", { name: "Peruuta" }));
    await expect(promise).resolves.toBe(false);
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("Escape sulkee vahvistuksen ja ratkaisee false:ksi", async () => {
    const { api } = renderWithApi();
    const onConfirm = vi.fn();
    let promise!: Promise<boolean>;
    act(() => {
      promise = api().showConfirm("Jatketaanko?", onConfirm);
    });

    fireEvent.keyDown(screen.getByRole("alertdialog"), { key: "Escape" });
    await expect(promise).resolves.toBe(false);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("uusi kysymys peruu edellisen avoimen", async () => {
    const { api } = renderWithApi();
    const firstCancel = vi.fn();
    let first!: Promise<boolean>;
    let second!: Promise<boolean>;
    act(() => {
      first = api().showConfirm("Eka?", vi.fn(), firstCancel);
    });
    act(() => {
      second = api().showConfirm("Toka?", vi.fn());
    });

    await expect(first).resolves.toBe(false);
    expect(firstCancel).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Toka?")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Vahvista" }));
    await expect(second).resolves.toBe(true);
  });

  it("useToast ilman provideria heittää virheen", () => {
    function Orphan() {
      useToast();
      return null;
    }
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<Orphan />)).toThrow("useToast must be used within ToastProvider");
  });
});
