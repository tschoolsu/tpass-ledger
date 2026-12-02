import { PageGate } from "@/components/page-gate";
import { ClaimsPage } from "@/components/pages/claims-page";
import type { SearchParams } from "@/lib/page-data";

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <PageGate path="/claims" searchParams={searchParams}>
      <ClaimsPage />
    </PageGate>
  );
}
