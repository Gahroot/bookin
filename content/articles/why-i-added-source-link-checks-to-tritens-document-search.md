---
title: What I changed in Triten’s document search
slug: why-i-added-source-link-checks-to-tritens-document-search
type: case-study
description: "Inside Triten’s document-search work: missing-record replies, changes to email context, date matching and source links, and the recorded benchmark result."
date: 2026-12-03
updated: 2026-12-03
status: draft
project: triten-os
audience: COOs, fund executives, asset managers and operators
primary_keyword: business document search
secondary_keywords:
  - enterprise document search
  - document search reliability
  - document source links
answer: I changed how Triten’s document search handled email content, dates, spreadsheet references and links to returned records.[^E2][^E3] Its recorded document-found score rose from 31.3 to 98.7.[^E4] For an executive evaluating a similar system, the practical test is a familiar record request followed through to the underlying source.
hero_image: /images/articles/why-i-added-source-link-checks-to-tritens-document-search.webp
hero_alt: Illustration of a business document request beside an answer and its linked source record
faq:
  - q: What changed in the document-search system?
    a: The changes supplied email text beyond header-only excerpts, connected written dates with numeric filenames, identified spreadsheet sheets, checked source links and supplied omitted links for named search results.[^E2][^E3]
  - q: What result does the evidence support?
    a: The baseline document-found score was 31.3, and the final recorded score was 98.7.[^E4] The evidence does not identify the contribution of each change or report staff-time savings.
  - q: What should an executive ask a vendor to demonstrate?
    a: Choose a record you know, request it using ordinary business language, and inspect whether the response links to the correct underlying material.
cta: book
claims:
  - text: “I couldn’t find that document you’re looking for” was the kind of reply flagged in Triten’s chats; the note called for checks on whether documents had been added and become searchable.
    kind: outcome
    evidence:
      - E1
  - text: I added the body of an email when the returned excerpt contained only its header.
    kind: capability
    evidence:
      - E2
  - text: I made a month written with its year also match numeric dates in document filenames.
    kind: capability
    evidence:
      - E2
  - text: "I checked answer links against returned sources: a rewritten link was corrected when exactly one returned file matched its name, and otherwise removed."
    kind: capability
    evidence:
      - E2
  - text: I added a source link whenever an answer named a returned file without linking to it.
    kind: capability
    evidence:
      - E3
  - text: I made spreadsheet figures identify the sheet they came from.
    kind: capability
    evidence:
      - E2
  - text: The recorded document-found score rose from 31.3 at baseline to 98.7 in the final evaluation.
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

## What did the missing-document reply leave unresolved?

“I couldn’t find that document you’re looking for” was the kind of reply flagged in Triten’s chats; the note called for checks on whether documents had been added and become searchable.[^E1]

For the person requesting a record, the immediate question is what to do next. Keep searching? Ask a colleague? Question whether the document is available? A COO should ask who owns that unresolved request before accepting the response as a conclusion about the organisation’s records.

Consider a workflow that requires someone to inspect supporting material before making a decision. What should happen when the assistant cannot produce it? Should the decision wait, should someone investigate, or should the request move to another person? Those are operating questions, even when the repair belongs with the system’s builder.

I treat “not found” as a reason to ask a more precise question. Was there nothing relevant to return, or was something missing between the request and the searchable material? The complaint alone cannot answer that. The starting point should be uncertainty about the record, with responsibility assigned for resolving it.

## What did I change about the material behind a response?

I added the body of an email when the returned excerpt contained only its header.[^E2]

For a business question about a message, the useful evidence should include what the message says. Sender, recipient and subject information belong around that evidence. They should not become the stopping point when the requested substance is further down. My requirement here was straightforward: assess the content needed to answer the question, rather than accepting an excerpt simply because it came from the right message.

I made a month written with its year also match numeric dates in document filenames.[^E2]

That decision concerns whose language should govern the request. An executive should be able to ask using the terms of the business question. During evaluation, I want the question phrased naturally, without coaching the requester to imitate a filing convention. Otherwise, what exactly are we accepting: the assistant’s handling of a business request, or the requester’s knowledge of how someone named a file?

These were specific choices about what counts as relevant material. Neither calls for a more elaborate answer. The requirement is to bring the appropriate content into consideration before composing the response.

## What did I change about the references in the answer?

I checked answer links against returned sources: a rewritten link was corrected when exactly one returned file matched its name, and otherwise removed.[^E2]

The important decision was the boundary on what qualified as a reference. I required a link to agree with the material actually returned. A familiar-looking destination should not earn acceptance on appearance alone. When reviewing this behaviour, the useful question is whether the reference belongs to the supporting record, rather than whether its wording looks convincing beside the answer.

I added a source link whenever an answer named a returned file without linking to it.[^E3]

Here, the acceptance question was about omission. If the response names supporting material, should the reader have to begin another search to inspect it? I wanted the reference included in the response itself. Naming a record and providing a way to examine it deserve separate attention during review.

I made spreadsheet figures identify the sheet they came from.[^E2]

A workbook title is a broad reference for a question about a particular figure. For that kind of answer, I require enough specificity to examine the relevant context. The executive concern is accountability: what material should the person responsible for the decision inspect before relying on the figure? That requirement belongs in the brief given to the builder.

## What result can I report?

The recorded document-found score rose from 31.3 at baseline to 98.7 in the final evaluation.[^E4]

In ordinary language, this is the evaluation’s score for finding the requested document. The supplied worklog does not define the scoring scale, so I am reporting the recorded values without converting them into a percentage of business requests completed.

The comparison does not isolate individual fixes or report operating-cost reductions or staff-time savings. That is the limit on attribution here.

For an executive, the result belongs in a discussion about evaluation coverage. Which requests were included? How closely do they resemble the requests your organisation needs handled? What counted as finding the document? Those questions give the score a business context without attaching an unmeasured return to it.

I want a benchmark presented alongside a clear account of the task being evaluated. Before using a result in an acceptance decision, ask for that account in language the business owner can assess.

## What should you ask your own team or vendor to demonstrate?

Use a record you already know well enough to recognise. Choose it from a workflow you actually own, so you can assess whether the demonstration addresses a relevant business need. Make the request in normal business language, then inspect whether the answer links to the correct underlying material.

That is my buying test: request a known record naturally and verify the source behind the response.
