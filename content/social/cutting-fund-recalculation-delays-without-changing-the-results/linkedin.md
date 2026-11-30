---
source_article: cutting-fund-recalculation-delays-without-changing-the-results
status: draft
hook: Why was a calculation for a particular fund searching across every fund?[^E4]
---

Fund figures were being left marked “recalculation pending” after repeated production failures.[^E1]

A supporting investor cost-basis update searched records across all funds. It added about 2.5 minutes to each run, including small funds.[^E4]

The production account attributed 26 of the 31 runs reaching the 15-minute limit to that step.[^E4]

The requested correction had a specific boundary: restrict the update to the fund being recalculated.[^E3]

Following the fix, production recalculations were reported as more than 50% faster across every measured performance measure. The figures stayed unchanged, and no timeouts had been observed after the fix.[^E4]

Those results came from a quiet evening. Confirmation during the busiest period remained open.[^E4]

My request for a similar review: identify which records every supporting step touches, then demonstrate completion, duration and output consistency under representative load.

To discuss your operational systems, book a call at nolangrout.com/book
