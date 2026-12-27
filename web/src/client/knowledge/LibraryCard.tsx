import { CardTime } from "../ui/RecordTime";
import type { ReactNode } from "react";
import { AlignLeft, BookOpen, CodeXml, Database, FileText, Globe, ImageIcon, Video } from "lucide-react";
import { labels, statuses, type Card } from "@/shared/workspace/catalog";
import { t } from "../i18n";
import { markdownPreview } from "../ui/markdownPreview";
import { coverColors } from "./BookCover";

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

function Resource({ item }: { item: Card }) {
  const { domain, kind, Icon } = resourceInfo(item.url);
  return (
    <>
      <span className="resource-window">
        <span>
          <i>
            <span className="resource-kind">{kind}</span>
          </i>
          <Icon aria-hidden="true" size={62} strokeWidth={0.85} />
        </span>
      </span>
      <strong>{item.name}</strong>
      <span className="resource-host">{domain || item.details}</span>
    </>
  );
}

function Paper({ item }: { item: Card }) {
  const sheet = item.type === "sheet";
  const lines = sheet ? item.extra.split(/\r?\n/, 4) : [];
  return (
    <>
      <span className="paper-heading">
        {sheet ? <CodeXml size={22} /> : <AlignLeft size={21} />}
        <span className="library-kind">{t(labels[item.type][1])}</span>
        <strong>{item.name}</strong>
      </span>
      <span className="paper-lines">
        <span>{markdownPreview(item.details, 320)}</span>
      </span>
      {sheet && (
        <span className="sheet-cells" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <span key={i}>
              <span>{i + 1}</span>
              <code>{lines[i]}</code>
            </span>
          ))}
        </span>
      )}
    </>
  );
}

function Book({ item }: { item: Card }) {
  const Illustration = /data|sql|данни/i.test(item.name) ? Database : BookOpen;
  return (
    <>
      <span className="library-kind">{t("Книга")}</span>
      <strong>{item.name}</strong>
      <span className="book-author">{item.details}</span>
      <Illustration className="cover-art" aria-hidden="true" size={88} strokeWidth={0.45} />
      <span className="book-state">{t(statuses.book![item.status])}</span>
    </>
  );
}

export function LibraryCard({
  item,
  category,
  actions,
  open,
  edit,
}: {
  item: Card;
  category?: string;
  actions: ReactNode;
  open: () => void;
  edit: () => void;
}) {
  const title = [item.name, category, ...(item.tags?.map((tag) => "#" + tag) ?? [])]
    .filter(Boolean)
    .join(" · ");
  return (
    <article
      className={"library-card library-" + item.type}
      style={item.type === "book" ? coverColors(item) : undefined}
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
        {item.type === "book" ? (
          <Book item={item} />
        ) : item.type === "resource" ? (
          <Resource item={item} />
        ) : (
          <Paper item={item} />
        )}
        <CardTime createdAt={item.createdAt} updatedAt={item.updatedAt} />
      </button>
      <div className="library-actions" data-pinned={item.pin}>
        {actions}
      </div>
    </article>
  );
}
