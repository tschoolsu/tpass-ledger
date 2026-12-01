import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const out = resolve(root, "artifact");
mkdirSync(out, { recursive: true });

const cssPath = resolve(out, "style.css");
execFileSync(
  "pnpm",
  ["exec", "tailwindcss", "-i", resolve(here, "input.css"), "-o", cssPath, "--minify"],
  { cwd: root, stdio: "inherit" },
);
const css = readFileSync(cssPath, "utf8").replace(/<\/style/gi, "<\\/style");

const result = await build({
  entryPoints: [resolve(here, "entry.tsx")],
  bundle: true,
  write: false,
  format: "iife",
  minify: true,
  jsx: "automatic",
  target: "es2020",
  logLevel: "warning",
  define: { "process.env.NODE_ENV": '"production"' },
  alias: {
    "next/link": resolve(here, "shims/link.tsx"),
    "next/navigation": resolve(here, "shims/navigation.ts"),
    "@": resolve(root, "src"),
  },
});
const js = result.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");

const fonts =
  "https://fonts.googleapis.com/css2?family=Geist:wght@400..800&family=Geist+Mono:wght@400..800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap";
const html = `<title>T-Ledger 帳務原型</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="${fonts}">
<style>:root{color-scheme:light}${css}</style>
<div id="root"></div>
<script>${js}</script>
`;
writeFileSync(resolve(out, "index.html"), html);
console.log(`artifact/index.html ${(Buffer.byteLength(html) / 1024).toFixed(0)} KB`);
