import type {
  MemoryContent, MemoryRow, RecoveryRequest, RestoreResponse, StageResponse,
} from "@/shared/contracts/recovery";
import type { Plan } from "@/shared/plan/model";
import type { Entry } from "@/shared/workspace/model";
import { INLINE_ARCHIVE_BYTES } from "@/shared/archive-limits";
import { t } from "../i18n";
import { ApiFailure, call } from "./http";

const path = "/api/recovery";

export type Archive = { workspace: Entry[]; simPlan?: Plan; canvases?: { canvas: string }[]; stamp?: string };

function explain(error: unknown) {
  if (!(error instanceof ApiFailure)) return error;
  switch (error.code) {
    case "conflict":
    case "capacity":
      return Error(t("Има промяна, активно генериране или твърде много платна. Обнови и опитай пак."));
    case "invalid_request":
      return Error(t("Невалиден архив. Данните не са променени."));
    case "too_large":
      return Error(t("Файлът е твърде голям."));
    default:
      return Error(t("Неуспешна връзка. Опитай пак."));
  }
}

async function request<T>(query: string, body?: RecoveryRequest | string): Promise<T> {
  try {
    return await call<T>(path + query, { body });
  } catch (error) {
    throw explain(error);
  }
}

export const loadBackup = () => request<Archive>("?backup");
/** The trash, or the earlier versions of one record. */
export const listMemories = (versionsOf?: string) =>
  request<MemoryRow[]>(versionsOf ? "?versions=" + versionsOf : "");
export const loadMemory = (id: string) => request<MemoryContent>("?id=" + id);
export const forgetMemory = (id: string) => request<object>("", { op: "forget", id });

export const loadDraft = <T>(id: string) => request<{ value: T } | null>("?id=" + encodeURIComponent(id));
export const saveDraft = (id: string, value: unknown) => request<object>("", { op: "draft", id, data: { value } });

export const restoreArchive = (archive: unknown, stamp: string | undefined, replace?: boolean) =>
  request<RestoreResponse>("", JSON.stringify({ op: "restore", archive, replace, stamp }));

/** Restore a chosen file. A large one is uploaded to storage first. */
export async function restoreFile(file: File, archive: Archive, stamp: string | undefined, replace: boolean) {
  if (file.size <= INLINE_ARCHIVE_BYTES) {
    const body = JSON.stringify({ op: "restore", archive, replace, stamp });
    if (new Blob([body]).size <= INLINE_ARCHIVE_BYTES) return request<RestoreResponse>("", body);
  }
  const { id, url } = await request<StageResponse>("", { op: "stageArchive" });
  try {
    const upload = await fetch(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: file,
    });
    if (upload.status === 413) throw Error(t("Файлът е твърде голям."));
    if (!upload.ok) throw Error(t("Неуспешна връзка. Опитай пак."));
    return await request<RestoreResponse>("", JSON.stringify({ op: "restoreArchive", id, replace, stamp }));
  } catch (error) {
    await request("", { op: "discardArchive", id }).catch(() => {});
    throw error;
  }
}
