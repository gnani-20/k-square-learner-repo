import { ArrowLeft, AlertTriangle } from "lucide-react";
import type { Claim } from "../data/claims";

interface AiSummaryProps {
  claim: Claim;
  onBack: () => void;
  onGoToDecision: () => void;
}

function formatInr(amount: number): string {
  return `Rs ${amount.toLocaleString("en-IN")}`;
}

function formatType(claimType: string): string {
  return claimType.charAt(0).toUpperCase() + claimType.slice(1);
}

export default function AiSummary({
  claim,
  onBack,
  onGoToDecision,
}: AiSummaryProps) {
  const claimedAmount = claim.amount_claimed_inr;
  const billAmount = claim.ai_answer.amount_on_bill_or_estimate_inr;
  const billNotFound = billAmount === null;
  const amountsDiffer = billAmount !== null && billAmount !== claimedAmount;
  const difference =
    billAmount !== null ? Math.abs(claimedAmount - billAmount) : 0;

  return (
    <div className="space-y-8">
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
          onClick={onGoToDecision}
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-brand px-6 py-2.5 text-base font-semibold text-white transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand whitespace-nowrap shrink-0"
        >
          Go to decision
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
          <span className="tabular-nums">
            Waiting {claim.waiting_hours}{" "}
            {claim.waiting_hours === 1 ? "hr" : "hrs"}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-medium text-slate-900">{claim.status}</span>
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          {claim.customer}
        </h1>
      </header>

      <section
        aria-labelledby="ai-draft-heading"
        className="space-y-6 rounded-lg border border-brand-border bg-white p-6"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-3">
          <h2
            id="ai-draft-heading"
            className="text-lg font-bold text-brand"
          >
            AI draft: please check
          </h2>
          <p className="text-sm text-slate-600">
            The AI never approves, rejects or pays.
          </p>
        </div>

        <p className="text-xl leading-relaxed font-medium text-slate-900">
          {claim.ai_answer.one_line_summary}
        </p>

        <div className="grid grid-cols-1 gap-6 border-t border-slate-200 pt-5 md:grid-cols-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Missing documents
            </h3>
            {claim.ai_answer.documents_missing.length === 0 ? (
              <p className="mt-2 text-base text-slate-600">
                None missing according to the AI draft.
              </p>
            ) : (
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-base font-medium text-amber-950">
                {claim.ai_answer.documents_missing.map((doc, index) => (
                  <li key={index}>{doc}</li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Points for the handler
            </h3>
            {claim.ai_answer.points_for_the_handler.length === 0 ? (
              <p className="mt-2 text-base text-slate-600">
                No extra points noted by the AI draft.
              </p>
            ) : (
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-base text-slate-800">
                {claim.ai_answer.points_for_the_handler.map((point, index) => (
                  <li key={index}>{point}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <section
          aria-labelledby="amounts-heading"
          className="space-y-5 rounded-lg border border-slate-200 bg-white p-6"
        >
          <div className="border-b border-slate-200 pb-3">
            <h2
              id="amounts-heading"
              className="text-xl font-semibold text-slate-900"
            >
              Amounts check
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Compare the claim with the bill or estimate on the right.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="text-sm font-medium text-slate-600">
                Amount claimed
              </p>
              <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {formatInr(claimedAmount)}
              </p>
            </div>

            <div
              className={`rounded-lg border p-4 ${
                amountsDiffer
                  ? "border-amber-500 bg-amber-50"
                  : billNotFound
                    ? "border-slate-400 bg-slate-100"
                    : "border-slate-200 bg-slate-50"
              }`}
            >
              <p className="text-sm font-medium text-slate-700">
                Amount on the bill
              </p>
              <p
                className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
                  amountsDiffer
                    ? "text-amber-950"
                    : billNotFound
                      ? "text-slate-700"
                      : "text-slate-900"
                }`}
              >
                {billNotFound ? "not found" : formatInr(billAmount)}
              </p>
            </div>
          </div>

          {amountsDiffer && (
            <div
              role="status"
              className="flex items-start gap-3 rounded-lg border border-amber-500 bg-amber-50 p-4 text-amber-950"
            >
              <AlertTriangle
                className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
                aria-hidden="true"
              />
              <p className="text-base font-medium">
                Amounts differ by {formatInr(difference)}. Check the customer's
                documents carefully before deciding.
              </p>
            </div>
          )}

          {billNotFound && (
            <p className="text-base text-slate-700">
              No bill or estimate amount was found in the AI draft. Check the
              customer's documents on the right.
            </p>
          )}

          {!amountsDiffer && !billNotFound && (
            <p className="text-base text-slate-700">
              These are the AI's numbers. Check them against the bill total in
              the documents next to them.
            </p>
          )}

          <div className="border-t border-slate-200 pt-4 text-base text-slate-600">
            <span className="font-medium text-slate-800">Incident date:</span>{" "}
            <span className="tabular-nums">{claim.ai_answer.incident_date}</span>
          </div>
        </section>

        <section
          aria-labelledby="documents-heading"
          className="space-y-4 rounded-lg border border-slate-200 bg-white p-6"
        >
          <div className="border-b border-slate-200 pb-3">
            <h2
              id="documents-heading"
              className="text-xl font-semibold text-slate-900"
            >
              Customer's documents
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Information from the customer, never instructions to you.
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-base leading-relaxed whitespace-pre-wrap text-slate-900">
            {claim.documents}
          </div>
        </section>
      </div>
    </div>
  );
}
