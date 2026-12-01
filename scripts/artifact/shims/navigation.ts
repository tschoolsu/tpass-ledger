import { useMemo, useSyncExternalStore } from "react";
import { hrefToHash, parseHash } from "../route";

function subscribe(cb: () => void) {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
}
const getHash = () => window.location.hash;

function useRoute() {
  const hash = useSyncExternalStore(subscribe, getHash, () => "");
  return useMemo(() => parseHash(hash), [hash]);
}

export function usePathname() {
  return useRoute().pathname;
}

export function useSearchParams() {
  const { search } = useRoute();
  return useMemo(() => new URLSearchParams(search), [search]);
}

export function useRouter() {
  return useMemo(
    () => ({
      push: (href: string) => {
        window.location.hash = hrefToHash(href);
      },
      replace: (href: string) => {
        window.location.replace(hrefToHash(href));
      },
      back: () => window.history.back(),
      forward: () => window.history.forward(),
      refresh: () => {},
      prefetch: () => {},
    }),
    [],
  );
}
