---
source_article: cutting-fund-recalculation-delays-without-changing-the-results
status: draft
hook: Why was a calculation for a particular fund searching investor records across every fund?
---

A fund recalculation process had a supporting step that refreshed investor cost basis. Its search extended across all funds’ investor records.[^E4]

That step added about 2.5 minutes to every run, including small funds. The production account linked it to 26 of the 31 runs that reached the 15-minute limit.[^E4]

The recorded change request was straightforward: scope that update to the fund being recalculated.[^E3]

After the fix, the production report described recalculations as more than 50% faster across every measured performance measure. The figures were unchanged, and no timeouts had occurred during the reported observation period.[^E4]

Those observations came from a quiet evening. Confirmation during the busiest period remained outstanding.[^E4]

The earlier baseline also recorded a median queue wait of 12 minutes, a separate measurement from processing duration.[^E2]

To discuss your fund’s operational systems, book a call at nolangrout.com/book
