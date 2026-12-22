import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import type { Claim, ClaimStatus } from "../data/claims";
import {
  allowedActions,
  SUPERVISOR_LIMIT,
  type AllowedAction,
} from "../utils/claimRules";

interface DecisionProps {
  claim: Claim;
  lastNote?: string;
  onBack: () => void;
  onBackToInbox: () => void;
  onChangeStatus: (
    claimId: string,
    nextStatus: ClaimStatus,
    note?: string
  ) => void;
}

function formatInr(amount: number): string {
  return `Rs ${amount.toLocaleString("en-IN")}`;
}

function formatType(claimType: string): string {
  return claimType.charAt(0).toUpperCase() + claimType.slice(1);
}

export default function Decision({
  claim,
  lastNote,
  onBack,
  onBackToInbox,
  onChangeStatus,
}: DecisionProps) {
  const actions = allowedActions(claim);
  const [pendingAction, setPendingAction] = useState<AllowedAction | null>(null);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState("");
  const [feedback, setFeedback] = useState("");

  function handleActionClick(action: AllowedAction) {
    setFeedback("");
    setReasonError("");

    if (action.requiresReason) {
      setPendingAction(action);
      setReason("");
      return;
    }

    if (action.id === "ask-document") {
      const missing =
        claim.ai_answer.documents_missing.length > 0
          ? claim.ai_answer.documents_missing.join("; ")
          : "the missing document";
      setFeedback(
        `Request noted: ask ${claim.customer} for ${missing}. Nothing was sent because this is a prototype.`
      );
      return;
    }

    onChangeStatus(
      claim.claim_id,
      action.nextStatus,
      action.id === "send-to-supervisor"
        ? "Sent to Prakash, the supervisor, for decision."
        : action.id === "document-received"
          ? "Missing document marked received."
          : "Approved in prototype."
    );
    setPendingAction(null);
    setReason("");
  }

  function handleConfirmReason(e: React.FormEvent) {
    e.preventDefault();
    if (!pendingAction) return;

    const trimmed = reason.trim();
    if (!trimmed) {
      setReasonError("Please enter a reason before confirming.");
      return;
    }

    onChangeStatus(claim.claim_id, pendingAction.nextStatus, trimmed);
    setPendingAction(null);
    setReason("");
    setReasonError("");
  }

  function handleCancelReason() {
    setPendingAction(null);
    setReason("");
    setReasonError("");
  }

  const needsSupervisorApproval =
    claim.status === "Ready for assessment" &&
    claim.amount_claimed_inr > SUPERVISOR_LIMIT;

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-base font-medium text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          Back
        </button>

        <button
          type="button"
          onClick={onBackToInbox}
          className="text-base font-medium text-brand underline underline-offset-4 hover:text-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand whitespace-nowrap shrink-0"
        >
          Back to claims inbox
        </button>
      </div>

      <header className="space-y-2 border-b border-slate-300 pb-5">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-base text-slate-600">
          <span className="font-mono font-medium text-brand tabular-nums">
            {claim.claim_id}
          </span>
          <span aria-hidden="true">·</span>
          <span>{formatType(claim.claim_type)}</span>
          <span aria-hidden="true">·</span>
          <span className="font-semibold text-slate-900 tabular-nums">
            {formatInr(claim.amount_claimed_inr)}
          </span>
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Decision for {claim.customer}
        </h1>
      </header>

      <section className="space-y-6 rounded-lg border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <p className="text-sm font-medium text-slate-600">Current status</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {claim.status}
            </p>
          </div>
          <p className="text-sm text-slate-600">
            The AI never approves, rejects or pays.
          </p>
        </div>

        {claim.status === "Documents incomplete" && (
          <div className="space-y-2 rounded-lg border border-amber-400 bg-amber-50 p-4 text-amber-950">
            <p className="text-base font-semibold">Missing document</p>
            <ul className="list-disc space-y-1 pl-5 text-base">
              {claim.ai_answer.documents_missing.map((doc, idx) => (
                <li key={idx}>{doc}</li>
              ))}
            </ul>
          </div>
        )}

        {needsSupervisorApproval && (
          <p className="text-base text-slate-800">
            Amount claimed is above {formatInr(SUPERVISOR_LIMIT)}. This claim
            must be sent to Prakash, the supervisor, before it can be approved.
          </p>
        )}

        {claim.status === "Awaiting supervisor" && (
          <div className="rounded-lg border border-brand-border bg-brand-soft p-4">
            <p className="text-lg font-semibold text-brand">
              Prakash, the supervisor, decides.
            </p>
            <p className="mt-1 text-base text-slate-700">
              This claim is above {formatInr(SUPERVISOR_LIMIT)}. Approve to
              finalise, or send it back for further assessment with a reason.
            </p>
          </div>
        )}

        {claim.status === "Approved" && (
          <div className="space-y-2 rounded-lg border border-emerald-300 bg-emerald-50 p-5 text-emerald-950">
            <p className="text-lg font-semibold">Claim approved</p>
            <p className="text-base font-medium">
              Payment by Finance: not built yet
            </p>
          </div>
        )}

        {claim.status === "Rejected" && (
          <div className="space-y-2 rounded-lg border border-red-300 bg-red-50 p-5 text-red-950">
            <p className="text-lg font-semibold">Claim rejected</p>
            <p className="text-base">No further actions are available.</p>
          </div>
        )}

        {lastNote && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <p className="text-sm font-medium text-slate-600">Latest note</p>
            <p className="mt-1 text-base text-slate-900">{lastNote}</p>
          </div>
        )}

        {feedback && (
          <div
            role="status"
            className="rounded-lg border border-brand-border bg-brand-soft p-4 text-base text-slate-900"
          >
            {feedback}
          </div>
        )}

        {actions.length > 0 && !pendingAction && (
          <div className="flex flex-wrap gap-3 pt-2">
            {actions.map((action) => (
              <button
                key={action.id}
                type="button"
                onClick={() => handleActionClick(action)}
                className={
                  action.primary
                    ? "min-h-12 rounded-lg bg-brand px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                    : "min-h-12 rounded-lg border border-slate-300 bg-white px-6 py-3 text-base font-semibold text-slate-900 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                }
              >
                {action.label}
              </button>
            ))}
          </div>
        )}

        {pendingAction && (
          <form
            onSubmit={handleConfirmReason}
            className="space-y-4 rounded-lg border border-slate-300 bg-slate-50 p-5"
          >
            <div>
              <label
                htmlFor="decision-reason"
                className="block text-base font-semibold text-slate-900"
              >
                Reason for "{pendingAction.label}"
              </label>
              <p className="mt-1 text-sm text-slate-600">
                A reason is required to complete this action.
              </p>
              <textarea
                id="decision-reason"
                rows={4}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  if (reasonError) setReasonError("");
                }}
                placeholder="Write a clear reason for the decision..."
                className="mt-3 w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 focus:border-brand focus:outline-2 focus:outline-brand"
              />
              {reasonError && (
                <p role="alert" className="mt-2 text-sm font-medium text-red-700">
                  {reasonError}
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                className="min-h-11 rounded-lg bg-brand px-5 py-2.5 text-base font-semibold text-white transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                Confirm {pendingAction.label}
              </button>
              <button
                type="button"
                onClick={handleCancelReason}
                className="min-h-11 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-base font-medium text-slate-800 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
