"use client";

import type { ReactNode } from "react";
import { Check, ChevronDown, type LucideIcon } from "lucide-react";
import { type Tone, tones } from "@/shared/workspace/model";
import { t as uiText } from "../i18n";

export function FormSection({
  icon: Icon,
  title,
  summary,
  children,
}: {
  icon: LucideIcon;
  title: string;
  summary?: string;
  children: ReactNode;
}) {
  return (
    <details className="entry-section">
      <summary>
        <Icon size={17} aria-hidden="true" />
        <span>{title}</span>
        {summary && <small>{summary}</small>}
        <ChevronDown size={16} aria-hidden="true" />
      </summary>
      <div className="entry-section-fields">{children}</div>
    </details>
  );
}

export function Label({ title, children }: { title: string; children: ReactNode }) {
  return (
    <label className="s-field">
      <span>{title}</span>
      {children}
    </label>
  );
}

export function CheckField({
  title,
  value,
  toggle,
}: {
  title: string;
  value: boolean;
  toggle: () => void;
}) {
  return (
    <label className="s-check-label">
      <input type="checkbox" checked={value} onChange={toggle} />
      {title}
    </label>
  );
}

const descriptions = ["Лилаво", "Зелено", "Оранжево", "Синьо", "Розово", "Сиво"];

export function Shade({ value, choose }: { value: Tone; choose: (v: Tone) => void }) {
  return (
    <div className="s-colors">
      {tones.map((tone, i) => (
        <button
          type="button"
          className={tone}
          key={tone}
          aria-label={uiText(descriptions[i])}
          title={uiText(descriptions[i])}
          aria-pressed={tone === value}
          onClick={() => choose(tone)}
        >
          {tone === value && <Check size={16} />}
        </button>
      ))}
    </div>
  );
}
