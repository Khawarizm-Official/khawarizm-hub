export const AFTER_APPLY_DELAY_MS = 8000;

interface AfterApplyState {
  id: string;
  at: number;
  now: number;
  shared: string[];
  nudged: string[];
}

/** Whether the one-time post-application nudge may be shown now. */
export function shouldShowAfterApplyNudge(state: AfterApplyState): boolean {
  return (
    state.now - state.at > AFTER_APPLY_DELAY_MS &&
    !state.shared.includes(state.id) &&
    !state.nudged.includes(state.id)
  );
}
