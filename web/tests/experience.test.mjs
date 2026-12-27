import "tsx/esm";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const { markdownPreview } = await import("../src/client/ui/markdownPreview.ts");
const { CourseRoute } = await import("../src/client/learning/CourseRoute.tsx");
const { WorkspaceSignIn } = await import("../src/client/auth/WorkspaceSignIn.tsx");
const render = (component, props) => renderToStaticMarkup(createElement(component, props));

test("summaries retain text, links and numbers without Markdown or question markers", () => {
  const text =
    "## Bits\n**0** and **1**\n| 4 | 2 | 1 |\n| :--- | --- | ---: |\n?? Which bit?\n[See notes](https://example.org)";
  assert.equal(markdownPreview(text), "Bits 0 and 1 4 · 2 · 1 Which bit? See notes");
  assert.equal(markdownPreview("0123456789", 5), "0123…");
  assert.equal(markdownPreview(undefined), "");
});

test("route immediately shows the first incomplete stage, including long and completed paths", () => {
  const lessons = Array.from({ length: 500 }, (_, i) => ({
    id: String(i),
    name: "Step " + (i + 1),
    done: i !== 498,
  }));
  const html = render(CourseRoute, { lessons });
  assert.match(html, /Step 499/);
  assert.match(html, /route-flag/);
  assert.match(html, /class="next"/);
  assert.equal(render(CourseRoute, { lessons: [] }), "");
  assert.doesNotMatch(render(CourseRoute, { lessons: lessons.slice(0, 1) }), /class="next"/);
});

test("recovery requires a verified session before showing new password fields", () => {
  assert.match(render(WorkspaceSignIn, {}), /Забравена парола/);
  const request = render(WorkspaceSignIn, { recovery: "request" });
  assert.match(request, /action="\/auth\/password"/);
  assert.doesNotMatch(request, /type="password"/);
  assert.doesNotMatch(render(WorkspaceSignIn, { recovery: "update" }), /type="password"/);
  const update = render(WorkspaceSignIn, { recovery: "update", reset: true });
  assert.match(update, /name="confirmPassword"/);
  assert.doesNotMatch(update, /type="email"/);
  assert.match(render(WorkspaceSignIn, { registration: "form" }), /action="\/auth\/sign-up"/);
});

test("home presents the tutorial switches and prioritizes a focused lab", async () => {
  const { LabSpotlight } = await import("../src/client/workspace/LabSpotlight.tsx");
  const { tutorial } = await import("../src/server/workspace/tutorial.ts");
  const { buildLabs, newTopic } = await import("../src/shared/labs/labTree.ts");
  const entries = tutorial("bg", Date.now()).entries;
  const topic = newTopic(entries.find((e) => e.kind === "lab").id, "Caching");
  const labs = buildLabs(
    [...entries, topic],
    entries.filter((e) => e.kind === "card"),
  );
  const home = (focus) => render(LabSpotlight, { ctx: { labs, prefs: { focus } } });
  assert.match(home([]), /bit-demo/);
  assert.match(home([topic.id]), /Caching/);
  assert.doesNotMatch(home([topic.id]), /bit-demo/);
  assert.match(home(["missing"]), /bit-demo/);
});
