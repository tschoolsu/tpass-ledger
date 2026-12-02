import { PublicPage } from "@/components/pages/public-page";
import { loadPublic, type SearchParams } from "@/lib/page-data";

export default async function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { view, terms, today } = await loadPublic(await searchParams);
  return <PublicPage view={view} terms={terms} today={today} />;
}
