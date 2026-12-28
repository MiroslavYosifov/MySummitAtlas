import { getWorkspaceUser } from "../auth/session";
import { getDb } from "../db";
import { json } from "../http/respond";
import { handleLab } from "./handler";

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
    return json({ error: "Labs не успя да зареди данните. Обнови платното и опитай отново." }, 500);
  }
}
export const GET = route;
export const POST = route;
