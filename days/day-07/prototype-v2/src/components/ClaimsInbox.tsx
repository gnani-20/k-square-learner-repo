import { ChevronRight } from "lucide-react";
import type { Claim } from "../data/claims";

interface ClaimsInboxProps {
  claims: Claim[];
  onSelectClaim: (claimId: string) => void;
}

function formatInr(amount: number): string {
  return `Rs ${amount.toLocaleString("en-IN")}`;
}

function formatType(claimType: string): string {
  return claimType.charAt(0).toUpperCase() + claimType.slice(1);
}

interface ClaimGroup {
  id: string;
  title: string;
  description: string;
  claims: Claim[];
  showMissingDoc?: boolean;
  emptyText: string;
}

export default function ClaimsInbox({ claims, onSelectClaim }: ClaimsInboxProps) {
  const readyClaims = claims
    .filter((c) => c.status === "Ready for assessment")
    .sort((a, b) => b.waiting_hours - a.waiting_hours);

  const incompleteClaims = claims
    .filter((c) => c.status === "Documents incomplete")
    .sort((a, b) => b.waiting_hours - a.waiting_hours);

  const supervisorClaims = claims
    .filter((c) => c.status === "Awaiting supervisor")
    .sort((a, b) => b.waiting_hours - a.waiting_hours);

  const decidedClaims = claims
    .filter((c) => c.status === "Approved" || c.status === "Rejected")
    .sort((a, b) => b.waiting_hours - a.waiting_hours);

  const groups: ClaimGroup[] = [
    {
      id: "ready",
      title: "Ready for assessment",
      description: "Sorted by longest waiting first.",
      claims: readyClaims,
      emptyText: "No claims waiting for assessment right now.",
    },
    {
      id: "incomplete",
      title: "Documents incomplete",
      description: "Waiting on missing documents from the customer.",
      claims: incompleteClaims,
      showMissingDoc: true,
      emptyText: "No claims with missing documents right now.",
    },
    {
      id: "supervisor",
      title: "Awaiting supervisor",
      description: "Above Rs 1,00,000. Prakash, the supervisor, decides.",
      claims: supervisorClaims,
      emptyText: "No claims waiting for the supervisor right now.",
    },
    {
      id: "decided",
      title: "Decided claims",
      description: "Approved and rejected claims in this session.",
      claims: decidedClaims,
      emptyText: "No claims have been decided yet.",
    },
  ];

  return (
    <div className="space-y-10">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Claims inbox
          </h1>
          <p className="mt-1 text-base text-slate-600">
            Select a claim to review the AI draft summary and customer documents.
          </p>
        </div>
        <p className="text-sm text-slate-600 tabular-nums whitespace-nowrap">
          {claims.length} total claims
        </p>
      </div>

      {groups.map((group) => (
        <section key={group.id} aria-labelledby={`group-${group.id}`} className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-300 pb-2">
            <h2
              id={`group-${group.id}`}
              className="text-xl font-semibold text-slate-900"
            >
              {group.title}
              <span className="ml-2 text-base font-normal text-slate-500 tabular-nums">
                · {group.claims.length}
              </span>
            </h2>
            <p className="text-sm text-slate-600">{group.description}</p>
          </div>

          {group.claims.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-300 bg-white px-5 py-4 text-base text-slate-500">
              {group.emptyText}
            </p>
          ) : (
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
              <div
                aria-hidden="true"
                className="hidden grid-cols-[100px_minmax(150px,1.4fr)_100px_140px_110px_minmax(160px,1.1fr)_24px] items-center gap-4 border-b border-slate-200 bg-slate-50 px-5 py-3 text-sm font-semibold text-slate-600 md:grid"
              >
                <span>Claim no.</span>
                <span>Customer</span>
                <span>Type</span>
                <span className="text-right">Amount</span>
                <span className="text-right">Waiting</span>
                <span>Status</span>
                <span />
              </div>

              <ul className="divide-y divide-slate-200">
                {group.claims.map((claim) => {
                  const missingDocs = claim.ai_answer.documents_missing;
                  const statusTone =
                    claim.status === "Approved"
                      ? "text-emerald-800"
                      : claim.status === "Rejected"
                        ? "text-red-800"
                        : claim.status === "Awaiting supervisor"
                          ? "text-brand font-semibold"
                          : "text-slate-700";

                  return (
                    <li key={claim.claim_id}>
                      <button
                        type="button"
                        onClick={() => onSelectClaim(claim.claim_id)}
                        className="group w-full px-5 py-4 text-left transition-colors hover:bg-brand-soft focus-visible:bg-brand-soft focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
                      >
                        <div className="grid grid-cols-1 items-center gap-2 md:grid-cols-[100px_minmax(150px,1.4fr)_100px_140px_110px_minmax(160px,1.1fr)_24px] md:gap-4">
                          <span className="font-mono text-base font-medium text-brand tabular-nums">
                            {claim.claim_id}
                          </span>

                          <div className="min-w-0">
                            <span className="block text-base font-semibold text-slate-900">
                              {claim.customer}
                            </span>
                            {group.showMissingDoc && missingDocs.length > 0 && (
                              <span className="mt-1 block text-sm text-amber-900">
                                Missing: {missingDocs.join("; ")}
                              </span>
                            )}
                          </div>

                          <span className="text-base text-slate-700">
                            <span className="mr-2 text-sm text-slate-500 md:hidden">
                              Type:
                            </span>
                            {formatType(claim.claim_type)}
                          </span>

                          <span className="text-base font-semibold text-slate-900 tabular-nums md:text-right">
                            <span className="mr-2 text-sm font-normal text-slate-500 md:hidden">
                              Amount:
                            </span>
                            {formatInr(claim.amount_claimed_inr)}
                          </span>

                          <span className="text-base text-slate-700 tabular-nums md:text-right">
                            <span className="mr-2 text-sm text-slate-500 md:hidden">
                              Waiting:
                            </span>
                            {claim.waiting_hours}{" "}
                            {claim.waiting_hours === 1 ? "hr" : "hrs"}
                          </span>

                          <span className={`text-base ${statusTone}`}>
                            <span className="mr-2 text-sm font-normal text-slate-500 md:hidden">
                              Status:
                            </span>
                            {claim.status}
                          </span>

                          <ChevronRight
                            className="hidden h-5 w-5 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-brand md:block"
                            aria-hidden="true"
                          />
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
