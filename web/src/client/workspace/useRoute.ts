"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { type Page, menuPages } from "../core/pages";

// Tasks and categories no longer have pages of their own. Old links open where they moved.
const moved: Partial<Record<string, Page>> = { tasks: "engineering", categories: "apps" };

/** The open page and record, kept in the address after #. `onVisit` runs when the address changes. */
export function useRoute(onVisit: () => void) {
  const [page, setPage] = useState<Page>("home"),
    [detail, setDetail] = useState("");
  const visited = useEffectEvent(onVisit);
  useEffect(() => {
    function read() {
      const [current, id] = location.hash.slice(1).split("/");
      const target = moved[current];
      if (target) history.replaceState(null, "", "#" + target);
      setPage(target ?? menuPages.find((p) => p === current) ?? "home");
      setDetail(target ? "" : id || "");
      window.scrollTo(0, 0);
      visited();
    }
    read();
    window.addEventListener("popstate", read);
    window.addEventListener("hashchange", read);
    return () => {
      window.removeEventListener("popstate", read);
      window.removeEventListener("hashchange", read);
    };
  }, []);
  function go(next: Page, id = "", keepScroll = false) {
    const target = moved[next];
    const to = target ?? next,
      record = target ? "" : id;
    setPage(to);
    setDetail(record);
    onVisit();
    const hash = "#" + to + (record ? "/" + record : "");
    if (location.hash !== hash) history.pushState(null, "", hash);
    if (!keepScroll) window.scrollTo(0, 0);
  }
  return { page, detail, go };
}
