import { Check } from "lucide-react";
import { bookCovers, type BookCover, type Card } from "@/shared/workspace/catalog";
import { t } from "../i18n";

const palette = {
  wine: ["Вино", "#8A1B4C"],
  rose: ["Роза", "#B93268"],
  brick: ["Керемида", "#A8431A"],
  mustard: ["Горчица", "#F0B93A"],
  forest: ["Гора", "#2C673A"],
  petrol: ["Петрол", "#0F6660"],
  sky: ["Небе", "#A9CDF0"],
  night: ["Нощ", "#1F3A68"],
  plum: ["Слива", "#5B2C83"],
  graphite: ["Графит", "#2E3440"],
} satisfies Record<BookCover, [string, string]>;

function colors(cover: BookCover) {
  return {
    backgroundColor: palette[cover][1],
    color: cover === "mustard" || cover === "sky" ? "#14293e" : "#fff",
  };
}

function selected(book: Card) {
  return book.cover && Object.hasOwn(palette, book.cover)
    ? book.cover
    : book.id === "card-systems"
      ? "petrol"
      : "night";
}

export function coverColors(book: Card) {
  return colors(selected(book));
}

export function CoverPicker({ book, change }: { book: Card; change: (value: BookCover) => void }) {
  const current = selected(book);
  return (
    <div className="cover-picker" role="group" aria-label={t("Цвят на корицата")}>
      <span>
        {t("Цвят на корицата")}
        <b> · {t(palette[current][0])}</b>
      </span>
      <div>
        {bookCovers.map((key) => (
          <button
            key={key}
            type="button"
            style={colors(key)}
            aria-pressed={key === current}
            title={t(palette[key][0])}
            aria-label={t(palette[key][0])}
            onClick={() => change(key)}
          >
            {current === key && <Check size={18} aria-hidden="true" />}
          </button>
        ))}
      </div>
    </div>
  );
}
