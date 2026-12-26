"use client";
import { t as uiText } from "@/i18n";

import { lazy, Suspense, useState, type ReactNode } from "react";
import {
  ArrowRight,
  BookOpen,
  Cpu,
  SquareCheck,
  Save,
  ChevronRight,
  FlaskConical,
  FolderOpen,
  Layers3,
  LibraryBig,
  Pencil,
  Plus,
  Search,
} from "lucide-react";
import { card, groups, labels, type Card } from "@/domain/workspace/catalog";
import { idFor } from "@/domain/workspace/model";
import { StudioPage } from "./studio/StudioEntry";
import { studioPath } from "@/domain/labs/paths";
import {
  activityTab,
  labActivity,
  labRemoval,
  topicPath,
  parseTopic,
  type TopicTab,
  looseLab,
  newLab,
  newTopic,
  type Lab,
  type Topic,
  type LabNode,
} from "@/domain/labs/labTree";
import { ButtonIcon } from "../shared/parts";
import type { Context } from "../workspace/context";
import { Title, cardIcons, OrderButton } from "../shared/Shared";
import { Form } from "../knowledge/RecordEditor";
import { Label } from "../editors/Editors";
import { useDraft } from "../recovery/useDraft";
import { PickLesson } from "../learning/Study";

type Props = { ctx: Context };
const count = (n: number, single: string, plural: string) => n + " " + (n === 1 ? single : plural);
const activityCount = (n: number) => count(n, uiText("дейност"), uiText("дейности"));
function edit(ctx: Context, entry: LabNode) {
  ctx.open({ type: "labNode", entry });
}
function Edit({ ctx, node }: { ctx: Context; node: LabNode }) {
  return (
    <ButtonIcon label={uiText("Редактирай · ") + node.name} click={() => edit(ctx, node)}>
      <Pencil size={16} />
    </ButtonIcon>
  );
}
export function LabNodeEditor({
  ctx,
  entry,
  pendingTopic,
}: Props & { entry: LabNode; pendingTopic?: Topic }) {
  const { labs, api } = ctx;
  const [v, set] = useState(entry),
    [issue, warn] = useState("");
  const isLab = entry.kind === "lab";
  const existing = isLab ? labs.byLab.has(entry.id) : labs.byTopic.has(entry.id);
  const targets = labRemoval(labs, entry.id, api.data.library.items);
  const topics = targets.filter((e) => e.kind === "topic").length;
  const activities = targets.filter((e) => e.kind === "card").length;
  const contents = isLab ? labs.children(entry.id).length : labs.items(entry.id).length;
  const backup = useDraft(
    existing ? entry.id : isLab ? "new-lab" : "new-topic-" + entry.labId,
    entry,
    v,
    (d) =>
      set({
        ...d,
        id: entry.id,
        created: entry.created,
        ...(entry.kind === "topic" ? { theory: entry.theory } : {}),
      }),
  );
  const addTitle = isLab ? uiText("Нов лаб") : uiText("Нова тема");
  const title = existing ? (isLab ? uiText("Редактирай лаб") : uiText("Редактирай тема")) : addTitle;
  const patch = (change: Partial<LabNode>) => {
    set({ ...v, ...change } as LabNode);
    warn("");
  };
  const save = async () => {
    const title = v.name.trim();
    if (!title) return warn(isLab ? uiText("Въведи име на лаба.") : uiText("Въведи име на темата."));
    if (v.kind === "topic" && !labs.byLab.has(v.labId)) return warn(uiText("Избери лаб за тази тема."));
    const peers = v.kind === "lab" ? labs.labs : labs.children(v.labId);
    if (
      peers.some(
        (n) =>
          n.id !== v.id && n.name.trim().toLocaleLowerCase("bg") === title.toLocaleLowerCase("bg"),
      )
    )
      return warn(isLab ? uiText("Вече има лаб с това име.") : uiText("В този лаб вече има тема с това име."));
    const next = { ...v, name: title, details: v.details.trim() };
    if (
      await api.store(
        next,
        existing ? uiText("Промените са запазени") : isLab ? uiText("Лабът е създаден") : uiText("Темата е създадена"),
      )
    ) {
      backup.clear();
      if (pendingTopic && isLab) {
        ctx.open({
          type: "labNode",
          entry: { ...pendingTopic, labId: entry.id },
        });
        return;
      }
      ctx.go("labs", entry.id);
    }
  };
  const remove = async () => {
    if (await api.removeLab(entry.id, targets)) {
      backup.clear();
      const up = entry.kind === "topic" ? labs.labOf(entry)?.id : "";
      ctx.go(
        "labs",
        up === looseLab &&
          !api.data.library.items.some((e) => e.id === up) &&
          labs.children(up).length === 1
          ? ""
          : up,
      );
    }
  };
  return (
    <Form
      ctx={ctx}
      title={title}
      existing={existing}
      save={save}
      remove={remove}
      discard={backup.clear}
      dirty={JSON.stringify(entry) !== JSON.stringify(v)}
      info={
        uiText("Да преместя ли „") +
        entry.name +
        uiText("“ в кошчето?") +
        (contents
          ? uiText(" Заедно с ") +
            (isLab ? count(topics, uiText("тема"), uiText("теми")) + uiText(" и ") : "") +
            activityCount(activities) +
            uiText(". Теорията, упражненията и платната също ще бъдат скрити. Можеш да възстановиш записите от кошчето.")
          : "")
      }
    >
      {backup.bar}
      <Label title={isLab ? uiText("Име на лаба") : uiText("Име на темата")}>
        <input
          required
          data-start
          autoComplete="off"
          maxLength={120}
          value={v.name}
          onChange={(e) => patch({ name: e.target.value })}
          placeholder={isLab ? uiText("Например Систем дизайн") : uiText("Например Балансиране на натоварването")}
        />
      </Label>
      {v.kind === "topic" && (
        <Label title={uiText("Лаб")}>
          <select value={v.labId} required onChange={(e) => patch({ labId: e.target.value })}>
            {!labs.byLab.has(v.labId) && <option value="">{uiText("Избери лаб")}</option>}
            {labs.labs.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </Label>
      )}
      {v.kind === "topic" && !existing && (
        <button
          type="button"
          className="s-link"
          onClick={() => ctx.open({ type: "labNode", entry: newLab(), pendingTopic: v })}
        >
          <Plus size={15} />
          {uiText("Нов лаб")}
        </button>
      )}
      <Label title={uiText("Описание (по избор)")}>
        <textarea
          rows={3}
          value={v.details}
          maxLength={800}
          onChange={(e) => patch({ details: e.target.value })}
          placeholder={isLab ? uiText("Какво ще изследваш в този лаб?") : uiText("Какво искаш да разбереш?")}
        />
      </Label>
      {v.kind === "topic" && (
        <PickLesson ctx={ctx} value={v.lessonRef} change={(lessonRef) => patch({ lessonRef })} />
      )}
      {issue && (
        <p role="alert" className="s-error">
          {issue}
        </p>
      )}
    </Form>
  );
}

export function LabTrail({
  ctx,
  lab,
  topic,
  activity,
}: {
  ctx: Context;
  lab?: Lab;
  topic?: Topic;
  activity?: Card;
}) {
  const t = topic || (activity && ctx.labs.topicOf(activity));
  const l = lab || (t && ctx.labs.labOf(t));
  const nodes = [l, t].filter((x): x is LabNode => !!x);
  return (
    <nav className="lb-trail" aria-label={uiText("Път в Labs")}>
      <button onClick={() => ctx.go("labs")}>
        <FlaskConical size={15} />
        {uiText("Labs")}
      </button>
      {nodes.map((x, i) => (
        <span key={x.id}>
          <ChevronRight size={14} />
          {i < nodes.length - 1 || activity ? (
            <button
              onClick={() =>
                ctx.go(
                  "labs",
                  activity && x.kind === "topic" ? topicPath(x.id, activityTab(activity)) : x.id,
                )
              }
            >
              {x.name}
            </button>
          ) : (
            <b aria-current="page">{x.name}</b>
          )}
        </span>
      ))}
    </nav>
  );
}

function Empty({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <div className="lb-empty">
      <div className="lb-emblem">{icon}</div>
      <h2>{title}</h2>
      <p>{text}</p>
    </div>
  );
}
function Library({ ctx }: Props) {
  const { labs } = ctx;
  return (
    <section className="lb-page">
      <Title button={uiText("Нов лаб")} action={() => edit(ctx, newLab())}>
        {uiText("Labs")}
      </Title>
      {!labs.labs.length ? (
        <Empty
          icon={<FlaskConical />}
          title={uiText("Създай първия си лаб")}
          text={uiText("Започни с област като „Систем дизайн“. Вътре подреди темите си и добави практическите дейности към всяка от тях.")}
        />
      ) : (
        <div className="lb-grid">
          {labs.labs.map((l) => {
            const children = labs.children(l.id);
            const total = children.reduce((n, t) => n + labs.items(t.id).length, 0);
            return (
              <article className="s-panel lb-box" key={l.id}>
                <button
                  onClick={() => ctx.go("labs", l.id)}
                  className="lb-open"
                  aria-label={uiText("Отвори лаб · ") + l.name}
                >
                  <span className="lb-emblem">
                    <FlaskConical />
                  </span>
                  <strong>{l.name}</strong>
                  {l.details && <span className="lb-summary">{l.details}</span>}
                  <span className="lb-count">
                    <Layers3 size={16} />
                    {count(children.length, uiText("тема"), uiText("теми"))} <i /> {activityCount(total)}
                    <ArrowRight size={18} />
                  </span>
                </button>
                <div className="lb-edit">
                  <Edit ctx={ctx} node={l} />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

function Topics({ ctx, lab }: Props & { lab: Lab }) {
  const topics = ctx.labs.children(lab.id);
  return (
    <section className="lb-page">
      <LabTrail ctx={ctx} lab={lab} />
      <Title
        button={uiText("Нова тема")}
        action={() => edit(ctx, newTopic(lab.id))}
        extra={<Edit ctx={ctx} node={lab} />}
      >
        {lab.name}
      </Title>
      {lab.details && <p className="lb-description">{lab.details}</p>}
      {!topics.length ? (
        <Empty
          icon={<LibraryBig />}
          title={uiText("Добави първата тема")}
          text={uiText("Всяка тема има теория, симулации и упражнения.")}
        />
      ) : (
        <div className="lb-list s-panel">
          {topics.map((t, i) => {
            const items = ctx.labs.items(t.id);
            const types = groups.labs.filter((k) => items.some((c) => c.type === k));
            return (
              <div key={t.id} className="lb-row">
                <button
                  className="lb-topic"
                  aria-label={uiText("Отвори тема · ") + t.name}
                  onClick={() => ctx.go("labs", t.id)}
                >
                  <span className="lb-number">{String(i + 1).padStart(2, "0")}</span>
                  <span className="lb-name">
                    <strong>{t.name}</strong>
                    {t.details && <span className="lb-summary">{t.details}</span>}
                    <small>{activityCount(items.length)}</small>
                  </span>
                  <span className="lb-symbols">
                    {t.theory?.trim() && (
                      <span className="s-symbol violet" title={uiText("Теория")}>
                        <BookOpen size={16} />
                      </span>
                    )}
                    {types.map((k) => {
                      const Icon = cardIcons[k];
                      return (
                        <span key={k} className={"s-symbol " + labels[k][3]} title={uiText(labels[k][0])}>
                          <Icon size={16} />
                        </span>
                      );
                    })}
                  </span>
                  <ChevronRight className="lb-arrow" size={18} />
                </button>
                <Edit ctx={ctx} node={t} />
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

const Writer = lazy(() => import("../knowledge/Writing").then((m) => ({ default: m.Writer })));
const Reader = lazy(() => import("../knowledge/Writing").then((m) => ({ default: m.Reader })));

function Theory({ ctx, topic }: Props & { topic: Topic }) {
  const original = topic.theory || "";
  const [draft, setDraft] = useState<{ base: string; value: string } | null>(null);
  const text = draft?.value ?? original;
  const dirty = text !== original;
  const editing = draft !== null || !original.trim();
  const changed = !!draft && draft.base !== original && dirty;
  const change = (value: string) => setDraft({ base: draft?.base ?? original, value });
  const backup = useDraft("theory-" + topic.id, original, text, change, false, true);
  async function save() {
    if (ctx.api.saving || !dirty || changed) return;
    if (original.trim() && !text.trim() && !window.confirm(uiText("Да изтрия ли текста на теорията?")))
      return;
    if (await ctx.api.store({ ...topic, theory: text }, uiText("Теорията е запазена"))) {
      backup.clear();
      setDraft(null);
    }
  }
  function cancel() {
    if (dirty && !window.confirm(uiText("Да отхвърля ли незапазените промени в теорията?"))) return;
    backup.clear();
    setDraft(null);
  }
  return (
    <div
      className="s-panel lb-theory"
      onKeyDown={(e) => {
        if (editing && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
          e.preventDefault();
          void save();
        }
      }}
    >
      <div className="lb-theory-head">
        <strong>
          <BookOpen size={19} />
          {editing ? uiText("Текст на темата") : uiText("Теория")}
        </strong>
        {backup.bar}
        {editing ? (
          <div className="lb-controls">
            {(draft || original) && (
              <button className="s-btn" onClick={cancel} disabled={ctx.api.saving}>
                {uiText("Отказ")}
              </button>
            )}
            <button
              type="button"
              className="s-btn accent"
              onClick={save}
              disabled={!dirty || changed || ctx.api.saving}
            >
              <Save size={16} />
              {uiText("Запази")}
            </button>
          </div>
        ) : (
          <button className="s-btn" onClick={() => change(original)}>
            <Pencil size={15} />
            {uiText("Редактирай теорията")}
          </button>
        )}
      </div>
      {changed && (
        <p role="alert" className="s-error">
          {uiText("Теорията е променена в друг прозорец. Копирай текста си, преди да презаредиш.")}
        </p>
      )}
      <Suspense fallback={<p role="status">{uiText("Зареждане…")}</p>}>
        {editing ? (
          <fieldset disabled={ctx.api.saving}>
            <Writer ctx={ctx} theory value={text} change={change} />
          </fieldset>
        ) : (
          <Reader ctx={ctx} text={original} />
        )}
      </Suspense>
    </div>
  );
}

type TopicProps = Props & {
  topic: Topic;
  tab: TopicTab;
  tile: (card: Card) => ReactNode;
};
const tabs = [
  { id: "theory", name: "Теория", Icon: BookOpen },
  { id: "simulation", name: "Симулация", Icon: Cpu },
  { id: "exercise", name: "Упражнение", Icon: SquareCheck },
] as const;
function TopicPage({ ctx, topic, tab, tile, children }: TopicProps & { children?: ReactNode }) {
  const items = ctx.labs.items(topic.id);
  const sims = items.filter((c) => activityTab(c) === "simulation");
  function select(next: TopicTab) {
    if (tab === next) return;
    // A single simulation can open immediately. The studio's back link always opens the list.
    if (next === "simulation" && sims.length === 1 && sims[0].type === "simulator") {
      ctx.go("labs", studioPath(sims[0]), true);
      return;
    }
    ctx.go("labs", topicPath(topic.id, next), true);
  }
  return (
    <section className="lb-page">
      <LabTrail ctx={ctx} topic={topic} />
      <Title extra={<Edit ctx={ctx} node={topic} />}>{topic.name}</Title>
      {topic.details && <p className="lb-description">{topic.details}</p>}

      <nav className="lb-tabs" aria-label={uiText("Раздели на темата")}>
        {tabs.map(({ id, name, Icon }) => {
          const count =
            id === "theory" ? 0 : id === "simulation" ? sims.length : items.length - sims.length;
          return (
            <button
              key={id}
              onClick={() => select(id)}
              aria-current={tab === id ? "page" : undefined}
            >
              <Icon size={17} />
              {uiText(name)}
              {count > 0 && <small aria-hidden="true">{count}</small>}
            </button>
          );
        })}
      </nav>
      {children ??
        (tab === "theory" ? (
          <Theory ctx={ctx} topic={topic} />
        ) : (
          <Activities key={tab} ctx={ctx} topic={topic} tab={tab} tile={tile} />
        ))}
    </section>
  );
}

function Activities({ ctx, topic, tab, tile }: TopicProps) {
  const [q, set] = useState(""),
    [max, more] = useState(36);
  const all = ctx.labs.items(topic.id).filter((c) => activityTab(c) === tab);
  const type = tab === "simulation" ? "simulator" : "exercise";
  const Icon = cardIcons[type];
  const title = type === "simulator" ? uiText("Симулации") : uiText("Упражнения");
  const create = () =>
    ctx.open({
      type: "record",
      entry: {
        ...card(idFor("card"), type),
        topicId: topic.id,
        lessonRef: topic.lessonRef,
      },
    });
  const visible = all.filter((x) =>
    [
      x.name,
      x.details,
      uiText(labels[x.type][1]),
      x.type === "exercise" ? x.moreQuestions?.map((row) => row.question).join(" ") : x.extra,
      ...x.steps.map((s) => s.name),
      ctx.categories.find((c) => c.id === x.group)?.name,
      ...(x.tags || []),
    ]
      .join(" ")
      .toLowerCase()
      .includes(q.trim().toLowerCase()),
  );
  const button = (
    <button className="s-btn accent" onClick={create}>
      <Plus size={17} />
      {uiText(labels[type][2])}
    </button>
  );
  if (!all.length)
    return (
      <div className="lb-empty">
        <div className="lb-emblem">
          <Icon />
        </div>
        <h2>{type === "simulator" ? uiText("Все още няма симулации") : uiText("Все още няма упражнения")}</h2>
        <p>
          {type === "simulator"
            ? uiText("Създай симулация и отвори платното ѝ в AI студиото.")
            : uiText("Събери въпросите и отговорите по темата в едно упражнение.")}
        </p>
        {button}
      </div>
    );
  return (
    <>
      <div className="x-tools lb-tools">
        <b>{title}</b>
        {all.length > 1 && <OrderButton ctx={ctx} list={all} scope="cards" title={topic.name} />}
        {(all.length > 3 || q) && (
          <div className="s-inline-search">
            <Search size={16} />
            <input
              aria-label={uiText("Търси в темата")}
              placeholder={uiText("Търси в темата…")}
              value={q}
              onChange={(e) => set(e.target.value)}
            />
          </div>
        )}
        {button}
      </div>
      <div className="x-grid">{visible.slice(0, max).map(tile)}</div>
      {visible.length > max && (
        <button className="s-btn" onClick={() => more(max + 36)}>
          {uiText("Още дейности")}
        </button>
      )}
      {!visible.length && <p className="u-muted">{uiText("Няма съвпадащи дейности.")}</p>}
    </>
  );
}
export function LabLibrary({
  ctx,
  detail,
  tile,
  renderCard,
}: Props & {
  detail: string;
  tile: (card: Card) => ReactNode;
  renderCard: (card: Card) => ReactNode;
}) {
  const { id, tab } = parseTopic(detail);
  const lab = ctx.labs.byLab.get(detail);
  if (lab) return <Topics ctx={ctx} lab={lab} />;
  const card = labActivity(ctx.labs, detail);
  const studio =
    detail === "studio" ||
    detail.startsWith("studio-") ||
    (card?.type === "simulator" && !detail.startsWith("info-"));
  const topic = card ? ctx.labs.topicOf(card) : ctx.labs.byTopic.get(id);
  const body = studio ? <StudioPage ctx={ctx} detail={detail} /> : card ? renderCard(card) : null;
  if (topic)
    return (
      <TopicPage
        key={topic.id}
        tab={card ? activityTab(card) : tab}
        ctx={ctx}
        topic={topic}
        tile={tile}
      >
        {body}
      </TopicPage>
    );
  return body ?? <Library ctx={ctx} />;
}
