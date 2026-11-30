---
title: Why was a fund calculation searching across every fund?
slug: cutting-fund-recalculation-delays-without-changing-the-results
type: case-study
description: "A fund recalculation case: pending figures, an update reaching across every fund, and faster production runs with unchanged results during a quiet evening."
date: 2026-11-30
updated: 2026-11-30
status: draft
audience: Fund executives, COOs, asset managers and operators
primary_keyword: fund recalculation performance
secondary_keywords:
  - fund operations
  - recalculation delays
  - investor cost basis
  - calculation reliability
answer: A supporting investor update searched across all funds when recalculating a particular fund.[^E4] The requested correction narrowed that scope.[^E3] Following the fix, production measurements showed more than 50% faster recalculations, unchanged figures and no observed timeouts. Those findings covered a quiet evening; peak-period confirmation remained open.[^E4]
hero_image: /images/articles/cutting-fund-recalculation-delays-without-changing-the-results.webp
hero_alt: Conceptual illustration contrasting a search across many funds with a search confined to the relevant fund
faq:
  - q: What made the recalculations slow?
    a: An investor cost-basis update searched across all funds and added about 2.5 minutes per run, even for small funds. The production account attributed 26 of the 31 runs reaching the 15-minute limit to that step.[^E4]
  - q: Did the improvement change the calculated figures?
    a: The reported production comparison found the figures unchanged. It also recorded faster recalculations without observed timeouts after the fix, although testing during the busiest period remained outstanding.[^E4]
cta: book
claims:
  - text: Repeated production recalculation failures left fund figures marked “recalculation pending.”
    kind: outcome
    evidence:
      - E1
  - text: After each recalculation, an investor cost-basis update searched investor records across every fund instead of restricting its search to the fund being recalculated.
    kind: capability
    evidence:
      - E4
  - text: The supporting update added about 2.5 minutes to every run, including small funds.
    kind: metric
    evidence:
      - E4
  - text: The production account attributed 26 of the 31 runs that reached the 15-minute limit to the supporting update.
    kind: metric
    evidence:
      - E4
  - text: The requested correction was to restrict the investor cost-basis update to the fund being recalculated.
    kind: capability
    evidence:
      - E3
  - text: Following the fix, production recalculations were reported as more than 50% faster on every measured performance measure.
    kind: metric
    evidence:
      - E4
  - text: The calculated figures were unchanged after the fix.
    kind: outcome
    evidence:
      - E4
  - text: No recalculations had timed out after the fix during the reported observation period.
    kind: outcome
    evidence:
      - E4
  - text: The production measurements covered a quiet evening, and confirmation during the busiest period remained outstanding.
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

## Why were the figures still pending?

Repeated production recalculation failures left fund figures marked “recalculation pending.”[^E1] For a fund executive or operator, that raises an immediate question: can this calculation be treated as finished? That question belongs at the centre of the brief, ahead of any discussion about technical performance.

I start with the business object: the fund whose figures need recalculating. Then I ask what must happen before that request counts as complete. The distinction matters when commissioning work. A calculation request has a purpose, and the acceptance criteria should describe that purpose in language the operations team recognises.

“Make the system faster” is too loose a brief. Which operation needs attention? What marks its completion? Which figures must remain consistent? These questions give the builder a concrete target and give the executive a way to judge the answer without inspecting the implementation.

In this case, the useful investigation concerned the work attached to a fund recalculation. I wanted the explanation to account for the supporting activities as well as the calculation itself. The name of an operation should never substitute for examining what it actually asks the system to do.

## Why did the search extend beyond the relevant fund?

After each recalculation, an investor cost-basis update searched investor records across every fund instead of restricting its search to the fund being recalculated.[^E4] The business request supplied the natural boundary for examining that step: which fund was this request about, and why should the search reach beyond it?

The supporting update added about 2.5 minutes to every run, including small funds.[^E4] The diagnostic question was therefore more specific than whether a large fund required substantial processing. It was whether the supporting work had a justified relationship to the requested calculation.

The production account attributed 26 of the 31 runs that reached the 15-minute limit to this step.[^E4] That finding gave the correction a concrete target. I would ask for that connection before approving a broad performance project: identify the activity, explain why it belongs in the operation, and connect it to the observed failure.

The requested correction was to restrict the investor cost-basis update to the fund being recalculated.[^E3] This was a narrowly stated change request. Its acceptance criteria should preserve the meaning of the investor update while checking the effect of its revised scope. Restricting work requires a business reason for the boundary, just as extending work does.

## What changed in production?

Following the fix, production recalculations were reported as more than 50% faster on every measured performance measure.[^E4] The calculated figures were unchanged.[^E4] No recalculations had timed out after the fix during the reported observation period.[^E4] These observations came from a quiet evening; confirmation during the busiest period remained outstanding.[^E4]

I judge that combination against the original operation. Duration answers how long the request takes. Completion answers whether it finishes. Output consistency answers whether the performance work preserves the required calculation. An acceptance review should address each question explicitly, with the operating conditions beside the findings.

The remaining validation request is straightforward: repeat the comparison during representative demand. Agree what constitutes that demand with the people responsible for operations before selecting the observation window. Their busiest period should be part of the brief, rather than an assumption left to the builder.

For a fund executive, the review need not become a technical demonstration. Ask for the operation being assessed, the conditions of the comparison and the resulting figures. Keep the discussion attached to the original business request. A performance percentage is useful evidence, but it should sit within that account of the operation.

## What should you ask your builder to demonstrate?

My concrete request is this: identify which records each supporting step touches, then demonstrate completion, duration and output consistency under representative load.

Ask for the explanation around a business object your team already understands: a fund, an investor or a calculation request. For each supporting activity, require a reason for its reach. If it touches records outside the requested operation, ask what business rule requires that wider scope. Keep the answer specific enough for an operator to challenge.

Then make the demonstration part of acceptance. Name the workload with your operations team, agree how completion will be recognised, and specify which outputs will be compared. Ask the builder to present the findings together, so the decision rests on the whole operation.

That is the request I bring to this kind of review. Start with the records the business request concerns. Require an explanation for every extension beyond them. Finish with an observed comparison under conditions your team recognises. The executive’s role is to make those boundaries and acceptance questions explicit.
