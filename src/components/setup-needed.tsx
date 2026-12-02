import Link from "next/link";

/** 資料庫還是空的時，記帳與送單表單的替代畫面。 */
export function SetupNeeded({ what = "部門、預算科目與存放位置" }: { what?: string }) {
  return (
    <p className="text-sm font-bold">
      請財務先在{" "}
      <Link href="/ledger" className="text-primary underline">
        帳本頁
      </Link>
      完成期初設定（{what}）。
    </p>
  );
}
