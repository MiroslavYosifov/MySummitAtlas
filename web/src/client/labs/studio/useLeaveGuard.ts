"use client";

import { useEffect } from "react";
import { t } from "../../i18n";

/** Ask before unsaved code or a running request is left behind. */
export function useLeaveGuard(active: boolean) {
  useEffect(() => {
    if (!active) return;
    function leave(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    function guard(event: MouseEvent) {
      const target = event.target;
      if (target instanceof Element && target.closest("a,button") && !target.closest(".ls-studio, dialog, .lab-new, .lab-menu")) {
        if (!window.confirm(t("Има незавършени промени. Да напуснеш ли студиото?"))) {
          event.preventDefault();
          event.stopPropagation();
        }
      }
    }
    window.addEventListener("beforeunload", leave);
    document.addEventListener("click", guard, true);
    return () => {
      window.removeEventListener("beforeunload", leave);
      document.removeEventListener("click", guard, true);
    };
  }, [active]);
}
