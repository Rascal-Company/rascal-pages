import type Stripe from "stripe";
import { billingStatusFromStripe } from "@/src/lib/billing";
import { stripeId } from "@/src/lib/stripe";

export type CheckoutStripe = Pick<Stripe, "checkout" | "subscriptions">;

/** Maksusivu vanhenee vuorokaudessa; tunti päälle kellojen eroa varten. */
const LOOKBACK_SECONDS = 25 * 60 * 60;

/**
 * Siivoaa sivuston aiemmat maksusivut ennen uuden avaamista, jottei samasta
 * sivustosta voi maksaa kahdesti kahdessa välilehdessä.
 * - already_paid: maksu on tehty, mutta webhook ei ole vielä päivittänyt kantaa.
 * Heittää, jos avointa maksusivua ei saada suljettua (se on voitu juuri maksaa).
 */
export async function settleEarlierCheckouts(
  stripe: CheckoutStripe,
  siteId: string,
  now: Date,
): Promise<"clear" | "already_paid"> {
  const gte = Math.floor(now.getTime() / 1000) - LOOKBACK_SECONDS;
  for await (const session of stripe.checkout.sessions.list({ created: { gte }, limit: 100 })) {
    if (session.client_reference_id !== siteId || session.mode !== "subscription") continue;

    if (session.status === "open") {
      await stripe.checkout.sessions.expire(session.id);
      continue;
    }

    const subscriptionId = session.status === "complete" ? stripeId(session.subscription) : null;
    if (!subscriptionId) continue;
    const { status } = await stripe.subscriptions.retrieve(subscriptionId);
    const billing = billingStatusFromStripe(status);
    if (billing === "active" || billing === "past_due") return "already_paid";
  }
  return "clear";
}
