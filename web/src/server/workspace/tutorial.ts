import type { Language } from "@/shared/languages";
import { card } from "@/shared/workspace/catalog";
import type { Entry } from "@/shared/workspace/model";
import type { History } from "@/shared/labs/types";
import { memoryCanvas, octopusCanvas, type Translate } from "./tutorial-canvases";

// Keep the primary path ID stable for existing bookmarks.
export const tutorialId = "course-summit-tutorial";
const labId = "lab-summit-tutorial";

function octopus(t: Translate) {
  return {
    title: t("Как мисли октоподът?", "How does an octopus think?", "문어는 어떻게 생각할까요?"),
    intro: t(
      "Биология, анатомия и интелигентност. Как осем гъвкави рамена действат като едно цяло?",
      "Biology, anatomy and intelligence. How do eight flexible arms act as a team?",
      "생물학, 해부학과 지능. 유연한 팔 여덟 개는 어떻게 함께 움직일까요?",
    ),
    lessons: [
      [
        t("Осем рамена и един мозък", "Eight arms and one brain", "여덟 팔과 하나의 뇌"),
        t(
          "Представи си, че хващаш камък, без да го виждаш. Как усещаш формата му? При октопода смукателата по рамената регистрират допир. Всяко рамо има нервна връв с участъци, свързани с близките мускули. Така част от управлението става там, където е нужен захватът.\n\nОтвори лаба и избери **Допир**. Кое рамо реагира?",
          "Imagine holding a stone without seeing it. How do you sense its shape? An octopus detects touch with its suckers. The nerve cord in each arm has segments connected to nearby muscles. Some control happens close to the point of contact.\n\nOpen the lab and choose **Touch**. Move the stone from left to right. Which arm responds? Switch **Signals** off to study the shape of the arm, then turn it on to follow the local response.",
          "보지 않고 돌을 쥔다고 상상해 보세요. 문어는 흡반으로 접촉을 감지해요. 각 팔의 신경삭은 여러 마디로 나뉘어 주변 근육과 연결돼요. 그래서 접촉 부위 가까이에서 움직임을 조절할 수 있어요.\n\n랩에서 **촉각**을 선택하세요. 어느 팔이 반응하나요?",
        ),
      ],
      [
        t("От сигнал до движение", "From signal to movement", "신호에서 움직임까지"),
        t(
          "Зрението помага на октопода да насочи движение към плячката. Когато рамената я обхванат, локалните нервни вериги помагат за прецизното движение на мускулите.\n\nВ лаба сравни **Зрение** и **Координация**. Запиши в бележката кое действие изисква информация от няколко рамена.",
          "Vision helps an octopus reach toward prey. When the arms close around it, local circuits help control precise muscle movements.\n\nCompare **Vision** and **Coordination** in the lab. Note which action needs information from several arms.",
          "시각은 문어가 먹이를 향해 팔을 뻗도록 도와요. 먹이를 감쌀 때 각 팔의 신경 회로가 근육을 정밀하게 조절해요.\n\n랩에서 **시각**과 **협응**을 비교하고 여러 팔의 정보가 필요한 동작을 기록하세요.",
        ),
      ],
      [
        t("Как би проектирал робот?", "How would you design a robot?", "로봇을 어떻게 설계할까요?"),
        t(
          "Пренеси идеята в роботиката. Робот с осем меки рамена трябва да вдигне яйце. Къде би поставил датчици за натиск? Кой определя посоката на движение и кой променя силата на захвата?\n\nОпиши решението си и провери разбирането си с упражнението.",
          "Apply the idea to robotics. A robot with eight soft arms must pick up an egg. Where would you put pressure sensors? What sets the direction and what adjusts grip strength?\n\nSketch your solution in the note, then try the exercise.",
          "부드러운 팔 여덟 개를 가진 로봇이 달걀을 들어야 해요. 압력 센서를 어디에 둘까요? 방향과 잡는 힘을 각각 어디에서 조절할까요?\n\n해결책을 쓰고 연습 문제를 풀어 보세요.",
        ),
      ],
    ],
    canvas: t("Пътят на сигнала", "Follow the signal", "신호 따라가기"),
    draw: octopusCanvas,
    note: t("Какво усетиха рамената?", "What did the arms sense?", "팔은 무엇을 느꼈나요?"),
    prompt: t(
      "При допир забелязах…\n\nКогато няколко рамена работят заедно…\n\nМоят робот би…",
      "On contact I noticed…\n\nWhen several arms work together…\n\nMy robot would…",
      "접촉했을 때…\n\n여러 팔이 함께 움직이면…\n\n내 로봇은…",
    ),
    exercise: t("Провери как работят рамената", "Check how the arms work", "팔의 작동 원리 확인"),
    questions: [
      [
        t(
          "Коя структура по рамената усеща допир?",
          "What detects touch along the arms?",
          "팔에서 접촉을 감지하는 부위는?",
        ),
        t("Смукателата", "Suckers", "흡반"),
        t("Очите", "Eyes", "눈"),
        t("Хрилете", "Gills", "아가미"),
      ],
      [
        t(
          "Какво правят местните нервни вериги?",
          "What do local nerve circuits do?",
          "각 팔의 신경 회로는 무엇을 하나요?",
        ),
        t("Регулират захвата", "Adjust the grip", "잡는 힘을 조절해요"),
        t("Избират целта на цялото животно", "Choose the whole animal’s goal", "동물 전체의 목표를 정해요"),
        t("Пренасят кислород", "Carry oxygen", "산소를 운반해요"),
      ],
      [
        t(
          "Как роботът да държи яйце, без да го счупи?",
          "How could a robot grip an egg without breaking it?",
          "로봇이 달걀을 깨지 않고 잡으려면?",
        ),
        t(
          "Да променя захвата според натиска",
          "Adjust grip using pressure feedback",
          "압력에 따라 힘을 조절해요",
        ),
        t("Да стиска с максимална сила", "Use maximum force", "최대한 세게 잡아요"),
        t("Да изключи датчиците", "Switch off its sensors", "센서를 꺼요"),
      ],
    ],
  };
}

function memory(t: Translate) {
  return {
    title: t(
      "Как мозъкът изгражда знания?",
      "How does the brain build knowledge?",
      "뇌는 어떻게 지식을 쌓을까요?",
    ),
    intro: t(
      "Памет, учене, асоциации и когнитивни модели. Изпробвай как една дума може да ти припомни друга.",
      "Memory, learning, associations and mental models. Explore how one word can bring another to mind.",
      "기억, 학습, 연상과 인지 모형. 한 단어로 다른 단어를 떠올려 보세요.",
    ),
    lessons: [
      [
        t("Асоциации и памет", "Associations and memory", "연상과 기억"),
        t(
          "Представи си ключ, потъващ в морето. Сега думата „море“ може да ти подскаже „ключ“. Свързването на две идеи създава възможен път за припомняне.\n\nОтвори лаба. За всяка двойка думи измисли кратка сцена и скрий списъка.",
          "Picture a key sinking into the sea. The word “sea” may now cue “key”. Connecting two ideas gives you a possible route to recall.\n\nOpen the lab and select **Study the pairs**. Picture a scene for each pair, then select **Hide and recall**.",
          "바다에 열쇠가 가라앉는 장면을 떠올려 보세요. 이제 ‘바다’가 ‘열쇠’를 떠올릴 단서가 될 수 있어요.\n\n랩에서 각 단어 쌍을 장면으로 상상한 뒤 목록을 숨기세요.",
        ),
      ],
      [
        t("Припомняне без подсказка", "Recall without a hint", "힌트 없이 떠올리기"),
        t(
          "Преди да погледнеш вариантите, опитай да кажеш отговора на глас. После го провери. Извличането от паметта е упражнение само по себе си.\n\nЗапиши кои двойки си спомни веднага и за кои ти трябваше първата буква.",
          "Say the answer aloud before you select **Show choices**. Check your answer, then try the next pair. Retrieving a memory is itself a form of practice.\n\nNote which pairs you recalled immediately and when you needed the first letter.",
          "선택지를 읽기 전에 답을 말하고 확인하세요. 기억을 꺼내는 과정도 연습이에요.\n\n바로 떠올린 단어 쌍과 첫 글자가 필요했던 쌍을 기록하세요.",
        ),
      ],
      [
        t("От връзка към модел", "From a link to a model", "연결에서 모형으로"),
        t(
          "Мисленият модел ти помага да предвиждаш. Например при октопода допирът дава информация, а рамената регулират захвата. Какво би се случило без тази обратна връзка?\n\nНаправи упражнението. Утре опитай отново лаба без преглед на двойките. Разпределеното във времето упражняване подпомага трайното запомняне.",
          "A mental model helps you predict. For example, touch gives an octopus information to adjust its grip. What might happen without that feedback?\n\nTake the exercise. Tomorrow, open the lab and select **Recall without review**. Spacing practice over time helps long-term retention.",
          "머릿속 모형으로 결과를 예측할 수 있어요. 문어가 촉각 정보를 받지 못하면 잡는 힘에 어떤 변화가 생길까요?\n\n연습 문제를 풀고 내일 단어 쌍을 보지 않고 다시 도전하세요. 간격을 둔 연습은 장기 기억에 도움이 돼요.",
        ),
      ],
    ],
    canvas: t("Четири двойки думи", "Four word pairs", "단어 네 쌍"),
    draw: memoryCanvas,
    note: t("Моят дневник на паметта", "My memory log", "나의 기억 일지"),
    prompt: t(
      "Днес си припомних…\n\nНай-полезната асоциация беше…\n\nНа следващия ден…",
      "Today I recalled…\n\nThe most useful association was…\n\nThe next day…",
      "오늘 떠올린 것은…\n\n가장 유용한 연상은…\n\n다음 날에는…",
    ),
    exercise: t("Стратегии за учене", "Learning strategies", "학습 전략"),
    questions: [
      [
        t("Какво е асоциация?", "What is an association?", "연상이란 무엇인가요?"),
        t("Връзка между идеи", "A link between ideas", "생각 사이의 연결"),
        t("Време за почивка", "A rest period", "휴식 시간"),
        t("Брой повторения", "A repetition count", "반복 횟수"),
      ],
      [
        t(
          "Как упражняваш извличането от паметта?",
          "How do you practise retrieval?",
          "기억 인출을 연습하는 방법은?",
        ),
        t("Отговарям, преди да проверя", "Answer before checking", "확인하기 전에 답하기"),
        t("Преписвам отговора", "Copy the answer", "답을 베껴 쓰기"),
        t("Подчертавам заглавието", "Underline the title", "제목에 밑줄 긋기"),
      ],
      [
        t(
          "Кой план разпределя практиката във времето?",
          "Which plan spaces out practice?",
          "간격을 둔 연습 계획은?",
        ),
        t("Днес, утре и след седмица", "Today, tomorrow and in a week", "오늘, 내일, 일주일 후"),
        t("Три пъти за една минута", "Three times in one minute", "1분 동안 세 번"),
        t("Един дълъг прочит", "One long reading", "한 번 길게 읽기"),
      ],
    ],
  };
}

export function tutorial(language: Language, created: number) {
  const t: Translate = (bg, en, ko) => ({ bg, en, ko })[language];
  const entries: Entry[] = [
    { kind: "lab", id: labId, created, name: t("Първи стъпки", "Getting started", "시작하기"), details: "" },
  ];
  const canvases = [octopus(t), memory(t)].map((data, index) => {
    const key = index ? "memory" : "octopus";
    const courseId = index ? "course-summit-memory" : tutorialId;
    const topicId = "topic-summit-" + key;
    const simulationId = "card-summit-" + key;
    const exerciseId = simulationId + "-practice";
    const noteId = simulationId + "-note";
    const lessonRef = courseId + ":intro";
    const questions = data.questions.map(([question, answer, b, c], i) => ({
      question,
      answer,
      format: "single" as const,
      options: [
        [b, answer, c],
        [c, b, answer],
        [answer, c, b],
      ][i],
    }));
    const [first, ...moreQuestions] = questions;
    const source = data.draw(t, data.canvas);
    const history: History = { turns: [], versions: [{ n: 1, time: created, label: data.canvas, source }] };
    entries.push(
      {
        kind: "course",
        createdAt: created,
        id: courseId,
        name: data.title,
        details: data.intro,
        symbol: "book",
        tone: index ? "violet" : "teal",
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
      { ...card(noteId, "note", data.note, data.prompt), createdAt: created, lessonRef },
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
