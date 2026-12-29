import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Folders each layer must not import from. See docs/ARCHITECTURE.md.
const boundary = (layer, forbidden) => ({
  files: [`src/${layer}/**/*.{ts,tsx}`],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          {
            regex: `^(@/|(\\.\\./)+)(${forbidden.join("|")})(/|$)`,
            message: `${layer}/ must not import from ${forbidden.join(", ")}.`,
          },
        ],
      },
    ],
  },
});

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  boundary("client", ["app", "server", "proxy"]),
  boundary("server", ["app", "client", "proxy"]),
  boundary("shared", ["app", "client", "server", "proxy"]),
  {
    // SQL lives in repositories, so storage can change without touching the rules that use it.
    files: ["src/server/**/*.ts"],
    ignores: ["src/server/db/**", "src/server/**/*repository.ts"],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["drizzle-orm", "drizzle-orm/*"], allowTypeImports: true, message: "Move this query to a repository." },
          ],
        },
      ],
    },
  },
  {
    // Only the server checks records and requests. The browser needs just the types, which cost nothing.
    files: ["src/client/**/*.{ts,tsx}", "src/shared/**/*.ts"],
    ignores: ["src/shared/records/**", "src/shared/contracts/**"],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "/(records/|contracts/(?!errors$))",
              allowTypeImports: true,
              message: "Import only types from here, so the schemas stay out of the browser.",
            },
          ],
        },
      ],
    },
  },
  globalIgnores([".next/**", ".sites-runtime/**", "public/monaco/**", "next-env.d.ts"]),
]);

export default eslintConfig;
