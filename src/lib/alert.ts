/**
 * Virhehälytys Slackiin, sama malli kuin Rascal AI:n slack-alert.js. Älä anna
 * viestiin kävijän tietoja: vain kohta, virhe ja sivuston tunniste.
 */
const RATE_LIMIT_MS = 5 * 60 * 1000;
const TIMEOUT_MS = 3_000;
const MAX_MESSAGE = 300;
const lastSent = new Map<string, number>();

const EMAIL = /[^\s@"'<>]+@[^\s@"'<>]+\.[^\s@"'<>]+/g;

export function formatAlert(source: string, error: unknown, detail?: string): string {
  const raw = error instanceof Error ? error.message : String(error);
  const message = raw.replace(EMAIL, "[sähköposti]").slice(0, MAX_MESSAGE);
  return [`🚨 *Rascal Pages:* \`${source}\``, `*Virhe:* ${message}`, detail ? `*Tiedot:* ${detail}` : null]
    .filter(Boolean)
    .join("\n");
}

/** Ei koskaan heitä: hälytys ei saa rikkoa pyyntöä. */
export async function sendAlert(
  source: string,
  error: unknown,
  detail?: string,
  now = Date.now(),
): Promise<void> {
  const webhook = process.env.SLACK_ALERT_WEBHOOK_URL;
  if (!webhook || process.env.VERCEL_ENV !== "production") return;
  if (now - (lastSent.get(source) ?? -Infinity) < RATE_LIMIT_MS) return;
  lastSent.set(source, now);

  try {
    await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: formatAlert(source, error, detail) }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    console.error("Slack-hälytyksen lähetys epäonnistui:", source);
  }
}
