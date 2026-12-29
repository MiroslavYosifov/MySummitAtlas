import {
  difficulties,
  repeats,
  resourceKinds,
  reviewStates,
  type Card,
  type Extra,
} from "@/shared/workspace/catalog";
import { normalizeLink } from "@/shared/workspace/model";
import { t } from "../i18n";
import { noteText } from "./noteText";

export const quickTypes = ["note", "book", "sheet", "resource", "exercise"] as const;
export type QuickType = (typeof quickTypes)[number];
export type QuickCard = Card & { type: QuickType };
export type QuickCards = Record<QuickType, QuickCard>;

export function isQuickCard(entry: Extra): entry is QuickCard {
  return entry.kind === "card" && (quickTypes as readonly string[]).includes(entry.type);
}

/** Tags, the lesson, the pin and the title follow the user to the next type. Typed text stays in its own tab. */
export function carry(from: QuickCard, to: QuickCard): QuickCard {
  const title = noteText(from.name, from.type === "note" ? from.details : "").name;
  const shared = { ...to, tags: from.tags, lessonRef: from.lessonRef, pin: from.pin, folder: from.folder };
  if (to.type === "note") return to.name || to.details.trim() ? shared : { ...shared, details: title };
  return { ...shared, name: to.name.trim() ? to.name : title };
}

/** Whether a tab that is not being saved holds more than the title carried over from another tab. */
export function hasOwnText(entry: Card, savedName: string) {
  if (entry.type === "note") return !!entry.details.trim() && entry.details.trim() !== savedName;
  return !!(entry.details.trim() || entry.extra.trim() || entry.url.trim() || entry.moreQuestions?.length);
}

function isbn(text: string) {
  const code = text.replace(/^isbn(-1[03])?:?/i, "").replace(/[\s-]/g, "").toUpperCase();
  const digits = [...code].map((x) => (x === "X" ? 10 : Number(x)));
  if (/^97[89]\d{10}$/.test(code))
    return digits.reduce((sum, n, i) => sum + n * (i % 2 ? 3 : 1), 0) % 10 ? "" : code;
  if (/^\d{9}[\dX]$/.test(code)) return digits.reduce((sum, n, i) => sum + n * (10 - i), 0) % 11 ? "" : code;
  return "";
}

/** The address to store. Books also take an ISBN, which opens their Open Library page. */
export function recordLink(card: Pick<Card, "type" | "url">) {
  const text = card.url.trim();
  if (card.type === "book") {
    const code = isbn(text);
    if (code) return "https://openlibrary.org/isbn/" + code;
    // Without this check a mistyped ISBN would be read as a host name.
    if (/^[\d\sXx-]+$/.test(text)) return null;
  }
  return normalizeLink(text);
}

export function linkName(address: string) {
  const { hostname, pathname } = new URL(address);
  let path = pathname;
  try {
    path = decodeURI(pathname);
  } catch {
    /* Keep the encoded form. */
  }
  return (hostname.replace(/^www\./, "") + path.replace(/\/$/, "")).slice(0, 120);
}

/** Commands are kept plain, so each line stays searchable and can be copied on its own. */
export function codeBlock(language: string, text: string) {
  return !language || !text.trim() || text.includes("```") ? text : "```" + language + "\n" + text.trimEnd() + "\n```";
}
export const plainCode = (text: string) => text.replace(/^```.*$/gm, "").trim();

const days = { daily: 1, weekly: 7, monthly: 30 };
export function repeatDue(card: Card, now = Date.now()) {
  return !!card.repeat && card.status === 2 && now - (card.updatedAt ?? now) >= days[card.repeat] * 86400000;
}

export function recordFacts(card: Card) {
  return [
    card.type === "book" && card.page && t("Стр. {n}").replace("{n}", String(card.page)),
    card.type === "resource" && card.resourceKind && t(resourceKinds[card.resourceKind]),
    card.type === "resource" && card.review && t(reviewStates[card.review]),
    card.type === "exercise" && card.difficulty && t(difficulties[card.difficulty]),
    card.type === "exercise" && card.repeat && t(repeats[card.repeat]),
  ].filter((x): x is string => !!x);
}
