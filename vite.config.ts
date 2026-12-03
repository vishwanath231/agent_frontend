/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import fs from "node:fs";
import path from "node:path";

// Production builds never ship the MSW worker script: mocks are development-only (VITE_ENABLE_MOCKS in `vite` dev).
function stripMockWorker(): Plugin {
  let outDir = "dist";
  return {
    name: "strip-mock-worker",
    apply: "build",
    configResolved(c) {
      outDir = c.build.outDir;
    },
    closeBundle() {
      fs.rmSync(path.resolve(outDir, "mockServiceWorker.js"), { force: true });
    },
  };
}

// Dev: the browser stays on :5173 and Vite proxies the API (same-origin cookies + CSRF), like nginx does in production.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "VITE_");
  const target = env.VITE_API_TARGET || "http://127.0.0.1:8000";
  return {
    plugins: [react(), tailwindcss(), stripMockWorker()],
    resolve: { alias: { "@": path.resolve(__dirname, "src") } },
    server: { port: 5173, proxy: { "/api": target, "/healthz": target, "/readyz": target } },
    test: {
      environment: "jsdom",
      globals: true,
      setupFiles: ["src/test/setup.ts"],
      include: ["src/**/*.test.{ts,tsx}"],
      css: false,
      testTimeout: 20000,
    },
    build: {
      outDir: "dist",
      sourcemap: false,
      rollupOptions: {
        output: {
          manualChunks: {
            react: ["react", "react-dom", "react-router-dom"],
            radix: ["radix-ui"],
            data: ["@tanstack/react-query", "@tanstack/react-table", "@tanstack/react-virtual"],
            forms: ["react-hook-form", "@hookform/resolvers", "zod"],
          },
        },
      },
    },
  };
});
