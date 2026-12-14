---
title: Connect loan reviews to the properties securing the debt
slug: connect-loan-reviews-to-the-properties-securing-the-debt
type: case-study
description: At Triten, I connected loan reviews to property collateral records and verified the result in production, with incomplete coverage kept visible for executives.
date: 2026-12-14
updated: 2026-12-14
status: draft
project: triten-os
audience: Fund executives, asset managers, COOs and real estate operators
primary_keyword: loan collateral visibility
secondary_keywords:
  - property collateral relationships
  - real estate loan reviews
  - loan data reconciliation
  - collateral coverage
answer: I connected Triten’s current loan reviews to collateral relationships held against separate loan records.[^E2][^E3] Production verification confirmed 283 relationships across 129 properties and 40 loans.[^E4] The summaries distinguished fully linked codes, partial links, stated codes without links, and loans without codes, preserving visibility into incomplete coverage.[^E4]
hero_image: /images/articles/connect-loan-reviews-to-the-properties-securing-the-debt.webp
hero_alt: Conceptual diagram of loan records connected to securing properties, with separate indicators for complete, partial and missing collateral information
faq:
  - q: Why were current loan reviews missing collateral?
    a: The reviews missed relationships attached to a different set of loan records from those being reviewed.[^E1][^E2]
  - q: What did production verification establish?
    a: It recorded 283 collateral relationships spanning 129 properties and 40 loans, against a previous verified count of 0.[^E4]
  - q: Did the result show complete coverage for every loan?
    a: The summaries retained separate categories for fully connected codes, partly connected codes, codes without established links, and absent codes.[^E4]
cta: book
claims:
  - text: At Triten, current loan reviews were not finding collateral relationships.
    kind: capability
    evidence:
      - E1
  - text: Those relationships were recorded against a different set of loan records from the records used in the current reviews.
    kind: capability
    evidence:
      - E2
  - text: I connected the loan records used for the reviews to the records carrying the property collateral relationships.
    kind: capability
    evidence:
      - E2
      - E3
  - text: Production verification confirmed 283 collateral relationships across 129 properties and 40 loans, compared with 0 previously verified relationships.
    kind: metric
    evidence:
      - E4
  - text: Loan summaries distinguished fully linked collateral codes, partially linked codes, stated codes without established links, and loans with no collateral codes.
    kind: capability
    evidence:
      - E4
  - text: I connected Triten’s current loan reviews to collateral relationships held against separate loan records.
    kind: capability
    evidence:
      - E2
      - E3
  - text: Production verification confirmed 283 relationships across 129 properties and 40 loans.
    kind: metric
    evidence:
      - E4
  - text: The summaries distinguished fully linked codes, partial links, stated codes without links, and loans without codes, preserving visibility into incomplete coverage.
    kind: capability
    evidence:
      - E4
  - text: The reviews missed relationships attached to a different set of loan records from those being reviewed.
    kind: capability
    evidence:
      - E1
      - E2
  - text: It recorded 283 collateral relationships spanning 129 properties and 40 loans, against a previous verified count of 0.
    kind: metric
    evidence:
      - E4
  - text: The summaries retained separate categories for fully connected codes, partly connected codes, codes without established links, and absent codes.
    kind: capability
    evidence:
      - E4
evidence:
  - id: E1
    kind: worklog
    title: Triten private build record (worklog)
    date: 2026-10-30
    public: false
    ref: wl-2026-10-30-fix-garth-done-22
  - id: E2
    kind: worklog
    title: Triten private build record (worklog)
    date: 2026-10-30
    public: false
    ref: wl-2026-10-30-fix-garth-done-72
  - id: E3
    kind: worklog
    title: Triten private build record (worklog)
    date: 2026-10-30
    public: false
    ref: wl-2026-10-29-triten-os-158
  - id: E4
    kind: worklog
    title: Triten private build record (worklog)
    date: 2026-10-30
    public: false
    ref: wl-2026-10-29-triten-os-167
---

## Why wasn’t the loan review showing the securing properties?

For a fund executive, “which properties secure this loan?” is a direct business question. The answer should make the relationship clear enough to discuss, challenge and verify. Before interpreting an empty result, though, ask what that result means: an absence of collateral information, an unresolved connection, or a review looking at the wrong records?

At Triten, current loan reviews were not finding collateral relationships.[^E1] That was the specific problem I needed to address. The business requirement was straightforward: connect the debt under review with the properties recorded as securing it.

Those relationships were recorded against a different set of loan records from the records used in the current reviews.[^E2] The distinction matters to the diagnosis. An executive should not have to understand the organisation of underlying records to ask a question about a loan. But the system answering that question needs an explicit connection between the relevant records.

For an asset manager or COO, the immediate concern is interpretation. Does a blank mean “nothing is recorded,” or “the review has not reached the relevant information”? Before using that blank in a decision, insist on knowing which question has actually been answered.

## What did I change?

I connected the loan records used for the reviews to the records carrying the property collateral relationships.[^E2][^E3]

I framed the work around the business relationship: a loan and the properties securing it. That was the connection to establish. The acceptance question was equally concrete: does the review connect the loan being discussed to the relevant collateral records?

This is the level at which I want an executive to assess a change like this. Ask the team to name the business question, identify the records that must agree, and explain what counts as a successful connection. Keep the discussion anchored to the review someone actually needs to conduct.

There is also a useful boundary around the requirement. A connection should represent recorded information. Treat any claim about legal sufficiency, document completeness or the adequacy of security as a separate question requiring its own evidence. Do not let a successful data connection quietly expand into a broader assurance.

For this work, the next test was production verification. A release description alone was not the proof I wanted to put in front of a fund executive.

## What did production verification establish?

Production verification confirmed 283 collateral relationships across 129 properties and 40 loans, compared with 0 previously verified relationships.[^E4]

The units deserve attention. Relationships, properties and loans answer different questions about scope. A relationship count should be read alongside the entities it connects. When reviewing a result like this, ask for those units explicitly and keep them attached to the finding.

Also read the baseline precisely. “Previously verified” describes the verification result. Resist turning that wording into a statement about what collateral existed, what documents were available or what the organisation knew outside the reviewed system. Keep the conclusion within the evidence.

Loan summaries distinguished fully linked collateral codes, partially linked codes, stated codes without established links, and loans with no collateral codes.[^E4]

These categories call for different review questions. For a complete set of code links, ask what defines the expected set. For a partial result, ask what remains unresolved. Where a code is stated without a connection, ask what evidence is needed to establish it. Where codes are absent, ask who should confirm the underlying information.

Treat “complete” as a term that needs a defined scope. In this context, keep the discussion about code linkage. Any broader conclusion about the loan deserves a separate review. An executive should be able to accept a demonstrated improvement while continuing to question the boundaries of that proof.

## What should you ask of your organisation or vendor?

Start with a loan your team actually reviews. Ask whoever owns the system to show the properties recorded as securing it, explain how those relationships were established, and identify anything unresolved. Make that a business acceptance question in the project brief.

Then ask where the answer begins. Which loan records define the review? Which records hold the collateral information? What evidence establishes that they refer to the same business obligation? The executive does not need a tour of the underlying technology. Ask for an explanation that a fund operator can follow and challenge.

Be equally specific about the proof. Request the verification scope, the units being counted and the meaning of the baseline. Ask whether the evidence comes from the environment your team uses. If a vendor reports a successful connection, ask them to define success in terms of your review question.

Finally, decide how your organisation wants incomplete information presented. Ask for an explicit distinction between a missing input and an unresolved relationship. Assign responsibility for reviewing each condition, and agree on what evidence is required before calling it resolved. Those are operating decisions worth making before accepting a summary as complete.

My standard for this kind of work is concrete: name the business relationship, establish the connection, verify the result and keep the limits visible. Bring that standard to your next system review. If you want to discuss a similar gap in your organisation, book a call.
