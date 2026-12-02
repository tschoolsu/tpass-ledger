// 目前登入者的帳務身分。身分一律以當次 JWT 為準。
import "server-only";
import { redirect } from "next/navigation";
import type { TPassClaims } from "tpass-auth-js";
import { tpass, deniedUrlFor } from "@/config/auth";

export type LedgerRole = "finance" | "officer" | "public";

type Perm = ReturnType<typeof tpass.permOf>;

export function roleOf(session: TPassClaims): LedgerRole {
  switch (tpass.permOf(session).role) {
    case "admin":
      return "finance";
    case "moderator":
      return "officer";
    default:
      return "public";
  }
}

export async function getViewer(): Promise<{ session: TPassClaims; role: LedgerRole; perm: Perm } | null> {
  const session = await tpass.getSession();
  if (!session) return null;
  const perm = tpass.permOf(session);
  if (!perm.read) redirect(deniedUrlFor());
  return { session, role: roleOf(session), perm };
}
