/** An error that the AI client should see as a tool result (not as an HTTP failure). */
export class ToolError extends Error {
  /** True when the token is simply not allowed to do this. */
  readonly denied: boolean;

  constructor(message: string, options: { denied?: boolean } = {}) {
    super(message);
    this.denied = !!options.denied;
  }
}
