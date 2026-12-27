import "tsx/esm";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const { preview } = await import("../src/shared/labs/types.ts");

test("generated tutorial preview has one document head and a mobile viewport", () => {
  const source = readFileSync(new URL("../src/server/workspace/generated/octopus.html", import.meta.url), "utf8");
  const html = preview(source);
  assert.equal((html.match(/<!doctype html>/gi) ?? []).length, 1);
  assert.equal((html.match(/<head\b/gi) ?? []).length, 1);
  assert.equal((html.match(/<html\b/gi) ?? []).length, 1);
  assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
  assert.match(html, /Content-Security-Policy/);
  assert.match(html, /<button id="inside"/);
});
