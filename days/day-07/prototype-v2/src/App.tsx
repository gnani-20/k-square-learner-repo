import { useState } from "react";
import { INITIAL_CLAIMS, type Claim, type ClaimStatus } from "./data/claims";
import ClaimsInbox from "./components/ClaimsInbox";
import AiSummary from "./components/AiSummary";
import Decision from "./components/Decision";

type Screen = "inbox" | "summary" | "decision";

export default function App() {
  const [claims, setClaims] = useState<Claim[]>(INITIAL_CLAIMS);
  const [screen, setScreen] = useState<Screen>("inbox");
  const [selectedClaimId, setSelectedClaimId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const selectedClaim =
    selectedClaimId !== null
      ? claims.find((c) => c.claim_id === selectedClaimId) ?? null
      : null;

  function openClaim(claimId: string) {
    setSelectedClaimId(claimId);
    setScreen("summary");
    window.scrollTo({ top: 0 });
  }

  function goToInbox() {
    setScreen("inbox");
    setSelectedClaimId(null);
    window.scrollTo({ top: 0 });
  }

  function goToSummary() {
    if (selectedClaimId !== null) {
      setScreen("summary");
      window.scrollTo({ top: 0 });
    }
  }

  function goToDecision() {
    if (selectedClaimId !== null) {
      setScreen("decision");
      window.scrollTo({ top: 0 });
    }
  }

  function updateClaimStatus(
    claimId: string,
    nextStatus: ClaimStatus,
    note?: string
  ) {
    setClaims((prev) =>
      prev.map((claim) =>
        claim.claim_id === claimId ? { ...claim, status: nextStatus } : claim
      )
    );
    if (note) {
      setNotes((prev) => ({ ...prev, [claimId]: note }));
    }
  }

  return (
    <div className="min-h-screen bg-[#f4f6f8] text-[#14212b]">
      <div
        role="banner"
        className="bg-brand px-4 py-2.5 text-center text-sm font-medium text-white sm:text-base"
      >
        Prototype: made-up claims, nothing is saved
      </div>

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-5 py-4 sm:px-8">
          <button
            type="button"
            onClick={goToInbox}
            className="text-left text-xl font-bold tracking-tight text-brand hover:text-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand whitespace-nowrap shrink-0"
          >
            Meridian Mutual
          </button>

          <nav
            aria-label="Current screen"
            className="flex items-center gap-2 text-sm text-slate-600 sm:text-base"
          >
            <button
              type="button"
              onClick={goToInbox}
              className={`whitespace-nowrap shrink-0 hover:text-brand ${
                screen === "inbox" ? "font-semibold text-slate-900" : ""
              }`}
            >
              Claims inbox
            </button>
            {selectedClaim && (
              <>
                <span aria-hidden="true">/</span>
                <button
                  type="button"
                  onClick={goToSummary}
                  className={`whitespace-nowrap shrink-0 hover:text-brand ${
                    screen === "summary" ? "font-semibold text-slate-900" : ""
                  }`}
                >
                  AI summary
                </button>
              </>
            )}
            {selectedClaim && screen === "decision" && (
              <>
                <span aria-hidden="true">/</span>
                <span className="font-semibold text-slate-900 whitespace-nowrap shrink-0">
                  Decision
                </span>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
        {screen === "inbox" && (
          <ClaimsInbox claims={claims} onSelectClaim={openClaim} />
        )}

        {screen === "summary" && selectedClaim && (
          <AiSummary
            claim={selectedClaim}
            onBack={goToInbox}
            onGoToDecision={goToDecision}
          />
        )}

        {screen === "decision" && selectedClaim && (
          <Decision
            claim={selectedClaim}
            lastNote={notes[selectedClaim.claim_id]}
            onBack={goToSummary}
            onBackToInbox={goToInbox}
            onChangeStatus={updateClaimStatus}
          />
        )}
      </main>
    </div>
  );
}
