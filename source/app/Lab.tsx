"use client";
import { useState, useEffect } from "react";
import { Save, Plus, RotateCcw, Database, Timer, Scale } from "lucide-react";
import { initialLab, estimate, bytesLabel, emptyTask, type Lab } from "./model";
import type { WorkProps } from "./Board";
const specs = [
  ["entities", "Entities", 1, 1000000],
  ["minutes", "Run length (min)", 1, 1440],
  ["hz", "Tick rate (Hz)", 1, 240],
  ["bits", "Bits per coordinate", 8, 32],
  ["interval", "Checkpoint gap (s)", 1, 300],
  ["extra", "Extra bytes / entity", 0, 4096],
  ["events", "Events / second", 0, 100000],
  ["bytes", "Bytes / event", 1, 100000],
  ["bitrate", "Video rate (Mbps)", 0, 100],
] as const;
const format = (v: number) => v.toLocaleString("en-US");
export function LabView({ plan, update, editTask }: WorkProps) {
  const [values, set] = useState<Lab>(plan.lab);
  const [tick, setTick] = useState(Math.floor(Math.min(plan.lab.minutes * 60 - 1, 12.5) * plan.lab.hz));
  const [resetKey, resetFields] = useState(0);
  const [invalid, bad] = useState<string[]>([]);
  useEffect(() => {
    set(plan.lab);
    bad([]);
  }, [plan.lab]);
  const dirty = JSON.stringify(values) !== JSON.stringify(plan.lab);
  const d = estimate(values);
  const target = Math.min(tick, d.frames - 1),
    gap = values.hz * values.interval;
  const from = target - (target % gap);
  const max = Math.max(d.position, d.hybrid);
  function addTask() {
    const t = emptyTask(
      plan.nextTask,
      "To do",
      plan.milestones.find((m) => m.title === "Recording & replay")?.id || 0,
    );
    t.title = "Benchmark " + format(values.entities) + " entities at " + values.hz + " Hz";
    t.summary =
      "Compare " +
      bytesLabel(d.position) +
      " of packed positions with " +
      bytesLabel(d.hybrid) +
      " of checkpoints, events and video over " +
      values.minutes +
      " min.";
    t.notes =
      specs.map(([k, label]) => label + " · " + format(values[k])).join("\n") +
      "\n\nCheckpoints · " +
      bytesLabel(d.checkpoint) +
      "\nEvent log · " +
      bytesLabel(d.log) +
      "\nVideo · " +
      bytesLabel(d.video) +
      "\n\nEstimates exclude compression and metadata. The packed position stream alone cannot restore the entire world.";
    t.steps = [
      "Measure actual bytes written",
      "Measure time to seek to tick " + format(target),
      "Compare restored state to uninterrupted execution",
    ].map((text) => ({ text, done: false }));
    t.area = "Recording";
    t.decision = plan.decisions.find((d) => d.id === 1)?.id || 0;
    editTask(t, true);
  }
  return (
    <section>
      <div className="section-title">
        <div>
          <h2>Storage lab</h2>
          <p>Estimate one server-side recording and test a replay seek.</p>
        </div>
        <button className="button primary" disabled={!!invalid.length} onClick={addTask}>
          <Plus size={18} />
          Create benchmark task
        </button>
      </div>
      <div className="lab-layout">
        <form
          className="panel inputs"
          onSubmit={(e) => {
            e.preventDefault();
            if (!invalid.length) update({ ...plan, lab: values }, "Storage settings saved");
          }}
        >
          <div className="between">
            <h3>Run settings</h3>
            <button
              className="text-button"
              type="button"
              onClick={() => {
                bad([]);
                set({ ...initialLab });
                setTick(750);
                resetFields((n) => n + 1);
              }}
            >
              <RotateCcw size={14} />
              Defaults
            </button>
          </div>
          <div className="fields-row">
            {specs.map(([k, label, min, max]) => (
              <label key={k} className="field">
                {label}
                {k === "bits" ? (
                  <select
                    value={values[k]}
                    onChange={(e) => set({ ...values, bits: Number(e.target.value) })}
                  >
                    {[8, 12, 16, 24, 32].map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                ) : (
                  <NumberField
                    value={values[k]}
                    min={min}
                    max={max}
                    decimal={k === "bitrate"}
                    change={(num) => {
                      if (num === null) bad((old) => (old.includes(k) ? old : [...old, k]));
                      else {
                        bad((old) => old.filter((field) => field !== k));
                        set({ ...values, [k]: num });
                      }
                    }}
                    reset={resetKey}
                  />
                )}
              </label>
            ))}
          </div>
          <p className="hint">
            Extra bytes represent velocity, energy and other state per entity in each checkpoint. Set
            video rate to zero to omit video.
          </p>
          <button className="button" disabled={!dirty || !!invalid.length}>
            <Save size={16} />
            Save settings
          </button>
          {dirty && <p className="lab-hint">Save these inputs to use them next time.</p>}
        </form>
        <div className="lab-results">
          <div className="panel">
            <h3>
              <Database size={19} />
              Recording size
            </h3>
            <div className="bar-head">
              <span>Packed X/Y positions</span>
              <strong>{bytesLabel(d.position)}</strong>
            </div>
            <div className="chart-bar">
              <span style={{ width: (d.position / max) * 100 + "%" }} />
            </div>
            <p className="hint">
              {format(d.frameBytes)} bytes per tick × {format(d.frames)} ticks
            </p>
            <div className="bar-head">
              <span>Checkpoints, events & video</span>
              <strong>{bytesLabel(d.hybrid)}</strong>
            </div>
            <div className="chart-bar">
              <span className="cp" style={{ width: (d.checkpoint / max) * 100 + "%" }} />
              <span className="ev" style={{ width: (d.log / max) * 100 + "%" }} />
              <span className="vid" style={{ width: (d.video / max) * 100 + "%" }} />
            </div>
            <div className="keys">
              <span>
                <i className="cp" />
                Checkpoints <b>{bytesLabel(d.checkpoint)}</b>
              </span>
              <span>
                <i className="ev" />
                Events <b>{bytesLabel(d.log)}</b>
              </span>
              <span>
                <i className="vid" />
                Video <b>{bytesLabel(d.video)}</b>
              </span>
            </div>
            <div className="inset">
              <Scale size={18} />
              <span>
                The first estimate covers only coordinates. To resume a run from a checkpoint, save the
                full engine state and replay events deterministically with a compatible engine version.
              </span>
            </div>
            <p className="hint">
              Decimal units. Assumes densely packed 2D coordinates, an initial checkpoint at tick 0 and a
              constant event rate. Excludes compression, indexes, global state and container overhead.
            </p>
          </div>
          <div className="panel seek">
            <div className="between">
              <h3>
                <Timer size={19} />
                Seek to a tick
              </h3>
              <span>{(target / values.hz).toFixed(3)} s</span>
            </div>
            <input
              type="range"
              min="0"
              max={d.frames - 1}
              value={target}
              onChange={(e) => setTick(Number(e.target.value))}
              aria-label="Target tick"
            />
            <div className="seek-info">
              <span>
                Target tick<b>{format(target)}</b>
              </span>
              <span>
                Restore tick<b>{format(from)}</b>
              </span>
              <span>
                Steps to replay<b>{format(target - from)}</b>
              </span>
            </div>
            <p className="hint">
              Load checkpoint {format(1 + from / gap)} of {format(d.samples)}, then apply events while
              stepping the engine up to tick {format(target)}.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
function NumberField({
  value,
  min,
  max,
  decimal,
  change,
  reset,
}: {
  value: number;
  min: number;
  max: number;
  decimal: boolean;
  change: (n: number | null) => void;
  reset: number;
}) {
  const [raw, set] = useState(String(value));
  useEffect(() => {
    set(String(value));
  }, [value, reset]);
  const n = Number(raw);
  const invalid =
    !raw || n < min || n > max || (!decimal && !Number.isInteger(n)) || !Number.isFinite(n);
  return (
    <>
      <input
        type="number"
        step={decimal ? "any" : 1}
        min={min}
        max={max}
        value={raw}
        aria-invalid={invalid}
        required
        onChange={(e) => {
          set(e.target.value);
          change(e.target.validity.valid ? Number(e.target.value) : null);
        }}
      />
      {invalid && (
        <small>
          Enter {decimal ? "a number" : "an integer"} from {min} to {max}.
        </small>
      )}
    </>
  );
}
