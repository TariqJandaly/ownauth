// Bundled copy of packages/core/src/flow.ts — see auth-errors.ts for why.
/**
 * Authentication is a sequence, not a form. These are the only states a sign-in
 * or sign-up flow can be in, and the only legal moves between them.
 *
 * Modelling it once beats a different tangle of if-statements per component:
 * the rules live here, are unit-tested, and every component reads the same map.
 */
export type FlowState =
  | "idle"
  | "submitting"
  | "awaiting-email-verification"
  | "awaiting-two-factor"
  | "choosing-organization"
  | "authenticated"
  | "failed";

export type FlowEvent =
  | "submit"
  | "verification-required"
  | "two-factor-required"
  | "organization-required"
  | "success"
  | "failure"
  | "retry"
  | "reset";

const TRANSITIONS: Record<FlowState, Partial<Record<FlowEvent, FlowState>>> = {
  idle: { submit: "submitting", reset: "idle" },
  submitting: {
    "verification-required": "awaiting-email-verification",
    "two-factor-required": "awaiting-two-factor",
    "organization-required": "choosing-organization",
    success: "authenticated",
    failure: "failed",
    reset: "idle",
  },
  "awaiting-email-verification": { success: "authenticated", submit: "submitting", failure: "failed", reset: "idle" },
  "awaiting-two-factor": { success: "authenticated", submit: "submitting", failure: "failed", reset: "idle" },
  "choosing-organization": { success: "authenticated", failure: "failed", reset: "idle" },
  authenticated: { reset: "idle" },
  failed: { submit: "submitting", retry: "submitting", reset: "idle" },
};

export function nextFlowState(state: FlowState, event: FlowEvent): FlowState {
  return TRANSITIONS[state][event] ?? state;
}

export function canTransition(state: FlowState, event: FlowEvent): boolean {
  return TRANSITIONS[state][event] !== undefined;
}

/** Legal events from a state, useful for assertions in tests and dev warnings. */
export function legalEvents(state: FlowState): FlowEvent[] {
  return Object.keys(TRANSITIONS[state]) as FlowEvent[];
}

export interface PostAuthRequirements {
  emailVerified?: boolean;
  twoFactorEnabled?: boolean;
  needsOrganization?: boolean;
}

/**
 * Which gate comes next after a successful credential check.
 * Order matters: verify email, then 2FA, then organization selection.
 */
export function requirementEvent(requirements: PostAuthRequirements): FlowEvent {
  if (requirements.emailVerified === false) return "verification-required";
  if (requirements.twoFactorEnabled) return "two-factor-required";
  if (requirements.needsOrganization) return "organization-required";
  return "success";
}
