import { createRoot } from "react-dom/client";
import { useEffect, type ComponentType } from "react";
import { LedgerProvider } from "@/components/store";
import { Shell } from "@/components/shell";
import OverviewPage from "@/app/page";
import LedgerPage from "@/app/ledger/page";
import ClaimsPage from "@/app/claims/page";
import CustodyPage from "@/app/custody/page";
import PublicPage from "@/app/public/page";
import { usePathname } from "next/navigation";

const PAGES: Record<string, ComponentType> = {
  "/": OverviewPage,
  "/ledger": LedgerPage,
  "/claims": ClaimsPage,
  "/custody": CustodyPage,
  "/public": PublicPage,
};

function Current() {
  const pathname = usePathname();
  useEffect(() => {
    const onHash = () => window.scrollTo(0, 0);
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const Page = PAGES[pathname] ?? OverviewPage;
  return <Page />;
}

function App() {
  return (
    <div
      className="flex min-h-screen flex-col"
      style={{
        paddingBlock: 0,
        paddingLeft: "max(16px, env(safe-area-inset-left, 0px))",
        paddingRight: "max(16px, env(safe-area-inset-right, 0px))",
      }}
    >
      <p className="mx-auto w-full max-w-6xl py-1 text-[11px] leading-snug text-muted-foreground">
        這是原型：資料是假的、存在你自己的瀏覽器。上方「以此身分檢視」可以切換身分（財務／會長／部員／公開未登入）看各自的畫面；按右邊的重設鈕回到初始資料。
      </p>
      <LedgerProvider>
        <Shell>
          <Current />
        </Shell>
      </LedgerProvider>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
