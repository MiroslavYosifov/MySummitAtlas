"use client";

import type { ReactNode } from "react";
import { Plus } from "lucide-react";

export function Title({
  children,
  button,
  action,
  extra,
}: {
  children: ReactNode;
  button?: string;
  action?: () => void;
  extra?: ReactNode;
}) {
  return (
    <div className="s-head x-head">
      <h1>{children}</h1>
      {extra}
      {action && (
        <button className="s-btn accent" onClick={action}>
          <Plus size={16} />
          {button}
        </button>
      )}
    </div>
  );
}
