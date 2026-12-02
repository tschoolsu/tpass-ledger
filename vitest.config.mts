import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // server-only 在 Next 之外 import 會直接 throw；測試環境解析成空模組
      "server-only": fileURLToPath(new URL("./src/lib/empty-module.ts", import.meta.url)),
    },
  },
});
