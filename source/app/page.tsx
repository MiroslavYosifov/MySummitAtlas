import type { Metadata } from "next";
import { identity } from "@/server/workspace/store";
import { readWorkspace } from "@/server/workspace/read-workspace";
import Hub from "@/features/workspace/Hub";
import { WorkspaceSignIn } from "@/features/workspace/WorkspaceSignIn";
import "@/styles/hub.css";
import "@/styles/spaces.css";
import "@/styles/studio.css";
import "@/styles/upgrade.css";
import "@/styles/library.css";
import "@/styles/project.css";
import "@/styles/study.css";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Summit · Лично работно пространство",
  description: "Проекти, обучение, знания, експерименти и лични планове в Summit.",
  icons: { icon: "/hub/peak.svg", shortcut: "/hub/peak.svg" },
  robots: { index: false, follow: false },
};
export default async function WorkspacePage({ searchParams }: { searchParams: Promise<{ signIn?: string; registration?: string }> }) {
  const owner = await identity();
  if (!owner) {
    const { signIn, registration } = await searchParams;
    return (
      <main className="summit login-gate" lang="bg">
        <div>
          <img src="/hub/peak.svg" width="46" height="44" alt="" />
          <h1>Summit</h1>
          <WorkspaceSignIn status={signIn} registration={registration} />
        </div>
      </main>
    );
  }
  return <Hub initial={await readWorkspace(owner)} />;
}
