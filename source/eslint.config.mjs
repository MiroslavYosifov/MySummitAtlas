import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Folders each layer must not import from. See docs/ARCHITECTURE.md.
const boundary = (layer, forbidden) => ({
  files: [`${layer}/**/*.{ts,tsx}`],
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
  boundary("domain", ["app", "features", "server"]),
  boundary("features", ["app", "server"]),
  boundary("server", ["app", "features"]),
  boundary("i18n", ["app", "domain", "features", "server"]),
  globalIgnores([".next/**", ".sites-runtime/**", "public/monaco/**", "next-env.d.ts"]),
]);

export default eslintConfig;
