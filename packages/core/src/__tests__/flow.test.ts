import { describe, expect, it } from "vitest";
import {
  canTransition,
  legalEvents,
  nextFlowState,
  requirementEvent,
  type FlowState,
} from "../flow";

describe("flow machine", () => {
  it("moves idle -> submitting on submit", () => {
    expect(nextFlowState("idle", "submit")).toBe("submitting");
  });

  it("branches from submitting on each gate", () => {
    expect(nextFlowState("submitting", "verification-required")).toBe("awaiting-email-verification");
    expect(nextFlowState("submitting", "two-factor-required")).toBe("awaiting-two-factor");
    expect(nextFlowState("submitting", "organization-required")).toBe("choosing-organization");
    expect(nextFlowState("submitting", "success")).toBe("authenticated");
  });

  it("parks illegal events instead of throwing or losing state", () => {
    expect(nextFlowState("idle", "success")).toBe("idle");
    expect(canTransition("idle", "success")).toBe(false);
  });

  it("lets a failure retry and a reset clear", () => {
    expect(nextFlowState("failed", "retry")).toBe("submitting");
    expect(nextFlowState("failed", "reset")).toBe("idle");
    expect(nextFlowState("authenticated", "submit")).toBe("authenticated");
  });

  it("never reaches a state with no legal exits", () => {
    const states: FlowState[] = [
      "idle",
      "submitting",
      "awaiting-email-verification",
      "awaiting-two-factor",
      "choosing-organization",
      "authenticated",
      "failed",
    ];
    for (const state of states) {
      expect(legalEvents(state).length).toBeGreaterThan(0);
    }
  });

  it("orders gates: verification, then 2FA, then organization", () => {
    expect(requirementEvent({ emailVerified: false, twoFactorEnabled: true })).toBe(
      "verification-required",
    );
    expect(requirementEvent({ emailVerified: true, twoFactorEnabled: true })).toBe(
      "two-factor-required",
    );
    expect(requirementEvent({ emailVerified: true, needsOrganization: true })).toBe(
      "organization-required",
    );
    expect(requirementEvent({ emailVerified: true })).toBe("success");
  });
});
