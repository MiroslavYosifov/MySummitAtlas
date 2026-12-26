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
  globalIgnores([".next/**", ".sites-runtime/**", "public/monaco/**", "next-env.d.ts"]),
]);

export default eslintConfig;
