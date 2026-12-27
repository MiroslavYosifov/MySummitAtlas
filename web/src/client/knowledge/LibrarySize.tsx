"use client";

import { Check, Grid2X2, LayoutGrid, Rows3 } from "lucide-react";
import { defaultLibrarySize, librarySizes, type LibrarySize } from "@/shared/workspace/model";
import { t } from "../i18n";
import { Menu } from "../ui/Menu";
import type { Context } from "../workspace/context";

const labels = { large: "Големи", medium: "Средни", small: "Малки" };
const icons = { large: Grid2X2, medium: LayoutGrid, small: Rows3 };

export function LibrarySizeSelect({
  value = defaultLibrarySize,
  change,
}: {
  value?: LibrarySize;
  change: (size: LibrarySize) => void;
}) {
  return (
    <select value={value} onChange={(event) => change(event.target.value as LibrarySize)}>
      {librarySizes.map((size) => (
        <option key={size} value={size}>
          {t(labels[size])}
        </option>
      ))}
    </select>
  );
}

export function LibrarySizeMenu({ ctx }: { ctx: Context }) {
  const current = ctx.prefs.librarySize ?? defaultLibrarySize;
  const Icon = icons[current];
  return (
    <Menu
      label={t("Размер на картите") + " · " + t(labels[current])}
      className="s-btn library-size"
      button={<Icon size={18} aria-hidden="true" />}
    >
      {(close) =>
        librarySizes.map((size) => {
          const Choice = icons[size];
          return (
            <button
              type="button"
              key={size}
              aria-pressed={current === size}
              disabled={ctx.api.saving}
              onClick={() => {
                close();
                if (size !== current) void ctx.api.store({ ...ctx.prefs, librarySize: size }, "");
              }}
            >
              <Choice />
              {t(labels[size])}
              {current === size && <Check size={16} />}
            </button>
          );
        })
      }
    </Menu>
  );
}
