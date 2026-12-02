// 純函式：比對 action 前後的某個集合，算出要新增、更新、刪除哪些列。
// 以 id 對應；內容相同（JSON 相等）就不動。

export interface Diff<T> {
  created: T[];
  updated: { before: T; after: T }[];
  deleted: T[];
}

export function diffById<T extends { id: string }>(before: readonly T[], after: readonly T[]): Diff<T> {
  const old = new Map(before.map((x) => [x.id, x]));
  const next = new Map(after.map((x) => [x.id, x]));
  const created: T[] = [];
  const updated: { before: T; after: T }[] = [];
  for (const [id, a] of next) {
    const b = old.get(id);
    if (!b) created.push(a);
    else if (stable(b) !== stable(a)) updated.push({ before: b, after: a });
  }
  const deleted = before.filter((x) => !next.has(x.id));
  return { created, updated, deleted };
}

/** 欄位順序不影響比較；undefined 欄位視同不存在。 */
function stable(v: unknown): string {
  return JSON.stringify(v, (_k, val) =>
    val && typeof val === "object" && !Array.isArray(val)
      ? Object.fromEntries(Object.entries(val).filter(([, x]) => x !== undefined).sort(([a], [b]) => a.localeCompare(b)))
      : val,
  );
}

/**
 * 更新時，舊物件有、新物件沒有的欄位要明確清成 null（Prisma 的 update 遇到 undefined 會「不改」）。
 */
export function clearedKeys<T extends object>(before: T, after: T): string[] {
  return Object.keys(before).filter((k) => (after as Record<string, unknown>)[k] === undefined);
}
