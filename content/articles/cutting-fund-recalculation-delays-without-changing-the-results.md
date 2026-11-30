---
title: Cutting fund recalculation delays without changing the results
slug: cutting-fund-recalculation-delays-without-changing-the-results
type: case-study
description: At Black Mountain Fund, production recalculations ran more than 50% faster with unchanged figures. Performance at peak load still needed confirmation.
date: 2026-11-30
updated: 2026-11-30
status: draft
audience: Fund executives, COOs, asset managers and operators
primary_keyword: fund recalculation performance
secondary_keywords:
  - fund operations
  - recalculation delays
  - fund reporting reliability
  - production performance validation
answer: At Black Mountain Fund, I narrowed a supporting calculation step to the fund being processed.[^E3][^E4] Production measurements showed an improvement exceeding 50%, with matching figures and no observed timeouts.[^E4] That evidence came from a quiet evening; performance during the busiest period still needed confirmation.[^E4]
hero_image: /images/articles/cutting-fund-recalculation-delays-without-changing-the-results.webp
hero_alt: Conceptual illustration of a fund recalculation with a clearly bounded supporting update
faq:
  - q: Did the faster recalculations produce different figures?
    a: The production comparison found that the calculated figures matched the previous results.[^E4]
  - q: Was the improvement confirmed during the busiest period?
    a: No. The reported measurements covered a quiet evening, leaving validation under the busiest conditions outstanding.[^E4]
  - q: What did Nolan change?
    a: I restricted a supporting update to the relevant fund, replacing a search through investor records belonging to every fund.[^E3][^E4]
cta: book
claims:
  - text: At Black Mountain Fund, repeated production recalculation failures left fund figures marked as recalculation pending.
    kind: outcome
    evidence:
      - E1
  - text: The recorded baseline median queue wait was 12 minutes.
    kind: metric
    evidence:
      - E2
  - text: Before the fix, some fund recalculations reached the timeout limit.
    kind: outcome
    evidence:
      - E2
      - E4
  - text: Nolan narrowed a supporting update to the fund being recalculated, replacing a search across all funds' investor records.
    kind: capability
    evidence:
      - E3
      - E4
  - text: Production fund recalculations were reported as more than 50% faster on every measured performance measure after the fix.
    kind: metric
    evidence:
      - E4
  - text: The calculated figures were unchanged after the fix.
    kind: outcome
    evidence:
      - E4
  - text: No recalculation timeouts were observed after the fix during the reported observation period.
    kind: outcome
    evidence:
      - E4
  - text: The production measurements came from a quiet evening, and performance during the busiest period remained unconfirmed.
    kind: metric
    evidence:
      - E4
evidence:
  - id: E1
    kind: worklog
    title: Black Mountain Fund private build record (worklog)
    date: 2026-10-29
    public: false
    ref: wl-2026-10-29-black-mountain-fund-33
  - id: E2
    kind: worklog
    title: Black Mountain Fund private build record (worklog)
    date: 2026-10-29
    public: false
    ref: wl-2026-10-29-black-mountain-fund-58
  - id: E3
    kind: worklog
    title: Black Mountain Fund private build record (worklog)
    date: 2026-10-29
    public: false
    ref: wl-2026-10-29-black-mountain-fund-57
  - id: E4
    kind: worklog
    title: Black Mountain Fund private build record (worklog)
    date: 2026-10-29
    public: false
    ref: wl-2026-10-29-black-mountain-fund-61
---

## Why were fund figures still pending?

At Black Mountain Fund, repeated production recalculation failures left fund figures showing “recalculation pending.”[^E1] For a fund manager or COO, that status leaves an immediate operational question: are the figures ready to use? The standard for the system should be a completed calculation whose result the organisation is prepared to rely on.

The recorded baseline had a median queue wait of 12 minutes.[^E2] Some recalculations also reached the timeout limit.[^E2][^E4] Queueing, execution and completion deserve separate attention in an executive review. A discussion about calculation speed should account for the whole request, including the period before processing begins and whether the calculation finishes.

I approached the problem with a narrow business objective: reduce the delay while preserving the meaning of the figures. For a fund calculation, correctness belongs in the acceptance criteria from the start. It should never become a qualification added after a performance headline has been agreed.

That distinction shaped the work. The question was where the system was doing unnecessary work, and how to remove that work without treating the calculation itself as expendable. The relevant decision belonged inside the existing process: examine what each recalculation required, then judge a proposed change against that requirement.

## What did I change?

I narrowed a supporting update to the fund being recalculated, replacing a search across investor records for every fund.[^E3][^E4] In business terms, the scope of the supporting work now matched the scope of the request.

The executive question behind that decision is straightforward: why should an operation concerning a particular fund require work across unrelated funds? There may be a valid dependency. If so, the owner of the system should explain it in terms the business recognises. “That is how the system works” is an incomplete answer.

I treated that boundary as the design decision to examine. For an executive approving similar work, a useful change description should identify the requested operation, the information it depends on and the reason for including anything beyond it. That is enough to scrutinise the proposal without reviewing implementation details.

The acceptance standard should be equally plain. Specify which behaviour is intended to change and which results must remain consistent. Agree on that distinction before reviewing measurements. Otherwise, an attractive performance report risks becoming the definition of success after the work is already done.

## What did production measurements show?

After the fix, production recalculations were reported as more than 50% faster on every measured performance measure.[^E4] The calculated figures were unchanged.[^E4] No timeouts were observed after the fix during the reported observation period.[^E4]

Those findings belong together in the assessment. Duration, result comparison and completion are separate acceptance questions. A report should give each an explicit answer, with enough context for the person responsible for operations to understand what was checked.

The measurements came from a quiet evening, and performance during the busiest period remained unconfirmed.[^E4] That limitation belongs alongside the result. It defines the conditions behind the evidence and the next validation question.

My conclusion is bounded by that observation window. I regard the production finding as evidence for the change under the conditions measured. Approval for the busiest operating period calls for an assessment under those conditions as well. The open question should have an owner and an agreed occasion for review, rather than disappear when the initial result looks good.

## What should you ask of your own organisation or vendor?

Start with the moment that matters to the business. When must a figure be ready, and what does “ready” mean? Ask the person accountable for fund operations to define that standard. A technical team should work against a business requirement that includes completion and an acceptable result.

Then ask for the baseline in terms that match that requirement. Request the waiting period, the processing duration and the failed or abandoned requests. Ask which part of the process each measurement covers. Avoid accepting an average without asking how the slowest requests were represented in the assessment.

Ask how result consistency will be checked. The proposal should name the comparison method and explain how discrepancies will be handled. Put this requirement in the brief, alongside performance, so nobody has to negotiate the importance of correctness after implementation.

Ask when the evidence was collected. A vendor should state the operating conditions behind a measurement, including the workload and the observation window. Your team should then decide whether those conditions represent the periods on which its commitments depend. Make the remaining validation explicit.

Finally, require a clear distinction between an observed result and an operating promise. Ask what has been measured, what remains open and who is responsible for closing that gap. Apply the same standard to an internal team and an outside supplier.

For a fund executive, this is a practical way to commission improvement: define the business deadline, preserve the required result, demand production evidence and review the conditions behind it. The decision to rely on a system deserves that level of clarity.
