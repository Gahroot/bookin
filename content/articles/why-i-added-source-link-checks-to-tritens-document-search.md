---
title: Why I added source-link checks to Triten’s document search
slug: why-i-added-source-link-checks-to-tritens-document-search
type: case-study
description: At Triten, I checked document links against returned sources and added missing references. The production benchmark shows what changed in document finding.
date: 2026-12-03
updated: 2026-12-03
status: draft
project: triten-os
audience: COOs, fund executives, asset managers and operators
primary_keyword: business document search
secondary_keywords:
  - verified source links
  - enterprise document search
  - document search benchmark
  - AI document search
answer: At Triten, I added checks that compare document links with returned sources and supply missing links for files named in answers.[^E2][^E3] The production document-search benchmark's found score moved from 31.3 to 98.7, with zero timeouts in the final run.[^E4] These results describe the recorded benchmark comparison.[^E4]
hero_image: /images/articles/why-i-added-source-link-checks-to-tritens-document-search.webp
hero_alt: Illustration of a business document answer with a source link beside the named record
faq:
  - q: What does source-link verification mean here?
    a: Here, verification means comparing answer links with the sources returned for the request.[^E2] A missing reference is supplied when the answer mentions a file that search returned.[^E3]
  - q: What happens when an answer rewrites a document link?
    a: The check substitutes the returned source reference when exactly one file matches the name. Otherwise, it removes the unsupported link.[^E2]
  - q: What result does the benchmark show?
    a: The recorded production comparison shows the found score moving from 31.3 to 98.7, with zero timeouts in the final run.[^E4]
cta: book
claims:
  - text: Staff at Triten were receiving missing-document answers for records they expected the assistant to find.
    kind: outcome
    evidence:
      - E1
  - text: I added validation of document links in answers against the source links returned by search.
    kind: capability
    evidence:
      - E2
  - text: For rewritten document links, the check substitutes a returned source link when exactly one returned file matches the name, and otherwise removes the unsupported link.
    kind: capability
    evidence:
      - E2
  - text: When an answer names a returned file without a link, the system adds that file's source link.
    kind: capability
    evidence:
      - E3
  - text: In the production document-search benchmark, the document-found score increased from 31.3 at baseline to 98.7 in the final run.
    kind: metric
    evidence:
      - E4
  - text: The final production benchmark run had zero timeouts.
    kind: metric
    evidence:
      - E4
evidence:
  - id: E1
    kind: worklog
    title: Triten private build record (worklog)
    date: 2026-10-29
    public: false
    ref: wl-2026-10-29-triten-os-16
  - id: E2
    kind: worklog
    title: Triten private build record (worklog)
    date: 2026-10-29
    public: false
    ref: wl-2026-10-29-triten-os-2
  - id: E3
    kind: worklog
    title: Triten private build record (worklog)
    date: 2026-10-29
    public: false
    ref: wl-2026-10-29-triten-os-11
  - id: E4
    kind: worklog
    title: Triten private build record (worklog)
    date: 2026-10-29
    public: false
    ref: wl-2026-10-29-garth-bench3-done-2
---

## What was going wrong for the people looking for records?

At Triten, staff were receiving missing-document answers for files they expected the assistant to find.[^E1] That was the business problem behind this work. The question for the review was whether those answers accurately reflected the records available to the system.

For an executive or operator, the important question is what that answer means. Is the document absent? Has it become available to search? Did the search miss it? Or did the answer fail to give the reader a useful reference? Those questions belong in the review of a document-search system. A confident sentence is a poor substitute for a clear account of what happened.

I treated the connection between the answer and the underlying record as an acceptance requirement. If an answer names a business document, the reader should have a source reference to inspect. If the search cannot support that reference, the answer should reflect the gap.

For a fund executive, this belongs in the same conversation as the reliability of any other route to a business record. The owner of the workflow should set the acceptance standard. The supplier should explain how the answer will be judged against it.

## What did I change about the answers?

I added checks that validate document links in an answer against the sources returned by the search.[^E2]

The handling of a rewritten link is specific. When a single returned file matches the name, the check replaces the rewritten link with that file's returned source link; otherwise, it removes the unsupported link.[^E2] That is the boundary I chose for this part of the system.

I also added a separate check for an incomplete reference: when an answer names a returned file without linking it, the system appends that file's source link.[^E3]

These decisions address the business handoff between asking about a record and inspecting it. The acceptance standard needs to cover the reference accompanying the prose. A document-search answer should be reviewed as a route to evidence, with the same attention given to the destination as to the wording.

The scope of verification matters here. A business review should also ask whether a document is current, complete and appropriate for the decision. Those are distinct acceptance requirements. A vendor's explanation should say exactly what was checked before anyone treats the word “verified” as an assurance about the whole document.

## What changed in the production benchmark?

In the production document-search benchmark, the document-found score rose from 31.3 at baseline to 98.7 in the final run.[^E4] The final run recorded zero timeouts.[^E4]

I report the score in its benchmark context. That is the setting in which the result was recorded, and it is the basis for the comparison. Any claim about everyday staff success or time saved should come with evidence collected for that purpose.

The next executive question is about acceptance in normal use. Which requests matter to staff? Which missing records interrupt a business decision? What should count as success when an answer contains a plausible title but leaves the reader unsure where to look?

Those questions should define the next evaluation. They also keep the discussion attached to the original problem. The objective is to locate and inspect a business record. A review should follow that objective through to the evidence presented to the person asking.

A separate question concerns attribution. Before assigning an improvement to a particular change, ask for a comparison designed to test that change. Keep the reported result attached to the evaluation that produced it. That is the standard I want applied when discussing this work with a business owner.

## What should you ask of your own organisation or vendor?

Ask for a demonstration built around records your staff expect to find. Choose requests that matter to the business, including ones that have previously produced a missing-document answer. The review question is straightforward: what evidence accompanies the answer, and is that evidence enough for the person responsible for the decision?

Ask what a missing-document response actually tells you. Your organisation should have a way to investigate whether the issue concerns the record's availability, the search or the answer. Treat an unexplained failure as an open operating question. Require a clear account of what needs investigation.

Ask how source references are assessed. A link beside a document title deserves scrutiny. What makes that the appropriate reference? What happens when the answer's reference lacks support? Who decides whether the result meets your business standard? These are acceptance questions for the owner of the workflow.

Finally, ask what the reported measurement covers. Keep benchmark results, observed staff outcomes and measured time savings separate in the discussion. Require evidence for each before using it in an investment decision or an internal business case.

Bring the review back to the person accountable for using the record. What must that person inspect before treating the answer as sufficient? Settle that business standard with the supplier. If your team is struggling to find records it expects to have, book a call to discuss the workflow and the evidence you need.
