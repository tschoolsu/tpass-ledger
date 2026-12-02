import { Card } from "tpass-ui";
import type { LedgerRole } from "@/lib/session";
import { TermForm } from "./term-form";

/** 資料庫沒有任何學期：財務建第一個，幹部等財務。 */
export function NoTerm({ role }: { role: LedgerRole }) {
  return (
    <Card className="mx-auto max-w-xl space-y-4 p-6">
      {role === "finance" ? (
        <>
          <h1 className="text-2xl font-extrabold tracking-tight">開始使用 T-Ledger</h1>
          <p className="text-sm text-muted-foreground">
            先建立第一個學期，接著到帳本頁做期初設定：部門、預算科目、存放位置。
          </p>
          <TermForm />
        </>
      ) : (
        <>
          <h1 className="text-2xl font-extrabold tracking-tight">財務還沒開學期</h1>
          <p className="text-sm text-muted-foreground">
            帳務從學期開始記。請財務先到 T-Ledger 建立學期，建好之後這裡就會出現內容。
          </p>
        </>
      )}
    </Card>
  );
}
