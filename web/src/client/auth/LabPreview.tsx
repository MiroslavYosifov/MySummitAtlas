"use client";

import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Ellipsis,
  Link2,
  Maximize2,
  Moon,
  Plus,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import type { Translate } from "./previews";

const month = 29.53;
const radius = 71;

function phaseName(day: number) {
  if (day < 1 || day > 28) return "Новолуние";
  if (day < 7) return "Растящ сърп";
  if (day === 7) return "Първа четвърт";
  if (day < 14) return "Растяща луна";
  if (day < 16) return "Пълнолуние";
  if (day < 22) return "Намаляваща луна";
  return day === 22 ? "Последна четвърт" : "Намаляващ сърп";
}

/** A small working lab: the day changes how much of the Moon is lit. */
export function LabPreview({ t }: { t: Translate }) {
  const [day, setDay] = useState(10);
  const angle = (2 * Math.PI * day) / month;
  const lit = Math.round(((1 - Math.cos(angle)) / 2) * 100);
  // The lit half ends in an ellipse that bulges into the dark half after the first quarter.
  const edge = (Math.abs(Math.cos(angle)) * radius).toFixed(1);
  const light = `M0 ${-radius}A${radius} ${radius} 0 0 1 0 ${radius}A${edge} ${radius} 0 0 ${Math.cos(angle) < 0 ? 1 : 0} 0 ${-radius}Z`;
  const waning = day > month / 2;
  return (
    <div className="pv-lab">
      <header>
        <img src="/favicon.svg" width="18" height="18" alt="" />
        <ChevronLeft size={15} aria-hidden="true" />
        <span>
          <b>{t("Лаб за Луната")}</b>
          <small>{t("Астрономия")}</small>
        </span>
        <span className="pv-lab-links">
          <Link2 size={13} aria-hidden="true" />
          {t("Свързани")} 3
        </span>
        <span className="pv-tag">
          <Plus size={13} aria-hidden="true" />
          {t("Нова визуализация")}
        </span>
      </header>
      <div className="pv-sky">
        <p className="pv-title">{t(phaseName(day))}</p>
        <p>{t("Осветени са {n}%").replace("{n}", String(lit))}</p>
        <svg viewBox="-74 -74 148 148" aria-hidden="true">
          <defs>
            <clipPath id="public-moon">
              <path d={light} transform={waning ? "scale(-1 1)" : undefined} />
            </clipPath>
          </defs>
          <circle r={radius} fill="#0a1929" stroke="#3d5170" />
          <g clipPath="url(#public-moon)">
            <circle r={radius} fill="#f2e8d0" />
            <g fill="#d6cfbd">
              <circle cx="-21" cy="-27" r="14" />
              <circle cx="8" cy="-46" r="6.5" />
              <circle cx="20" cy="-14" r="10" />
              <circle cx="-8" cy="22" r="17.5" />
              <circle cx="31" cy="25" r="7.5" />
            </g>
          </g>
        </svg>
        <label>
          {t("Ден {n} от 29").replace("{n}", String(day))}
          <input
            type="range"
            min={0}
            max={29}
            value={day}
            style={{ "--at": (day / 29) * 100 + "%" } as React.CSSProperties}
            aria-valuetext={t("Ден {n} от 29").replace("{n}", String(day)) + ", " + t(phaseName(day))}
            onChange={(event) => setDay(Number(event.target.value))}
          />
        </label>
      </div>
      <div className="pv-dock" aria-hidden="true">
        <span className="pv-dock-bar">
          <i>
            <Moon size={12} />
          </i>
          <b>{t("Фазите")}</b>
          <ChevronUp size={13} />
          <ChevronLeft size={14} />
          <span className="pv-long">
            {t("Версия {n} от {total}").replace("{n}", "3").replace("{total}", "3")}
          </span>
          <span className="pv-short">3/3</span>
          <ChevronRight size={14} opacity={0.35} />
          <RotateCcw size={13} className="pv-long" />
          <Maximize2 size={13} className="pv-long" />
          <Ellipsis size={14} className="pv-long" />
        </span>
        <span className="pv-ai">
          <Sparkles size={14} />
          <span className="pv-long">{t("Промени с AI")}</span>
        </span>
      </div>
    </div>
  );
}
