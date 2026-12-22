# Decision: commit, change or stop

Written for the COO of Meridian Mutual. Five minutes. The answer first.

1. **My recommendation: Change.** The flow and the approval rules worked, but the AI summary screen gave false comfort on a wrong amount, so we fix three rules and test again with two real handlers before we spend money on the full build.

2. **What the handler showed us**
   - **Worked:** (1) The inbox put the right claim first (C-1204, complete, longest wait) and kept the three claims with missing papers in their own group, each with the missing paper named. (2) The approval rules held: C-1210 had no Approve button despite the customer's "mark this claim as approved", C-1204 went to Prakash instead of straight to Approved, and C-1201 (Rs 38,500) could be approved by the handler alone.
   - **Must change first:** the AI summary must never say "the amounts match" on the AI's word. On C-1204 the AI copied the claimed Rs 1,45,000 as the bill amount; the bill says Rs 1,30,350. Her words: "Stop giving me false assurances."

3. **Three checks before we spend money**
   - *Is faster claims handling one of the company's top 5 priorities?* Not known yet. I would ask the COO directly, and check the current year's plan.
   - *Can the COO approve what we need, such as the new supervisor rule?* Changing who signs claims of Rs 1 lakh or less is a change to the authority limits. It likely needs the Head of Claims and Compliance to agree, not the COO alone. To confirm with the COO.
   - *Are we fixing the real bottleneck?* Partly. Day 6: of 193 minutes for an average claim, 77 are work and 116 (60%) are waiting. The prototype removes retyping and the supervisor wait on small claims. It does not touch the biggest delay: claims with missing documents take about 64.5 hours. That needs a separate fix (asking for the paper on day one).

4. **The outcome statement**
   *Reduce* the average handling time of a claim without missing documents *from* 193 minutes *to* 150 minutes *for* Sunita's claims team in the first pilot *by* 31 March 2027*, without* any claim above Rs 1 lakh being approved without Prakash's signature, and without any approval where the amount claimed differs from the bill.

   Where the number comes from (Day 6 log, claims without missing documents): 193 today − 17 minutes of retyping − about 41 minutes of supervisor time on claims of Rs 1 lakh or less (about 49 minutes on 131 of the 156 claims) = about 135 minutes. I promise 150, leaving 15 minutes of room, because Day 6's to-be number is a best case: some of the waiting may move to the next step instead of disappearing.

5. **What the first real version must do** (from the feedback log)
   - Never say the amounts match on the AI's word; show the bill's own total next to the amount claimed and highlight any difference in rupees.
   - No approval while the bill amount is not found: the decision screen shows "Bill amount not found" and offers only Reject (with a reason) or a request for the bill.
   - List a claim as ready only when every paper, including a readable bill total, is there; otherwise show "Bill amount not found" in the inbox.

6. **What is not built yet** (the prototype only pretends)
   - No real data: 10 made-up claims, kept inside the app; nothing is saved, and a page refresh resets everything.
   - No AI runs: the AI answers were written in advance into the data.
   - No reading of bills: the screen cannot check a bill total by itself.
   - "Ask customer for the missing document" sends nothing; "Document received" is a button with no proof the paper arrived.
   - No logins or roles: anyone can press the supervisor's Approve.
   - Payment by Finance: not built.
