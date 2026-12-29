import { requestOwner } from "../auth/session";
import { getDb } from "../db";
import { failure } from "../http/respond";
import { handleShare } from "./handler";

export async function POST(req: Request) {
  try {
    return await handleShare(req, getDb(), () => requestOwner(req));
  } catch (error) {
    return failure(error instanceof RangeError ? "too_large" : "server_error");
  }
}
