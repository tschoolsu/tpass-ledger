// hash <-> (pathname, searchParams) 對照
// ""→/  #ledger→/ledger  #claims→/claims  #custody→/custody  #public→/public
// #claims-new→/claims?new=1  #ledger-new-entry→/ledger?new=entry
const PAGES = ["ledger", "claims", "custody", "public"];

export function parseHash(hash: string): { pathname: string; search: string } {
  const raw = hash.replace(/^#/, "");
  const [page, ...rest] = raw.split("-");
  if (!PAGES.includes(page)) return { pathname: "/", search: "" };
  const q = rest.join("-");
  const search = q === "new" ? "?new=1" : q === "new-entry" ? "?new=entry" : "";
  return { pathname: `/${page}`, search };
}

// 把 /ledger?new=entry#xxx 之類的 href 轉成 hash；#xxx（單筆錨點）丟棄
export function hrefToHash(href: string): string {
  const u = new URL(href, "http://x.invalid/");
  const page = u.pathname.split("/")[1] ?? "";
  if (!PAGES.includes(page)) return "#";
  const n = u.searchParams.get("new");
  const suffix = n === "1" ? "-new" : n === "entry" ? "-new-entry" : "";
  return `#${page}${suffix}`;
}
