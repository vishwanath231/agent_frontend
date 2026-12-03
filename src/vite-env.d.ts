/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_TARGET?: string;
  readonly VITE_ENABLE_MOCKS?: string;
  readonly VITE_DEMO_MODE?: string;
  readonly VITE_WORKSPACE_NAME?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
