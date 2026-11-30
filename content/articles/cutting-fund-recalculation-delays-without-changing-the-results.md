---
title: Why was a fund recalculation searching every fund?
slug: cutting-fund-recalculation-delays-without-changing-the-results
type: case-study
description: A fund recalculation investigation traced delays to an update searching across every fund, then recorded faster production runs with unchanged figures.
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
answer: A supporting investor update searched across funds during an individual fund’s recalculation.[^E4] The requested correction targeted that scope.[^E3] After the fix, production recalculations were over 50% faster, with matching figures and no observed timeouts. The observations covered a quiet evening; confirmation under the busiest conditions remained outstanding.[^E4]
hero_image: /images/articles/cutting-fund-recalculation-delays-without-changing-the-results.webp
hero_alt: Conceptual illustration of a fund recalculation with supporting work reaching across unrelated funds
faq: []
cta: book
claims:
  - text: At Black Mountain Fund, I used read-only production checks to investigate repeated recalculation failures while fund figures were showing “recalculation pending.”
    kind: outcome
    evidence:
      - E1
  - text: After each recalculation, a supporting investor cost-basis update searched investor share records across every fund instead of restricting its search to the fund being recalculated.
    kind: capability
    evidence:
      - E4
  - text: The supporting update added about 2.5 minutes to every run, including small funds.
    kind: metric
    evidence:
      - E4
  - text: The production account attributed 26 of the 31 runs that reached the 15-minute limit to that update.
    kind: metric
    evidence:
      - E4
  - text: The correction I requested was to restrict the investor cost-basis update to the fund being recalculated.
    kind: capability
    evidence:
      - E3
  - text: After the fix, production recalculations were reported as more than 50% faster.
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

## Why were fund figures still pending?

At Black Mountain Fund, I used read-only production checks to investigate repeated recalculation failures while fund figures were showing “recalculation pending.”[^E1]

That status was the business problem. The investigation needed to explain what stood between requesting a recalculation and getting a completed result. Calling the issue “slow calculations” would have named a symptom without identifying the work responsible.

For this case, the useful distinction is between the calculation an operator requests and the supporting activities attached to it. The business request concerns a particular fund. That gives the investigation a concrete boundary: examine what happens for that fund, including the work that follows the calculation.

## Why did the supporting update reach across every fund?

After each recalculation, a supporting investor cost-basis update searched investor share records across every fund instead of restricting its search to the fund being recalculated.[^E4]

The important finding was the mismatch between the requested operation and the reach of its supporting work. “Recalculate this fund” describes a bounded business task. The update attached to that task had a much wider scope.

The supporting update added about 2.5 minutes to every run, including small funds.[^E4] Fund size therefore belonged in the explanation: the delay was attached to the supporting activity even when the requested fund was small.

The production account attributed 26 of the 31 runs that reached the 15-minute limit to that update.[^E4] That connected the excessive scope to observed failures to finish within the limit. It supplied a specific target for the correction, beyond a general request to improve performance.

## What correction did I request?

The correction I requested was to restrict the investor cost-basis update to the fund being recalculated.[^E3]

I framed the request around the business object already named by the operation. The fund provided the boundary; the supporting update was the activity to examine against it. That is a concrete decision an operator can understand without reviewing the implementation.

The distinction also keeps the change accountable. There is a particular activity under review and a particular reason for narrowing its reach. The question becomes whether its scope matches the recalculation it supports.

## What changed in production, and what should an executive take from it?

After the fix, production recalculations were reported as more than 50% faster.[^E4] The calculated figures were unchanged.[^E4] No recalculations had timed out after the fix during the reported observation period.[^E4] The production measurements covered a quiet evening, and confirmation during the busiest period remained outstanding.[^E4]

Read those findings together: elapsed time, calculated output, observed timeouts and the conditions of observation. Each answers a different part of the operational question. Keep the outstanding busiest-period check attached to the result when assessing the work.

My executive takeaway is specific: require supporting work to match the fund your team requested. When a vendor proposes a performance correction, ask them to explain that boundary in business terms and show why any work beyond it belongs.
