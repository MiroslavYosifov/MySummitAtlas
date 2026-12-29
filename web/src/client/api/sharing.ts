import type { ShareRequest, ShareResponse } from "@/shared/contracts/sharing";
import type { SharedItem } from "@/shared/sharing";
import { call } from "./http";

const share = <T>(body: ShareRequest, signal?: AbortSignal) => call<T>("/api/share", { body, signal });

export const shareStatus = (target: string, signal?: AbortSignal) =>
  share<ShareResponse>({ op: "status", target }, signal);
/** Create the link, or update what an existing one shows. */
export const publish = (target: string, previous: string | null) =>
  share<ShareResponse>({ op: "publish", target, previous });
export const revoke = (target: string, token: string) => share<ShareResponse>({ op: "revoke", target, token });
export const viewShared = (token: string, signal?: AbortSignal) => share<SharedItem>({ op: "view", token }, signal);
