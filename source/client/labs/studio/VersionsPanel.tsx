"use client";

import { lazy, Suspense } from "react";
import { Check, Trash2 } from "lucide-react";
import { MAX_VERSIONS, type CanvasData, type Version } from "@/shared/labs/types";
import { t as uiText } from "../../i18n";
import { ButtonIcon } from "../../ui/ButtonIcon";
import { formatDate } from "./formatDate";

const Compare = lazy(() => import("./Compare"));

export function VersionsPanel({
  active,
  version,
  busy,
  selectVersion,
  deleteVersion,
}: {
  active?: CanvasData | null;
  version?: Version;
  busy: boolean;
  selectVersion: (n: number) => void;
  deleteVersion: (n: number) => void;
}) {
  return (
    <div className="ls-history">
      <h3>
        {uiText("Версии")}{" "}{active?.versions.length || 0}/{MAX_VERSIONS}
      </h3>
      <p>
        {uiText("Избирай текущата версия без създаване на копие. Нови версии се добавят само при промяна на кода.")}
      </p>
      {!version && (
        <p>{uiText("Запази първата си промяна, за да се появи тук.")}</p>
      )}
      {active?.versions
        .slice()
        .reverse()
        .map((v) => (
          <div key={v.n} className="ls-row">
            <b className="ls-tag">v{v.n}</b>
            <div>
              <strong>{v.label}</strong>
              <p>{formatDate(v.time)}</p>
              {version && version.n !== v.n && (
                <Suspense>
                  <Compare
                    before={v.source}
                    after={version.source}
                  />
                </Suspense>
              )}
            </div>
            {version?.n === v.n ? (
              <span className="ls-push ls-current">
                <Check size={15} />{" "}{uiText("Текуща")}
              </span>
            ) : (
              <div className="ls-version-actions ls-push">
                <button
                  className="s-btn"
                  disabled={busy}
                  onClick={() => selectVersion(v.n)}
                >
                  {uiText("Избери")}
                </button>
                <ButtonIcon
                  label={uiText("Изтрий версия v") + v.n}
                  disabled={busy}
                  click={() => deleteVersion(v.n)}
                >
                  <Trash2 size={16} />
                </ButtonIcon>
              </div>
            )}
          </div>
        ))}
    </div>
  );
}
