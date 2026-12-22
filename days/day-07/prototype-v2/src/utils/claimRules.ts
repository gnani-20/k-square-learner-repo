import type { Claim, ClaimStatus } from "../data/claims";

export const SUPERVISOR_LIMIT = 100000;

export interface AllowedAction {
  id: string;
  label: string;
  nextStatus: ClaimStatus;
  requiresReason: boolean;
  primary: boolean;
}

export function allowedActions(claim: Claim): AllowedAction[] {
  // Documents incomplete: only ask for the missing document or mark it received to start assessment.
  if (claim.status === "Documents incomplete") {
    return [
      {
        id: "ask-document",
        label: "Ask customer for the missing document",
        nextStatus: "Documents incomplete",
        requiresReason: false,
        primary: false,
      },
      {
        id: "document-received",
        label: "Document received",
        nextStatus: "Ready for assessment",
        requiresReason: false,
        primary: true,
      },
    ];
  }

  // Ready for assessment up to Rs 1,00,000: handler can approve directly or reject with a reason.
  if (
    claim.status === "Ready for assessment" &&
    claim.amount_claimed_inr <= SUPERVISOR_LIMIT
  ) {
    return [
      {
        id: "approve",
        label: "Approve",
        nextStatus: "Approved",
        requiresReason: false,
        primary: true,
      },
      {
        id: "reject",
        label: "Reject",
        nextStatus: "Rejected",
        requiresReason: true,
        primary: false,
      },
    ];
  }

  // Ready for assessment above Rs 1,00,000: never moves straight to Approved; must go to the supervisor.
  if (
    claim.status === "Ready for assessment" &&
    claim.amount_claimed_inr > SUPERVISOR_LIMIT
  ) {
    return [
      {
        id: "send-to-supervisor",
        label: "Approve and send to supervisor",
        nextStatus: "Awaiting supervisor",
        requiresReason: false,
        primary: true,
      },
      {
        id: "reject",
        label: "Reject",
        nextStatus: "Rejected",
        requiresReason: true,
        primary: false,
      },
    ];
  }

  // Awaiting supervisor: Prakash decides to approve or send back for assessment with a reason.
  if (claim.status === "Awaiting supervisor") {
    return [
      {
        id: "supervisor-approve",
        label: "Approve",
        nextStatus: "Approved",
        requiresReason: false,
        primary: true,
      },
      {
        id: "send-back",
        label: "Send back",
        nextStatus: "Ready for assessment",
        requiresReason: true,
        primary: false,
      },
    ];
  }

  // Approved or Rejected: final states, no actions allowed. The AI never approves, rejects or pays.
  return [];
}
