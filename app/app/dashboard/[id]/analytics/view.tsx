import { createClient } from "@/src/utils/supabase/server";
import { redirect, notFound } from "next/navigation";
import LeadsTable from "./LeadsTable";

import { getHomeUrl } from "@/app/lib/navigation";
import { getActiveOrgMember } from "@/src/lib/active-org";

/** Sisältö sekä editorin päälle avautuvaan ikkunaan että erilliselle sivulle. */
export default async function AnalyticsView({ siteId }: { siteId: string }) {
  const supabase = await createClient();

  // 1. Check user authentication
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect(getHomeUrl());
  }

  // 2. Get user's organization
  const orgMember = await getActiveOrgMember(supabase, user.id);

  if (!orgMember) {
    return <div>Virhe: Organisaatiota ei löydy.</div>;
  }

  // 3. Verify site ownership
  const { data: site } = await supabase
    .from("sites")
    .select("id, subdomain, custom_domain, user_id")
    .eq("id", siteId)
    .maybeSingle();

  if (!site || site.user_id !== orgMember.org_id) {
    notFound();
  }

  // 4. Fetch leads
  const { data: leads } = await supabase
    .from("leads")
    .select("*")
    .eq("site_id", siteId)
    .order("created_at", { ascending: false })
    .limit(100);

  // 5. Fetch analytics events
  const { data: events } = await supabase
    .from("analytics_events")
    .select("*")
    .eq("site_id", siteId)
    .order("created_at", { ascending: false })
    .limit(100);

  // 6. Calculate statistics
  const totalLeads = leads?.length || 0;
  const totalPageViews =
    events?.filter((e) => e.event_type === "page_view").length || 0;
  const totalClicks =
    events?.filter((e) => e.event_type === "cta_click").length || 0;


  return (
    <div>
      <div className="mx-auto w-full max-w-page-full px-4 py-8 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-brand-dark">Analytiikka</h1>
          <p className="mt-2 text-sm text-brand-dark/70">
            {site.subdomain}.rascalpages.fi
            {site.custom_domain && ` · ${site.custom_domain}`}
          </p>
        </div>

        {/* Statistics Cards */}
        <div className="mb-8 grid grid-cols-1 gap-6 sm:grid-cols-3">
          <div className="rounded-lg border border-brand-dark/10 bg-brand-beige p-6">
            <p className="text-sm font-medium text-brand-dark/70">
              Yhteensä liidejä
            </p>
            <p className="mt-2 text-3xl font-bold text-brand-dark">
              {totalLeads}
            </p>
          </div>
          <div className="rounded-lg border border-brand-dark/10 bg-brand-beige p-6">
            <p className="text-sm font-medium text-brand-dark/70">
              Sivun katselut
            </p>
            <p className="mt-2 text-3xl font-bold text-brand-dark">
              {totalPageViews}
            </p>
          </div>
          <div className="rounded-lg border border-brand-dark/10 bg-brand-beige p-6">
            <p className="text-sm font-medium text-brand-dark/70">
              CTA-klikkaukset
            </p>
            <p className="mt-2 text-3xl font-bold text-brand-dark">
              {totalClicks}
            </p>
          </div>
        </div>

        {/* Leads Table */}
        <LeadsTable leads={leads || []} />

        {/* Analytics Events Table */}
        <div className="rounded-lg border border-brand-dark/10 bg-brand-beige">
          <div className="border-b border-brand-dark/10 px-6 py-4">
            <h2 className="text-xl font-semibold text-brand-dark">
              Tapahtumat (viimeisimmät 100)
            </h2>
          </div>
          <div className="overflow-x-auto">
            {!events || events.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm text-brand-dark/60">
                  Ei vielä tapahtumia. Kun joku vierailee sivulla tai klikkaa
                  nappia, se näkyy tässä.
                </p>
              </div>
            ) : (
              <table className="w-full">
                <thead className="bg-card">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-brand-dark/70">
                      Tapahtuma
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-brand-dark/70">
                      Tiedot
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-brand-dark/70">
                      Aika
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-dark/10 bg-brand-beige">
                  {events.map((event) => (
                    <tr key={event.id} className="hover:bg-card/50">
                      <td className="whitespace-nowrap px-6 py-4 text-sm">
                        <span
                          className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${
                            event.event_type === "page_view"
                              ? "bg-info-subtle text-info-strong"
                              : event.event_type === "cta_click"
                                ? "bg-success-subtle text-success-strong"
                                : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {event.event_type === "page_view"
                            ? "Sivun katselu"
                            : event.event_type === "cta_click"
                              ? "CTA-klikkaus"
                              : event.event_type}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-brand-dark/70">
                        {event.event_type === "cta_click" && (
                          <span>
                            {(event.metadata as Record<string, unknown>)?.text
                              ? `"${String((event.metadata as Record<string, unknown>).text)}"`
                              : String(
                                  (event.metadata as Record<string, unknown>)
                                    ?.href,
                                ) || "-"}
                          </span>
                        )}
                        {event.event_type === "page_view" && (
                          <span className="text-xs">
                            {(event.metadata as Record<string, unknown>)
                              ?.referrer
                              ? `Lähde: ${String((event.metadata as Record<string, unknown>).referrer)}`
                              : "Suora vierailu"}
                          </span>
                        )}
                        {event.event_type !== "cta_click" &&
                          event.event_type !== "page_view" && <span>-</span>}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-brand-dark/70">
                        {new Date(event.created_at).toLocaleString("fi-FI", {
                          timeZone: "Europe/Helsinki",
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
