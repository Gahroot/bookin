---
source_article: why-i-added-source-link-checks-to-tritens-document-search
status: draft
hook: A document-search answer needs a source you can inspect.
---

At Triten, staff were getting missing-document responses for records they expected to find.[^E1]

I added checks around the references in the answer. Document links are compared with the sources search returned.[^E2]

If an answer rewrites a link, a single matching returned file supplies the replacement. Without that match, the unsupported link is removed.[^E2]

If the answer mentions a returned file but leaves out its link, that reference gets added.[^E3]

In the production document-search benchmark, the found score went from 31.3 to 98.7. The last run had zero timeouts.[^E4]

For an executive reviewing a vendor, ask what the source reference was checked against and what the performance measurement actually covers. Ask for evidence that matches the claim you are being asked to accept.

Book a call at nolangrout.com/book
