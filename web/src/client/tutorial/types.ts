import type { Language } from "@/shared/languages";
import type { Preferences } from "@/shared/workspace/model";
import type { Context, Modal } from "../core/context";
import type { Page } from "../core/pages";

export type Text = Record<Language, string>;
export type Progress = NonNullable<Preferences["tutorial"]>;

/** What a step can see: the workspace, the open page and the records of this session. */
export type Run = {
  ctx: Context;
  page: Page;
  detail: string;
  /** One start of the tutorial. The IDs of its records end with it, so nothing is created twice. */
  session: string;
};
export type Place = {
  page: Page;
  detail?: string;
  /** Another address of the same record. */
  also?: string;
};

export type Step = {
  id: string;
  stage: number;
  title: Text;
  text?: Text | ((run: Run) => Text);
  /** What to do next, shown apart from the explanation. */
  task?: Text;
  examples?: Text[];
  /** Shown next to the form that this step fills in. */
  form?: Text;
  /** A `data-tutorial-id` in the page. */
  target?: string | ((run: Run) => string);
  at: (run: Run) => Place;
  /** False when a record that the step explains was skipped or deleted. */
  needs?: (run: Run) => boolean;
  /** Without `done` and `event` the person continues with the button. */
  done?: (run: Run) => boolean;
  /** A message from the visualization that finishes the step. */
  event?: string;
  /** Continue at once instead of waiting for the button. */
  auto?: boolean;
  /** The ID of the record that the step adds. */
  creates?: (run: Run) => string;
  prefill?: (modal: Modal, run: Run) => Modal | undefined;
  /** Does the same as the highlighted control. */
  action?: { label: Text; run: (run: Run) => void };
  next?: Text;
  /** Work before the step can start, such as adding the visualization to a lab. */
  prepare?: { when: (run: Run) => boolean; run: (run: Run) => Promise<void> };
  /** Links from a record to others, saved when the step ends. */
  links?: (run: Run) => { id: string; to: string[] };
};

export type DemoRecord = { id: string; name: string; label: Text; open: () => void };

export type Journey = {
  id: string;
  version: number;
  name: string;
  stages: { name: Text; section: Text }[];
  steps: Step[];
  /** The records of a session that still exist, in the order of the path. */
  records: (ctx: Context, session: string) => DemoRecord[];
};
