"use client";

import { Plus } from "lucide-react";

export function Head({ name, button, action }: { name: string; button?: string; action?: () => void }) {
  return (
    <div className="s-head">
      <h1>{name}</h1>
      {action && (
        <button className="s-btn accent" data-tutorial-id="page-add" onClick={action}>
          <Plus size={17} />
          {button}
        </button>
      )}
    </div>
  );
}
