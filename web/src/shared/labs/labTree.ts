import { type Entry, idFor } from "../workspace/model";
import { parent, type Card } from "../workspace/catalog";

type Named = { id: string; name: string; details: string; created: number };
export type Lab = Named & { kind: "lab" };
export type Topic = Named & {
  kind: "topic";
  labId: string;
  pin?: boolean;
  theory?: string;
  lessonRef?: string;
};
export type LabNode = Lab | Topic;

export const looseLab = "lab-unfiled";
export const looseTopic = "topic-unfiled";

export function newLab(): Lab {
  return {
    kind: "lab",
    id: idFor("lab"),
    name: "",
    details: "",
    created: Date.now(),
  };
}
export function newTopic(labId: string, name = "", lessonRef?: string): Topic {
  return {
    kind: "topic",
    id: idFor("topic"),
    labId,
    name: name.slice(0, 120),
    details: "",
    created: Date.now(),
    lessonRef,
  };
}
function ordered(a: Named, b: Named) {
  return a.created - b.created || a.name.localeCompare(b.name, "bg", { numeric: true });
}
export function buildLabs(entries: Entry[], cards: Card[]) {
  const labs = entries.filter((e): e is Lab => e.kind === "lab").sort(ordered);
  const topics = entries.filter((e): e is Topic => e.kind === "topic").sort(ordered);
  const activities = cards.filter((c) => parent(c.type) === "labs");
  const byTopic = new Map(topics.map((t) => [t.id, t]));
  const byLab = new Map(labs.map((l) => [l.id, l]));
  const activitiesIn = new Map<string, Card[]>();
  // Old records keep their original IDs. A virtual location is needed only while
  // there is content without an existing parent, including partially restored archives.
  for (const c of activities) {
    const key = c.topicId && byTopic.has(c.topicId) ? c.topicId : looseTopic;
    if (!activitiesIn.has(key)) activitiesIn.set(key, []);
    activitiesIn.get(key)!.push(c);
  }
  if (activitiesIn.has(looseTopic) && !byTopic.has(looseTopic)) {
    const topic: Topic = {
      kind: "topic",
      id: looseTopic,
      name: "Общ лаб",
      details: "",
      created: 0,
      labId: looseLab,
    };
    topics.push(topic);
    byTopic.set(topic.id, topic);
  }
  const topicsIn = new Map<string, Topic[]>();
  for (const t of topics) {
    const key = byLab.has(t.labId) ? t.labId : looseLab;
    if (!topicsIn.has(key)) topicsIn.set(key, []);
    topicsIn.get(key)!.push(t);
  }
  if (topicsIn.has(looseLab) && !byLab.has(looseLab)) {
    const lab: Lab = {
      kind: "lab",
      id: looseLab,
      name: "Предишни записи",
      details: "",
      created: 0,
    };
    labs.push(lab);
    byLab.set(lab.id, lab);
  }
  const topicOf = (c: Card) => byTopic.get(c.topicId || "") ?? byTopic.get(looseTopic);
  const labOf = (t: Topic) => byLab.get(t.labId) ?? byLab.get(looseLab);
  const children = (id: string) => topicsIn.get(id) || [];
  const items = (id: string) => activitiesIn.get(id) || [];
  return {
    labs,
    topics,
    activities,
    byLab,
    byTopic,
    labOf,
    topicOf,
    children,
    items,
  };
}
export type LabIndex = ReturnType<typeof buildLabs>;

// Include only actual workspace records; the legacy catch-all nodes are virtual.
export function labRemoval(labs: LabIndex, id: string, entries: Entry[]) {
  const lab = labs.byLab.get(id);
  const topic = labs.byTopic.get(id);
  if (!lab && !topic) return [];
  const topics = lab ? labs.children(id) : [topic!];
  const keys = new Set([
    id,
    ...topics.flatMap((t) => [t.id, ...labs.items(t.id).map((c) => c.id)]),
  ]);
  return entries.filter(
    (e): e is LabNode | Card =>
      (e.kind === "lab" || e.kind === "topic" || e.kind === "card") && keys.has(e.id),
  );
}
