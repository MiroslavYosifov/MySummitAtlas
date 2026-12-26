"use client";

import type { ReactNode } from "react";
import { Plus } from "lucide-react";

export function Empty({
  children,
  action,
  label,
}: {
  children: ReactNode;
  action?: () => void;
  label?: string;
}) {
  return (
    <div className="s-blank">
      <p>{children}</p>
      {action && (
        <button className="s-btn" onClick={action}>
          <Plus size={16} />
          {label}
        </button>
      )}
    </div>
  );
}
