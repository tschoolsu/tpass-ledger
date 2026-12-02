import { PageGate } from "@/components/page-gate";
import { CustodyPage } from "@/components/pages/custody-page";
import type { SearchParams } from "@/lib/page-data";

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <PageGate path="/custody" searchParams={searchParams}>
      <CustodyPage />
    </PageGate>
  );
}
