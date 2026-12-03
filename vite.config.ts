import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Dev: the browser stays on :5173 and Vite proxies the API (same-origin cookies + CSRF), like nginx does in production.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "VITE_");
  const target = env.VITE_API_TARGET || "http://127.0.0.1:8000";
  return {
    plugins: [react(), tailwindcss()],
    server: { port: 5173, proxy: { "/api": target, "/healthz": target, "/readyz": target } },
    build: { outDir: "dist", sourcemap: false },
  };
});
