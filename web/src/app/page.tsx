import { Wordmark } from "@/client/ui/Wordmark";
import { identity } from "@/server/auth/session";
import { cookies } from "next/headers";
import { recoveryCookie } from "@/server/auth/password";
import { readWorkspace } from "@/server/workspace/read-workspace";
import Hub from "@/client/workspace/Hub";
import { WorkspaceSignIn } from "@/client/auth/WorkspaceSignIn";
import "@/client/styles/hub.css";
import "@/client/styles/spaces.css";
import "@/client/styles/studio.css";
import "@/client/styles/upgrade.css";
import "@/client/styles/library.css";
import "@/client/styles/project.css";
import "@/client/styles/study.css";
import "@/client/styles/lessons.css";
import "@/client/styles/forms.css";
import "@/client/styles/workspace.css";
import "@/client/styles/knowledge.css";
import "@/client/styles/progress.css";
import "@/client/styles/atlas.css";
import "@/client/styles/sharing.css";
import "@/client/styles/labs.css";
import "@/client/styles/notes.css";
export const dynamic = "force-dynamic";
export default async function WorkspacePage({
  searchParams,
}: {
  searchParams: Promise<{ signIn?: string; registration?: string; recovery?: string }>;
}) {
  const owner = await identity();
  const { signIn, registration, recovery } = await searchParams;
  const reset = !!owner && (await cookies()).get(recoveryCookie)?.value === owner;
  if (!owner || (reset && recovery)) {
    return (
      <main className="summit login-gate" lang="bg">
        <div>
          <img src="/favicon.svg" width="44" height="44" alt="" />
          <h1>
            <Wordmark />
          </h1>
          <WorkspaceSignIn status={signIn} registration={registration} recovery={recovery} reset={reset} />
        </div>
      </main>
    );
  }
  return <Hub initial={await readWorkspace(owner)} />;
}
