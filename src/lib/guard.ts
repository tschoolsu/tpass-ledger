// server action / route handler 用的守門。頁面層另行處理 UI。
import "server-only";
import { redirect } from "next/navigation";
import type { TPassClaims } from "tpass-auth-js";
import { tpass, loginUrlFor, deniedUrlFor } from "@/config/auth";
import { roleOf, type LedgerRole } from "@/lib/session";

export class ForbiddenError extends Error {
  constructor() {
    super("Forbidden");
    this.name = "ForbiddenError";
  }
}

async function require_(
  returnPath: string,
  allowed: readonly LedgerRole[],
): Promise<{ session: TPassClaims; role: LedgerRole }> {
  const session = await tpass.getSession();
  if (!session) redirect(loginUrlFor(returnPath));
  if (!tpass.permOf(session).read) redirect(deniedUrlFor());
  const role = roleOf(session);
  if (!allowed.includes(role)) throw new ForbiddenError();
  return { session, role };
}

export const requireOfficer = (returnPath = "/") => require_(returnPath, ["finance", "officer"]);
export const requireFinance = (returnPath = "/") => require_(returnPath, ["finance"]);
