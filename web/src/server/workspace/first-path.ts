import type { Language } from "@/shared/languages";
import type { Course } from "@/shared/records/course";
import { firstPathId } from "@/shared/workspace/starter";

type Text = Record<Language, string>;
const name: Text = { bg: "Първи стъпки", en: "First steps", ko: "첫걸음" };
const topics: [id: string, name: Text, description: Text][] = [
  [
    "tutorial",
    { bg: "Гледай туториала", en: "Watch the tutorial", ko: "튜토리얼 보기" },
    {
      bg: "Натисни „Туториал“. На компютър бутонът е горе, а на телефон е първи на страницата „Начало“.\n\nКогато си готов, натисни „Завърши темата“. Така върхът се изкачва стъпка по стъпка.",
      en: "Press “Tutorial”. On a computer the button is at the top. On a phone it is first on the Home page.\n\nWhen you are ready, press “Mark as complete”. This is how you climb the peak step by step.",
      ko: "‘튜토리얼’을 누르세요. 컴퓨터에서는 화면 위쪽에, 휴대폰에서는 홈 화면 맨 위에 있습니다.\n\n다 보았으면 ‘완료로 표시’를 누르세요. 이렇게 한 단계씩 정상에 오릅니다.",
    },
  ],
  [
    "path",
    { bg: "Създай своя пътека", en: "Create your own path", ko: "나만의 경로 만들기" },
    {
      bg: "Избери нещо, което искаш да научиш. Отвори „Обучение“, натисни „Нова пътека“ и го раздели на няколко теми.",
      en: "Choose something you want to learn. Open “Learning”, press “New path” and split it into a few topics.",
      ko: "배우고 싶은 것을 고르세요. ‘학습’을 열고 ‘새 경로’를 누른 다음 몇 가지 주제로 나누세요.",
    },
  ],
  [
    "note",
    { bg: "Запиши първата си бележка", en: "Write your first note", ko: "첫 메모 작성하기" },
    {
      bg: "Натисни „+ Бележка“ тук, под темата, и запиши какво разбра. Бележката остава свързана с темата.",
      en: "Press “+ Note” here, under the topic, and write down what you learned. The note stays linked to the topic.",
      ko: "이 주제 아래의 ‘+ 메모’를 누르고 배운 내용을 적으세요. 메모는 이 주제에 연결됩니다.",
    },
  ],
  [
    "project",
    { bg: "Започни проект", en: "Start a project", ko: "프로젝트 시작하기" },
    {
      bg: "Отвори „Проекти“, създай проект и добави първата си задача.",
      en: "Open “Projects”, create a project and add your first task.",
      ko: "‘프로젝트’를 열고 프로젝트를 만든 다음 첫 작업을 추가하세요.",
    },
  ],
];

/** The one path in a new account, so the map on Home starts with a peak. */
export const firstPath = (language: Language, createdAt: number): Course => ({
  kind: "course",
  id: firstPathId,
  name: name[language],
  details: "",
  tone: "violet",
  symbol: "book",
  url: "",
  pin: false,
  createdAt,
  lessons: topics.map(([id, title, text]) => ({ id, name: title[language], description: text[language], done: false })),
});
