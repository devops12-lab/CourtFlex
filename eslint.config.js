import js from "@eslint/js";
import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";
import jsxA11y from "eslint-plugin-jsx-a11y";
import globals from "globals";

export default tseslint.config(
  {
    ignores: [
      "**/dist/**",
      "**/node_modules/**",
      "**/test-results/**",
      "**/playwright-report/**",
      // The Laravel API is its own app with its own tooling.
      "backend/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  jsxA11y.flatConfigs.recommended,
  {
    languageOptions: { globals: { ...globals.browser } },
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      "@typescript-eslint/consistent-type-imports": "error",
      // Our option labels nest text two spans deep (name over detail line).
      "jsx-a11y/label-has-associated-control": ["error", { depth: 3 }],
      // Custom React components (e.g. GoogleAuthButton) accept a domain `role` prop.
      "jsx-a11y/aria-role": ["error", { ignoreNonDOM: true }],
    },
  },
  {
    files: ["**/*.config.{js,ts}", "e2e/**", "scripts/**/*.mjs", "apps/*/scripts/**/*.mjs"],
    languageOptions: { globals: { ...globals.node } },
  },
);
