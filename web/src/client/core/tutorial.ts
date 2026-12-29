import type { Modal } from "./context";

type Prefill = (modal: Modal) => Modal;
let prefill: Prefill | undefined;

/** A running tutorial fills in the forms that the person opens with the usual buttons. */
export function setPrefill(next: Prefill | undefined) {
  prefill = next;
}
export const withPrefill: Prefill = (modal) => prefill?.(modal) ?? modal;
