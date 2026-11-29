import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig([
    globalIgnores(["dist/", "coverage/", "docs/"]),
    js.configs.recommended,
    {
        files: ["**/*.{ts,tsx}"],
        extends: [tseslint.configs.recommended]
    },
    {
        rules: {
            curly: ["error", "all"],
            eqeqeq: ["warn", "always"],
            "no-else-return": "warn",
            "no-var": "error",
            "prefer-const": "warn",
            "object-shorthand": ["error", "always"],
            "no-unused-vars": "warn",
            "no-void": "off",
            "consistent-return": "warn",
            "arrow-body-style": ["warn", "as-needed"]
        }
    },
    {
        files: ["**/*.{ts,tsx}"],
        rules: {
            "no-unused-vars": "off",
            "@typescript-eslint/no-unused-vars": [
                "warn",
                { argsIgnorePattern: "^_", destructuredArrayIgnorePattern: "^_" }
            ],
            "@typescript-eslint/no-shadow": "warn"
        }
    },
    {
        files: ["src/**/*.{ts,tsx}"],
        languageOptions: { globals: globals.browser },
        plugins: { "react-hooks": reactHooks },
        rules: {
            "react-hooks/rules-of-hooks": "error",
            "react-hooks/exhaustive-deps": "error"
        }
    },
    {
        files: ["eslint.config.js", "vite.config.ts"],
        languageOptions: { globals: globals.node }
    }
]);
