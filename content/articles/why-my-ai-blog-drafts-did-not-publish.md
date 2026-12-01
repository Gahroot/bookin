---
slug: why-my-ai-blog-drafts-did-not-publish
title: My AI blog was running. Its drafts weren’t good enough to publish.
type: field-note
description: My automated blog kept drafting without publishing. A rejected pull request showed why the fix belonged in the writing brief, not in a weaker review process.
date: 2026-11-30
updated: 2026-11-30
status: approved
approved_by: editorial review (Nolan Grout)
primary_keyword: AI editorial review workflow
audience: Business owners who use AI to write about their work
answer: The content engine was running, but its writing failed editorial review. Track published articles separately from job success, and improve the evidence and focus of the next draft rather than lowering the bar. A portfolio refresh doesn’t count as a new post, and a closed draft is not a successful publication.
faq: []
cta: book
claims:
  - text: On November 30, 2026, the site’s weekly report logged drafting activity and a published portfolio refresh.
    kind: outcome
    evidence: [E1]
  - text: The editor closed the November 30 article pull request after three rewrites; the final pass flagged repetition and an unsupported claim.
    kind: outcome
    evidence: [E2]
evidence:
  - id: E1
    kind: public-url
    title: Portfolio content engine weekly report
    date: 2026-11-30
    public: true
    ref: https://github.com/Gahroot/bookin/issues/24
    url: https://github.com/Gahroot/bookin/issues/24
  - id: E2
    kind: github-pr
    title: Content engine article that the editor declined to publish
    date: 2026-11-30
    public: true
    ref: https://github.com/Gahroot/bookin/pull/23
    url: https://github.com/Gahroot/bookin/pull/23
---
My writing page went quiet even though the engine was still drafting and updating the portfolio.[^E1] If all I looked at was whether the job ran, I would have missed the problem. The job's output was a draft, not a published article.

The editor gave the latest piece three chances. It still repeated the same result, buried what the builder did under advice, and left a claim the available evidence didn’t support. The editor closed the pull request without merging it.[^E2]

## Fix the brief, not the passing grade

I’d start the next draft with a question I could answer from the records: What was someone trying to get done? What got in the way? What did I change? What can the reader verify? If the evidence doesn’t say how that affected a deadline or a decision, I’d leave that out rather than invent a business impact. I wouldn't add an FAQ unless it answers a question the piece hasn’t already answered.

I’d also track time since the last *published article* separately from the last successful job. That way a weekly portfolio update or a stack of rejected drafts can't hide a quiet writing page. A missed cadence should prompt a person to look at the most recent rejection, not tell the system to publish it anyway.

If you use AI to write about your own business, save a rejected draft alongside the published ones. It shows where your instructions are asking for more than the evidence can support, and it's a better guide for your next brief than a dashboard full of green checks.
