"use client";

import { defaultLibrarySize, librarySizes, type LibrarySize } from "@/shared/workspace/model";
import { t } from "../i18n";

export const sizeNames = { large: "Големи", medium: "Средни", small: "Малки" };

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
          {t(sizeNames[size])}
        </option>
      ))}
    </select>
  );
}
