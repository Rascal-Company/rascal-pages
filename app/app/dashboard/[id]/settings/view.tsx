import { createClient } from "@/src/utils/supabase/server";
import { redirect } from "next/navigation";
import SettingsClient from "./SettingsClient";

import { createSiteId } from "@/src/lib/types";
import { getHomeUrl } from "@/app/lib/navigation";
import { createAdminClient } from "@/src/utils/supabase/admin";
import { sitePlanLabel } from "@/src/lib/billing";
import type { SiteBillingStatus } from "@/src/lib/entitlements";
import { getActiveOrgMember } from "@/src/lib/active-org";

/** Sisältö sekä editorin päälle avautuvaan ikkunaan että erilliselle sivulle. */
export default async function SettingsView({ siteId: id }: { siteId: string }) {
  const supabase = await createClient();

  // 1. Tarkista käyttäjä
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect(getHomeUrl());
  }

  // 2. Hae käyttäjän organisaatio
  const orgMember = await getActiveOrgMember(supabase, user.id);

  if (!orgMember) {
    return <div>Virhe: Organisaatiota ei löydy.</div>;
  }

  // 3. Hae sivuston tiedot
  const { data: site, error: siteError } = await supabase
    .from("sites")
    .select("*")
    .eq("id", id)
    .eq("user_id", orgMember.org_id)
    .single();

  if (siteError || !site) {
    redirect("/app/dashboard");
  }

  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "rascalpages.fi";

  // Hae analytiikka-asetukset settings-kentästä
  const siteSettings = (site.settings as Record<string, unknown>) || {};
  const initialSettings = {
    googleTagManagerId: (siteSettings.googleTagManagerId as string) || "",
    googleAnalyticsId: (siteSettings.googleAnalyticsId as string) || "",
    metaPixelId: (siteSettings.metaPixelId as string) || "",
    privacyPolicyUrl: (siteSettings.privacyPolicyUrl as string) || "",
  };

  // Hae organisaation API-avaimet (ei key_hash:ia clientille)
  const { data: keyRows } = await supabase
    .from("api_keys")
    .select("id, name, key_prefix, created_at, last_used_at, revoked_at")
    .eq("org_id", orgMember.org_id)
    .order("created_at", { ascending: false });

  const apiKeys = (keyRows ?? []).map((row) => ({
    id: row.id as string,
    name: row.name as string,
    keyPrefix: row.key_prefix as string,
    createdAt: row.created_at as string,
    lastUsedAt: (row.last_used_at as string | null) ?? null,
    revokedAt: (row.revoked_at as string | null) ?? null,
  }));

  // Tilaus (RAS-1170): site_plans luetaan palvelimella; puuttuva rivi = luonnos.
  const { data: planRow } = await createAdminClient()
    .from("site_plans")
    .select("tier, billing_status, stripe_customer_id, current_period_end")
    .eq("site_id", id)
    .maybeSingle();
  const plan = {
    label: sitePlanLabel(
      (planRow?.tier as string | undefined) ?? "draft",
      (planRow?.billing_status as SiteBillingStatus | undefined) ?? "none",
    ),
    hasSubscription: Boolean(planRow?.stripe_customer_id),
    currentPeriodEnd: (planRow?.current_period_end as string | null | undefined) ?? null,
  };

  return (
    <SettingsClient
      plan={plan}
      siteId={createSiteId(id)}
      subdomain={site.subdomain}
      rootDomain={rootDomain}
      customDomain={site.custom_domain ?? null}
      initialSettings={initialSettings}
      initialApiKeys={apiKeys}
    />
  );
}
