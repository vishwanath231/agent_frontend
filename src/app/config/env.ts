// Build/runtime switches. Mocks can only ever be enabled in a development build (tree-shaken from production).
export const IS_DEV = import.meta.env.DEV;
export const MOCK_MODE = import.meta.env.DEV && import.meta.env.VITE_ENABLE_MOCKS === "true";
/** Demo-user picker on the login page: development builds, or an explicit demo deployment. */
export const DEMO_LOGIN = import.meta.env.DEV || import.meta.env.VITE_DEMO_MODE === "true";
export const APP_NAME = "Agent Console";
export const APP_SUBTITLE = "AG-02 Sales · AG-04 Procurement";
/** Placeholder workspace label until the customer's plant/company name is configured (not defined in the specification). */
export const WORKSPACE_NAME = import.meta.env.VITE_WORKSPACE_NAME || "Plant P1 · Hosur";
