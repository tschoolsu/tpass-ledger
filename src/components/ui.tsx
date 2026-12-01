// 本服務共用的展示元件。基礎元件（Button/Input/Select/Card/Badge…）一律從 tpass-ui import，
// 這裡只放 tpass-ui 沒有、帳務頁面重複用到的組合。
import { cn } from "tpass-ui";

const fmt = new Intl.NumberFormat("zh-TW");

/**
 * 金額：等寬數字、千分位，不換行；signed 時正數加 +。
 * 顏色只拿來標問題：負數預設不變色（支出不是錯），要標紅（超支、赤字）才傳 alert。
 */
export function Money({
  value,
  signed,
  alert,
  className,
}: {
  value: number;
  signed?: boolean;
  alert?: boolean;
  className?: string;
}) {
  const s = (signed && value > 0 ? "+" : "") + fmt.format(value);
  return (
    <span className={cn("whitespace-nowrap tabular-nums", alert && "font-bold text-destructive", className)}>{s}</span>
  );
}

/** 數字欄：靠右、等寬數字，讓位數上下對齊。表格與格線版面的數字欄一律用它。 */
export const NUM = "text-right tabular-nums";

export function PageHeader({ title, desc, action }: { title: string; desc?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
        {desc && <p className="mt-1 text-sm text-muted-foreground">{desc}</p>}
      </div>
      {action}
    </div>
  );
}

export function Stat({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  tone?: "default" | "inverted";
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border-2 border-foreground p-4",
        tone === "inverted"
          ? "bg-foreground text-[oklch(0.99_0_0)] shadow-[4px_4px_0_0_var(--color-primary)]"
          : "bg-card shadow-[4px_4px_0_0_var(--color-foreground)]",
      )}
    >
      <div className="text-xs font-medium opacity-70">{label}</div>
      <div className="mt-1 text-2xl font-bold tabular-nums">{value}</div>
      {hint && <div className="mt-1 text-xs opacity-70">{hint}</div>}
    </div>
  );
}

export function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <div className="mb-3 flex items-center justify-between gap-3 border-b border-foreground/15 pb-2">
        <h2 className="text-lg font-extrabold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** 執行率條：細、無框、中性色；只有超過 100% 才變紅。 */
export function Bar({ rate }: { rate: number }) {
  const pct = Math.min(rate, 1) * 100;
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-foreground/10">
      <div className={cn("h-full rounded-full", rate > 1 ? "bg-destructive" : "bg-foreground/55")} style={{ width: `${pct}%` }} />
    </div>
  );
}

/**
 * 表格外框：手機寬度時可以橫向捲動，頁面本身不會出現橫向捲軸。
 * 外框保留粗線，但不加陰影；表頭與列線都用細線，讓數字本身最顯眼。
 */
export function TableWrap({ children }: { children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-2xl border-2 border-foreground bg-card">
      <table className="w-full min-w-[640px] text-sm [&_td]:px-3 [&_td]:py-2 [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:text-xs [&_th]:font-medium [&_th]:text-muted-foreground [&_thead]:border-b [&_thead]:border-foreground/30 [&_tbody_tr]:border-t [&_tbody_tr]:border-foreground/10 [&_tbody_tr:hover]:bg-muted/40">
        {children}
      </table>
    </div>
  );
}

type StatusTone = "green" | "blue" | "orange" | "rose" | "gray";
const TONE: Record<StatusTone, string> = {
  green: "bg-tone-green-badge text-tone-green-text",
  blue: "bg-tone-blue-badge text-tone-blue-text",
  orange: "bg-tone-orange-badge text-tone-orange-text",
  rose: "bg-tone-rose-badge text-tone-rose-text",
  gray: "bg-muted text-muted-foreground",
};

export function Pill({ tone, children }: { tone: StatusTone; children: React.ReactNode }) {
  return (
    <span className={cn("inline-block whitespace-nowrap rounded-md px-1.5 py-0.5 text-xs font-medium", TONE[tone])}>
      {children}
    </span>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border-2 border-dashed border-foreground/40 p-8 text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}
