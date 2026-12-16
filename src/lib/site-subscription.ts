import Stripe from "stripe";
import { createAdminClient } from "@/src/utils/supabase/admin";
import { hasLiveSubscription, type StoredSitePlan } from "@/src/lib/billing";
import { getStripe } from "@/src/lib/stripe";

export type SitePlanBillingRow = StoredSitePlan & { stripe_customer_id: string | null };

export async function loadSiteBilling(siteId: string): Promise<SitePlanBillingRow | null> {
  const { data, error } = await createAdminClient()
    .from("site_plans")
    .select("tier, billing_status, stripe_subscription_id, stripe_customer_id")
    .eq("site_id", siteId)
    .maybeSingle();
  if (error) throw error;
  return data as SitePlanBillingRow | null;
}

function isAlreadyGone(error: unknown): boolean {
  return error instanceof Stripe.errors.StripeInvalidRequestError && error.code === "resource_missing";
}

/**
 * Päättää sivuston tilauksen heti ennen sivuston poistoa. Heittää, jos tilausta
 * ei saada päätettyä: poistetun sivuston laskutus ei saa jatkua.
 */
export async function cancelSiteSubscription(
  siteId: string,
  load: (siteId: string) => Promise<StoredSitePlan | null> = loadSiteBilling,
  cancel: (subscriptionId: string) => Promise<unknown> = (id) => getStripe().subscriptions.cancel(id),
): Promise<void> {
  const plan = await load(siteId);
  if (!hasLiveSubscription(plan) || !plan?.stripe_subscription_id) return;
  try {
    await cancel(plan.stripe_subscription_id);
  } catch (error) {
    if (!isAlreadyGone(error)) throw error;
  }
}
