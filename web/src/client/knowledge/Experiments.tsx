"use client";
import { t as uiText, uiLocale } from "../i18n";


import { useState } from "react";
import { type Card, gateNames, output } from "@/shared/workspace/catalog";
function Gates() {
  const [g, pick] = useState<(typeof gateNames)[number]>("XOR"),
    [a, setA] = useState(1),
    [b, setB] = useState(0);
  const one = g === "NOT",
    result = output(g, a, b);
  return (
    <div className="x-lab">
      <div className="x-tabs">
        {gateNames.map((k) => (
          <button key={k} aria-pressed={g === k} onClick={() => pick(k)}>
            {k}
          </button>
        ))}
      </div>
      <div className="x-circuit">
        <div className="x-gates">
          <div>
            <button aria-pressed={!!a} onClick={() => setA(1 - a)}>
              A · {a}
            </button>
            {!one && (
              <button aria-pressed={!!b} onClick={() => setB(1 - b)}>
                B · {b}
              </button>
            )}
          </div>
          <i />
          <b>{g}</b>
          <i />
          <output aria-label={uiText("Изход")} data-on={!!result}>
            {result}
          </output>
        </div>
        <div className="x-truth">
          <b>
            A{!one && <span>B</span>}
            <span>{uiText("Изход")}</span>
          </b>
          {(one
            ? [
                [0, 0],
                [1, 0],
              ]
            : [
                [0, 0],
                [0, 1],
                [1, 0],
                [1, 1],
              ]
          ).map(([x, y]) => (
            <button
              key={x + ":" + y}
              aria-pressed={a === x && (one || b === y)}
              onClick={() => {
                setA(x);
                setB(y);
              }}
            >
              <span>{x}</span>
              {!one && <span>{y}</span>}
              <strong>{output(g, x, y)}</strong>
            </button>
          ))}
        </div>
      </div>
      <p className="x-muted">
        {
          {
            AND: uiText("Двата входа трябва да са 1."),
            OR: uiText("Поне един вход трябва да е 1."),
            XOR: uiText("Изходът е 1 при различни входове."),
            XNOR: uiText("Изходът е 1 при еднакви входове."),
            NOT: uiText("Изходът е обратният бит на A."),
            NOR: uiText("Изходът е 1 само при два нулеви входа."),
            NAND: uiText("Изходът е 0 само при два входа със стойност 1."),
          }[g]
        }
      </p>
    </div>
  );
}
function Bits() {
  const [base, set] = useState(2),
    [count, size] = useState(8),
    [value, change] = useState(5);
  const max = base ** count,
    n = value % max,
    digits = n.toString(base).padStart(count, "0").split("");
  return (
    <div className="x-lab">
      <div className="x-tabs">
        {[2, 3].map((b) => (
          <button
            aria-pressed={base === b}
            key={b}
            onClick={() => {
              set(b);
              change(n % b ** count);
            }}
          >
            {b === 2 ? uiText("Двоична") : uiText("Троична")}
          </button>
        ))}
      </div>
      <label>
        {uiText("Позиции ·")}{" "}{count}
        <input
          aria-label={uiText("Брой позиции")}
          type="range"
          min={1}
          max={16}
          value={count}
          onChange={(e) => {
            size(+e.target.value);
            change(n % base ** +e.target.value);
          }}
        />
      </label>
      <div className="x-digits">
        {digits.map((s, i) => (
          <button
            key={i}
            aria-label={uiText("Позиция ") + (count - i) + " · " + s}
            aria-pressed={s !== "0"}
            onClick={() => change(n + (((+s + 1) % base) - Number(s)) * base ** (count - 1 - i))}
          >
            {s}
          </button>
        ))}
      </div>
      <div className="x-line">
        <h2>
          {base}
          <sup>{count}</sup> = {max.toLocaleString(uiLocale())}{" "}{uiText("състояния")}
        </h2>
        <button className="s-link" onClick={() => change(0)}>
          {uiText("Нулирай")}
        </button>
      </div>
      <p>
        {uiText("Десетична стойност ·")}{" "}<b>{n.toLocaleString(uiLocale())}</b>{" "}{uiText("от 0 до")}{" "}
        {(max - 1).toLocaleString(uiLocale())}
      </p>
    </div>
  );
}
export function Experiment({ c }: { c: Card }) {
  if (c.id === "card-gates") return <Gates />;
  if (c.id === "card-bits") return <Bits />;
  return null;
}
