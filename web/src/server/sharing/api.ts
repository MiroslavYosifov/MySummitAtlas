import { identity } from "../auth/session";
import { getDb } from "../db";
import { json } from "../http/respond";
import { handleShare } from "./handler";

export async function POST(req: Request) {
  try {
    return await handleShare(req, getDb(), identity);
  } catch (error) {
    return json({}, error instanceof RangeError ? 413 : 500);
  }
}
