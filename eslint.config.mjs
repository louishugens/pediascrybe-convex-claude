import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Pre-existing violations across the codebase predate this flat-config
      // migration; downgraded to warn rather than mass-editing files.
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-unused-vars": "warn",
      "@typescript-eslint/no-require-imports": "warn",
      "@typescript-eslint/no-non-null-asserted-optional-chain": "warn",
      "prefer-const": "warn",
      "react-hooks/exhaustive-deps": "warn",
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/purity": "warn",
      "react-hooks/refs": "warn",
      "react-hooks/immutability": "warn",
      "react-hooks/use-memo": "warn",
      "react/no-unescaped-entities": "warn",
      "react/jsx-key": "warn",
      "react/display-name": "warn",
      "@next/next/no-img-element": "warn",
    },
  },
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Project-specific ignores (previously in .eslintrc.json / --ignore-pattern):
    "node_modules/**",
    "convex/_generated/**",
    "convex/betterAuth/_generated/**",
    "public/**",
    ".swc/**",
    "coverage/**",
    // Generated Workflow SDK runtime bundle (self-marked "eslint-disable",
    // gitignored via its own .gitignore, not part of app source).
    "app/.well-known/workflow/v1/**",
    // Vendored Claude Code skill scripts: standalone Node/CommonJS tooling
    // with their own package.json, outside the Next.js app's lint scope.
    ".agents/**",
  ]),
]);

export default eslintConfig;
