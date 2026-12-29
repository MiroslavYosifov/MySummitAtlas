import { errorStatus, type ErrorCode } from "@/shared/contracts/errors";

/** An expected failure. The code is for programs and the message is shown to the user. */
export class Refusal extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
  }
  get status(): number {
    return errorStatus[this.code];
  }
}
