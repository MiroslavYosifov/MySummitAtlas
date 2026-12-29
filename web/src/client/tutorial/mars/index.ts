import { currentLanguage } from "../../i18n";
import { changeCanvas, loadCanvas } from "../../api/labs";
import { activeVersion } from "@/shared/labs/types";
import { card as newCard } from "@/shared/workspace/catalog";
import { newTopic, looseLab } from "@/shared/labs/labTree";
import { studyPath } from "@/shared/domain/lessons";
import type { Context, Modal } from "../../core/context";
import { add } from "../../core/navigation";
import { studioPath } from "../../core/labPaths";
import type { DemoRecord, Journey, Run, Step, Text } from "../types";
import {
  courseFields, courseId, goalFields, goalId, labFields, labId, noteFields, noteId, orbits, orbitsRef,
  projectFields, projectId, tasksChanged,
} from "./records";

const course = ({ ctx, session }: Run) => ctx.courses.find((c) => c.id === courseId(session));
const topic = ({ ctx, session }: Run) => ctx.labs.byTopic.get(labId(session));
const card = ({ ctx }: Run, id: string) => ctx.cards.find((c) => c.id === id);
const project = ({ ctx, session }: Run) => ctx.projects.find((p) => p.id === projectId(session));
const note = (run: Run) => card(run, noteId(run.session));
const lesson = (run: Run) => course(run)?.lessons.find((l) => l.id === orbits);

const goalAt = () => ({ page: "personal" as const });
const topicAt = ({ session }: Run) => ({ page: "learning" as const, detail: studyPath(courseId(session), orbits) });
/** The visualization is kept by the first activity of the lab. The lab page adds it when it opens. */
const activity = (run: Run) => run.ctx.labs.items(labId(run.session))[0];
const labAt = (run: Run) => {
  const found = activity(run);
  const also = labId(run.session);
  if (!found) return { page: "labs" as const, detail: also };
  const path = studioPath(found);
  // Stay on the open canvas, so the visualization does not start again.
  return { page: "labs" as const, detail: run.page === "labs" && run.detail.startsWith(path + "~") ? run.detail : path, also };
};
const noteAt = (run: Run) => ({ page: "knowledge" as const, detail: noteId(run.session) });
const projectAt = (tab = "") => (run: Run) => ({ page: "engineering" as const, detail: projectId(run.session) + tab });

const record = (modal: Modal, type: string) =>
  modal.type === "record" && modal.entry.kind === "card" && modal.entry.type === type ? modal.entry : undefined;

/** Adds the prepared visualization once. The canvas has the ID of the session, so a retry continues. */
async function addSimulation(run: Run) {
  const target = activity(run);
  const canvas = run.session;
  if (!target || run.detail === studioPath(target, canvas)) return;
  let state = await loadCanvas(target.id);
  if (!state.items.some((item) => item.canvas === canvas)) {
    const title = labFields(currentLanguage()).name.slice(0, 64);
    state = await changeCanvas({ op: "create", card: target.id, canvas, revision: 0, title });
  } else if (state.active?.canvas !== canvas) state = await loadCanvas(target.id, canvas);
  if (state.active && !activeVersion(state.active)) {
    const { simulationSource } = await import("./simulation");
    const { revision } = state.active;
    await changeCanvas({ op: "save", card: target.id, canvas, revision, source: simulationSource(currentLanguage()) });
  }
  run.ctx.go("labs", studioPath(target, canvas));
}

const steps: Step[] = [
  {
    id: "goal",
    stage: 0,
    title: { bg: "Всяко пътуване започва с цел", en: "Every journey starts with a goal", ko: "모든 여정은 목표에서 시작됩니다" },
    text: {
      bg: "Това е „Лични“. Тук определяш какво искаш да постигнеш: ново умение, език, изпит или собствен проект.",
      en: "This is Personal. Here you decide what you want to achieve: a new skill, a language, an exam or a project of your own.",
      ko: "여기는 ‘개인’입니다. 새로운 기술, 언어, 시험, 나만의 프로젝트처럼 이루고 싶은 것을 정하는 곳입니다.",
    },
    task: {
      bg: "Натисни „Нов запис“ и избери „Цел“. Ще попълним формата вместо теб.",
      en: "Press “New record” and choose “Goal”. We will fill in the form for you.",
      ko: "‘새 항목’을 누르고 ‘목표’를 선택하세요. 양식은 미리 채워 드립니다.",
    },
    form: {
      bg: "Целта е попълнена. Можеш да я промениш или направо да я запазиш.",
      en: "The goal is filled in. Change it if you like, or just save it.",
      ko: "목표가 채워져 있습니다. 수정하거나 바로 저장하세요.",
    },
    target: "record-create",
    at: goalAt,
    creates: (run) => goalId(run.session),
    done: (run) => !!card(run, goalId(run.session)),
    prefill: (modal, run) => {
      const entry = record(modal, "goal");
      return entry && ({ ...modal, entry: { ...entry, ...goalFields(currentLanguage()), id: goalId(run.session), status: 1 } } as Modal);
    },
    action: { label: { bg: "Отвори формата", en: "Open the form", ko: "양식 열기" }, run: ({ ctx }) => add(ctx, "goal") },
  },
  {
    id: "to-learning",
    stage: 0,
    title: { bg: "Първата ти цел е създадена", en: "Your first goal is ready", ko: "첫 목표가 만들어졌습니다" },
    text: {
      bg: "Тя остава записана в „Лични“ и можеш да се върнеш към нея по всяко време. Целта дава посоката. Следва да разбереш какви знания ти трябват.",
      en: "It is saved in Personal and you can come back to it at any time. The goal sets the direction. Next, find out what you need to know.",
      ko: "목표는 ‘개인’에 저장되어 언제든지 다시 볼 수 있습니다. 목표가 방향을 정합니다. 이제 어떤 지식이 필요한지 알아봅시다.",
    },
    task: { bg: "Отвори „Обучение“ от менюто.", en: "Open Learning from the menu.", ko: "메뉴에서 ‘학습’을 여세요." },
    target: "nav-learning",
    at: goalAt,
    done: (run) => run.page === "learning",
    action: { label: { bg: "Към „Обучение“", en: "Go to Learning", ko: "학습으로 이동" }, run: ({ ctx }) => ctx.go("learning") },
  },
  {
    id: "course",
    stage: 1,
    title: { bg: "Какво трябва да научиш?", en: "What do you need to learn?", ko: "무엇을 배워야 할까요?" },
    text: {
      bg: "В „Обучение“ създаваш учебни пътеки и ги делиш на теми и подтеми. Така голямата цел става на малки стъпки.",
      en: "In Learning you create paths and split them into topics and subtopics. A big goal turns into small steps.",
      ko: "‘학습’에서는 학습 경로를 만들고 주제와 하위 주제로 나눕니다. 큰 목표가 작은 단계로 바뀝니다.",
    },
    task: { bg: "Натисни „Нова пътека“.", en: "Press “New path”.", ko: "‘새 경로’를 누르세요." },
    form: {
      bg: "Подготвихме четири теми с подтеми. Всяко заглавие може да се промени. Запази пътеката.",
      en: "We prepared four topics with subtopics. You can change every title. Save the path.",
      ko: "하위 주제가 있는 네 가지 주제를 준비했습니다. 제목은 모두 바꿀 수 있습니다. 경로를 저장하세요.",
    },
    target: "learning-create",
    at: () => ({ page: "learning" }),
    creates: (run) => courseId(run.session),
    done: (run) => !!course(run),
    prefill: (modal, run) =>
      modal.type === "course" && !modal.removing
        ? { ...modal, entry: { ...modal.entry, ...courseFields(currentLanguage()), id: courseId(run.session) } }
        : undefined,
    action: { label: { bg: "Отвори формата", en: "Open the form", ko: "양식 열기" }, run: ({ ctx }) => ctx.addCourse() },
    links: ({ ctx, session }) => ({
      id: courseId(session),
      to: ctx.cards.some((c) => c.id === goalId(session)) ? [goalId(session)] : [],
    }),
  },
  {
    id: "orbits",
    stage: 1,
    title: { bg: "Учи тема по тема", en: "Learn topic by topic", ko: "주제별로 배우기" },
    text: {
      bg: "Отворихме „Орбити на планетите“. Описанието задава обхвата на темата, а приоритетът ти помага да избереш коя е следваща.",
      en: "We opened “Planetary Orbits”. The description sets the scope of a topic, and the priority helps you choose the next one.",
      ko: "‘행성의 궤도’를 열었습니다. 설명은 주제의 범위를 정하고, 우선순위는 다음 주제를 고르는 데 도움이 됩니다.",
    },
    task: {
      bg: "Прочети краткия текст и натисни „Завърши темата“. Така се отчита напредъкът ти.",
      en: "Read the short text and press “Mark as complete”. This is how your progress is counted.",
      ko: "짧은 글을 읽고 주제를 완료로 표시하세요. 이렇게 진행률이 계산됩니다.",
    },
    target: "learning-done",
    at: topicAt,
    needs: (run) => !!lesson(run),
    done: (run) => !!lesson(run)?.done,
  },
  {
    id: "lab",
    stage: 1,
    title: { bg: "Как да разбереш една идея по-добре?", en: "How can you understand an idea better?", ko: "개념을 더 잘 이해하려면?" },
    text: {
      bg: "Под темата събираш всичко за нея. „+ Бележка“ пази мислите ти, а „+ Лаб“ прави експеримент. И двете остават свързани с темата.",
      en: "Under a topic you collect everything about it. “+ Note” keeps your thoughts and “+ Lab” makes an experiment. Both stay linked to the topic.",
      ko: "주제 아래에 관련된 모든 것을 모읍니다. ‘+ 메모’는 생각을 남기고 ‘+ 실습실’은 실험을 만듭니다. 둘 다 주제와 연결됩니다.",
    },
    task: {
      bg: "Натисни „+ Лаб“, за да провериш защо корабите не летят право към Марс.",
      en: "Press “+ Lab” to find out why spacecraft do not fly straight to Mars.",
      ko: "‘+ 실습실’을 눌러 우주선이 화성으로 곧장 날아가지 않는 이유를 알아보세요.",
    },
    form: {
      bg: "Лабът вече е свързан с темата. Запази го.",
      en: "The lab is already linked to the topic. Save it.",
      ko: "실습실이 이미 주제와 연결되어 있습니다. 저장하세요.",
    },
    target: "learning-add-lab",
    at: topicAt,
    needs: (run) => !!lesson(run),
    creates: (run) => labId(run.session),
    done: (run) => !!topic(run),
    prefill: (modal, run) =>
      modal.type === "labNode" && !modal.removing && modal.entry.lessonRef === orbitsRef(run.session) && !topic(run)
        ? { ...modal, entry: { ...modal.entry, ...labFields(currentLanguage()), id: labId(run.session) } }
        : undefined,
    action: {
      label: { bg: "Създай лаб", en: "Create a lab", ko: "실습실 만들기" },
      run: ({ ctx, session }) => ctx.open({ type: "labNode", entry: newTopic(looseLab, "", orbitsRef(session)) }),
    },
  },
  {
    id: "theory",
    stage: 2,
    title: { bg: "Добре дошъл в „Лабове“", en: "Welcome to Labs", ko: "실습에 오신 것을 환영합니다" },
    text: {
      bg: "Тук превръщаш идеите в експерименти. Нашият има три части: „Теория“ обяснява принципа, „Симулация“ ти дава да го изпробваш, а „Упражнение“ проверява дали си го разбрал.",
      en: "Here you turn ideas into experiments. Ours has three parts: Theory explains the principle, Simulation lets you try it, and Exercise checks whether you understood it.",
      ko: "이곳에서 아이디어를 실험으로 바꿉니다. 이 실험은 세 부분입니다. ‘이론’은 원리를 설명하고, ‘시뮬레이션’은 직접 해 보게 하며, ‘연습’은 이해했는지 확인합니다.",
    },
    task: { bg: "Прегледай теорията и отвори „Симулация“.", en: "Look at the theory and open Simulation.", ko: "이론을 살펴보고 ‘시뮬레이션’을 여세요." },
    target: "lab-simulation",
    at: labAt,
    needs: (run) => !!topic(run),
    prepare: { when: (run) => !!activity(run), run: addSimulation },
    event: "open-sim",
    auto: true,
  },
  {
    id: "launch",
    stage: 2,
    title: { bg: "Провери как работи", en: "See how it works", ko: "직접 확인해 보세요" },
    task: {
      bg: "В „Симулация“ промени деня и изстреляй кораба. Ако не уцелиш, опитай с „Подходящ момент“.",
      en: "In Simulation, change the day and launch the spacecraft. If you miss, try “Good moment”.",
      ko: "‘시뮬레이션’에서 날짜를 바꾸고 우주선을 발사하세요. 빗나가면 ‘적절한 시점’을 눌러 보세요.",
    },
    target: "lab-simulation",
    at: labAt,
    needs: (run) => !!topic(run),
    prepare: { when: (run) => !!activity(run), run: addSimulation },
    event: "launched",
  },
  {
    id: "exercise",
    stage: 2,
    title: { bg: "Разбра ли го?", en: "Did you get it?", ko: "이해했나요?" },
    text: {
      bg: "Упражненията са за проверка на наученото: въпроси, задачи и предизвикателства. Можеш да правиш свои от всяка учебна тема с „+ Упражнение“.",
      en: "Exercises check what you learned: questions, tasks and challenges. You can make your own from any topic with “+ Exercise”.",
      ko: "연습은 질문, 과제, 도전으로 배운 것을 확인합니다. 어떤 학습 주제에서든 ‘+ 연습문제’로 직접 만들 수 있습니다.",
    },
    task: { bg: "Отвори „Упражнение“ и избери верния отговор.", en: "Open Exercise and choose the right answer.", ko: "‘연습’을 열고 정답을 고르세요." },
    target: "lab-simulation",
    at: labAt,
    needs: (run) => !!topic(run),
    prepare: { when: (run) => !!activity(run), run: addSimulation },
    event: "solved",
  },
  {
    id: "ai",
    stage: 2,
    title: { bg: "AI асистентът е тук", en: "The AI assistant is here", ko: "AI 도우미는 여기 있습니다" },
    text: {
      bg: "С този бутон отваряш чата. Там питаш за обяснения или променяш експеримента. Нищо не се изпраща, докато не го изпратиш ти. Например:",
      en: "This button opens the chat, where you ask for explanations or change the experiment. Nothing is sent until you send it. For example:",
      ko: "이 버튼으로 채팅을 열어 설명을 요청하거나 실험을 바꿀 수 있습니다. 직접 보내기 전에는 아무것도 전송되지 않습니다. 예를 들어:",
    },
    examples: [
      { bg: "Какво ще се случи, ако изстреляме кораба 30 дни по-късно?", en: "What happens if we launch 30 days later?", ko: "30일 늦게 발사하면 어떻게 되나요?" },
      { bg: "Обясни ми трансферната орбита по-просто.", en: "Explain the transfer orbit more simply.", ko: "전이 궤도를 더 쉽게 설명해 줘." },
      { bg: "Добави визуализация на скоростта на кораба.", en: "Add a view of the ship's speed.", ko: "우주선의 속도를 보여 주는 시각화를 추가해 줘." },
    ],
    target: "lab-ai",
    at: labAt,
    needs: (run) => !!topic(run),
  },
  {
    id: "note",
    stage: 3,
    title: { bg: "Какво научи?", en: "What did you learn?", ko: "무엇을 배웠나요?" },
    text: {
      bg: "Запиши важното като бележка. Тя се пази в „База знания“ и можеш да я ползваш в други теми и проекти.",
      en: "Save the important part as a note. It is kept in the Knowledge Base and you can use it in other topics and projects.",
      ko: "중요한 내용을 메모로 남기세요. 메모는 ‘지식 베이스’에 저장되어 다른 주제와 프로젝트에서도 쓸 수 있습니다.",
    },
    task: {
      bg: "Отвори менюто с трите точки и избери „Добави бележка“.",
      en: "Open the menu with three dots and choose “Add note”.",
      ko: "점 세 개 메뉴를 열고 ‘메모 추가’를 선택하세요.",
    },
    form: {
      bg: "Това са изводите от експеримента. Добави нещо свое, ако искаш, и запази.",
      en: "These are the findings of the experiment. Add something of your own if you like, and save.",
      ko: "실험에서 얻은 결론입니다. 원하면 내용을 덧붙이고 저장하세요.",
    },
    target: (run) => (topic(run) ? "record-menu" : "record-create"),
    at: (run) => (topic(run) ? labAt(run) : { page: "knowledge" }),
    creates: (run) => noteId(run.session),
    done: (run) => !!note(run),
    prefill: (modal, run) => {
      const entry = !note(run) && record(modal, "note");
      if (!entry) return;
      const lessonRef = lesson(run) ? orbitsRef(run.session) : undefined;
      return { ...modal, entry: { ...entry, ...noteFields(currentLanguage()), id: noteId(run.session), lessonRef } } as Modal;
    },
    action: {
      label: { bg: "Създай бележка", en: "Create a note", ko: "메모 만들기" },
      run: (run) => {
        const lab = topic(run);
        if (!lab) return add(run.ctx, "note");
        const entry = newCard(noteId(run.session), "note");
        run.ctx.open({ type: "record", entry, link: lab.id });
      },
    },
  },
  {
    id: "links",
    stage: 3,
    title: { bg: "Знанията ти са свързани", en: "Your knowledge is connected", ko: "지식이 서로 연결되었습니다" },
    text: {
      bg: "Оттук се връщаш към учебната тема и към експеримента, от които идва бележката. Така не копираш едно и също на няколко места.",
      en: "From here you go back to the topic and the experiment that the note came from. You do not need to copy the same thing to several places.",
      ko: "여기에서 메모가 나온 학습 주제와 실험으로 돌아갈 수 있습니다. 같은 내용을 여러 곳에 복사할 필요가 없습니다.",
    },
    target: "record-links",
    at: noteAt,
    needs: (run) => !!note(run) && !!(topic(run) || lesson(run)),
  },
  {
    id: "menu",
    stage: 3,
    title: { bg: "Всичко за записа е в това меню", en: "Everything about a record is in this menu", ko: "항목에 관한 모든 것은 이 메뉴에" },
    text: {
      bg: "Редактирай, закачи в страничното меню, свържи с друг запис или премести в папка. Същото меню имат и пътеките, лабовете и проектите.",
      en: "Edit it, pin it to the side menu, link it to another record or move it to a folder. Paths, labs and projects have the same menu.",
      ko: "편집하고, 옆 메뉴에 고정하고, 다른 항목과 연결하거나 폴더로 옮길 수 있습니다. 경로, 실습실, 프로젝트에도 같은 메뉴가 있습니다.",
    },
    target: "record-menu",
    at: noteAt,
    needs: (run) => !!note(run),
    next: { bg: "Към „Проекти“", en: "Go to Projects", ko: "프로젝트로 이동" },
  },
  {
    id: "project",
    stage: 4,
    title: { bg: "Превърни знанията си в действие", en: "Turn knowledge into action", ko: "지식을 행동으로" },
    text: {
      bg: "В „Проекти“ планираш работата, записваш решения и свързваш нужните знания с конкретен резултат.",
      en: "In Projects you plan the work, record decisions and connect what you know to a real result.",
      ko: "‘프로젝트’에서는 작업을 계획하고, 결정을 기록하고, 필요한 지식을 실제 결과와 연결합니다.",
    },
    task: { bg: "Натисни „Нов проект“.", en: "Press “New project”.", ko: "‘새 프로젝트’를 누르세요." },
    form: {
      bg: "Проектът идва със задачи, етапи и едно решение. Запази го.",
      en: "The project comes with tasks, phases and one decision. Save it.",
      ko: "프로젝트에는 작업, 단계, 결정 하나가 들어 있습니다. 저장하세요.",
    },
    target: "project-create",
    at: () => ({ page: "engineering" }),
    creates: (run) => projectId(run.session),
    done: (run) => !!project(run),
    prefill: (modal, run) => {
      if (modal.type !== "project" || modal.removing || project(run)) return;
      const finished = { studied: !!lesson(run)?.done, simulated: !!topic(run), noted: !!note(run) };
      return { ...modal, entry: { ...modal.entry, ...projectFields(currentLanguage(), finished), id: projectId(run.session) } };
    },
    action: { label: { bg: "Отвори формата", en: "Open the form", ko: "양식 열기" }, run: ({ ctx }) => ctx.addProject() },
    links: (run) => ({
      id: projectId(run.session),
      to: journey.records(run.ctx, run.session).map((r) => r.id).filter((id) => id !== projectId(run.session)),
    }),
  },
  {
    id: "task",
    stage: 4,
    title: { bg: "Раздели проекта на задачи", en: "Split the project into tasks", ko: "프로젝트를 작업으로 나누기" },
    text: {
      bg: "Отметнахме това, което вече направи. Останалите задачи показват какво следва.",
      en: "We checked off what you have already done. The other tasks show what comes next.",
      ko: "이미 한 일은 완료로 표시했습니다. 나머지 작업은 다음에 할 일을 보여 줍니다.",
    },
    task: {
      bg: "Добави своя задача с „Нова задача“ или промени някоя от списъка.",
      en: "Add a task of your own with “New task” or change one from the list.",
      ko: "‘새 작업’으로 직접 추가하거나 목록의 작업을 바꿔 보세요.",
    },
    target: "page-add",
    at: projectAt(),
    needs: (run) => !!project(run),
    done: tasksChanged,
  },
  {
    id: "roadmap",
    stage: 4,
    title: { bg: "Виж цялата картина", en: "See the whole picture", ko: "전체 흐름 보기" },
    text: {
      bg: "Етапите групират задачите и показват докъде си стигнал. Първо са проучването и симулацията, след тях идва планирането на мисията.",
      en: "Milestones group the tasks and show how far you are. Research and simulation come first, then mission planning.",
      ko: "단계는 작업을 묶어 어디까지 왔는지 보여 줍니다. 조사와 시뮬레이션이 먼저이고, 그다음은 임무 계획입니다.",
    },
    target: "project-roadmap",
    at: projectAt("~roadmap"),
    needs: (run) => !!project(run),
  },
  {
    id: "decisions",
    stage: 4,
    title: { bg: "Запомни защо си избрал така", en: "Remember why you chose it", ko: "왜 그렇게 결정했는지 남기기" },
    text: {
      bg: "В „Решения“ записваш какво си избрал, кои варианти си обмислил и защо. След месеци това ще ти спести време.",
      en: "In Decisions you write what you chose, which options you considered and why. Months later this saves you time.",
      ko: "‘결정’에는 무엇을 골랐고 어떤 대안을 살펴봤으며 왜 그랬는지 적습니다. 몇 달 뒤에 시간을 아껴 줍니다.",
    },
    target: "project-tabs",
    at: projectAt("~decisions"),
    needs: (run) => !!project(run),
  },
  {
    id: "return",
    stage: 4,
    title: { bg: "А ако нещо не знаеш?", en: "What if you don't know something?", ko: "모르는 것이 생기면?" },
    text: {
      bg: "Задачата „Изчисляване на необходимите ресурси“ иска нови знания. Върни се в „Обучение“, добави тема, провери я в лаб и свържи изводите тук. Проектите ти показват какво още да научиш.",
      en: "The task “Calculate the supplies needed” takes new knowledge. Go back to Learning, add a topic, test it in a lab and link the findings here. Projects show you what else to learn.",
      ko: "‘필요한 자원 계산’ 작업에는 새로운 지식이 필요합니다. ‘학습’으로 돌아가 주제를 추가하고, 실습실에서 확인한 뒤 결론을 여기에 연결하세요. 프로젝트는 무엇을 더 배워야 할지 알려 줍니다.",
    },
    task: {
      bg: "Тук са всички свързани записи. Нови връзки се добавят от менюто с трите точки → „Свържи записи“.",
      en: "All linked records are here. Add new links from the menu with three dots → “Link records”.",
      ko: "연결된 항목은 모두 여기에 있습니다. 점 세 개 메뉴 → ‘항목 연결’에서 새 연결을 추가하세요.",
    },
    target: "record-links",
    at: projectAt(),
    needs: (run) => !!project(run),
    next: { bg: "Кацни на Марс", en: "Land on Mars", ko: "화성에 착륙하기" },
  },
];

const labels: Record<"goal" | "course" | "lab" | "note" | "project", Text> = {
  goal: { bg: "Цел", en: "Goal", ko: "목표" },
  course: { bg: "Учебна пътека", en: "Learning path", ko: "학습 경로" },
  lab: { bg: "Лаб", en: "Lab", ko: "실습" },
  note: { bg: "Бележка", en: "Note", ko: "메모" },
  project: { bg: "Проект", en: "Project", ko: "프로젝트" },
};

function records(ctx: Context, session: string): DemoRecord[] {
  const run: Run = { ctx, session, page: "home", detail: "" };
  const goal = card(run, goalId(session)), found = note(run);
  const path = course(run), lab = topic(run), plan = project(run);
  return [
    goal && { id: goal.id, name: goal.name, label: labels.goal, open: () => ctx.go("personal", goal.id) },
    path && { id: path.id, name: path.name, label: labels.course, open: () => ctx.go("learning", studyPath(path.id, orbits)) },
    lab && { id: lab.id, name: lab.name, label: labels.lab, open: () => ctx.go("labs", lab.id) },
    found && { id: found.id, name: found.name, label: labels.note, open: () => ctx.go("knowledge", found.id) },
    plan && { id: plan.id, name: plan.name, label: labels.project, open: () => ctx.visitProject(plan) },
  ].filter((item) => !!item);
}

export const journey: Journey = {
  id: "mission-to-mars",
  version: 1,
  name: "Mission to Mars",
  stages: [
    { section: { bg: "Лични", en: "Personal", ko: "개인" }, name: { bg: "Определям целта", en: "Define the goal", ko: "목표 정하기" } },
    { section: { bg: "Обучение", en: "Learning", ko: "학습" }, name: { bg: "Планирам какво да науча", en: "Plan what to learn", ko: "배울 것 계획하기" } },
    { section: { bg: "Лабове", en: "Labs", ko: "실습" }, name: { bg: "Експериментирам", en: "Experiment", ko: "실험하기" } },
    { section: { bg: "База знания", en: "Knowledge Base", ko: "지식 베이스" }, name: { bg: "Запазвам наученото", en: "Keep what I learned", ko: "배운 것 남기기" } },
    { section: { bg: "Проекти", en: "Projects", ko: "프로젝트" }, name: { bg: "Прилагам знанията", en: "Use the knowledge", ko: "지식 활용하기" } },
  ],
  steps,
  records,
};
