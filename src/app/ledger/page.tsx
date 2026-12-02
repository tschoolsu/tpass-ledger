import { PageGate } from "@/components/page-gate";
import { LedgerPage } from "@/components/pages/ledger-page";
import type { SearchParams } from "@/lib/page-data";

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <PageGate path="/ledger" searchParams={searchParams}>
      <LedgerPage />
    </PageGate>
  );
}
