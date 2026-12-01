// 本服務共用的展示元件。基礎元件（Button/Input/Select/Card/Badge…）一律從 tpass-ui import，
// 這裡只放 tpass-ui 沒有、帳務頁面重複用到的組合。
import { cn } from "tpass-ui";

const fmt = new Intl.NumberFormat("zh-TW");

/** 金額：數字用 mono、千分位；signed 時正數加 +。 */
export function Money({ value, signed, className }: { value: number; signed?: boolean; className?: string }) {
  const s = (signed && value > 0 ? "+" : "") + fmt.format(value);
  return (
    <span className={cn("font-mono tabular-nums", value < 0 && "text-destructive", className)}>{s}</span>
  );
}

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
      <div className="font-mono text-[11px] font-bold uppercase opacity-70">{label}</div>
      <div className="mt-1 text-2xl font-extrabold">{value}</div>
      {hint && <div className="mt-1 text-xs opacity-70">{hint}</div>}
    </div>
  );
}

export function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <div className="mb-3 flex items-center justify-between gap-3 border-b-2 border-dashed border-foreground/30 pb-2">
        <h2 className="text-lg font-extrabold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** 執行率條：超過 100% 變紅。 */
export function Bar({ rate }: { rate: number }) {
  const pct = Math.min(rate, 1) * 100;
  return (
    <div className="h-3 w-full overflow-hidden rounded-full border-2 border-foreground bg-card">
      <div
        className={cn("h-full", rate > 1 ? "bg-destructive" : rate > 0.85 ? "bg-[oklch(0.8_0.15_80)]" : "bg-primary")}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

/** 表格外框：手機寬度時可以橫向捲動，頁面本身不會出現橫向捲軸。 */
export function TableWrap({ children }: { children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-2xl border-2 border-foreground bg-card shadow-[4px_4px_0_0_var(--color-foreground)]">
      <table className="w-full min-w-[640px] text-sm [&_td]:px-3 [&_td]:py-2 [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:font-mono [&_th]:text-[11px] [&_th]:font-bold [&_thead]:border-b-2 [&_thead]:border-foreground [&_tbody_tr]:border-t [&_tbody_tr]:border-foreground/15">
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
    <span className={cn("inline-block whitespace-nowrap rounded-md border-2 border-foreground px-1.5 py-0.5 font-mono text-[11px] font-bold", TONE[tone])}>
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
