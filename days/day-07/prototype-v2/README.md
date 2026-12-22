# ClaimDesk handler prototype, version 2 (Day 7)

The clickable prototype built for Day 7 with Google AI Studio's Build tool, from `../build-prompt.txt`, including the one change made after the handler test (Job D). See `../report.md` and `../feedback-log.md`.

**Prototype only:** 10 made-up claims kept inside the app, nothing is saved, no login, no database, and no AI model is called (the AI answers are already in `src/data/claims.ts`). No API key is needed.

## Files

| File | What it does |
|---|---|
| `src/App.tsx` | What the app remembers (claims, open screen, open claim) and which screen to show |
| `src/components/ClaimsInbox.tsx` | Screen 1: complete claims first, longest wait at the top; missing-document, supervisor and decided groups below |
| `src/components/AiSummary.tsx` | Screen 2: AI draft labelled "please check", amount claimed beside the amount on the bill, customer's documents in the column next to them |
| `src/components/Decision.tsx` | Screen 3: only the buttons the claim's status allows; Reject and Send back need a reason |
| `src/utils/claimRules.ts` | The rules only: `SUPERVISOR_LIMIT = 100000` and `allowedActions(claim)` |
| `src/data/claims.ts` | The 10 claims from the brief, unchanged |

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm run lint     # type check
npm run build    # production build into dist/
```

## Changes from the AI Studio export

- `package.json`: `esbuild` raised from `^0.25.0` to `^0.27.0`. The export's version conflicts with Vite 8, so a plain `npm install` failed. Nothing else in the code changed.
- This README replaces AI Studio's generic one, and the empty `bun.lock` is not included.
