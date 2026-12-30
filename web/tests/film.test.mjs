import "tsx/esm";
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const { chapters, fileOf, timeline } = await import("../src/client/auth/film/chapters.ts");
const { stringLab } = await import("../src/client/auth/film/string.ts");
const { translate } = await import("../src/client/i18n/index.ts");
const versions = ["bg", "en", "ko"].flatMap((language) => ["wide", "tall"].map((shape) => [language, shape]));

test("every language and shape has a recording with all chapters in order", () => {
  for (const [language, shape] of versions) {
    for (const type of [".mp4", ".webp"]) assert.ok(fs.statSync("public" + fileOf(language, shape) + type).size > 1000);
    const { parts, total } = timeline(language, shape);
    assert.equal(parts[0].start, 0);
    for (const part of parts) assert.ok(part.length > 1, `${language} ${shape} ${part.id}`);
    assert.ok(Math.abs(parts.reduce((sum, part) => sum + part.length, 0) - total) < 0.01);
  }
});

test("the captions and the lab from the video are translated", () => {
  for (const { text, ...chapter } of chapters)
    for (const line of [text, chapter.name].filter(Boolean))
      for (const language of ["en", "ko"]) assert.doesNotMatch(translate(line, language), /[а-я]/i);
  for (const language of ["en", "ko"]) assert.doesNotMatch(stringLab(language), /[а-я]/i);
});
