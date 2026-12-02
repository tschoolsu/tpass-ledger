// 登入者寫進 Person：保管人、申請人等欄位都要指到真的人。
// 身分（role）只是快照，給「申請人是不是財務」這類判斷用；操作者本人一律以當次 JWT 為準。
import "server-only";
import type { TPassClaims } from "tpass-auth-js";
import type { Prisma } from "@/generated/prisma/client";
import type { LedgerRole } from "@/lib/session";

export async function upsertPerson(db: Prisma.TransactionClient, s: TPassClaims, role: LedgerRole) {
  const data = { name: s.name || s.email, email: s.email, role, lastSeenAt: new Date() };
  await db.person.upsert({ where: { id: s.sub }, create: { id: s.sub, ...data }, update: data });
}
