---
source_article: why-i-added-source-link-checks-to-tritens-document-search
status: draft
hook: When an answer names a document, where is the source?
---

Problem: At Triten, staff were getting missing-document answers for files they expected to find.[^E1]

Change: I added checks against returned sources, including replacing rewritten links when a single matching file exists, removing them otherwise, and supplying missing links for returned files named in answers.[^E2][^E3]

Result: In the production document-search benchmark, the found score went from 31.3 to 98.7. The final run recorded zero timeouts.[^E4]

Executive question: Ask your vendor what its source checks and performance measurements cover.

CTA: Book a call at nolangrout.com/book to discuss your document-search workflow.
