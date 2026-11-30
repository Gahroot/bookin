---
source_article: cutting-fund-recalculation-delays-without-changing-the-results
status: draft
hook: A faster fund recalculation still needs to return the same figures.
---

At Black Mountain Fund, repeated recalculation failures left figures marked as pending. The baseline recorded a median queue wait of 12 minutes, and some runs reached the timeout limit.[^E1][^E2][^E4]

I narrowed a supporting update to the fund being recalculated. Previously, that step searched investor records across every fund.[^E3][^E4]

The production report showed recalculations running more than 50% faster across every measured performance measure. The figures matched the previous results, and no timeouts were observed after the fix during the reported period.[^E4]

There is a boundary to that finding: the measurements came from a quiet evening. Performance during the busiest period still needed confirmation.[^E4]

That is the complete account: the original operational problem, the scope of the change, the measured result and the condition still awaiting validation.

To discuss your fund's operational systems, book a call at nolangrout.com/book
