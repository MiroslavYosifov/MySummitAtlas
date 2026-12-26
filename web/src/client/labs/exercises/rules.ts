import type { Card, Question, QuestionType } from "@/shared/workspace/catalog";
import { correctAnswer, savedQuestions } from "../../learning/questionRules";
import { t } from "../../i18n";
import {
  CircleDot,
  ListChecks,
  CheckCheck,
  AlignLeft,
  TextCursorInput,
  Hash,
  CodeXml,
  Shuffle,
  ListOrdered,
  Copy,
} from "lucide-react";

export const formats = {
  single: ["Един верен отговор", "Избери една възможност", CircleDot],
  multiple: ["Няколко верни отговора", "Избери всички верни", ListChecks],
  boolean: ["Вярно или грешно", "Прецени твърдението", CheckCheck],
  open: ["Свободен отговор", "Отговори със свои думи", AlignLeft],
  gaps: ["Попълни липсващото", "Липсващи думи в текст", TextCursorInput],
  number: ["Число", "С допустима грешка и мерна единица", Hash],
  code: ["Код", "Напиши или поправи код", CodeXml],
  pairs: ["Свържи двойките", "Понятия и значения", Shuffle],
  order: ["Подреди", "Стъпки на процес", ListOrdered],
  flash: ["Флашкарта", "Лице и гръб", Copy],
} as const;
export const modes = {
  practice: ["Практика", "Проверка след всеки отговор"],
  test: ["Тест", "Резултати накрая"],
  cards: ["Флашкарти", "Преговор на сгрешените карти"],
} as const;
export const formatName = (q: Question) => t(formats[q.format || "open"][0]);
export const lines = (s: string) =>
  s
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);
export const pairs = (s: string) => lines(s).map((x) => x.split("|").map((p) => p.trim()));
export const choice = (format?: QuestionType) => format === "single" || format === "multiple";
export const solution = (q: Question) =>
  q.format === "boolean"
    ? t(q.answer === "true" ? "Вярно" : "Грешно")
    : q.answer + (q.format === "number" && q.unit ? " " + q.unit : "");
export function blank(format: QuestionType): Question {
  return {
    format,
    question: "",
    answer: format === "boolean" ? "true" : "",
    ...(choice(format) ? { options: ["", "", ""] } : {}),
  };
}
export function shuffled<T>(items: T[]) {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function validate(q: Question) {
  if (!q.question.trim()) return t("Попълни условието.");
  if (q.format === "boolean" && !["true", "false"].includes(q.answer))
    return t("Маркирай верния отговор.");
  if (choice(q.format)) {
    const opts = q.options?.map((x) => x.trim()) || [];
    if (opts.length < 2 || opts.some((x) => !x) || new Set(opts).size !== opts.length)
      return t("Добави поне два различни варианта без празни полета.");
    const keys = lines(q.answer);
    if (
      !keys.length ||
      keys.some((x) => !opts.includes(x)) ||
      (q.format === "single" && keys.length !== 1)
    )
      return t("Маркирай верния отговор.");
  }
  if (
    q.format === "number" &&
    (!q.answer.trim() || !Number.isFinite(Number(q.answer.replace(",", "."))))
  )
    return t("Въведи число.");
  if (
    q.format === "pairs" &&
    (pairs(q.answer).length < 2 || pairs(q.answer).some((p) => p.length !== 2 || !p[0] || !p[1]))
  )
    return t("Въведи поне две двойки, по една на ред, разделени с |.");
  if (q.format === "order" && lines(q.answer).length < 2) return t("Въведи поне две стъпки.");
  if ((q.format === "gaps" || q.format === "flash") && !q.answer.trim()) return t("Въведи отговор.");
  return "";
}
export function isCorrect(q: Question, value: string) {
  if (q.format === "number") {
    const n = Number(value.trim().replace(",", "."));
    const expected = Number(q.answer.replace(",", "."));
    return (
      !!value.trim() &&
      Number.isFinite(n) &&
      Math.abs(n - expected) <= (q.tolerance || 0) + Number.EPSILON * Math.max(1, Math.abs(expected))
    );
  }
  if (q.format === "code") return q.answer.trim() === value.trim();
  if (choice(q.format))
    return JSON.stringify(lines(q.answer).sort()) === JSON.stringify(lines(value).sort());
  if (q.format === "pairs")
    return JSON.stringify(pairs(q.answer).map((p) => p[1])) === JSON.stringify(lines(value));
  if (q.format === "order") return JSON.stringify(lines(q.answer)) === JSON.stringify(lines(value));
  return correctAnswer(q.answer, value);
}
export function mistakes(cards: Card[]) {
  return cards
    .filter((c) => c.exerciseMode !== "test" || !c.results?.includes(null))
    .flatMap((c) => savedQuestions(c).filter((_, i) => c.results?.[i] === "wrong"));
}
export function pasted(text: string): Question[] {
  return lines(text).flatMap((line) => {
    const cut = line.indexOf("|");
    if (cut < 1 || !line.slice(0, cut).trim()) return [];
    return [{ question: line.slice(0, cut).trim(), answer: line.slice(cut + 1).trim() }];
  });
}
