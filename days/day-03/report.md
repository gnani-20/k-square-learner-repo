# Day 3 field report: ClaimDesk's server, built from code

**For:** Ramesh Iyer and the IT team at Meridian Mutual
**Setup:** one small AWS server (EC2 `t3.micro`, Mumbai region) running ClaimDesk, a "door" (an AWS security group: the firewall rule that decides who may reach the server), and a private storage bucket. All three are described in Terraform files. Terraform is a tool that reads these files and builds exactly what they describe.

---

## 1. Summary for Ramesh

**Could you rebuild it exactly?** Yes. I deleted everything, then rebuilt it from a fresh copy of the code in a new folder, the way your engineer would. Terraform planned "3 to add", built the server, the door and the bucket in **34 seconds**, and ClaimDesk came back on a new address.
**Who can open it?** Only the one internet address written in the settings file. When someone opened it to the whole internet by hand, `terraform plan` showed it straight away, and one `terraform apply` closed it again.
**What does not come back:** the data. The rebuilt server starts a new, empty database. Code rebuilds the setup, not the claims, so claims need their own backup.
**What to watch:** a small-looking settings change can quietly mean "delete the server and build a new one". Every plan must be read before anyone types `yes`.

---

## 2. What I did

### Job A: a home for claim documents

**My guess first:** the server and the door already exist, so adding one bucket should add exactly 1 thing.

**My "Plan: ..." line:**
```
aws_s3_bucket.documents will be created
Plan: 1 to add, 0 to change, 0 to destroy.
Apply complete! Resources: 1 added, 0 changed, 0 destroyed.
documents_bucket = "claimdesk-documents-e87d3ed0ba6c79f436e9d6488c"
```
My guess was right. Terraform compares the code with what it remembers it has already built (its *state*), so it only builds what is missing and leaves the running server alone.

**Why it matters to Meridian:** customers' damage photos get a private home (S3 buckets are private by default) that is separate from the server. If the server is replaced, which Job D shows can happen from one small settings change, the documents are not lost with it. And because the bucket is in code, your team can rebuild it the same way, with no clicking in the console.

### Job B: somebody left the door open

I played the colleague: I added a rule by hand that lets anyone (`0.0.0.0/0`) reach the web page. Before that, a machine outside the allowed address could not connect at all; after it, the same machine got the page (HTTP `200`).

**What `terraform plan` showed me on "Monday":**
```
~ resource "aws_security_group" "door" {
    ~ ingress = [
        - {
            - cidr_blocks = [
                - "0.0.0.0/0",
            - from_port   = 80
Plan: 0 to add, 1 to change, 0 to destroy.
```
The `~` means "change in place" and the `-` in front of `0.0.0.0/0` means "this rule is not in the code and will be removed". This gap between the code and the real world is called **drift**. After `terraform apply` ("0 added, 1 changed, 0 destroyed"), the next plan said **"No changes. Your infrastructure matches the configuration."** and the outside machine could no longer connect.

**Close it at once, or ask first?** For a door open to the whole internet on a system with customer data, I would close it at once, because every hour it stays open is a risk, and then tell the team straight away. But at a real client I would first spend two minutes asking:
- Who opened it, and is someone relying on it right now (a demo, a partner, a support call)?
- Is there a ticket or an approved change behind it?
- If it is needed, which *specific* address should be allowed, so we can put that in the code instead?

The real fix is not just closing it: whatever is genuinely needed goes into the code, so the code stays the single source of truth.

### Job C: the handover test

I played Kavya, a new engineer with only the files. I deleted everything (`terraform destroy`: "3 destroyed": the server, the door and the bucket), took a fresh copy of the code into a new folder (`~/handover`), made my own settings file from the example, and rebuilt.

One thing had to be copied by hand first: `storage.tf`, the bucket file from Job A. I had never put it in Git, so a fresh copy would not have had it. **A file that only I have is not handed over.**

**How long the rebuild took:** `Plan: 3 to add` → `Apply complete! Resources: 3 added` in **real 0m34.373s** (about 34 seconds for Terraform). The app itself then needs a few minutes on the new server to install and start.

**What came back, and what did not:**
- **Came back:** the server, the door with the same rule, the private bucket and ClaimDesk itself, on a new address. The new server's start-up log ended with `ClaimDesk step 4 of 4: start the app` and `ClaimDesk is ready`, about 75 seconds after it booted.
- **Did not come back:** the data. The start-up log shows `ClaimDesk step 3 of 4: start the database`: the new server creates a brand-new, empty database, so `GET /claims` starts from an empty list, `[]`. The old database lived on the old server's disk and was deleted with it. **Code is not a backup of data.** The bucket also got a new name (`claimdesk-documents-38c5…`), so anything stored in the old bucket would be gone too.

### Job D (extra): a dangerous plan

Ramesh asked for a tiny change: the app should say `demo` instead of `dev`. I added one line, `app_env = "demo"`, and ran a plan:
```
-/+ destroy and then create replacement
  # aws_instance.claimdesk must be replaced
      ~ user_data = <<-EOT # forces replacement
Plan: 1 to add, 0 to change, 1 to destroy.
```
`-/+` means Terraform would **delete the server and build a new one**, because the setting is passed in when the server first starts (`user_data`). Since the database lives on that server, every claim would be lost. I did not apply it. I removed the line, and the plan went back to "No changes". One word in a settings file, one very big effect: this is why every plan gets read before anyone types `yes`.

### Clean-up: nothing left running

A server that keeps running costs money even at night, and we have the code, so it can all come back in about a minute. At the end of the day I deleted everything:
```
Plan: 0 to add, 0 to change, 3 to destroy.
aws_s3_bucket.documents: Destruction complete after 1s
aws_instance.claimdesk: Destruction complete after 31s
aws_security_group.door: Destruction complete after 1s
Apply complete! Resources: 0 added, 0 changed, 3 destroyed.
```
Then I checked AWS directly, not just Terraform: **0** servers running in the Mumbai region, and **0** claim-document buckets left. Both Terraform folders (`~/day3/server` and `~/handover/server`) now remember **0** resources.

### Results at a glance

| Check | Result |
|---|---|
| Add one bucket to a running setup | `Plan: 1 to add, 0 to change, 0 to destroy` (my guess of 1 was right) |
| Catch a change made by hand | `terraform plan` showed `- "0.0.0.0/0"` and `1 to change`; after the fix: `No changes` |
| Rebuild from a fresh copy, without me | `Plan: 3 to add` → `3 added` in **34.4 s**; the server log says `ClaimDesk is ready` |
| What a rebuild does **not** bring back | The claims: a new, empty database (`[]`) |
| A "tiny" settings change | `-/+ … must be replaced` (server deleted and rebuilt), so not applied |
| End of day | `3 destroyed`; 0 servers, 0 buckets left |

---

## 3. One risk I see

**The claims database lives on the server's own disk.**

- **What could go wrong:** the server gets replaced. That can come from a harmless-looking settings change (Job D), a rebuild (Job C), or AWS retiring the hardware.
- **How bad:** very bad. Every claim and its history is lost, with no way to get it back, and 40 claims handlers cannot work.
- **What I would check first:** whether any backup of the database exists today, and when one was last restored successfully. Then I would move the data off the server, to a managed database (Amazon RDS with automatic daily backups) or at least a separate data disk with scheduled snapshots, so the server can be rebuilt at any time without touching the data. I would also add a rule to the review process: any plan that shows `-/+` on the server needs a second person's approval.

---

## 4. How I used AI

**The most useful question I asked, and what I learned:**
*"Why does `terraform plan` show 1 to add and not rebuild the server?"* (Job A) I learned that Terraform keeps a **state** file, its memory of what it has built, and compares three things: the code, the state and the real AWS account. It only acts on the differences. The same comparison is what catches drift in Job B: the real door no longer matched the code.

**One thing the AI told me that I checked in my own terminal, and what I found:**
The AI said `terraform plan` only *reads* and never changes anything, so it is always safe to run. I checked this in Job D: the plan said "1 to destroy", but afterwards `terraform state list` still listed the server, and its server ID was exactly the same as right after the rebuild. Nothing changes until an `apply`.

---

## 5. One problem I hit

**What I saw:** in Job B, the command that opens the door by hand failed with
`InvalidGroup.NotFound: The security group 'sg-…' does not exist`,
even though Terraform had just created that door and printed its ID.

**What it meant:** the door *did* exist, but in a different region. Terraform's files build everything in **Mumbai** (`region = "ap-south-1"` in `main.tf`), while the AWS command line on my VM uses **us-east-1** by default (`aws configure get region`). The command was looking in the wrong place.

**How I fixed it:** I ran the same command with `--region ap-south-1`. It returned `True`, and the rest of Job B worked. Lesson for the team: always say the region explicitly in scripts and runbooks, or set it once (`AWS_REGION`) to match the Terraform code, so a hand-run command and the code look at the same place.

I also hit a full disk on my working VM ("no space left on device" while Terraform downloaded its AWS plugin). I cleared Docker's build cache and old package downloads, and set Terraform to keep **one shared plugin folder** (`TF_PLUGIN_CACHE_DIR`), so the handover copy reused the same plugin instead of downloading another one.
