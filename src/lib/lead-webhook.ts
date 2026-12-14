import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import { request } from "node:https";
import { isIP, type LookupFunction } from "node:net";
import { isPrivateAddress } from "./overlay-proxy";

/**
 * Lomakkeen oma webhook (RAS-232). Osoite tulee kävijän selaimesta, joten
 * siihen ei luoteta: se hyväksytään vain, jos sama osoite on sivuston
 * julkaistussa sisällössä, ja yhteys avataan vain julkiseen IP-osoitteeseen.
 */
const WEBHOOK_KEYS = new Set(["webhookUrl", "formWebhookUrl"]);
const TIMEOUT_MS = 10_000;

/** Kaikki sisällön webhook-osoitteet, myös vapaan osion sisäkkäisistä lohkoista. */
export function collectWebhookUrls(content: unknown, found = new Set<string>()): Set<string> {
  if (Array.isArray(content)) {
    for (const item of content) collectWebhookUrls(item, found);
  } else if (content && typeof content === "object") {
    for (const [key, value] of Object.entries(content)) {
      if (WEBHOOK_KEYS.has(key) && typeof value === "string" && value.trim()) found.add(value);
      else collectWebhookUrls(value, found);
    }
  }
  return found;
}

export function parseWebhookUrl(raw: string): URL | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password) return null;
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host) && isPrivateAddress(host)) return null;
  return url;
}

/**
 * DNS-haku, joka hylkää sisäverkon osoitteet. Yhteys käyttää juuri tätä
 * tulosta, joten osoite ei voi vaihtua tarkistuksen ja yhteyden välissä.
 */
export function publicOnlyLookup(resolve: typeof dnsLookup = dnsLookup): LookupFunction {
  return (hostname, options, callback) => {
    resolve(hostname, { ...options, all: true }, (err, result) => {
      const addresses = (result ?? []) as LookupAddress[];
      if (err) return callback(err, "", 0);
      if (addresses.length === 0 || addresses.some((a) => isPrivateAddress(a.address))) {
        return callback(new Error("Webhookin osoite ei ole julkinen."), "", 0);
      }
      if (options.all) return callback(null, addresses);
      callback(null, addresses[0].address, addresses[0].family);
    });
  };
}

/** Lähettää JSONin julkiseen osoitteeseen. Uudelleenohjauksia ei seurata. */
export async function postLeadWebhook(rawUrl: string, payload: unknown): Promise<void> {
  const url = parseWebhookUrl(rawUrl);
  if (!url) throw new Error("Webhookin osoite ei kelpaa.");
  const body = JSON.stringify(payload);

  await new Promise<void>((resolve, reject) => {
    const req = request(
      url,
      {
        method: "POST",
        lookup: publicOnlyLookup(),
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(body) },
      },
      (res) => {
        res.resume();
        const status = res.statusCode ?? 0;
        if (status >= 200 && status < 300) resolve();
        else reject(new Error(`Webhook vastasi ${status}.`));
      },
    );
    req.on("error", reject);
    req.end(body);
  });
}
