"use client";

import { useState } from "react";
import { Checkbox, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@rascal/theme/ui";
import { Download } from "lucide-react";
import { Button } from "@/app/components/ui/button";

interface Lead {
  id: string;
  email: string;
  name: string | null;
  marketing_consent: boolean;
  created_at: string;
}

interface LeadsTableProps {
  leads: Lead[];
}

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleString("fi-FI", {
    timeZone: "Europe/Helsinki",
  });
}

function exportToCSV(leads: Lead[], filename: string): void {
  const headers = ["Sähköposti", "Nimi", "Markkinointilupa", "Päivämäärä"];
  const rows = leads.map((lead) => [
    lead.email,
    lead.name || "",
    lead.marketing_consent ? "Kyllä" : "Ei",
    formatDate(lead.created_at),
  ]);

  const csvContent = [
    headers.join(";"),
    ...rows.map((row) => row.map((cell) => `"${cell}"`).join(";")),
  ].join("\n");

  const blob = new Blob(["\uFEFF" + csvContent], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function LeadsTable({ leads }: LeadsTableProps) {
  const [onlyMarketingConsent, setOnlyMarketingConsent] = useState(false);

  const filteredLeads = onlyMarketingConsent
    ? leads.filter((lead) => lead.marketing_consent)
    : leads;

  const handleExport = () => {
    const timestamp = new Date().toISOString().split("T")[0];
    const suffix = onlyMarketingConsent ? "_markkinointilupa" : "";
    exportToCSV(filteredLeads, `liidit${suffix}_${timestamp}.csv`);
  };

  return (
    <section className="mb-8 rounded-card border border-border bg-card">
      <div className="border-b border-border px-4 py-4 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-title-sm font-semibold text-foreground">
            Liidit ({filteredLeads.length}
            {onlyMarketingConsent && ` / ${leads.length}`})
          </h2>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="flex items-center gap-2 text-body-sm text-muted-foreground">
              <Checkbox
                checked={onlyMarketingConsent}
                onCheckedChange={(checked) => setOnlyMarketingConsent(checked === true)}
              />
              Vain markkinointilupa
            </label>
            <Button onClick={handleExport} disabled={filteredLeads.length === 0}>
              <Download aria-hidden />
              Lataa CSV
            </Button>
          </div>
        </div>
      </div>
      {filteredLeads.length === 0 ? (
        <div className="p-8 text-center">
          <p className="text-body-sm text-muted-foreground">
            {onlyMarketingConsent
              ? "Ei liidejä joilla on markkinointilupa."
              : "Ei vielä liidejä. Kun joku täyttää lomakkeen, se näkyy tässä."}
          </p>
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="px-4 sm:px-6">Sähköposti</TableHead>
              <TableHead className="px-4 sm:px-6">Nimi</TableHead>
              <TableHead className="px-4 sm:px-6">Markkinointilupa</TableHead>
              <TableHead className="px-4 sm:px-6">Päivämäärä</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredLeads.map((lead) => (
              <TableRow key={lead.id}>
                <TableCell className="whitespace-nowrap px-4 sm:px-6">{lead.email}</TableCell>
                <TableCell className="whitespace-nowrap px-4 sm:px-6">{lead.name || "-"}</TableCell>
                <TableCell className="whitespace-nowrap px-4 sm:px-6">
                  {lead.marketing_consent ? (
                    <span className="inline-flex rounded-full bg-success-subtle px-2 py-0.5 text-caption font-semibold text-success-strong">
                      Kyllä
                    </span>
                  ) : (
                    <span className="inline-flex rounded-full bg-muted px-2 py-0.5 text-caption font-semibold text-muted-foreground">
                      Ei
                    </span>
                  )}
                </TableCell>
                <TableCell className="whitespace-nowrap px-4 text-muted-foreground sm:px-6">
                  {formatDate(lead.created_at)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
  );
}
