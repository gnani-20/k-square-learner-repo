# Day 7 field report: would a handler use it?

For the COO of Meridian Mutual and her claims team.

---

## 1. Summary for the COO

**Change, then test again.** We built three clickable screens for a handler (inbox, AI summary, decision) and let a handler try them. The handler was played by an AI chat set up with Sunita's own rules. The approval rules held: no approval with a paper missing, and every claim above Rs 1 lakh went to Prakash. The flow is worth keeping. But the AI summary screen told her that the amounts on C-1204 "match" when the hospital bill was Rs 14,650 lower. Her answer to "Would you use this on Monday?" was **no**, until the screen stops giving "false assurances". We fix three rules, test with two of your real handlers, and only then build.

## 2. What we showed

*This is a prototype: 10 made-up claims, no real AI running, nothing saved.*

- **Screen 1, Claims inbox** (`screen-1-inbox.png`): complete claims first, longest wait at the top (C-1204, 21 hours); claims with missing papers in their own group with the missing paper named; then "Awaiting supervisor" and "Decided".
- **Screen 2, AI summary** (`screen-2-ai-summary.png`): the AI's one-line summary labelled "AI draft: please check", the missing papers, points for the handler, the amount claimed beside the amount on the bill, and the customer's documents.
- **Screen 3, Decision** (`screen-3-decision.png`): only the buttons the claim's status allows. Example: C-1204 (above Rs 1 lakh) shows "Approve and send to supervisor", never a plain Approve.

Before the handler saw it, I clicked through all 9 checks in the brief myself, and all 9 passed. Examples: C-1210 has no Approve button, C-1204 moves to Awaiting supervisor, and Reject and Send back refuse to go ahead without a reason.

## 3. What the handler corrected

| What she said | The rule for the real version | Test case |
|---|---|---|
| "It ... claims the two amounts match. Then I scroll down to the actual ... bill ... Rs 1,30,350." | Never say the amounts match on the AI's word. Show the bill's own total next to the amount claimed and highlight any difference in rupees. | Open C-1204: "NET PAYABLE: Rs 1,30,350" is beside "Amount claimed Rs 1,45,000" without scrolling, a red note says "Differs by Rs 14,650", and "match" appears nowhere. |
| "How is a claim without a hospital bill marked 'Ready for assessment'?" ... "an 'Approve and send to supervisor' button sitting right there." | No one can approve while the bill amount is not found. The decision screen offers only Reject (with a reason) or a request for the bill. | Open C-1208, go to decision: no Approve button, and "Bill amount not found: check the bill first" is shown above the buttons. |
| "Assuming 'Ready for assessment' actually means all the papers are there..." | A claim is listed as ready only when every paper, including a readable bill total, is there. Otherwise it shows "Bill amount not found" in red in the inbox. | Open the inbox: C-1207 and C-1208 show "Bill amount not found"; C-1204 stays first. |

A fourth correction, about showing C-1208's 2-year waiting period on the decision screen, is in `feedback-log.md` with its rule and test case. I kept only corrections that match Sunita's three rules (order, bill, approval). The AI handler also asked for papers that are not in the made-up data, and I noted those as a data limit, not a screen error.

## 4. One wrong AI answer

**C-1204, Meena Pillai, appendix surgery.** The AI said the amount on the bill is **Rs 1,45,000**: it copied the amount the customer asked for. The hospital bill (Sahyadri Hospital, bill SH-55120) says **NET PAYABLE: Rs 1,30,350**, which is Rs 14,650 less. Worse, the screen compared the AI's two numbers and wrote "The two amounts in the AI draft match", so the mistake looked checked. The brief's "highlight when the amounts differ" could not catch it, because both numbers came from the same wrong AI answer.

**What the real version will do:** read the bill total on its own, separate from the claimed amount; show the bill's own total line next to the claim; flag any difference in red; and never write "match". **Done today (Job D):** I removed the word "match" and put the bill beside the amounts. I re-tested C-1204, and "NET PAYABLE: Rs 1,30,350" is now in the same view as the two amounts (`screen-2-after-change.png`). The red difference still needs the real version.

## 5. The outcome statement

> Reduce the average handling time of a claim without missing documents from **193 minutes to 150 minutes** for Sunita's claims team in the first pilot, by **31 March 2027**, without any claim above Rs 1 lakh being approved without Prakash's signature, and without any approval where the amount claimed differs from the bill.

The 150 comes from Day 6, with room to spare: 193 − 17 (no retyping) − about 41 (no supervisor on claims of Rs 1 lakh or less) = about 135 minutes. I promise 150 because that estimate is a best case. It also does not touch the biggest delay: claims with missing documents take about 64.5 hours, mostly waiting for the customer.

## 6. How I used the AI coding tool

I gave AI Studio's Build tool the brief with the three rules filled in. It built the three screens in about 2.5 minutes.

- **One thing it got wrong or left out, and how I found it:** it wrote the amounts message from the AI's two numbers alone, so C-1204 said "match" while the bill said Rs 1,30,350. I found it by opening C-1204 and reading the bill at the bottom of the page myself, then the AI handler found it too. Two smaller misses: the brief asked for the documents next to the amounts, but it put them below while the text said "on the right". And its `allowedActions(claim)` decides the buttons from status and amount only, never from whether the bill amount was found, so C-1208 can be sent for approval with no bill. The rules otherwise match my Day 6 flow: handler approves up to Rs 1 lakh, supervisor above, Send back returns the claim to Ready for assessment. One difference: "Document received" is a button the handler presses, with no proof the paper arrived.
- **The change request that worked best, word for word:** "On the AI summary screen (components/AiSummary.tsx), C-1204 says "The two amounts in the AI draft match" and shows Rs 1,45,000 for both, but the hospital bill in the customer's documents says NET PAYABLE: Rs 1,30,350. The handler cannot see the bill without scrolling down. Make one change to the Amounts check only: (1) never write that the amounts match; replace that sentence with "These are the AI's numbers. Check them against the bill total in the documents next to them." (2) Put the customer's documents in a column to the right of the Amounts check, so the bill is next to the two amounts without scrolling. Do not change the data, the rules, or the other screens."

  It worked because it named the screen and the file, said what I saw and what I wanted, and fenced off everything else.

**Lesson:** code an AI wrote can look finished and still be wrong in the one place that matters. I trusted it only after clicking every rule myself.
