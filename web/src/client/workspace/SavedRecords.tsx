import { labels, parent } from "@/shared/workspace/catalog";
import { t } from "../i18n";
import { keyFor, studyPath } from "../learning/lessons";
import { CardTime } from "../ui/RecordTime";
import type { Context } from "./context";
import { visit } from "./navigation";
import { effectiveGraph } from "./relations";

export function SavedRecords({ ctx }: { ctx: Context }) {
  const links = effectiveGraph(ctx).pairs;
  const connected = new Set(links.flat());
  const gaps = ctx.courses
    .map((course) => ({
      course,
      missing: course.lessons.filter((l) => l.done && !connected.has(keyFor(course, l))),
    }))
    .find((group) => group.missing.length);
  const items = ctx.cards
    .filter((c) => parent(c.type) === "knowledge" && (c.updatedAt || c.createdAt))
    .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0))
    .slice(0, 2);
  return (
    <>
      <h2>
        <button onClick={() => ctx.go("knowledge")}>{t("Последно записано")}</button>
      </h2>
      {items.map((item) => {
        const edited = item.updatedAt && item.updatedAt !== item.createdAt;
        return (
          <button key={item.id} className="saved-record" onClick={() => visit(ctx, item)}>
            <b>{item.name}</b>
            <span>
              {t(labels[item.type][1])} ·{" "}
              <CardTime updatedAt={item.updatedAt} createdAt={edited ? undefined : item.createdAt} />
            </span>
          </button>
        );
      })}
      {!items.length && (
        <button className="s-link" onClick={() => ctx.go("knowledge")}>
          {t("База знания")}
        </button>
      )}
      {gaps && (
        <button
          className="saved-gap"
          onClick={() => ctx.go("learning", studyPath(gaps.course.id, gaps.missing[0].id))}
        >
          {gaps.course.name} · {t("Завършени теми без запис")} {gaps.missing.length} · <u>{t("Допълни")}</u>
        </button>
      )}
    </>
  );
}
