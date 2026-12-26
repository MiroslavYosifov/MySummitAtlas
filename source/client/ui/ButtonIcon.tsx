"use client";

import type { ReactNode } from "react";

export function ButtonIcon({
  label,
  children,
  click,
  extra = "",
  disabled = false,
}: {
  label: string;
  children: ReactNode;
  click: () => void;
  extra?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className={"s-ib " + extra}
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={click}
    >
      {children}
    </button>
  );
}
