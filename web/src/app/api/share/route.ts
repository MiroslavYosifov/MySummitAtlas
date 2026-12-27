import { identity } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { handleShare } from "@/server/sharing/handler";

export async function POST(req: Request) {
  try {
    return await handleShare(req, getDb(), identity);
  } catch (error) {
    return Response.json(
      {},
      { status: error instanceof RangeError ? 413 : 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
