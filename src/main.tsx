import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@/styles/globals.css";
import { App } from "@/app/app";
import { MOCK_MODE } from "@/app/config/env";
import { applySidebarArt, applySidebarTheme } from "@/app/config/sidebar-theme";

applySidebarTheme();
applySidebarArt();

async function enableMocks() {
  // Explicit switch only (VITE_ENABLE_MOCKS=true in a dev build). The import is dead code in production builds,
  // so mocks cannot be bundled or enabled there, and a backend outage never silently falls back to mocks.
  if (!MOCK_MODE) return;
  const { worker } = await import("@/mocks/browser");
  await worker.start({ onUnhandledRequest: "bypass", quiet: true });
}

void enableMocks().then(() => {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
