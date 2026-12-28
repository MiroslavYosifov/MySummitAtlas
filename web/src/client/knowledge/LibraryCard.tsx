import type { CSSProperties } from "react";
import { CardTime } from "../ui/RecordTime";

import {
  Trash2,
  SquareCheck,
  BookOpen,
  Code,
  Ellipsis,
  Pin,
  PinOff,
  Pencil,
  FileText,
  Globe,
  ImageIcon,
  Video,
} from "lucide-react";
import { labels, resourceKinds, statuses, type Card } from "@/shared/workspace/catalog";
import { t } from "../i18n";
import { markdownPreview } from "../ui/markdownPreview";
import { Menu } from "../ui/Menu";
import { Contours } from "../ui/Contours";
import { savedQuestions } from "../learning/questionRules";
import { modes } from "../labs/exercises/rules";
import { score } from "../labs/LabStatus";
import { coverColors } from "./BookCover";
import { plainCode, recordFacts, repeatDue } from "./quickRecord";
import { useBrowser } from "../useBrowser";

function resourceInfo(url: string) {
  let domain = "",
    path = "";
  try {
    const link = new URL(url);
    domain = link.hostname.replace(/^www\./, "");
    path = link.pathname;
  } catch {
    /* Older records may have no address. */
  }
  if (/\.pdf$/i.test(path)) return { domain, kind: "PDF", Icon: FileText };
  if (/\.(png|jpe?g|gif|webp|svg)$/i.test(path)) return { domain, kind: t("Изображение"), Icon: ImageIcon };
  if (/(^|\.)(youtube\.com|youtu\.be|vimeo\.com)$/.test(domain) || /\.(mp4|webm)$/i.test(path))
    return { domain, kind: t("Видео"), Icon: Video };
  return { domain, kind: t("Сайт"), Icon: Globe };
}

function Preview({ item }: { item: Card }) {
  const browser = useBrowser();
  const text = markdownPreview(item.details, 320);
  if (item.type === "exercise") {
    const total = savedQuestions(item).length;
    const answered = item.results?.filter(Boolean).length ?? 0;
    return (
      <>
        <span className="entry-heading">
          <SquareCheck size={20} />
          <strong>{item.name}</strong>
        </span>
        <span className="entry-copy">
          <b>
            {browser && repeatDue(item)
              ? t("Време за повторение")
              : t(modes[item.exerciseMode ?? "practice"][0]) + " · " + score(answered, total)}
          </b>
          <progress value={answered} max={total || 1} aria-label={t("Въпроси")} />
          <span>{text}</span>
        </span>
      </>
    );
  }
  if (item.type === "book") {
    const { backgroundColor, color } = coverColors(item);
    return (
      <>
        <span
          className="book-jacket"
          style={{ "--head": backgroundColor, "--symbol": color } as CSSProperties}
        >
          <Contours total={8} variant={item.name.length % 4} />
          <BookOpen size={19} aria-hidden="true" />
          <strong>{item.name}</strong>
        </span>
        <span className="entry-copy">
          <b>{[t(statuses.book![item.status]), ...recordFacts(item)].join(" · ")}</b>
          <span>{text}</span>
        </span>
      </>
    );
  }
  const resource = resourceInfo(item.url);
  const sheet = item.type === "sheet";
  const Icon = sheet ? Code : item.type === "note" ? FileText : resource.Icon;
  const intro = text.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? text;
  return (
    <>
      <span className="entry-heading">
        <Icon size={20} aria-hidden="true" />
        <strong>{item.name}</strong>
      </span>
      <span className="entry-copy">
        {sheet ? (
          <code>{plainCode(item.extra).slice(0, 480) || text}</code>
        ) : item.type === "resource" ? (
          <>
            <b>{text || (item.resourceKind ? t(resourceKinds[item.resourceKind]) : resource.kind)}</b>
            <span>{resource.domain}</span>
          </>
        ) : (
          <>
            <b>{intro}</b>
            <span>{text.slice(intro.length).trim()}</span>
          </>
        )}
      </span>
    </>
  );
}

export function LibraryCard({
  item,
  category,
  link,
  remove,
  togglePin,
  open,
  edit,
}: {
  item: Card;
  category?: string;
  link?: { name: string; run: () => void };
  remove: () => void;
  togglePin: () => void;
  open: () => void;
  edit: () => void;
}) {
  const title = [
    item.name,
    item.type === "resource" && !item.resourceKind && resourceInfo(item.url).kind,
    ...recordFacts(item),
    category,
    ...(item.tags?.map((tag) => "#" + tag) ?? []),
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <article
      className={"library-card library-" + item.type}
      onContextMenu={(event) => {
        if (event.target instanceof Element && event.target.closest(".library-actions")) return;
        event.preventDefault();
        edit();
      }}
    >
      <button
        className="library-open"
        type="button"
        onClick={open}
        title={title}
        aria-label={t(labels[item.type][1]) + " · " + title}
      >
        <Preview item={item} />
        <CardTime createdAt={item.createdAt} updatedAt={item.updatedAt} />
      </button>
      <div className="library-actions">
        {link ? (
          <button className="entry-link" title={link.name} onClick={link.run}>
            {link.name}
          </button>
        ) : (
          <span>{t("Без връзка")}</span>
        )}
        {item.pin && <Pin size={14} aria-label={t("Закачено")} />}
        <Menu label={t("Още") + " · " + item.name} button={<Ellipsis size={20} />}>
          {(close) => (
            <>
              <button
                onClick={() => {
                  close();
                  edit();
                }}
              >
                <Pencil />
                {t("Редактирай")}
              </button>
              <button
                onClick={() => {
                  close();
                  togglePin();
                }}
              >
                {item.pin ? <PinOff /> : <Pin />}
                {t(item.pin ? "Откачи" : "Закачи")}
              </button>
              <button onClick={() => { close(); remove(); }}>
                <Trash2 />
                {t("Изтрий")}
              </button>
            </>
          )}
        </Menu>
      </div>
    </article>
  );
}
