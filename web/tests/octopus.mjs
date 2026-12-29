import { card } from "../src/shared/workspace/catalog.ts";

// The starter lesson of accounts created before the Mission to Mars. They still have these records.
const tutorialId = "course-summit-octopus-anatomy";
const labId = "lab-summit-tutorial-v2";
const source = '<main><button id="inside" aria-pressed="false">Inside</button></main>';

const tutorials = [
  {
    id: "octopus-anatomy",
    courseId: tutorialId,
    title: "Inside and Outside an Octopus",
    intro: "Explore the visible body and internal organs of an octopus, then test how its parts work together.",
    canvas: "Octopus anatomy",
    source,
    tone: "teal",
    lessons: [
      ["Outside the octopus", "Open the lab and choose Outside. Select the mantle, eyes, siphon, arms and suckers. What can each part sense or do?"],
      ["Inside the mantle", "Switch to Inside. Find the brain, nerve cords, three hearts, gills and digestive organs. Trace how water, oxygen and signals move through the body."],
      ["Eight arms working together", "Compare a local arm response with a whole-body action. Try the knowledge check, then explain in your own words how the brain and arms cooperate."],
    ],
    note: "My octopus anatomy notes",
    notePrompt: "An outside feature I explored…\n\nAn internal organ I found…\n\nHow the arms and brain work together…",
    exercise: "Check octopus anatomy",
    questions: [
      ["Which external structures help an octopus grip and sense surfaces?", "Suckers", "Gills", "Hearts"],
      ["How many hearts does an octopus have?", "Three", "One", "Eight"],
      ["What can the nerve cords in the arms help control?", "Local arm movements", "The flow of blood through the gills", "The color of seawater"],
    ],
  },

];

export function octopus(created) {
  const entries = [
    { kind: "lab", id: labId, created, name: "Interactive tutorials", details: "Explore biology and learning through interactive labs." },
  ];
  const canvases = tutorials.map((data) => {
    const topicId = `topic-summit-${data.id}`;
    const simulationId = `card-summit-${data.id}`;
    const exerciseId = `${simulationId}-practice`;
    const noteId = `${simulationId}-note`;
    const lessonRef = `${data.courseId}:intro`;
    const questions = data.questions.map(([question, answer, b, c], i) => ({
      question,
      answer,
      format: "single",
      options: [[b, answer, c], [c, b, answer], [answer, c, b]][i],
    }));
    const [first, ...moreQuestions] = questions;
    const history = {
      turns: [],
      versions: [{ n: 1, time: created, label: data.canvas, source: data.source }],
    };
    entries.push(
      {
        kind: "course",
        createdAt: created,
        id: data.courseId,
        name: data.title,
        details: data.intro,
        symbol: "book",
        tone: data.tone,
        url: "",
        pin: false,
        lessons: data.lessons.map(([name, description], i) => ({
          id: ["intro", "explore", "apply"][i],
          name,
          description,
          done: false,
          links: [[], [topicId, noteId], [topicId, noteId, exerciseId]][i],
        })),
      },
      { kind: "topic", id: topicId, labId, lessonRef, created, name: data.title, details: data.intro },
      { ...card(noteId, "note", data.note, data.notePrompt), createdAt: created, lessonRef },
      { ...card(simulationId, "simulator", data.canvas, data.intro), createdAt: created, topicId },
      {
        ...card(exerciseId, "exercise", data.exercise, first.question, first.answer),
        createdAt: created,
        topicId,
        lessonRef,
        exerciseMode: "practice",
        firstQuestion: { format: first.format, options: first.options },
        moreQuestions,
      },
    );
    return { card: simulationId, title: data.canvas, history };
  });
  return { entries, canvases };
}

export async function installOctopus(db, owner) {
  const { entries, canvases } = octopus(100);
  for (const entry of entries)
    await db.conn.query(
      "INSERT INTO summit.workspace_entries (owner,entry_key,version,data,updated) VALUES ($1,$2,1,$3,100)",
      [owner, entry.id, JSON.stringify(entry)],
    );
  for (const { card: id, title, history } of canvases)
    await db.conn.query(
      "INSERT INTO summit.lab_canvases (owner,card,canvas,title,data,revision,updated) VALUES ($1,$2,$3,$4,$5,1,100)",
      [owner, id, crypto.randomUUID(), title, JSON.stringify(history)],
    );
}
