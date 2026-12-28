"use client";

import type { ReactNode } from "react";
import { Plus, type LucideIcon } from "lucide-react";

/** A ruled Home card: a title strip, then one row per record on the lined sheet. */
export function HomeCard({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <>
      <h2 className="home-card-title">
        <Icon size={20} aria-hidden="true" />
        {title}
      </h2>
      {children}
      <div className="home-card-lines" aria-hidden="true" />
    </>
  );
}

export function HomeAdd({ click, children }: { click: () => void; children: ReactNode }) {
  return (
    <button type="button" className="home-card-add" onClick={click}>
      <Plus size={18} aria-hidden="true" />
      {children}
    </button>
  );
}
