"use client";

import { Money, Pill, TableWrap } from "@/components/ui";
import { publicView } from "@/lib/ledger/compute";
import { TODAY, useLedger } from "@/components/store";

export default function PublicPage() {
  const { state } = useLedger();
  const v = publicView(state);
  const h2 = "mb-3 border-b-2 border-dashed border-foreground/30 pb-2 text-lg font-extrabold";
  const cats = (dir: "income" | "expense") => v.categories.filter((c) => c.direction === dir);

  return (
    <div className="relative">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -top-8 -z-10 h-80 opacity-[0.5]"
        style={{
          backgroundImage:
            "radial-gradient(color-mix(in oklch, var(--color-foreground) 16%, transparent) 1.4px, transparent 1.4px)",
          backgroundSize: "22px 22px",
          maskImage: "radial-gradient(75% 65% at 50% 0%, black, transparent)",
        }}
      />
      <header className="py-6 text-center">
        <Pill tone="blue">公開帳目</Pill>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">{v.term.name} 帳目公開</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {v.term.start} 至 {v.term.end}，學生會的每一筆錢都在這裡。
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "收入", value: v.totals.income, cls: "bg-card shadow-[4px_4px_0_0_var(--color-foreground)]" },
          { label: "支出", value: v.totals.expense, cls: "bg-card shadow-[4px_4px_0_0_var(--color-foreground)]" },
          { label: "結餘", value: v.totals.balance, cls: "bg-foreground text-[oklch(0.99_0_0)] shadow-[4px_4px_0_0_var(--color-primary)]" },
        ].map((s) => (
          <div key={s.label} className={`rounded-2xl border-2 border-foreground p-5 text-center ${s.cls}`}>
            <div className="font-mono text-xs font-bold uppercase opacity-70">{s.label}</div>
            <div className="mt-1 break-all text-4xl font-extrabold sm:text-5xl">
              <Money value={s.value} className={s.label === "結餘" ? "text-inherit" : ""} />
            </div>
            <div className="text-xs opacity-70">元</div>
          </div>
        ))}
      </div>

      <section className="mt-10">
        <h2 className={h2}>各部門收支</h2>
        <TableWrap>
          <thead>
            <tr>
              <th>部門</th>
              <th className="text-right">收入預算</th>
              <th className="text-right">實際收入</th>
              <th className="text-right">支出預算</th>
              <th className="text-right">實際支出</th>
            </tr>
          </thead>
          <tbody>
            {v.departments.map((d) => (
              <tr key={d.deptId}>
                <td className="font-bold">{d.name}</td>
                <td className="text-right"><Money value={d.budgetIncome} /></td>
                <td className="text-right"><Money value={d.actualIncome} /></td>
                <td className="text-right"><Money value={d.budgetExpense} /></td>
                <td className="text-right"><Money value={d.actualExpense} /></td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      </section>

      <section className="mt-10">
        <h2 className={h2}>依類別：預算與實際</h2>
        <TableWrap>
          <thead>
            <tr>
              <th>類別</th>
              <th>收／支</th>
              <th className="text-right">預算</th>
              <th className="text-right">實際</th>
              <th className="text-right">差額</th>
            </tr>
          </thead>
          <tbody>
            {[...cats("income"), ...cats("expense")].map((c) => (
              <tr key={`${c.direction}:${c.category}`}>
                <td className="font-bold">{c.category}</td>
                <td>
                  <Pill tone={c.direction === "income" ? "green" : "orange"}>
                    {c.direction === "income" ? "收" : "支"}
                  </Pill>
                </td>
                <td className="text-right"><Money value={c.budget} /></td>
                <td className="text-right"><Money value={c.actual} /></td>
                <td className="text-right"><Money value={c.budget - c.actual} /></td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      </section>

      <section className="mt-10">
        <h2 className={h2}>公開明細</h2>
        <TableWrap>
          <thead>
            <tr>
              <th>日期</th>
              <th>部門</th>
              <th>項目</th>
              <th>經手人</th>
              <th className="text-right">金額</th>
            </tr>
          </thead>
          <tbody>
            {v.details.map((d) => (
              <tr key={d.id}>
                <td className="font-mono">{d.date}</td>
                <td>{d.dept}</td>
                <td>{d.title}</td>
                <td>{d.handler}</td>
                <td className="text-right">
                  <Money value={d.direction === "income" ? d.amount : -d.amount} />
                </td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      </section>

      <footer className="mt-10 rounded-2xl border-2 border-dashed border-foreground/40 p-4 text-xs text-muted-foreground">
        <p>資料來源：學生會帳務系統的帳目與預算科目，更新至 {TODAY}。</p>
        <p className="mt-1">本頁由帳目自動產生，個人姓名已遮蔽。</p>
      </footer>
    </div>
  );
}
