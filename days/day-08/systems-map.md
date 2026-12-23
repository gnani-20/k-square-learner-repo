# Meridian's systems map

One block for each system. Written from what I saw with `pull_claim.py` and `check_limit.py`, and from the IT guide where I checked it.

**The connection ladder (best first):**

1. **Official API:** the system answers programs on purpose. It is the owner's promise.
2. **Database copy:** read-only, from a copy of the database, never the live one.
3. **File drop:** the system puts a file in a folder on a schedule.
4. **Screen automation:** a robot clicks the screens like a person. Only if nothing else exists.

**Exit plan:** if this connection stops working, or the system changes, what do we do?

---

## ClaimDesk

- **What it holds:** every claim: claim id, customer id, policy number, type, amount claimed, incident date, date received and status.
- **Trusted source for:** claims and their status.
- **Owner (who says yes to access):** Claims Operations (technical contact: the IT team).
- **How we connect (ladder step and how):** step 1, official API. Web API in JSON: `GET /claims/{claim_id}`. It answered at once (0.0 s).
- **How fresh is the data:** live. Handlers change the status by hand, so it is as fresh as their last click.
- **Does the IT guide match what you saw?** Yes. The fields and the call are as the guide says, including the date received (C-1204: received 2026-11-06).
- **Exit plan:** read only, and keep the claim id in everything we store, so we can always go back to ClaimDesk. If the API changes, handlers keep working in ClaimDesk as today while we update our program.

## CustomerHub

- **What it holds:** customers: id, name, city, phone, the date they became a customer, and a list of their policies with a copied start date.
- **Trusted source for:** customer contact details (name, city, phone). Not for policy dates.
- **Owner (who says yes to access):** Sales and Service.
- **How we connect (ladder step and how):** step 1, official API. Web API in JSON: `GET /customers/{customer_id}`. It answered at once (0.0 s).
- **How fresh is the data:** contact details are live. The copied `policy_start` is not kept up to date: for C-1208 it says 2021-10-01, while PolicyMaster says 01/10/2026.
- **Does the IT guide match what you saw?** No, for `policy_start` (Mismatch 2). The rest matched.
- **Exit plan:** use CustomerHub only for contact details, never for policy dates. If it is down, the claim page still works without the phone number.

## PolicyMaster

- **What it holds:** every policy: number, holder, product, status, start date, sum insured, members covered and waiting periods.
- **Trusted source for:** policies and what they cover, including the start date.
- **Owner (who says yes to access):** Underwriting. Technical contact: Raghav Iyer, the only person who knows this system well.
- **How we connect (ladder step and how):** step 1, official API, but an old one: a web service in XML, `GET /policy?no={policy_no}`, dates in DD/MM/YYYY. Read only: the guide says no new program may write to it.
- **How fresh is the data:** live, but slow (about 1 second per call) and limited to **10 calls per minute** for everyone together (I tested it; the guide says 60).
- **Does the IT guide match what you saw?** No, for the call limit (Mismatch 3). The fields and date format matched.
- **Exit plan:** call it as little as possible. Keep a short-lived copy of each policy we read, wait and retry after a "429 too many calls" answer, and never block a handler because PolicyMaster is busy: show "policy details loading" and let her go on. Agree with Raghav and Underwriting before going live, because they are a single point of knowledge.

## Finance file (from FinPay)

- **What it holds:** this year's premiums received, one row per payment: policy number, period, amount, date paid, receipt number.
- **Trusted source for:** money received.
- **Owner (who says yes to access):** Finance.
- **How we connect (ladder step and how):** step 3, file drop. FinPay has no API. A CSV file lands every night at 2 am in the shared `finance-drop` folder, named `premiums_paid_YYYY-MM-DD.csv`. We read the newest file.
- **How fresh is the data:** up to one day old. Payments made today show up tomorrow.
- **Does the IT guide match what you saw?** No, for the amount unit: it is in paise, not rupees (Mismatch 1). The file name, columns and date format matched.
- **Exit plan:** check every night that a new file arrived and that the amounts are sensible (a premium bigger than the sum insured means the unit changed). If the file is late or looks wrong, show "premium not confirmed" instead of guessing, and a handler checks FinPay as today. Longer term, ask Finance for a read-only API or a database copy.

---

## The decision: one trusted source for each piece of data

| Piece of data | Trusted source | Why |
|---|---|---|
| Claim status | ClaimDesk | Handlers change the status there; the guide names it the trusted source for claims and their status. |
| Customer's phone | CustomerHub | The guide names it the trusted source for contact details; it is the CRM that Sales and Service keep current. |
| Policy start date | PolicyMaster | The original record of the policy and the guide's trusted source for policies. CustomerHub only holds a copy, and the copy was wrong for C-1208 (2021 instead of 2026). |
| Premium paid | Finance file (FinPay) | The only record of money received. Read the amount as paise and divide by 100. |
