import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

const serverPort = process.env.DEEPREAD_PORT ?? "4777";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: { "/api": `http://127.0.0.1:${serverPort}` },
  },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["./src/test-setup.ts"],
  },
});
