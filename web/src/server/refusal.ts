/** An expected failure. The message is shown to the user and the status is sent with it. */
export class Refusal extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}
