---
title: Launching paid subscriptions while preserving complimentary access
slug: launching-paid-subscriptions-while-preserving-complimentary-access
type: case-study
description: Black Mountain Fund launched per-seat billing and a card-free trial, linking website sign-up to paid access while protecting existing complimentary users.
date: 2026-12-17
updated: 2026-12-17
status: draft
audience: Founders, COOs and fund operators responsible for subscription launches and customer access
primary_keyword: subscription launch with complimentary access
secondary_keywords:
  - card-free trial
  - per-seat subscriptions
  - subscription enforcement
  - customer access
  - website to application sign-up
answer: For Black Mountain Fund, I brought per-seat subscriptions and a card-free trial into production. The website’s trial offer led into application sign-up, and subscription rules took effect without removing existing complimentary access. The launch covered both the path for incoming customers and the treatment of established users.[^E2][^E3][^E4]
hero_image: /images/articles/launching-paid-subscriptions-while-preserving-complimentary-access.webp
hero_alt: A diagram connecting a website trial offer to application registration and subscription access, with existing complimentary users accounted for
faq:
  - q: Did customers need a payment card to begin the trial?
    a: No. Customers could start the trial without supplying card details.[^E2][^E4]
  - q: What happened to existing complimentary users?
    a: Their access continued when the subscription requirements became active.[^E3]
  - q: Was billing actually running in production?
    a: Yes. Production billing was live, and the worklog recorded new registrations in the trial.[^E3][^E4]
cta: book
claims:
  - text: The subscription offer used per-seat billing and a card-free trial.
    kind: capability
    evidence:
      - E2
      - E4
  - text: The website’s trial links connected to application sign-up.
    kind: capability
    evidence:
      - E4
  - text: The subscription setup included checkout consent, trial reminders and an administrative billing dashboard.
    kind: capability
    evidence:
      - E2
  - text: I launched subscription billing in production for Black Mountain Fund.
    kind: outcome
    evidence:
      - E3
      - E4
  - text: Subscription enforcement was enabled while existing complimentary users retained access.
    kind: outcome
    evidence:
      - E3
  - text: The production worklog recorded new sign-ups on trial.
    kind: outcome
    evidence:
      - E3
evidence:
  - id: E1
    kind: worklog
    title: Black Mountain Fund private build record (worklog)
    date: 2026-11-02
    public: false
    ref: wl-2026-11-02-black-mountain-fund-54
  - id: E2
    kind: worklog
    title: Black Mountain Fund private build record (worklog)
    date: 2026-11-03
    public: false
    ref: wl-2026-11-02-black-mountain-fund-73
  - id: E3
    kind: worklog
    title: Black Mountain Fund private build record (worklog)
    date: 2026-11-03
    public: false
    ref: wl-2026-11-02-black-mountain-fund-91
  - id: E4
    kind: worklog
    title: Black Mountain Fund private build record (worklog)
    date: 2026-11-03
    public: false
    ref: wl-2026-11-02-black-mountain-fund-93
---

## What had to be settled before paid access could launch?

For Black Mountain Fund, launching subscriptions meant answering a business question across the website and the application: what exactly happens when someone accepts the offer? The work began with a request to lay out the current sales process, including the trial, for review with the partners.[^E1]

That is the right question for a founder or COO to put ahead of a launch date. A subscription offer needs a clear commercial meaning. Who is expected to pay? What does the trial promise? What should happen to someone whose access was granted under an earlier arrangement?

Existing complimentary users made the last question particularly important here. Their access had to be considered alongside the introduction of paid subscriptions.[^E3] Treating every account as a new buyer would have ignored an existing customer relationship. Treating every existing account as an exception indefinitely would require a different business decision. The launch needed an explicit answer.

I treated the public offer, registration and access policy as parts of the same assignment. The executive concern was the handoff between them. Approving a pricing page is not the same decision as approving the conditions under which a customer can use the product.

For an operator, this is where launch review belongs: in the customer’s journey and the company’s commitments. Ask what the business has promised, then ask where that promise becomes an actual rule.

## What did I put in place?

The subscription offer used per-seat billing and a card-free trial.[^E2][^E4] Those choices defined the commercial starting point: the unit being sold and the condition for beginning an evaluation. They belong in the business discussion before anyone debates how the billing system should be configured.

I connected the website’s trial links to application sign-up.[^E4] This addressed the handoff from the offer to registration. A useful executive review follows that same boundary: when a prospective customer acts on the website, where are they going, and what are they being asked to do there?

The subscription setup also included checkout consent, trial reminders and an administrative billing dashboard.[^E2] Each deserves a business owner. Consent concerns the agreement being made. Reminders concern the communication around the trial. The administrative view belongs in the operating discussion about who oversees billing.

My decision was to keep those questions within the launch scope. A subscription business needs decisions about the customer relationship as well as decisions about collecting payment. Leaving either set of decisions implicit makes it harder to say what has actually been approved.

For a COO reviewing similar work, the useful document is a plain-language account of the offer and its boundaries. It should be possible to discuss that account with sales, customer operations and whoever owns the commercial terms without translating technical settings during the meeting.

The key distinction is between choosing the terms and implementing them. Executives should own the former. Their delivery team should be able to show exactly where those terms take effect. A launch review should connect those responsibilities rather than leave them in separate conversations.

## What was different when the launch was complete?

I launched subscription billing in production for Black Mountain Fund.[^E3][^E4] That is the operational milestone at the centre of this case. The standard for calling the work complete was the live service, beyond approval of the proposed offer.

Subscription enforcement was enabled while existing complimentary users retained access.[^E3] This was the consequential access decision. Paid access and an established complimentary relationship were both accounted for in the release.

The production worklog also recorded new sign-ups on trial.[^E3] That observation belongs in launch reporting as evidence of trial entry. Conversion, renewal and retention are separate commercial questions for subsequent reporting.

Keeping those questions distinct matters when an executive assesses delivery. Ask for evidence appropriate to the milestone being claimed. A launch report should describe what is operating. A growth report should address customer behaviour over time. The language used in either report should match the evidence available.

That discipline also gives the owner a clear basis for accepting the work. The acceptance conversation can focus on the agreed offer, the live customer journey and the treatment of existing accounts, rather than on a broad statement that billing is finished.

## What should you ask before approving your own launch?

Start with the customers already using the product. Which access arrangements has the business promised to honour? Who has authority to change them? Ask for those decisions in commercial language before reviewing the release.

Then examine the boundary between acquisition and operations. When someone responds to the offer, who owns the experience that follows? If the website and application have different owners, ask who is accountable for the journey across both.

Ask your vendor to explain the subscription policy without naming tools or showing settings. You should be able to understand what a customer agrees to, what happens during evaluation and which existing relationships receive different treatment. Those are operating decisions, even when software carries them out.

Finally, define what evidence you expect at acceptance. Keep the requested proof tied to the business promise. Do not let a discussion about completed development stand in for a discussion about the customer experience in the live service.

If you are preparing to introduce paid access, bring the offer, the existing access commitments and the launch acceptance criteria into the same conversation. Book a call to discuss where those responsibilities meet in your business.
