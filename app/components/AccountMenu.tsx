"use client";

import { fetchProducts, fetchProfile, type RascalProduct, type RascalProfile } from "@rascal/auth";
import {
  AccountMenu as RascalAccountMenu,
  type AccountBrand,
  type AccountCompany,
  type AccountProduct,
  type AccountUser,
} from "@rascal/theme/ui";
import { useEffect, useState } from "react";

import { getBrandContext, switchBrand, type BrandContext } from "@/app/actions/brand";
import { logout } from "@/src/lib/oidc";
import { createClient } from "@/src/utils/supabase/client";

const CURRENT_PRODUCT = "rascal-pages";

function toAccountProduct(product: RascalProduct): AccountProduct {
  return {
    slug: product.slug,
    name: product.name,
    href: product.url,
    icon: (
      <span
        aria-hidden="true"
        className="inline-flex size-5 shrink-0 items-center justify-center rounded-sm bg-muted text-caption font-semibold text-muted-foreground"
      >
        {product.glyph}
      </span>
    ),
  };
}

/**
 * Pagesin tilivalikko. Data on sovelluksen: profiili ja tuotteet
 * (@rascal/auth), brändit (palvelintoiminnot) ja Pagesin oma oidc-logout.
 * Ulkoasu tulee kirjaston AccountMenusta, joka on sama kaikissa tuotteissa.
 */
export function AccountMenu() {
  const [profile, setProfile] = useState<RascalProfile | null>(null);
  const [products, setProducts] = useState<RascalProduct[]>([]);
  const [brandContext, setBrandContext] = useState<BrandContext | null>(null);
  const [switchingTo, setSwitchingTo] = useState<string | null>(null);
  const [switchError, setSwitchError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const supabase = createClient();
    fetchProfile(supabase).then((p) => {
      if (!cancelled) setProfile(p);
    });
    fetchProducts(supabase).then((list) => {
      if (!cancelled) setProducts(list);
    });
    getBrandContext()
      .then((ctx) => {
        if (!cancelled) setBrandContext(ctx);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Monibrändi: yrityskonteksti tulee aktiivisesta brändistä, ei profiilin
  // ensimmäisestä jäsenyydestä.
  const activeBrand = brandContext?.brands.find((b) => b.id === brandContext.activeOrgId);
  const companyName = activeBrand?.name ?? profile?.companyName ?? "";
  const logoUrl = activeBrand ? activeBrand.logoUrl : (profile?.logoUrl ?? null);
  const company: AccountCompany | null = companyName || logoUrl ? { name: companyName, logoUrl } : null;
  const user: AccountUser = {
    name: profile?.name || null,
    email: profile?.email || null,
    avatarUrl: profile?.avatarUrl ?? null,
  };
  const brands: AccountBrand[] = (brandContext?.brands ?? []).map((b) => ({ id: b.id, name: b.name }));

  const handleSwitchBrand = async (orgId: string) => {
    if (switchingTo || orgId === brandContext?.activeOrgId) return;
    setSwitchingTo(orgId);
    setSwitchError(null);
    const result = await switchBrand(orgId).catch(() => null);
    if (result?.success) {
      // Täysi lataus: sivustot, välimuistit ja avoin sivusto kuuluvat vanhaan brändiin.
      window.location.assign("/app/dashboard");
      return;
    }
    setSwitchingTo(null);
    setSwitchError(result && !result.success ? result.error : "Brändin vaihto epäonnistui.");
  };

  return (
    <RascalAccountMenu
      user={user}
      company={company}
      products={products.map(toAccountProduct)}
      currentProduct={CURRENT_PRODUCT}
      brands={brands}
      currentBrandId={brandContext?.activeOrgId}
      switchingBrandId={switchingTo}
      brandError={switchError}
      onSwitchBrand={(id) => void handleSwitchBrand(id)}
      onSignOut={() => void logout()}
    />
  );
}
