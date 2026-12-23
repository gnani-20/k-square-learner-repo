# Where the IT guide and the systems do not match

The IT guide (version 2.1, March 2022) has three mistakes. For each one: what the guide says, what I saw with the command I ran, and what would go wrong if we trusted the guide.

## Mismatch 1: the finance amount (found in class)

- **The guide says:** in the finance file, `amount` is "the premium received, in rupees (for example 14800)".
- **What I saw (and the command):** `grep MM-POL-23310 finance-drop/premiums_paid_2026-12-22.csv` gives `MM-POL-23310,2026-27,1845000,10/06/2026,FP-88103`. Read as rupees, Meena Pillai paid Rs 18,45,000 for a policy with a sum insured of Rs 5,00,000, which is impossible. The amount is in **paise** (1 rupee = 100 paise): 1845000 paise = **Rs 18,450**. Every row in the file is like this, for example Priya Nair's 1480000 = Rs 14,800, and the guide's own example of 14800 would be Rs 148. `python3 pull_claim.py C-1204` now divides by 100 and shows "Premium paid: Rs 18,450", and warns "CHECK THIS" if a premium is ever bigger than the sum insured.
- **What would go wrong if we trusted the guide:** every premium would look 100 times too big. Any check that compares premiums, refunds or amounts owed would be wrong by a factor of 100. In a payment or refund step, that is a direct money error.

## Mismatch 2: CustomerHub's copy of the policy start date

- **System:** CustomerHub (CRM), compared with PolicyMaster.
- **The guide says:** `policy_start` in CustomerHub "is a copy taken from PolicyMaster, and IT keeps it up to date, so the two systems always show the same start date. You can read it from either one."
- **What I saw (and the command):** `python3 pull_claim.py C-1208` (Sneha Kulkarni, knee replacement, Rs 3,40,000):
  - CustomerHub: `Policy start: 2021-10-01`
  - PolicyMaster: `Policy start: 01/10/2026`, with "Waiting periods: joint replacement 24 months"
  - The day and month match, but the year is five years apart, so the copy is not kept up to date.
- **Which one I trust:** PolicyMaster. The guide names it the "trusted source for: policies and what they cover", and CustomerHub only for "customer contact details". PolicyMaster's date also matches the policy schedule the customer sent (start date 1 October 2026), and the 2026 Finance payment (01/10/2026, receipt FP-88107).
- **What would go wrong if we trusted the guide:** with CustomerHub's date, the policy looks 5 years old, so the 2-year waiting period seems long over and a handler would approve the claim. With PolicyMaster's date, the surgery on 20/11/2026 came 7 weeks after the policy started, inside the 24-month waiting period, so the claim is not covered. Trusting the copy would cost Meridian **Rs 3,40,000** paid on a claim the policy does not cover. Our policy check says OK for C-1208 because it does not compare dates with waiting periods yet; that check is next.

## Mismatch 3: PolicyMaster's call limit

- **System:** PolicyMaster (policy system, in use since 2009).
- **The guide says:** "Call limit: 60 calls per minute for all users together."
- **What I saw (and the command):** `python3 check_limit.py`, run twice with a one-minute wait between: both times calls 1 to 10 were answered (about 1.0 s each) and calls 11 to 15 were refused with `429: TOO MANY CALLS. TRY LATER.` The real limit is **10 calls per minute**, one sixth of what the guide says.
- **What would go wrong if we trusted the guide:** on a busy Monday morning, about 25 handlers each opening a few claims, plus the branch offices, would go far past 10 calls a minute. Our program would get refusals and show handlers errors instead of claims, and we would also use up calls the branch offices need. A program built for 60 calls a minute would quietly fail most of the time. We need to call PolicyMaster less (for example, keep a short-lived copy of each policy we have already read) and to wait and retry politely after a 429.
