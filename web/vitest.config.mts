import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Yalnızca saf yardımcılar test ediliyor (src/lib); tarayıcı ortamı gerekmiyor.
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
