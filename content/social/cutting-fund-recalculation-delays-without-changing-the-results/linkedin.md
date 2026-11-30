---
source_article: cutting-fund-recalculation-delays-without-changing-the-results
status: draft
hook: A fund recalculation was searching investor records across every fund.[^E4]
---

At Black Mountain Fund, I investigated repeated production recalculation failures while figures remained marked “recalculation pending.”[^E1]

The investigation found a supporting investor cost-basis update with a wider reach than the requested fund. Its search covered investor share records across funds.[^E4]

That step added about 2.5 minutes per run, even for small funds. The production account linked it to 26 of the 31 runs reaching the 15-minute limit.[^E4]

I requested a correction that confined the update to the fund being recalculated.[^E3]

After the fix, production recalculations were more than 50% faster. Calculated figures matched, and no timeouts had been observed during the reported period.[^E4]

The measurement window was a quiet evening. Confirmation during the busiest period was still outstanding.[^E4]

Book a call at nolangrout.com/book
