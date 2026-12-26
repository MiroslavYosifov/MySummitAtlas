import type { Card, Question } from "@/shared/workspace/catalog";

// The first pair stays in the original fields for old exercises, links and exports.
export function questions(c: Card): Question[] {
  return [{ question: c.details, answer: c.extra }, ...(c.moreQuestions || [])];
}

export function questionFields(rows: Question[]) {
  const [first = { question: "", answer: "" }, ...moreQuestions] = rows;
  return { details: first.question, extra: first.answer, moreQuestions };
}

export function savedQuestions(card: Card) {
  const rows = questions(card);
  return rows.length === 1 && !card.details.trim() && !card.extra.trim() ? [] : rows;
}

export function correctAnswer(expected: string, input: string) {
  const normalize = (text: string) =>
    text.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase("bg");
  return !!expected.trim() && normalize(expected) === normalize(input);
}
