import { getWorkspaceUser } from "../../../server/auth";
import { getDb } from "../../../server/db";
import { handleLab } from "./handler";

export const dynamic = "force-dynamic";
export const maxDuration = 160;
async function route(req: Request) {
  try {
    const user = await getWorkspaceUser();
    if (!user) return await handleLab(req, null, {});
    return await handleLab(req, user, {
      DB: getDb(),
      LABS_OWNER_EMAIL: process.env.LABS_OWNER_EMAIL,
      OPENAI_API_KEY: process.env.NODE_ENV === "development" ? undefined : process.env.OPENAI_API_KEY,
    });
  } catch {
    return Response.json(
      { error: "Labs не успя да зареди данните. Обнови платното и опитай отново." },
      { status: 500, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
export const GET = route;
export const POST = route;
