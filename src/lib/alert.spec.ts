import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { formatAlert, sendAlert } from "./alert";

describe("sendAlert", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("SLACK_ALERT_WEBHOOK_URL", "https://hooks.slack.test/x");
    vi.stubEnv("VERCEL_ENV", "production");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  test("lähettää saman kohdan hälytyksen enintään viiden minuutin välein", async () => {
    await sendAlert("liidi", new Error("503"), undefined, 1_000_000);
    await sendAlert("liidi", new Error("503"), undefined, 1_001_000);
    await sendAlert("liidi", new Error("503"), undefined, 1_400_000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("ei lähetä previewsta eikä ilman osoitetta", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    await sendAlert("preview", "x");
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("SLACK_ALERT_WEBHOOK_URL", "");
    await sendAlert("ei-osoitetta", "x");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("ei heitä, vaikka Slack ei vastaa", async () => {
    fetchMock.mockRejectedValue(new Error("verkko"));
    await expect(sendAlert("slack-alhaalla", "x")).resolves.toBeUndefined();
  });
});

test("formatAlert poistaa sähköpostiosoitteet", () => {
  expect(formatAlert("liidi", new Error("duplicate key matti@yritys.fi"))).not.toContain("matti@yritys.fi");
});
