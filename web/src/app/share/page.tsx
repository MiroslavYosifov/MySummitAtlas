import type { Metadata } from "next";
import SharedView from "@/client/sharing/SharedView";
import "@/client/styles/hub.css";
import "@/client/styles/spaces.css";
import "@/client/styles/studio.css";
import "@/client/styles/upgrade.css";
import "@/client/styles/library.css";
import "@/client/styles/lessons.css";
import "@/client/styles/forms.css";
import "@/client/styles/sharing.css";

export const metadata: Metadata = {
  title: "MySummitAtlas · Shared",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <SharedView />;
}
