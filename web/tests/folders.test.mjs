import "tsx/esm";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const { fileNew, folderOf, putInFolder } = await import("../src/client/core/folders.ts");
const { linkNew, saveLinks } = await import("../src/client/core/relations.ts");
const { KnowledgeLibrary } = await import("../src/client/knowledge/KnowledgeLibrary.tsx");
const { buildLabs, newLab, newTopic, looseLab } = await import("../src/shared/labs/labTree.ts");
const { card } = await import("../src/shared/workspace/catalog.ts");
const { cleanWorkspace } = await import("../src/shared/workspace/references.ts");
const { requestSchema } = await import("../src/shared/contracts/workspace.ts");
const check = (entry, key = entry?.id) => requestSchema.safeParse({ entry, key, version: 0 }).success;

const lesson = (id, name) => ({ id, name, done: false });
const courses = [
  { kind: "course", id: "course-a", name: "Biology", tone: "blue", details: "", lessons: [lesson("intro", "Intro"), lesson("cells", "Cells")] },
  { kind: "course", id: "course-b", name: "Physics", tone: "blue", details: "", lessons: [lesson("intro", "Intro")] },
];
/** A workspace that keeps what is stored, like the real one. */
function workspace(records = []) {
  const items = new Map([...courses, { kind: "graph", id: "graph-links", pairs: [] }, ...records].map((e) => [e.id, e]));
  let failing = false;
  const context = () => {
    const list = [...items.values()];
    const cards = list.filter((e) => e.kind === "card");
    return {
      cards,
      courses,
      labs: buildLabs(list, cards),
      folders: list.filter((e) => e.kind === "folder"),
      graph: items.get("graph-links"),
      projects: [], apps: [], boards: [], categories: [], tasks: [], prefs: {},
      api: {
        saving: false,
        store: async (entry) => {
          assert.ok(check(entry), JSON.stringify(entry));
          if (failing) return false;
          items.set(entry.id, entry);
          return true;
        },
      },
    };
  };
  return { items, context, fail: (value) => (failing = value) };
}
const note = (id, extra = {}) => ({ ...card("card-" + id, "note", id), ...extra });
const folder = (id, name, extra = {}) => ({ kind: "folder", id: "folder-" + id, name, created: 1, ...extra });

test("folders and tags are stored only where they belong", () => {
  assert.ok(check(folder("a", "A", { ref: "course-a:intro" })));
  assert.ok(check(null, "folder-a"));
  assert.ok(!check(folder("a", " ")));
  assert.ok(!check(folder("a", "A", { ref: "project-a" })));
  assert.ok(check(note("n", { folder: "folder-a" })));
  assert.ok(!check({ ...card("card-g", "goal", "G"), folder: "folder-a" }));
  assert.ok(!check(note("n", { folder: "lab-a" })));
  assert.ok(check({ ...newLab(), name: "L", ref: "course-a" }));
  assert.ok(check({ ...newTopic("lab-a", "T"), tags: ["Color"] }));
});

test("a record added through any topic goes to the one folder of its learning path", async () => {
  const w = workspace();
  const add = async (record, link) => {
    const filed = await fileNew(w.context(), record, link);
    w.items.set(filed.item.id, filed.item);
    return filed;
  };
  const first = await add(note("one", { lessonRef: "course-a:intro" }));
  assert.equal(first.folder, "Biology");
  await add(card("card-two", "book", "Two"), "course-a:cells");
  await add(note("whole"), "course-a");
  const other = await add(note("three", { lessonRef: "course-b:intro" }));
  assert.equal(other.folder, "Physics");
  const { folders, cards } = w.context();
  assert.equal(folders.length, 2);
  assert.equal(cards.filter((c) => c.folder === first.item.folder).length, 3);
  assert.equal(folders[0].ref, "course-a");

  const lab = await add(newTopic(looseLab, "Squid", "course-a:intro"));
  assert.equal(w.context().labs.labOf(lab.item).name, "Biology");
  assert.equal(w.context().folders.length, 2);
});

test("folders made for topics before stay as they are and get nothing new", async () => {
  const old = folder("old", "Cells", { ref: "course-a:cells" });
  const same = folder("same", "Biology", { ref: "course-a:intro" });
  const w = workspace([old, same, note("kept", { folder: "folder-old" })]);
  const filed = await fileNew(w.context(), note("new"), "course-a:cells");
  assert.equal(filed.folder, "Biology 2");
  assert.deepEqual(w.items.get("folder-old"), old);
  assert.deepEqual(w.items.get("folder-same"), same);
  assert.equal(w.items.get("card-kept").folder, "folder-old");
  // The next one finds the folder of the path again.
  assert.equal((await fileNew(w.context(), note("next"), "course-a:intro")).item.folder, filed.item.folder);
});

test("without a topic nothing is filed, and a chosen folder wins", async () => {
  const w = workspace([folder("mine", "Mine")]);
  assert.equal((await fileNew(w.context(), note("a"))).item.folder, undefined);
  assert.equal((await fileNew(w.context(), note("b"), "project-x")).item.folder, undefined);
  const chosen = await fileNew(w.context(), note("c", { folder: "folder-mine", lessonRef: "course-a:cells" }));
  assert.equal(chosen.item.folder, "folder-mine");
  assert.equal(chosen.folder, undefined);
  assert.equal(w.context().folders.length, 1);
});

test("a folder with the name of the path is reused, and a failed save adds nothing", async () => {
  const w = workspace([folder("mine", "biology")]);
  assert.equal((await fileNew(w.context(), note("a"), "course-a:cells")).item.folder, "folder-mine");
  assert.equal(w.items.get("folder-mine").ref, "course-a");
  w.fail(true);
  assert.equal(await fileNew(w.context(), note("b"), "course-b:intro"), null);
});

test("linking files a record once and never moves it out of its folder", async () => {
  const lab = newTopic(looseLab, "Squid");
  const w = workspace([note("a"), note("b", { folder: "folder-mine" }), lab, folder("mine", "Mine")]);
  await saveLinks(w.context(), "course-a:cells", ["card-a", "card-b", lab.id]);
  let ctx = w.context();
  const made = ctx.folders.find((f) => f.ref === "course-a");
  assert.equal(w.items.get("card-a").folder, made.id);
  assert.equal(w.items.get("card-b").folder, "folder-mine");
  assert.equal(ctx.labs.labOf(w.items.get(lab.id)).name, "Biology");

  // Moved by hand: later changes of the links leave it there.
  w.items.set("card-a", putInFolder(w.items.get("card-a"), "folder-mine"));
  await saveLinks(w.context(), "card-a", ["course-a:cells", "course-a:intro"]);
  assert.equal(w.items.get("card-a").folder, "folder-mine");
  // Taken out by hand: links that already existed do not put it back.
  w.items.set("card-a", putInFolder(w.items.get("card-a"), ""));
  await saveLinks(w.context(), "card-a", ["course-a:cells", "course-a:intro", "card-b"]);
  assert.equal(folderOf(w.context(), w.items.get("card-a")), "");
  // A record linked to something else stays outside.
  const c = note("c");
  w.items.set(c.id, c);
  await linkNew(w.context(), "card-a", c);
  assert.equal(folderOf(w.context(), w.items.get(c.id)), "");
});

test("records of a deleted folder stay, outside any folder", () => {
  const library = { items: [note("a", { folder: "folder-gone" })], versions: {} };
  const view = cleanWorkspace({ library, snapshot: { plan: {}, revision: 0 } });
  assert.equal(view.library.items[0].folder, undefined);
  assert.equal(view.library.items[0].name, "a");
});

test("the knowledge base shows everything, the folders, or one folder", () => {
  const w = workspace([
    folder("one", "First"),
    folder("empty", "Empty one"),
    folder("books", "Shelf"),
    note("inside", { folder: "folder-one", tags: ["Memory"] }),
    note("outside"),
    { ...card("card-tome", "book", "tome"), folder: "folder-books" },
  ]);
  const html = (detail) => renderToStaticMarkup(createElement(KnowledgeLibrary, { ctx: w.context(), detail }));
  const all = html("note");
  assert.match(all, /aria-pressed="true">Бележки <small>2</);
  assert.match(all, /Всички <small>3</);
  assert.match(all, /Книги <small>1</);
  assert.match(all, />Memory</);
  assert.ok(all.includes("inside") && all.includes("outside") && !all.includes("tome"));
  assert.doesNotMatch(all, /First|Свързани/);

  const folders = html("all~folders");
  assert.match(folders, /First<\/span><small>1</);
  assert.match(folders, /Empty one<\/span><small>0</);
  assert.match(folders, /Default<\/span><small>1</);
  assert.ok(!folders.includes("outside") && !folders.includes("inside"));
  // Filters, tabs and tags are only for the list of everything.
  assert.match(all, /collection-tools/);
  assert.doesNotMatch(folders, /collection-(tools|tabs|tags)/);
  // Folders hold every type, so an old address of one type shows them all.
  assert.match(folders, /Shelf/);
  assert.match(html("note~folders"), /Shelf/);
  assert.equal(folders.match(/resource-more/g).length, 3);

  const open = html("all~folder-one");
  assert.match(open, /<h1>База знания<\/h1>.*<h2>First<\/h2>/);
  assert.ok(open.includes("inside") && !open.includes("outside"));
  assert.match(open, /collection-switch/);
  assert.match(open, /Изтрий папката/);
  assert.doesNotMatch(open, /collection-(tools|tabs|tags)/);

  const rest = html("all~default");
  assert.match(rest, /<h2>Default<\/h2>/);
  assert.doesNotMatch(rest, /Изтрий папката/);
  assert.ok(rest.includes("outside") && !rest.includes("inside"));
  // The address of a deleted folder opens the list.
  assert.match(html("all~folder-gone"), /folder-rows/);
});
