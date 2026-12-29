import type { Course, Project } from "@/shared/workspace/model";
import type { Run, Text } from "../types";
import type { Language } from "@/shared/languages";

export const goalId = (session: string) => "card-mars-goal-" + session;
export const courseId = (session: string) => "course-mars-" + session;
export const labId = (session: string) => "topic-mars-" + session;
export const noteId = (session: string) => "card-mars-note-" + session;
export const projectId = (session: string) => "project-mars-" + session;
export const orbits = "mars-orbits";
export const orbitsRef = (session: string) => courseId(session) + ":" + orbits;

const goalNames: Text = { bg: "Mission to Mars", en: "Mission to Mars", ko: "Mission to Mars" };
const goalTexts: Text = {
  bg: "Да изследвам необходимите знания и да създам концептуален план за мисия до Марс.",
  en: "Explore the knowledge I need and create a concept plan for a mission to Mars.",
  ko: "필요한 지식을 탐구하고 화성 탐사 임무의 개념 계획을 세운다.",
};
const goalCriteria: Text = {
  bg: "Имам план с избрана траектория, дата за изстрелване и списък с ресурси.",
  en: "I have a plan with a chosen trajectory, a launch date and a list of supplies.",
  ko: "궤도와 발사 날짜, 필요한 자원 목록이 담긴 계획을 완성한다.",
};
export const goalFields = (language: Language) => ({
  name: goalNames[language],
  details: goalTexts[language],
  extra: goalCriteria[language],
});

type Row = [id: string, parent: string | undefined, name: Text, description?: Text];
const topics: Row[] = [
  ["mars-planet", undefined, { bg: "Планетата Марс", en: "Planet Mars", ko: "행성 화성" }],
  ["mars-size", "mars-planet", { bg: "Размер и гравитация", en: "Size and gravity", ko: "크기와 중력" }],
  ["mars-air", "mars-planet", { bg: "Атмосфера", en: "Atmosphere", ko: "대기" }],
  ["mars-surface", "mars-planet", { bg: "Условия на повърхността", en: "Surface conditions", ko: "표면 환경" }],
  ["mars-travel", undefined, { bg: "Пътуване в Космоса", en: "Space Travel", ko: "우주 여행" }],
  ["mars-distance", "mars-travel", { bg: "Разстояние между Земята и Марс", en: "Distance between Earth and Mars", ko: "지구와 화성 사이의 거리" }],
  [orbits, "mars-travel", { bg: "Орбити на планетите", en: "Planetary Orbits", ko: "행성의 궤도" }, {
    bg: "Земята обикаля Слънцето за около **365 дни**, а Марс – за около **687 дни**. Земята се движи по-бързо и по по-къса орбита, затова разстоянието между двете планети непрекъснато се променя.\n\nПриблизително на всеки 26 месеца те застават в подходящо положение за полет.",
    en: "Earth goes around the Sun in about **365 days** and Mars in about **687 days**. Earth moves faster on a shorter orbit, so the distance between the two planets keeps changing.\n\nAbout every 26 months they line up well for a flight.",
    ko: "지구는 약 **365일**, 화성은 약 **687일**에 태양을 한 바퀴 돕니다. 지구는 더 짧은 궤도를 더 빠르게 돌기 때문에 두 행성 사이의 거리는 계속 달라집니다.\n\n약 26개월마다 비행하기 좋은 위치에 놓입니다.",
  }],
  ["mars-windows", "mars-travel", { bg: "Прозорци за изстрелване", en: "Launch windows", ko: "발사 가능 시기" }],
  ["mars-life", undefined, { bg: "Животоподдържане", en: "Life Support", ko: "생명 유지" }],
  ["mars-oxygen", "mars-life", { bg: "Кислород", en: "Oxygen", ko: "산소" }],
  ["mars-water", "mars-life", { bg: "Вода", en: "Water", ko: "물" }],
  ["mars-energy", "mars-life", { bg: "Енергия", en: "Energy", ko: "에너지" }],
  ["mars-landing", undefined, { bg: "Кацане на Марс", en: "Landing on Mars", ko: "화성 착륙" }],
  ["mars-entry", "mars-landing", { bg: "Навлизане в атмосферата", en: "Atmospheric entry", ko: "대기권 진입" }],
  ["mars-systems", "mars-landing", { bg: "Системи за кацане", en: "Landing systems", ko: "착륙 시스템" }],
];
const courseDetails: Text = {
  bg: "Основни знания, необходими за планирането на космическа мисия от Земята до Марс.",
  en: "The basics needed to plan a space mission from Earth to Mars.",
  ko: "지구에서 화성으로 가는 우주 임무를 계획하는 데 필요한 기초 지식.",
};
export const courseFields = (language: Language): Partial<Course> => ({
  name: "Journey to Mars",
  details: courseDetails[language],
  tone: "orange",
  symbol: "layers",
  lessons: topics.map(([id, parentId, name, description]) => ({
    id,
    ...(parentId ? { parentId } : {}),
    name: name[language],
    done: false,
    ...(description ? { description: description[language], priority: "High" as const } : {}),
  })),
});

const labNames: Text = {
  bg: "От Земята до Марс: орбитална симулация",
  en: "Earth to Mars: Orbital Simulation",
  ko: "지구에서 화성으로: 궤도 시뮬레이션",
};
const labTexts: Text = {
  bg: "Защо корабът не лети към мястото, където Марс е сега?",
  en: "Why doesn't a spacecraft fly to where Mars is now?",
  ko: "우주선은 왜 지금 화성이 있는 곳으로 바로 날아가지 않을까?",
};
export const labFields = (language: Language) => ({ name: labNames[language], details: labTexts[language] });

const noteNames: Text = {
  bg: "Защо моментът на изстрелване е важен",
  en: "Why Launch Windows Matter",
  ko: "발사 시기가 중요한 이유",
};
const noteTexts: Text = {
  bg: "## Основна идея\n\nЗемята и Марс непрекъснато се движат около Слънцето. За да достигне Марс, корабът трябва да пристигне там, където ще се намира планетата в края на пътуването.\n\n## Основни изводи\n\n- Разстоянието между планетите се променя.\n- Моментът на изстрелване е от съществено значение.\n- Подходящи прозорци се появяват приблизително на всеки 26 месеца.\n- Траекторията влияе върху времето за пътуване и необходимата енергия.",
  en: "## Main idea\n\nEarth and Mars keep moving around the Sun. To reach Mars, a spacecraft has to arrive where the planet will be at the end of the trip.\n\n## Takeaways\n\n- The distance between the planets changes.\n- The moment of launch is essential.\n- Good launch windows appear about every 26 months.\n- The trajectory affects the travel time and the energy needed.",
  ko: "## 핵심 아이디어\n\n지구와 화성은 태양 주위를 계속 돕니다. 화성에 도달하려면 우주선은 여행이 끝날 때 화성이 있을 곳에 도착해야 합니다.\n\n## 정리\n\n- 두 행성 사이의 거리는 계속 변합니다.\n- 발사 시점이 매우 중요합니다.\n- 적절한 발사 시기는 약 26개월마다 찾아옵니다.\n- 궤도에 따라 비행 시간과 필요한 에너지가 달라집니다.",
};
export const noteFields = (language: Language) => ({ name: noteNames[language], details: noteTexts[language] });

const projectText: Text = {
  bg: "Създаване на концептуален план за космическа мисия от Земята до Марс въз основа на придобитите знания и проведените експерименти.",
  en: "Create a concept plan for a space mission from Earth to Mars, based on what I learned and tested.",
  ko: "배운 지식과 실험을 바탕으로 지구에서 화성까지의 우주 임무 개념 계획을 세웁니다.",
};
const phases: Text[] = [
  { bg: "Проучване", en: "Research", ko: "조사" },
  { bg: "Орбитална симулация", en: "Orbital Simulation", ko: "궤도 시뮬레이션" },
  { bg: "Планиране на мисията", en: "Mission Planning", ko: "임무 계획" },
  { bg: "Проектиране на кораба", en: "Spacecraft Design", ko: "우주선 설계" },
  { bg: "Изстрелване", en: "Launch", ko: "발사" },
  { bg: "Кацане на Марс", en: "Mars Landing", ko: "화성 착륙" },
];
const decision: Record<"title" | "summary" | "rationale", Text> = {
  title: { bg: "Избор на трансферна орбита", en: "Choice of transfer orbit", ko: "전이 궤도 선택" },
  summary: {
    bg: "Необходимо е да планираме енергийно ефективно пътуване. Използваме идеализиран трансфер на Хоман.",
    en: "The trip has to be energy efficient. We use an idealized Hohmann transfer.",
    ko: "에너지 효율이 높은 비행이 필요합니다. 이상적인 호만 전이를 사용합니다.",
  },
  rationale: {
    bg: "Мотив: ниска необходима промяна на скоростта при приетите условия.\n\nКомпромис: по-дълго пътуване спрямо някои по-енергоемки траектории.",
    en: "Reason: a low change of speed under the assumed conditions.\n\nTrade-off: a longer trip than some trajectories that need more energy.",
    ko: "이유: 가정한 조건에서 필요한 속도 변화가 작습니다.\n\n단점: 에너지를 더 쓰는 일부 궤도보다 비행 시간이 깁니다.",
  },
};
/** Tasks with their phase. The first three follow what the person really did in the tour. */
const tasks: [id: string, milestone: number, name: Text][] = [
  ["mars-study", 1, { bg: "Проучване на орбитите на Земята и Марс", en: "Study the orbits of Earth and Mars", ko: "지구와 화성의 궤도 조사" }],
  ["mars-simulate", 2, { bg: "Провеждане на орбитална симулация", en: "Run an orbital simulation", ko: "궤도 시뮬레이션 실행" }],
  ["mars-document", 2, { bg: "Документиране на резултатите", en: "Document the results", ko: "결과 기록" }],
  ["mars-date", 3, { bg: "Избор на дата за изстрелване", en: "Choose a launch date", ko: "발사 날짜 선택" }],
  ["mars-supplies", 3, { bg: "Изчисляване на необходимите ресурси", en: "Calculate the supplies needed", ko: "필요한 자원 계산" }],
  ["mars-land", 6, { bg: "Планиране на кацането", en: "Plan the landing", ko: "착륙 계획" }],
  ["mars-plan", 3, { bg: "Подготовка на финален план", en: "Prepare the final plan", ko: "최종 계획 준비" }],
];

export function projectFields(
  language: Language,
  finished: { studied: boolean; simulated: boolean; noted: boolean },
): Partial<Project> {
  const done = [finished.studied, finished.simulated, finished.noted];
  return {
    name: "Mars Mission Planner",
    details: projectText[language],
    tone: "orange",
    todos: tasks.map(([id, milestone, name], i) => ({
      id,
      title: name[language],
      summary: "",
      date: "",
      priority: i === 3 || i === 4 ? "High" : "Medium",
      status: done[i] ? "Done" : id === "mars-date" ? "In progress" : "To do",
      milestone,
      ...(id === "mars-date" ? { decision: 1 } : {}),
    })),
    planning: {
      milestones: phases.map((name, i) => ({ id: i + 1, title: name[language], summary: "", date: "" })),
      decisions: [
        {
          id: 1,
          title: decision.title[language],
          summary: decision.summary[language],
          rationale: decision.rationale[language],
          state: "Accepted",
        },
      ],
      nextMilestone: phases.length + 1,
      nextDecision: 2,
    },
  };
}

/** Whether a task was added, renamed or moved after the project was made. */
export function tasksChanged({ ctx, session }: Run) {
  const todos = ctx.projects.find((p) => p.id === projectId(session))?.todos;
  if (!todos) return false;
  return (
    todos.length !== tasks.length ||
    todos.some((todo) => {
      const at = tasks.findIndex(([id]) => id === todo.id);
      if (at < 0 || !Object.values(tasks[at][2]).includes(todo.title) || todo.summary || todo.date) return true;
      return at > 2 && todo.status !== (todo.id === "mars-date" ? "In progress" : "To do");
    })
  );
}
