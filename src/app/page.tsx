import { redirect } from "next/navigation";
import { PageGate } from "@/components/page-gate";
import { OverviewPage } from "@/components/pages/overview-page";
import type { SearchParams } from "@/lib/page-data";
import { getViewer } from "@/lib/session";

export default async function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const viewer = await getViewer();
  if (!viewer || viewer.role === "public") redirect("/public");
  return (
    <PageGate path="/" searchParams={searchParams}>
      <OverviewPage />
    </PageGate>
  );
}
