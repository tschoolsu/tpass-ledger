"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Select } from "tpass-ui";

/** 學期選單：選了就改 ?term=。公開頁與內部頁共用。 */
export function TermSelect({ terms, value }: { terms: { id: string; name: string }[]; value: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  if (terms.length === 0) return null;
  return (
    <Select
      aria-label="學期"
      value={value}
      onChange={(e) => {
        const next = new URLSearchParams(params.toString());
        next.set("term", e.target.value);
        router.push(`${pathname}?${next.toString()}`);
      }}
      className="max-w-60"
    >
      {terms.map((t) => (
        <option key={t.id} value={t.id}>
          {t.name}
        </option>
      ))}
    </Select>
  );
}
