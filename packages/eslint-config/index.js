const { resolve } = require("node:path");
const prettierConfig = require("eslint-config-prettier/flat");
const turboConfig = require("eslint-config-turbo/flat");
const eslintPluginPrettierRecommended = require("eslint-plugin-prettier/recommended");
const tsParser = require("@typescript-eslint/parser");
const paddingLines = require("./rules/padding-lines");
const project = resolve(process.cwd(), "tsconfig.json");

/** @type {import("eslint").Linter.Config} */
module.exports = [
  ...turboConfig.default,
  prettierConfig,
  eslintPluginPrettierRecommended,
  {
    languageOptions: {
      parser: tsParser,
      globals: {
        React: true,
        JSX: true,
      },
    },
    settings: {
      "import/resolver": {
        typescript: {
          project,
        },
      },
    },
    files: ["**/*.js?(x)", "**/*.ts?(x)"],
  },
  {
    ignores: [
      ".*.js",
      "node_modules/",
      "dist/",
      "build/",
      "public/",
      "public/**",
      "public/**/*",
      ".next/",
      ".next/**",
      "**/.next/**",
      "next-env.d.ts",
      "**/*.generated.ts",
      "**/*.generated.js",
      "**/*.generated.d.ts",
      "**/*.keys.d.ts",
    ],
  },
  {
    plugins: {
      hacado: {
        rules: {
          "padding-lines": paddingLines,
        },
      },
    },
    rules: {
      // Warning so existing code does not fail `yarn lint` (image builds run it).
      // `eslint --fix` and save still apply it. Switch to "error" after a fix pass.
      "hacado/padding-lines": "warn",
      // Existing violations remain warnings; ESLint can add the braces with --fix.
      curly: ["warn", "multi-line"],
      "react-hooks/rules-of-hooks": "off",
      "no-restricted-syntax": [
        "error",
        {
          selector: "TSImportType",
          message:
            "Use a top-level import type declaration instead of an inline import() type.",
        },
      ],
      // Packages split into domain/component subpaths - ban the root barrel only.
      // Subpaths like `@hacado/types/booking` or `@hacado/ui/button` are allowed.
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@hacado/types",
              message:
                "Import from a domain subpath (e.g. `@hacado/types/booking`, `@hacado/types/utils`) instead of the package root.",
            },
            {
              name: "@hacado/services",
              message:
                "Import from a domain subpath (e.g. `@hacado/services/billing`, `@hacado/services/container`) instead of the package root.",
            },
            {
              name: "@hacado/builder",
              message:
                "Import from a domain subpath (e.g. `@hacado/builder/types`, `@hacado/builder/editor`) instead of the package root.",
            },
            {
              name: "@hacado/page-builder-base",
              message:
                "Import from a domain subpath (e.g. `@hacado/page-builder-base/style`, `@hacado/page-builder-base/helpers`) instead of the package root.",
            },
            {
              name: "@hacado/ui",
              message:
                "Import from a component/subpath (e.g. `@hacado/ui/button`, `@hacado/ui/cn`) instead of the package root.",
            },
            {
              name: "@hacado/ui-admin",
              message:
                "Import from a component/subpath (e.g. `@hacado/ui-admin/save-button`, `@hacado/ui-admin/data-table`) instead of the package root.",
            },
            {
              name: "@hacado/utils",
              message:
                "Import from a module subpath (e.g. `@hacado/utils/time`, `@hacado/utils/permissions`) instead of the package root.",
            },
            {
              name: "@hacado/api-sdk",
              message:
                "Import from a domain subpath (e.g. `@hacado/api-sdk/admin/appointments`, `@hacado/api-sdk/client/booking`) instead of the package root.",
            },
            {
              name: "@hacado/ui-admin-kit",
              message:
                "Import from a domain subpath (e.g. `@hacado/ui-admin-kit/appointments`, `@hacado/ui-admin-kit/payments`) instead of the package root.",
            },
            // Exact root only - patterns treat `@hacado/i18n` as a prefix and
            // would incorrectly ban `@hacado/i18n/keys`.
            {
              name: "@hacado/i18n",
              importNames: [
                "AdminKeys",
                "AppsKeys",
                "BaseAllKeys",
                "BuilderKeys",
                "InstallKeys",
                "I18nKeys",
                "TranslationKeys",
                "UiKeys",
                "ValidationKeys",
              ],
              message:
                "Import key unions from `@hacado/i18n/keys` so the package root stays light.",
            },
          ],
          patterns: [
            {
              group: ["@hacado/i18n/client", "@hacado/i18n/server"],
              importNames: [
                "AdminKeys",
                "AppsKeys",
                "BaseAllKeys",
                "BuilderKeys",
                "InstallKeys",
                "I18nKeys",
                "TranslationKeys",
                "UiKeys",
                "ValidationKeys",
              ],
              message:
                "Import key unions from `@hacado/i18n/keys` so client/server stay light.",
            },
          ],
        },
      ],
    },
  },
];
