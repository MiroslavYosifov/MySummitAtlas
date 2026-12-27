"use client";

import { Plus, X } from "lucide-react";
import { useId, useRef } from "react";
import { t } from "../i18n";
import { tagKey, tagName, withTags } from "./tags";

type Props = {
  compact?: boolean;
  tags: string[];
  options: string[];
  pending: string;
  type: (text: string) => void;
  change: (tags: string[]) => void;
};

export function TagEditor({ compact, tags, options, pending, type, change }: Props) {
  const id = useId();
  const field = useRef<HTMLInputElement>(null);
  const selected = new Set(tags.map(tagKey));
  const suggested = options
    .filter((tag) => !selected.has(tagKey(tag)) && tagKey(tag).includes(tagKey(pending)))
    .slice(0, 6);
  const candidate = withTags(tags, pending);
  const invalid = candidate.length > 16 || candidate.some((name) => name.length > 40);
  function add(text: string) {
    const next = withTags(tags, text);
    if (next.length > 16 || next.some((tag) => tag.length > 40)) {
      type(text);
      return;
    }
    change(next);
    type("");
    field.current?.focus();
  }
  return (
    <div className="tag-editor">
      <label htmlFor={id}>{t("Етикети")}</label>
      <div className="tag-input">
        {tags.map((tag) => (
          <button
            key={tag}
            type="button"
            className="tag-chip"
            aria-label={t("Премахни етикет") + " " + tag}
            onClick={() => change(tags.filter((s) => s !== tag))}
          >
            #{tagName(tag)} <X size={14} />
          </button>
        ))}
        <input
          id={id}
          ref={field}
          autoComplete="off"
          placeholder={compact ? "# " + t("Добави таг") : t("Нов етикет…")}
          value={pending}
          aria-invalid={invalid}
          onChange={(e) => {
            const text = e.target.value;
            if (text.includes(",")) add(text);
            else type(text);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing || e.ctrlKey || e.metaKey) return;
            if (e.key === "Enter") {
              e.preventDefault();
              add(pending);
            } else if (e.key === "Backspace" && !pending && tags.length) change(tags.slice(0, -1));
          }}
        />
        <button
          type="button"
          className="s-ib"
          aria-label={t("Добави етикет")}
          disabled={invalid || !tagName(pending)}
          onClick={() => add(pending)}
        >
          <Plus size={18} />
        </button>
      </div>
      {invalid && <small role="alert">{t("До 16 етикета с до 40 символа всеки.")}</small>}
      {tags.length < 16 && suggested.length > 0 && (
        <div className="tag-options">
          {suggested.map((tag) => (
            <button type="button" className="tag-chip" key={tag} onClick={() => add(tag)}>
              #{tag}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
