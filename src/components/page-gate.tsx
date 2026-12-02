import { Forbidden } from "@/components/forbidden";
import { ServerLedgerProvider } from "@/components/ledger-provider";
import { NoTerm } from "@/components/no-term";
import { loadPage, type SearchParams } from "@/lib/page-data";

/** 內部頁的共用外框：守門 → 讀資料 → 提供 context。children 是既有的 client 頁面元件。 */
export async function PageGate({
  path,
  searchParams,
  children,
}: {
  path: string;
  searchParams: Promise<SearchParams>;
  children: React.ReactNode;
}) {
  const data = await loadPage(path, await searchParams);
  if (data.kind === "forbidden") return <Forbidden />;
  if (data.kind === "no-term") return <NoTerm role={data.role} />;
  return <ServerLedgerProvider {...data.props}>{children}</ServerLedgerProvider>;
}
