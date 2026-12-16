import { describe, expect, test, vi } from "vitest";
import type { lookup } from "node:dns";
import { collectWebhookUrls, parseWebhookUrl, postLeadWebhook, publicOnlyLookup } from "./lead-webhook";

describe("collectWebhookUrls", () => {
  test("löytää osoitteet osioista ja vapaan osion lohkoista", () => {
    const content = {
      sections: [
        { type: "form", content: { webhookUrl: "https://a.fi/x" } },
        { type: "fluid", content: { blocks: [{ content: { data: { formWebhookUrl: "https://b.fi/y" } } }] } },
        { type: "hero", content: { formWebhookUrl: "", ctaLink: "https://ei-webhook.fi" } },
      ],
    };
    expect([...collectWebhookUrls(content)]).toEqual(["https://a.fi/x", "https://b.fi/y"]);
    expect(collectWebhookUrls(null).size).toBe(0);
  });
});

describe("parseWebhookUrl", () => {
  test.each([
    "http://esimerkki.fi/hook",
    "https://169.254.169.254/latest/meta-data",
    "https://127.0.0.1/",
    "https://[::1]/",
    "https://2130706433/",
    "https://user:pass@esimerkki.fi/",
    "file:///etc/passwd",
    "roskaa",
  ])("hylkää %s", (url) => {
    expect(parseWebhookUrl(url)).toBeNull();
  });

  test("hyväksyy julkisen https-osoitteen", () => {
    expect(parseWebhookUrl("https://asiakas.app.n8n.cloud/webhook/1")?.hostname).toBe("asiakas.app.n8n.cloud");
  });
});

describe("publicOnlyLookup", () => {
  const resolver = (addresses: { address: string; family: number }[]) =>
    vi.fn((_host, _options, cb) => cb(null, addresses)) as unknown as typeof lookup;

  test("hylkää nimen, joka osoittaa sisäverkkoon", () => {
    const cb = vi.fn();
    publicOnlyLookup(resolver([{ address: "93.184.216.34", family: 4 }, { address: "10.0.0.5", family: 4 }]))(
      "rebind.test",
      { all: true },
      cb,
    );
    expect(cb.mock.calls[0][0]).toBeInstanceOf(Error);
  });

  test("palauttaa tarkistetun osoitteen yhteydelle", () => {
    const cb = vi.fn();
    publicOnlyLookup(resolver([{ address: "93.184.216.34", family: 4 }]))("ok.test", {}, cb);
    expect(cb).toHaveBeenCalledWith(null, "93.184.216.34", 4);
  });
});

test("postLeadWebhook ei ota yhteyttä kiellettyyn osoitteeseen", async () => {
  await expect(postLeadWebhook("https://169.254.169.254/", {})).rejects.toThrow("ei kelpaa");
  await expect(postLeadWebhook("https://localhost/", {})).rejects.toThrow("ei ole julkinen");
});
