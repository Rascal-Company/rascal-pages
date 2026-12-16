import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { createAdminClient } from "@/src/utils/supabase/admin";
import { isValidUuid } from "@/src/lib/types";
import { getStripe, stripeId, subscriptionCancelAt, subscriptionInterval, subscriptionPeriodEnd } from "@/src/lib/stripe";
import {
  billingStatusFromStripe,
  sitePlanFromSubscription,
  subscriptionSyncDecision,
  type StoredSitePlan,
} from "@/src/lib/billing";
import { sendAlert } from "@/src/lib/alert";

/**
 * Stripe-webhook (RAS-1170): pitää site_plans-rivin tilauksen tilassa.
 * Tilaus haetaan aina Stripestä ja synkataan kokonaisuutena, joten
 * tapahtumien järjestys tai toisto ei haittaa (idempotentti upsert).
 */

async function syncSubscription(stripe: Stripe, subscriptionId: string): Promise<void> {
  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  const siteId = subscription.metadata.site_id;
  if (!siteId || !isValidUuid(siteId)) {
    console.warn("Stripe-tilaukselta puuttuu site_id:", subscription.id);
    return;
  }

  const admin = createAdminClient();
  const { data: site, error: siteError } = await admin.from("sites").select("id").eq("id", siteId).maybeSingle();
  if (siteError) throw siteError;
  if (!site) {
    // Sivusto on poistettu. Voimassa oleva tilaus laskuttaisi silti asiakasta.
    if (billingStatusFromStripe(subscription.status) === "active") {
      await sendAlert("stripe: tilaus ilman sivustoa", "Poistetulla sivustolla on voimassa oleva tilaus", subscription.id);
    }
    return;
  }

  const { data: existing, error: planError } = await admin
    .from("site_plans")
    .select("tier, billing_status, stripe_subscription_id, past_due_since")
    .eq("site_id", siteId)
    .maybeSingle();
  if (planError) throw planError;

  const decision = subscriptionSyncDecision(existing as StoredSitePlan | null, {
    subscriptionId: subscription.id,
    status: subscription.status,
  });
  if (decision === "duplicate") {
    await sendAlert("stripe: kaksi tilausta", `Sivustolla ${siteId} on jo voimassa oleva tilaus`, subscription.id);
  }
  if (decision !== "apply") return;

  const update = sitePlanFromSubscription({
    status: subscription.status,
    subscriptionId: subscription.id,
    customerId: stripeId(subscription.customer),
    currentPeriodEnd: subscriptionPeriodEnd(subscription),
    previousPastDueSince: (existing?.past_due_since as string | null) ?? null,
    interval: subscriptionInterval(subscription),
    cancelAt: subscriptionCancelAt(subscription),
    hasDiscount: subscription.discounts.length > 0,
    now: new Date(),
  });

  const { error } = await admin.from("site_plans").upsert({ site_id: siteId, ...update }, { onConflict: "site_id" });
  if (error) throw error;
}

function subscriptionIdOf(event: Stripe.Event): string | null {
  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object;
      return session.mode === "subscription" ? stripeId(session.subscription) : null;
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      return event.data.object.id;
    case "invoice.paid":
    case "invoice.payment_failed":
      return stripeId(event.data.object.parent?.subscription_details?.subscription);
    default:
      return null;
  }
}

export async function POST(req: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = req.headers.get("stripe-signature");
  if (!secret || !signature) {
    return NextResponse.json({ error: "Webhook ei ole konfiguroitu." }, { status: 400 });
  }

  const stripe = getStripe();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await req.text(), signature, secret);
  } catch (error) {
    console.error("Stripe-webhookin allekirjoitus ei kelpaa:", error);
    return NextResponse.json({ error: "Virheellinen allekirjoitus." }, { status: 400 });
  }

  const subscriptionId = subscriptionIdOf(event);
  if (!subscriptionId) return NextResponse.json({ received: true });

  try {
    await syncSubscription(stripe, subscriptionId);
  } catch (error) {
    // 500 → Stripe yrittää uudelleen.
    console.error("Stripe-tilauksen synkkaus epäonnistui:", event.type, error);
    await sendAlert("stripe: synkkaus", error, event.type);
    return NextResponse.json({ error: "Synkkaus epäonnistui." }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
