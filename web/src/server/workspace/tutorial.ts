import type { Language } from "@/shared/languages";
import { card } from "@/shared/workspace/catalog";
import type { Entry } from "@/shared/workspace/model";
import type { History } from "@/shared/labs/types";
import { starterCourseId } from "@/shared/workspace/starter";
import { octopusGenerated } from "./generated/octopus";

export const tutorialId = starterCourseId;
export const tutorialReleaseMarker = "tutorial-release-anatomy-v1";
export const predefinedLabsMarker = "tutorial-release-labs-v2";
const labId = "lab-summit-tutorial-v2";

// Previous starter tutorials are retired when an existing account first opens
// this release. Their records remain available in workspace recovery.
export const retiredTutorialIds = [
  "lab-summit-tutorial",
  "course-summit-tutorial",
  "course-summit-memory",
  "topic-summit-octopus",
  "topic-summit-memory",
  "card-summit-octopus",
  "card-summit-memory",
  "card-summit-octopus-note",
  "card-summit-memory-note",
  "card-summit-octopus-practice",
  "card-summit-memory-practice",
] as const;

// The first tutorial's lab was missed above. The other two are built-in defaults.
export const retiredTutorialLabIds = ["topic-summit-bits", "card-summit-switches"] as const;
export const retiredDefaultLabIds = ["card-gates", "card-bits"] as const;

const tutorials = [
  {
    id: "octopus-anatomy",
    courseId: tutorialId,
    title: "Inside and Outside an Octopus",
    intro: "Explore the visible body and internal organs of an octopus, then test how its parts work together.",
    canvas: "Octopus anatomy",
    source: octopusGenerated,
    tone: "teal" as const,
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

] as const;

export function tutorial(_language: Language, created: number) {
  const entries: Entry[] = [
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
      format: "single" as const,
      options: [[b, answer, c], [c, b, answer], [answer, c, b]][i],
    }));
    const [first, ...moreQuestions] = questions;
    const history: History = {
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
