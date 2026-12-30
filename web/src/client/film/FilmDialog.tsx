"use client";

import { CirclePlay } from "lucide-react";
import { currentLanguage, t } from "../i18n";
import { Dialog } from "../ui/Dialog";
import { SiteFilm } from "./SiteFilm";

/** The same video inside the app, for everyone who has already signed in. */
export default function FilmDialog({ close }: { close: () => void }) {
  return (
    <Dialog title={t("Туториал")} icon={CirclePlay} close={close}>
      <SiteFilm language={currentLanguage()} inert={false} next={{ label: t("Към сайта"), run: close }} />
    </Dialog>
  );
}
