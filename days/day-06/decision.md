# Decision: what we will solve for Meridian Mutual

Write this for the COO. Short and plain. Every number comes from your queries.

1. **The business problem, in one sentence:** A complete claim takes about 3 hours, but only 77 minutes of that is work. Most of the rest is claims waiting in queues, plus one step nobody asked for and a supervisor sign-off on small claims the procedure doesn't require. Meanwhile, a fifth of claims sit for days waiting for missing documents.
2. **Today (the baseline, from the log):**
   - A claim without missing documents (query 4) takes **193** minutes in total, of which **77** minutes are work and **116** minutes are waiting (**60%** of the time is waiting).
   - The longest wait on such a claim is before **Supervisor approval** (about **44** minutes). Ignore Document check here: its average is pulled up by the missing-documents loop (query 5).
   - **44** of 200 claims went round the missing-documents loop, and took about **64.5** hours each.
   - The supervisor signed **166** claims of Rs 1 lakh or less, which the procedure says do not need a supervisor.
3. **The new process (to-be), in 3 to 5 lines:**
   - **Delete:** the manual *Data entry* step (ClaimDesk already records the claim; 56 handler hours in the month, query 7), and supervisor sign-off for claims of Rs 1 lakh or less.
   - **Plain code:** the required-documents checklist at intake, with an automatic, specific request for anything missing; the policy-active check; the payment instruction; and the customer letter from a template.
   - **AI:** reads the claim documents and gives the handler a summary with flags (tested on 10 claims in Job E).
   - **A person decides:** the amount and the approval (handler), and claims above Rs 1 lakh (supervisor). AI never approves or rejects.
   - **Best-case estimate (query 8):** a complete claim drops from **193** to **111** minutes (**42%** faster) from the two deletions alone, before any AI.
4. **How we will know it worked:** the average total minutes for a claim without missing documents (query 4, today **193**), measured again on the next month's log. Second number to watch: how many claims go round the missing-documents loop (today **44 of 200**).
