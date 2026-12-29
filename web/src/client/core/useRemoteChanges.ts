"use client";

import { useEffect } from "react";

const channelName = "simplan-updated";
const openChannel = () => (typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(channelName));

/** Tell the other tabs that something was saved. */
export function announceChange() {
  try {
    const channel = openChannel();
    channel?.postMessage("changed");
    channel?.close();
  } catch {}
}

/** Check for changes when the person returns to this tab, or saves something in another one. */
export function useRemoteChanges(refresh: () => Promise<unknown>) {
  useEffect(() => {
    const channel = openChannel();
    let timer = 0;
    const renew = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => void refresh(), 200);
    };
    const page = (e: PageTransitionEvent) => {
      if (e.persisted) renew();
    };
    window.addEventListener("focus", renew);
    window.addEventListener("pageshow", page);
    channel?.addEventListener("message", renew);
    return () => {
      clearTimeout(timer);
      channel?.close();
      window.removeEventListener("focus", renew);
      window.removeEventListener("pageshow", page);
    };
  }, [refresh]);
}
