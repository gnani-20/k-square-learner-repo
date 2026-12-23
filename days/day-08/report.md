# Day 8 field report: Meridian's systems

For the COO of Meridian Mutual. Every fact comes from a command I ran (named in brackets) or from Farhan's IT guide (version 2.1, March 2022).

---

## 1. Summary for the COO

Our program now pulls one claim from all four systems behind the claims team onto one page, and ends with a policy check: OK or STOP. It does in seconds what takes a handler about 14 minutes today. It gave the right answer on the four claims we tested.

While building it, we found that the IT guide no longer matches the systems in three places. One of them matters for money right now: the customer system holds an old copy of the policy start date. On claim C-1208 that copy would have led to paying **Rs 3,40,000** on a knee replacement the policy does not yet cover.

**The one thing to know before we build:** for every piece of data, we read only from the system that owns it, never from a copy.

## 2. The four systems, in one line each

- **ClaimDesk** (claims system): every claim and its status. Our program reads it through its official API, a door built for programs, and it answers at once.
- **CustomerHub** (CRM, the customer records system): names, cities and phone numbers. It also keeps a copy of each policy's start date, and that copy can be wrong.
- **PolicyMaster** (policy system since 2009): the real record of every policy, what it covers and its waiting periods. It is slow (about 1 second per answer) and allows only 10 calls a minute for everyone together.
- **Finance file** (from FinPay): FinPay has no API, so each night at 2 am it drops a file of premiums paid. That means the data is up to a day old, and the amounts are in paise.

## 3. The three mismatches, and why they matter for claims

1. **Premium amounts are in paise, not rupees** (`grep MM-POL-23310 finance-drop/premiums_paid_2026-12-22.csv` shows 1845000). The guide says rupees, which would make Meena Pillai's premium Rs 18,45,000 on a Rs 5,00,000 policy. It is really Rs 18,450 (100 paise = 1 rupee). Trusting the guide would make every amount 100 times too big. Our program now divides by 100, and warns if a premium is ever bigger than the sum insured.
2. **CustomerHub's policy start date is not kept up to date** (`python3 pull_claim.py C-1208`). The guide says it always matches PolicyMaster. For C-1208, CustomerHub says 2021-10-01 and PolicyMaster says 01/10/2026.
3. **PolicyMaster allows 10 calls a minute, not 60** (`python3 check_limit.py`, run twice a minute apart). Both times, calls 1 to 10 were answered and 11 to 15 were refused ("429: too many calls"). With about 25 handlers and the branch offices sharing it, a program built for 60 calls a minute would fail on a busy Monday morning and take calls away from the branches.

Full proof for each is in `mismatches.md`.

## 4. Trusted sources

**We trust PolicyMaster for the policy start date.** It is the original record, and the guide names it the trusted source for policies. CustomerHub only holds a copy for sales staff. PolicyMaster's date also matches the policy schedule Sneha Kulkarni sent (start date 1 October 2026), and her first premium payment on 01/10/2026 in the Finance file.

**What would have happened to C-1208:** her policy has a 24-month waiting period for joint replacement.
- **With CustomerHub's date (2021):** the policy looks five years old, so the claim looks covered, and a handler would approve **Rs 3,40,000**.
- **With PolicyMaster's date (2026):** the surgery on 20 November 2026 came seven weeks after the policy started, inside the waiting period, so it is not covered.

**What our check still misses:** our policy check says OK for C-1208, because today it checks only three things: the claim is ready, the policy is active, and a premium was paid. Comparing the surgery date with the waiting periods, using PolicyMaster's date only, is the next check to add. So is checking that the patient is a covered member (on C-1203, the patient is the customer's father, who is listed on the policy).

The trusted source for each piece of data, agreed in `systems-map.md`:

| Data | Trusted source |
|---|---|
| Claim status | ClaimDesk |
| Customer's phone | CustomerHub |
| Policy start date | PolicyMaster |
| Premium paid | Finance file |

## 5. What we still need from IT

The message in `message-to-it.md` asks Farhan three short questions:
- Is the finance amount in paise for every row?
- Which start date is right, and how often is the CustomerHub copy refreshed?
- What is the real PolicyMaster call limit, and how much of it may we use without hurting the branch offices?

We also ask for read-only access for the next two weeks, ideally a test copy of PolicyMaster, ending on 8 January 2027. And we would like time with Raghav Iyer, the only person who knows PolicyMaster well, before we connect to it for real.

**How I used AI:** I used an AI assistant to write the two new checks in the program and to draft these notes. I checked each result myself: I ran the program on C-1201, C-1202, C-1203, C-1204, C-1206 and C-1208. I also ran a test with a policy that is not active and a payment that is missing, and it said STOP with both reasons. Every number in this report comes from those runs, the finance file or the IT guide.
