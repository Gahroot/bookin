---
title: What I changed after “I couldn’t find that document”
slug: why-i-added-source-link-checks-to-tritens-document-search
type: case-study
description: I examined missing-document replies, tightened the connection between answers and records, and measured the result in a document-search benchmark for operators.
date: 2026-12-03
updated: 2026-12-03
status: draft
project: triten-os
audience: COOs, fund executives, asset managers and operators
primary_keyword: business document search
secondary_keywords:
  - enterprise document search
  - document search reliability
  - source references
  - document search benchmark
answer: "I worked on document search after reviewing missing-document replies.[^E1] Changes addressed email content, date matching, spreadsheet references and links to returned records.[^E2][^E3] The recorded document-found score increased from 31.3 to 98.7.[^E4] My buying criterion: evaluate the requested record and the reference accompanying the answer together."
hero_image: /images/articles/why-i-added-source-link-checks-to-tritens-document-search.webp
hero_alt: Illustration of a document request, an answer and the underlying business record
faq: []
cta: book
claims:
  - text: I reviewed chats containing missing-document replies and investigated whether documents had been added to the system and become searchable.
    kind: outcome
    evidence:
      - E1
  - text: I checked document links in answers against returned sources, replacing a rewritten reference when a single returned file matched its name and removing the unsupported link otherwise.
    kind: capability
    evidence:
      - E2
  - text: I added a source link when an answer named a returned file without linking to it.
    kind: capability
    evidence:
      - E3
  - text: For email results, I included the body following an excerpt that contained only the message header.
    kind: capability
    evidence:
      - E2
  - text: I made a month written with its year match numeric dates in document names.
    kind: capability
    evidence:
      - E2
  - text: I made spreadsheet figures identify their source sheet.
    kind: capability
    evidence:
      - E2
  - text: The recorded document-search benchmark's document-found score increased from 31.3 at baseline to 98.7 in the final run.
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

## What did “I couldn’t find that document” actually mean?

I reviewed chats containing missing-document replies, with an investigation into whether the documents had been added to the system and become searchable.[^E1] The immediate business question was straightforward: what should someone responsible for finding a record make of that answer?

For an operator, the task starts with a document they need to inspect. The standard for the assistant should follow that task all the way through. An answer needs to be judged against the requested record, including the evidence offered alongside the response. The wording alone should never be the acceptance test.

I approached the problem as a question about the whole handoff. Was the record available to search? What material accompanied the result? Did the answer point back to that material? Those questions describe different parts of the same business requirement. They also help define what deserves investigation when the response says a document cannot be found.

My judgment was to make the review concrete. “Search needs to be better” is too broad a brief. I wanted the work framed around the relationship between the request, the returned material and the final answer. That relationship gave me specific things to examine without pretending that the missing-document complaint already explained its own cause.

## What did I change between the request and the record?

The changes covered the material accompanying a result as well as the references in the answer. I treated the content and its source as parts of the same deliverable. For this kind of business system, my standard is that the reader should be able to inspect the basis for the response.

For email results, I included the body following an excerpt that contained only the message header.[^E2] My reasoning was simple: when the request concerns what a message says, the review should reach the substance of the message. The header belongs in that review, but the acceptance requirement should include the text beneath it.

I also made a month written with its year match numeric dates in document names.[^E2] This was a small but concrete decision about whose conventions the system should accommodate. I wanted the business question to set the terms of the request. The person asking should not have to make the request resemble a document naming convention before it deserves a proper search.

For spreadsheet results, I made figures identify their source sheet.[^E2] The standard I chose was a reference specific enough for someone to inspect the relevant material. A spreadsheet title should not be the end of the review when the answer concerns a figure inside it.

The link checks addressed another part of that handoff. I checked document links against returned sources: a rewritten reference was replaced when a single returned file matched its name; otherwise, the unsupported link was removed.[^E2] I chose a strict boundary here. A plausible destination should not qualify as a supported reference merely because it looks appropriate beside the answer.

There was also a concrete before-and-after case: an answer could name a file returned by search while leaving out its reference. I added the source link in that situation.[^E3] That was the level at which I wanted to judge completeness: the named record should come with a route back to it.

These decisions reflect how I think about the deliverable. The prose should serve the record request. The acceptance standard should cover what the reader needs to inspect, including the content behind the answer and the reference supplied with it.

## What did the benchmark show?

The recorded document-search benchmark’s document-found score increased from 31.3 at baseline to 98.7 in the final run.[^E4] In plain English, this was the benchmark’s score for finding the requested document. Read it as a document-finding result within that evaluation.

The comparison covers the combined work; it does not isolate the effect of the link checks or establish the cause of the original missing-document replies. That is the scope of the result I report.

For a business owner, I want the measurement discussed in the same terms as the original request. The relevant question is whether the evaluation tests the record-finding task the organisation needs performed. An impressive answer should still be assessed against that task. The benchmark belongs in the review because it gives that discussion a measured result rather than an impression of how convincing the response sounds.

## What should an executive require before accepting document search?

Use a practical buying criterion: ask the supplier to demonstrate a record request through to the underlying source. Choose a document your organisation expects to be available, make the request in ordinary business language, and review the answer together with the material it cites.

Treat that demonstration as a business acceptance exercise. Decide whether the response gives the responsible person enough evidence to inspect the record. When it falls short, require a specific account of the gap. Keep the conversation attached to the request instead of accepting a general assurance that the assistant understands your documents.

That is the standard I bring to this work. Define success around the record someone needs and the evidence they should receive. Then judge the system against that complete handoff. If document search is part of an operating workflow you own, that is the conversation to have before accepting the result.
