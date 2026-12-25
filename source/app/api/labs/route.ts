import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../chatgpt-auth";
import { handleLab } from "./handler";

export const dynamic = "force-dynamic";
async function route(req: Request) {
  try {
    if (process.env.NODE_ENV === "development") {
      // Preview deliberately has no payment credentials, even when local secrets exist.
      return await handleLab(
        req,
        { userId: "local-preview", email: "preview@example.invalid" },
        { DB: env.DB, LABS_OWNER_EMAIL: "preview@example.invalid" },
      );
    }
    return await handleLab(req, await getChatGPTUser(), env);
  } catch {
    return Response.json(
      { error: "Labs не успя да зареди данните. Обнови платното и опитай отново." },
      { status: 500, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
export const GET = route;
export const POST = route;
