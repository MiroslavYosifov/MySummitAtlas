import type { Language } from "@/shared/languages";
import { card } from "@/shared/workspace/catalog";
import type { Entry } from "@/shared/workspace/model";
import type { History } from "@/shared/labs/types";

export const tutorialId = "course-summit-tutorial";
const labId = "lab-summit-tutorial";
const topicId = "topic-summit-bits";
const lessonRef = tutorialId + ":bits";
const simulationId = "card-summit-switches";

export function tutorial(language: Language, created: number) {
  const t = (bg: string, en: string, ko: string) => ({ bg, en, ko })[language];
  const title = t(
    "Първи стъпки в MySummitAtlas",
    "Getting started with MySummitAtlas",
    "MySummitAtlas 시작하기",
  );
  const lesson = t("Три бита, осем числа", "Three bits, eight numbers", "비트 세 개로 만드는 여덟 숫자");
  const switches = t("Двоични превключватели", "Binary switches", "이진 스위치");
  const intro = t(
    "Отвори лаба, за да разбереш как три превключвателя могат да покажат числото 5.",
    "Open the lab to see how three switches can display the number 5.",
    "랩을 열고 스위치 세 개로 숫자 5를 표시하는 방법을 알아보세요.",
  );
  const steps = t(
    "1. В **Теория** виж как се чете двоично число.\n2. В **AI визуализация** опитай да получиш 5, после 6.\n3. В **Упражнение** провери знанията си с три въпроса.\n4. Върни се тук, допълни примерната бележка и отбележи темата като завършена.",
    "1. Read **Theory** to learn how to read binary numbers.\n2. Open **AI visualization** and make 5, then 6.\n3. Try the three questions in **Exercise**.\n4. Return here, edit the sample note and mark this topic complete.",
    "1. **이론**에서 이진수를 읽는 법을 확인하세요.\n2. **AI 시각화**에서 5와 6을 차례로 만들어 보세요.\n3. **연습 문제**에서 세 문제를 풀어 보세요.\n4. 여기로 돌아와 예시 노트를 수정하고 주제를 완료로 표시하세요.",
  );
  const theory =
    t(
      "## Как се чете двоично число?\n\nЕдин бит има две състояния. **0** означава изключено, **1** означава включено. Отдясно наляво стойността на всяка следваща позиция се удвоява.\n\n## Пример с 101\n\nСъбери само стойностите на включените позиции.",
      "## How do you read a binary number?\n\nA bit has two states. **0** means off and **1** means on. Moving from right to left, each position is worth twice as much as the previous one.\n\n## Reading 101\n\nAdd only the values of the positions that are on.",
      "## 이진수는 어떻게 읽을까요?\n\n비트에는 두 가지 상태가 있습니다. **0**은 꺼짐, **1**은 켜짐입니다. 오른쪽에서 왼쪽으로 한 자리씩 이동할 때마다 자릿값이 두 배가 됩니다.\n\n## 101 읽기\n\n켜진 자리의 값만 더하세요.",
    ) +
    "\n\n| 4 | 2 | 1 |\n| --- | --- | --- |\n| 1 | 0 | 1 |\n\n**101₂ = 4 + 0 + 1 = 5**\n\n" +
    t(
      "Трите бита дават 2 × 2 × 2 = **8 комбинации** от 000 до 111. Във визуализацията започни от 101, изключи 1 и включи 2. Как се променя сборът?",
      "Three bits give 2 × 2 × 2 = **8 combinations** from 000 to 111. In the visualization, start at 101, turn off 1 and turn on 2. How does the sum change?",
      "비트 세 개로 000부터 111까지 2 × 2 × 2 = **8가지 조합**을 만들 수 있습니다. 시각화에서 101을 만든 후 1을 끄고 2를 켜면 합이 어떻게 바뀔까요?",
    );
  const entries: Entry[] = [
    {
      kind: "course",
      createdAt: created,
      id: tutorialId,
      name: title,
      details: intro,
      symbol: "book",
      tone: "violet",
      url: "",
      pin: false,
      lessons: [{ id: "bits", name: lesson, description: intro + "\n\n" + steps, done: false }],
    },
    { kind: "lab", id: labId, name: title, details: "", created },
    {
      kind: "topic",
      id: topicId,
      labId,
      lessonRef,
      created,
      theory,
      name: t("Лаб за двоични числа", "Binary numbers lab", "이진수 랩"),
      details: t(
        "Прочети теорията, изпробвай превключвателите и реши задачите.",
        "Read the theory, try the switches and answer the questions.",
        "이론을 읽고 스위치를 조작한 다음 문제를 풀어 보세요.",
      ),
    },
    {
      createdAt: created,
      ...card(
        "card-summit-note",
        "note",
        t("Моите наблюдения", "My observations", "관찰 노트"),
        t(
          "## Как получих 5?\n\nВключих **4** и **1**. Получих `101`.\n\n## Опитай сам\n\nРедактирай тази бележка. Кои превключватели включи за **6**? Как изглежда числото в двоичен запис?",
          "## How did I make 5?\n\nI turned on **4** and **1** to get `101`.\n\n## Your turn\n\nEdit this note. Which switches did you turn on for **6**? What does it look like in binary?",
          "## 5를 어떻게 만들었나요?\n\n**4**와 **1**을 켜서 `101`을 만들었습니다.\n\n## 직접 해 보기\n\n이 노트를 수정해 보세요. **6**을 만들기 위해 어떤 스위치를 켰나요? 이진수로 어떻게 쓸까요?",
        ),
      ),
      lessonRef,
    },
    {
      createdAt: created,
      ...card(
        simulationId,
        "simulator",
        switches,
        t(
          "Включи и изключи битовете, за да получиш 5 и 6.",
          "Toggle the bits to make 5 and 6.",
          "비트를 켜고 끄며 5와 6을 만들어 보세요.",
        ),
      ),
      topicId,
    },
    {
      createdAt: created,
      ...card(
        "card-summit-practice",
        "exercise",
        t("Провери какво научи", "Check your understanding", "이해도 확인"),
        t(
          "Кой двоичен запис показва 5?",
          "Which binary number represents 5?",
          "5를 나타내는 이진수는 무엇인가요?",
        ),
        "101",
      ),
      topicId,
      exerciseMode: "practice",
      firstQuestion: { format: "single", options: ["011", "101", "110"], explanation: "101₂ = 4 + 1 = 5" },
      moreQuestions: [
        {
          format: "number",
          question: t(
            "Колко е 110₂ в десетичен запис?",
            "What is 110₂ in decimal?",
            "110₂를 십진수로 바꾸면 얼마인가요?",
          ),
          answer: "6",
          explanation: "110₂ = 4 + 2 = 6",
        },
        {
          format: "boolean",
          question: t(
            "С три бита можеш да получиш числото 8.",
            "Three bits can represent the number 8.",
            "비트 세 개로 숫자 8을 나타낼 수 있습니다.",
          ),
          answer: "false",
          explanation: t(
            "Най-голямото число е 111₂ = 7. Нулата също заема една комбинация.",
            "The maximum is 111₂ = 7. Zero uses one of the eight combinations.",
            "최댓값은 111₂ = 7입니다. 0도 여덟 가지 조합 중 하나입니다.",
          ),
        },
      ],
    },
  ];
  const source = `<main lang="${language}">
<style>
*{box-sizing:border-box}body{margin:0;background:#142940;color:white;font:16px system-ui;display:grid;place-items:center;min-height:100dvh}
main{width:min(94vw,420px);text-align:center;padding:22px 0}
h1{font-size:clamp(20px,4vw,27px);margin:0}p{line-height:1.55;color:#ccd8e5;margin:6px 0 22px}
section{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;max-width:365px;margin:auto}
button{border:2px solid #425973;border-radius:20px;background:#0d1e30;padding:20px 6px;color:white;font:600 16px system-ui;cursor:pointer}
button:focus-visible{outline:3px solid #70dfcf;outline-offset:3px}
button[aria-pressed=true]{color:#102239;background:#ff9855;border-color:#ff9855}
strong{font:700 clamp(32px,8vw,52px) system-ui;display:block}
output{display:block;font:600 clamp(18px,4vw,28px) system-ui;margin:22px 0 8px}
#status{color:#70dfcf;margin:0}#reset{padding:6px 12px;font-size:13px;border:0;background:none;color:#ccd8e5}
</style>
<h1>${switches}</h1>
<p>${t("Натисни бутоните, за да получиш 5, после 6.", "Tap the switches to make 5, then 6.", "스위치를 눌러 5와 6을 차례로 만들어 보세요.")}</p>
<section>${[4, 2, 1].map((n) => '<button value="' + n + '" aria-pressed="false">' + n + "<strong>0</strong></button>").join("")}</section>
<output></output>
<p id="status" role="status"></p>
<button id="reset">${t("Отначало", "Reset", "초기화")}</button>
<script>
const bits = Array.from(document.querySelectorAll("section button"));
const statusLine = document.getElementById("status");
function render(value) {
  bits.forEach(button => {
    const on = (value & Number(button.value)) !== 0;
    button.setAttribute("aria-pressed", String(on));
    button.querySelector("strong").textContent = on ? "1" : "0";
    button.onclick = () => render(value ^ Number(button.value));
  });
  const sum = bits.map(b => value & Number(b.value)).join(" + ");
  document.querySelector("output").textContent = sum + " = " + value;
  statusLine.textContent = value === 5 || value === 6 ? "✓ " + value.toString(2) + "₂ = " + value : "";
}
document.getElementById("reset").onclick = () => render(0);
render(0);
</script>
</main>`;
  const history: History = { versions: [{ n: 1, time: created, label: switches, source }], turns: [] };
  return { entries, canvas: { card: simulationId, title: switches, history } };
}
