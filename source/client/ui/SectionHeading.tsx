"use client";

import type { ReactNode } from "react";

export function SectionHeading({
  title,
  label,
  action,
  children,
}: {
  title: string;
  children?: ReactNode;
  label?: string;
  action?: () => void;
}) {
  return (
    <div className="s-section-title">
      <h2>{title}</h2>
      {children}
      {action && (
        <button className="s-link" onClick={action}>
          {label}
        </button>
      )}
    </div>
  );
}
