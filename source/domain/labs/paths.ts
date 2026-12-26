import type { Card } from "../workspace/catalog";

export function studioPath(card?: Card, canvas?: string) {
  return card ? "studio-" + card.id + (canvas ? "~" + canvas : "") : "studio";
}
