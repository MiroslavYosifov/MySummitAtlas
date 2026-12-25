import { test } from "node:test";
import assert from "node:assert/strict";
import { initialLab, estimate, bytesLabel, completion, moveTask } from "../app/model.ts";

test("packed XY positions are 6.48 decimal GB with the starter input", () => {
  const sizes = estimate(initialLab);
  assert.equal(sizes.frameBytes, 30000);
  assert.equal(sizes.frames, 216000);
  assert.equal(sizes.samples, 720);
  assert.equal(sizes.checkpoint, 136800000);
  assert.equal(bytesLabel(sizes.position), "6.48 GB");
  assert.equal(sizes.hybrid, 1487952000);
  assert.equal(estimate({ ...initialLab, entities: 20000 }).position, 2 * sizes.position);
});

test("a short run needs a checkpoint at tick zero, with no trailing checkpoint", () => {
  const input = { ...initialLab, minutes: 1, interval: 120, bitrate: 0, events: 0 };
  assert.equal(estimate(input).samples, 1);
  assert.equal(estimate({ ...input, interval: 7 }).samples, 9);
  assert.equal(estimate({ ...input, interval: 60 }).samples, 1);
  assert.equal(estimate(input).hybrid, estimate(input).checkpoint);
});

test("moving an item updates completion and keeps the original plan intact", () => {
  const tasks = [
    { id: 1, status: "Backlog" },
    { id: 2, status: "Done" },
    { id: 3, status: "To do" },
  ];
  const result = moveTask(tasks, 3, "Done", 2);
  assert.deepEqual(
    result.map((t) => t.id),
    [1, 3, 2],
  );
  assert.equal(completion(result).pct, 67);
  assert.equal(completion(tasks).pct, 33);
  assert.deepEqual(completion([]), { count: 0, total: 0, pct: 0 });
  assert.equal(moveTask(tasks, 1, "Backlog", 1), tasks);
});
