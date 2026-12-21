# The sort: Meridian's claims process, step by step

For every step of the REAL process (what the log shows, not the procedure document), decide what it becomes.
Sort in this order, and stop at the first answer that fits:

1. **Delete:** do we need this step at all?
2. **Plain code:** can a simple rule or a form do it, the same way every time?
3. **AI:** does it need reading or judgement on messy text, where a small mistake can be caught?
4. **Person:** does it need a human decision, or does someone need to be accountable?

Queries 2 and 3 do not split Assessment or Supervisor approval in two: use the same numbers for both of their rows.

| Step (from the log) | Work today (min) | Wait before it today (min) | Becomes: delete / code / AI / person | Why, in one line |
|---|---|---|---|---|
| Data entry | 17 | 20 | **Delete** | The procedure says ClaimDesk records the claim automatically, so the handler is retyping it: 56 hours a month (query 7) |
| Policy check | 14 | 4 | **Code** | "Was the policy active on the incident date, and is this claim type covered?" is a lookup on policy data, the same rule every time |
| Document check | 8 | 664 (3 on claims without missing documents) | **Code** | The required documents are a fixed list per claim type, so the portal can refuse a claim until every slot is filled, stopping the missing-documents loop at the door |
| Request missing documents | 6 | 2 | **Code** | When something is missing, code sends the customer an automatic message naming exactly which document, the same day |
| Assessment: reading the documents | 18 | 25 | **AI** | Free-text emails, bills and scans in mixed languages need reading. AI drafts a summary with flags, and the handler checks it (Job E: right on amounts in 10/10 claims) |
| Assessment: deciding the amount | 18 | 25 | **Person** | Paying money and applying policy terms (e.g. claim 08's 2-year waiting period) needs an accountable human decision |
| Supervisor approval, claims up to Rs 1 lakh | 4 | 44 | **Delete** | The procedure says the handler approves these. 166 claims got an extra sign-off and a ~44-minute wait (query 6), plus 13 of the 14 send-backs |
| Supervisor approval, claims above Rs 1 lakh | 4 | 44 | **Person** | The procedure requires a second pair of eyes on large payouts: accountability, not automation |
| Payment instruction | 5 | 8 | **Code** | Built from the approved amount and the customer's bank details. Finance confirms the payment |
| Customer letter | 9 | 6 | **Code** | A template filled from the decision. No judgement needed, and the wording is the same every time |
