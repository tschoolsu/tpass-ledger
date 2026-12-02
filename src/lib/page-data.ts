// 頁面共用的 server 端資料載入：登入守門、學期選擇、讀出 LedgerState。
import "server-only";
import { redirect } from "next/navigation";
import { loginUrlFor } from "@/config/auth";
import { prisma } from "@/lib/db";
import { publicView, type PublicView } from "@/lib/ledger/compute";
import type { LedgerState, Term } from "@/lib/ledger/types";
import { upsertPerson } from "@/lib/persist/people";
import { currentTerm, loadState } from "@/lib/persist/repo";
import { getViewer, type LedgerRole } from "@/lib/session";
import { termWritable, todayInTaipei } from "@/lib/today";

export type SearchParams = Record<string, string | string[] | undefined>;

export interface PageProps {
  state: LedgerState;
  actorId: string;
  today: string;
  readOnly: boolean;
  terms: Term[];
}

export type PageData =
  | { kind: "forbidden" }
  | { kind: "no-term"; role: LedgerRole }
  | { kind: "ok"; props: PageProps };

const TERM_SELECT = { id: true, name: true, start: true, end: true } as const;

async function pickTerm(searchParams: SearchParams, today: string) {
  const terms: Term[] = await prisma.term.findMany({ select: TERM_SELECT, orderBy: { start: "desc" } });
  const q = Array.isArray(searchParams.term) ? searchParams.term[0] : searchParams.term;
  const term = terms.find((t) => t.id === q) ?? (await currentTerm(prisma, today));
  return { terms, term };
}

/** 內部頁（總覽／帳本／單據／保管）。未登入導去登入；一般身分回 forbidden。 */
export async function loadPage(path: string, searchParams: SearchParams): Promise<PageData> {
  const viewer = await getViewer();
  if (!viewer) redirect(loginUrlFor(path));
  const { session, role } = viewer;
  if (role === "public") return { kind: "forbidden" };

  try {
    await prisma.$transaction((tx) => upsertPerson(tx, session, role));
  } catch (e) {
    // 首次登入同時開多個分頁會撞唯一鍵；列已存在就不影響後面
    console.error("[ledger] upsertPerson failed", e);
  }

  const today = todayInTaipei();
  const { terms, term } = await pickTerm(searchParams, today);
  if (!term) return { kind: "no-term", role };

  const loaded = await loadState(prisma, term);
  // 操作者本人的身分以當次 JWT 為準，不用資料庫裡的快照
  const me = { id: session.sub, name: session.name || session.email, role };
  const people = loaded.people.some((p) => p.id === me.id)
    ? loaded.people.map((p) => (p.id === me.id ? { ...p, role } : p))
    : [...loaded.people, me];
  return {
    kind: "ok",
    props: {
      state: { ...loaded, people },
      actorId: me.id,
      today,
      readOnly: !termWritable(term, today),
      terms,
    },
  };
}

/** 公開頁：不需登入。只回傳 publicView 的結果與學期清單。 */
export async function loadPublic(searchParams: SearchParams): Promise<{
  view: PublicView | null;
  terms: Term[];
  today: string;
}> {
  const today = todayInTaipei();
  const { terms, term } = await pickTerm(searchParams, today);
  if (!term) return { view: null, terms, today };
  return { view: publicView(await loadState(prisma, term)), terms, today };
}
