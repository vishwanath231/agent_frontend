// ESLint flat config for the React + TypeScript console. Run: npm run lint (also runs on commit via Husky + lint-staged).
import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", "node_modules", "*.tsbuildinfo"] },
  {
    files: ["**/*.{ts,tsx}"],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      // API responses are consumed as untyped JSON (about 115 uses). Typed response models are a follow-up
      // (backend app/schemas -> generated TS types); until then `any` is allowed rather than hidden by casts.
      "@typescript-eslint/no-explicit-any": "off",
    },
  },
  {
    // shared modules that deliberately export hooks/helpers next to components (only affects hot reload)
    files: ["src/ui.tsx", "src/auth.tsx"],
    rules: { "react-refresh/only-export-components": "off" },
  },
);
