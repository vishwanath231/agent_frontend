// Browser worker for development mock mode only. Imported dynamically from main.tsx when MOCK_MODE is true.
import { setupWorker } from "msw/browser";
import { handlers } from "./handlers";

export const worker = setupWorker(...handlers);
