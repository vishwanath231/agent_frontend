// ESLint flat config for the React + TypeScript console. Run: npm run lint (also runs on commit via Husky + lint-staged).
import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", "node_modules", "*.tsbuildinfo", "public/mockServiceWorker.js", "src/api/generated", "playwright-report", "test-results", "coverage"] },
  {
    files: ["**/*.{ts,tsx}"],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { ecmaVersion: 2022, globals: globals.browser },
    plugins: { "react-hooks": reactHooks, "react-refresh": reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      // React Compiler is not used; RHF watch() and TanStack Table are fine without compiler memoisation.
      "react-hooks/incompatible-library": "off",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", destructuredArrayIgnorePattern: "^_" }],
      // Untrusted content must never be rendered as HTML (frontend CLAUDE.md rule 5).
      "no-restricted-syntax": ["error", { selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']", message: "Render untrusted text as text, never as HTML." }],
    },
  },
  {
    // shadcn/ui primitives, providers and feature modules export variants/hooks next to components (hot reload only)
    files: ["src/components/ui/**", "src/app/**", "src/features/**/components/**", "src/components/**"],
    rules: { "react-refresh/only-export-components": "off" },
  },
  {
    files: ["e2e/**", "**/*.test.{ts,tsx}", "src/test/**", "*.config.ts"],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
  },
);
