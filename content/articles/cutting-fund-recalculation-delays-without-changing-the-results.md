---
title: Why was one fund’s recalculation searching every fund?
slug: cutting-fund-recalculation-delays-without-changing-the-results
type: case-study
description: "A fund recalculation case study: pending figures, an update searching across every fund, and a faster production result with unchanged calculation outputs."
date: 2026-11-30
updated: 2026-11-30
status: draft
audience: Fund executives, COOs, asset managers and operators
primary_keyword: fund recalculation performance
secondary_keywords:
  - fund operations
  - recalculation delays
  - production performance
  - investor records
answer: A supporting step in fund recalculation searched investor records across all funds.[^E4] The work record called for a narrower update.[^E3] Subsequent production observations showed faster calculations, consistent figures and no timeouts, although those observations covered a quiet evening and still needed confirmation during the busiest period.[^E4]
hero_image: /images/articles/cutting-fund-recalculation-delays-without-changing-the-results.webp
hero_alt: Conceptual illustration of a fund calculation connected to investor records across multiple funds
faq: []
cta: book
claims:
  - text: Repeated production recalculation failures left fund figures marked “recalculation pending.”
    kind: outcome
    evidence:
      - E1
  - text: The baseline recorded a median queue wait of 12 minutes.
    kind: metric
    evidence:
      - E2
  - text: After each recalculation, a supporting step refreshed investor cost basis.
    kind: capability
    evidence:
      - E4
  - text: That step searched investor records across every fund, rather than restricting its search to the fund being recalculated.
    kind: capability
    evidence:
      - E4
  - text: The supporting step added about 2.5 minutes to every run, including small funds.
    kind: metric
    evidence:
      - E4
  - text: The production account attributed 26 of the 31 runs that reached the 15-minute limit to this step.
    kind: metric
    evidence:
      - E4
  - text: The recorded change request was to scope the investor cost-basis update to the fund being recalculated.
    kind: capability
    evidence:
      - E3
  - text: After the fix, the production report described recalculations as more than 50% faster on every measured performance measure.
    kind: metric
    evidence:
      - E4
  - text: The calculated figures were unchanged.
    kind: outcome
    evidence:
      - E4
  - text: No recalculations had timed out after the fix during the reported observation period.
    kind: outcome
    evidence:
      - E4
  - text: The measurements came from a quiet evening, and confirmation during the busiest period remained outstanding.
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

## Why were the fund figures still pending?

Repeated production recalculation failures left fund figures marked “recalculation pending.”[^E1] That status is the business problem at the centre of this case. The question for the person responsible for operations is immediate: are these figures ready to use? A performance discussion should begin there, before it becomes a discussion about the machinery behind the calculation.

The baseline recorded a median queue wait of 12 minutes.[^E2] Queue wait means the period before processing begins. It belongs beside processing duration in an account of a delayed calculation, but the distinction matters: a request can spend time waiting before the calculation itself gets a chance to run. I want that distinction visible whenever an operational complaint is translated into a performance brief.

The evidence does not identify a missed reporting deadline, a delayed approval or a particular team’s interrupted workflow. I cannot attach any of those consequences to this case. The documented operational symptom is sufficient to frame the work without inventing a downstream story. It also keeps the objective concrete: investigate the calculation process behind the pending status and assess the result in production.

## Why did the work extend beyond the relevant fund?

After each recalculation, a supporting step refreshed investor cost basis.[^E4] That step searched investor records across every fund, rather than restricting its search to the fund being recalculated.[^E4] This was the specific mismatch in the process: the request concerned a particular fund, while the supporting search reached across the wider collection of funds.

That mismatch is the memorable part of the case. The label “fund recalculation” makes the operation sound naturally bounded. Looking at the work inside it exposed a different boundary. A supporting activity deserves the same scrutiny as the main calculation, especially when its scope is broader than the business request that triggered it.

The supporting step added about 2.5 minutes to every run, including small funds.[^E4] The production account attributed 26 of the 31 runs that reached the 15-minute limit to this step.[^E4] Those observations made the search scope a concrete target for the performance work. They connected a particular activity to the slowest recorded runs, rather than leaving the investigation at the level of a general complaint about speed.

The recorded change request was to scope the investor cost-basis update to the fund being recalculated.[^E3] That instruction states the intended boundary clearly. It is also the limit of what that item establishes: it records the requested change, without identifying who implemented it. I keep that distinction because a task description and a production observation answer different questions.

## What did production show after the fix?

After the fix, the production report described recalculations as more than 50% faster on every measured performance measure.[^E4] That is the supported performance headline. The supplied results do not give separate post-fix queue and processing measurements, so there is no precise before-and-after comparison for either component to publish here. In particular, the headline should not be converted into a specific reduction in the earlier queue-wait baseline.

The calculated figures were unchanged.[^E4] This is the comparison I use to judge the reported result alongside speed. The business request was still a fund calculation, and an assessment of that work has to address its output. A shorter duration alone would leave the central question unanswered: what happened to the result the organisation asked the system to produce?

No recalculations had timed out after the fix during the reported observation period.[^E4] Completion deserves its own place in the account. It answers a different question from how quickly a completed run finished. For an executive reviewing the work, both belong in the decision about whether the production result addresses the original operational problem.

The measurements came from a quiet evening, and confirmation during the busiest period remained outstanding.[^E4] That condition belongs beside the findings. It defines the observation window behind the result and the remaining validation work. I regard that as part of a clear production report: state the finding and its operating conditions together, so the reader can assess the evidence without having to discover the qualification elsewhere.

## What should you ask before commissioning similar work?

My practical commissioning question is: does the scope of the work match the scope of the business request?

Ask for an explanation in terms your operations team recognises: the request, the records it needs and the reason for reaching beyond them. That gives the discussion a concrete subject without requiring an executive to inspect implementation details.

For a similar brief, I want the proposed boundary expressed before the performance headline. Then the production assessment can address duration, completion and the required output. That is the useful lesson from this case: examine the work surrounding a calculation as carefully as the calculation itself.
