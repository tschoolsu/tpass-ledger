import type { AnchorHTMLAttributes, MouseEvent } from "react";
import { hrefToHash } from "../route";

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { href: string };

export default function Link({ href, onClick, ...rest }: Props) {
  if (/^https?:\/\//.test(href)) {
    return <a href={href} target="_blank" rel="noreferrer" onClick={onClick} {...rest} />;
  }
  const hash = hrefToHash(href);
  return (
    <a
      href={hash}
      onClick={(e: MouseEvent<HTMLAnchorElement>) => {
        onClick?.(e);
        if (e.defaultPrevented) return;
        // 同 hash 時 hashchange 不會觸發，手動回頂
        if (window.location.hash === hash || (hash === "#" && !window.location.hash)) {
          e.preventDefault();
          window.scrollTo(0, 0);
        }
      }}
      {...rest}
    />
  );
}
