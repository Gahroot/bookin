---
slug: ezcoder
title: EZ Coder
client: Co-built with Ken Kai
status: live
started: 2026-03-04
updated: 2026-11-30
summary: EZ Coder is an AI coding agent co-built with Ken Kai, whose open-source agent framework it is based on. Nolan built Fleet, background test runs and the desktop app's goal workflows.
problem: Coding agents tie up the one machine you're working on, and their work isn't trusted until someone runs the tests. Long jobs stall whenever the person watching steps away.
role: Co-builder with Ken Kai, who wrote most of the agent framework. Nolan built Fleet (running builds, tests and agents on your other machines), background test runs on local or GitHub Actions workers, the desktop app's interface and Goals, and the rebrand and release pipeline.
capabilities: [ai-agents, automation, internal-tools]
stack: [TypeScript, Tauri, Node.js]
links:
  - label: Source code
    url: https://github.com/Gahroot/ezcoder
outcomes:
  - text: Fleet runs builds, renders, deploys, services and agents on the user's other machines.
    evidence: [E2]
  - text: Tests run in the background on local or GitHub Actions workers while the agent keeps working.
    evidence: [E3]
evidence:
  - id: E1
    kind: github-repo
    title: EZ Coder README
    date: 2026-10-25
    public: true
    ref: Gahroot/ezcoder@ed46ffbd
    url: https://github.com/Gahroot/ezcoder/blob/ed46ffbd/README.md
  - id: E2
    kind: github-commit
    title: 'Fleet: run builds, renders, deploys, services and agents on your other machines'
    date: 2026-11-24
    public: true
    ref: Gahroot/ezcoder@f47e363d
    url: https://github.com/Gahroot/ezcoder/commit/f47e363d
  - id: E3
    kind: github-commit
    title: 'Add async validation: background test jobs on local or GitHub Actions workers'
    date: 2026-11-23
    public: true
    ref: Gahroot/ezcoder@98bbf147
    url: https://github.com/Gahroot/ezcoder/commit/98bbf147
featured: false
order: 6
---
Read [how Nolan ships client systems with AI agents](/writing/shipping-business-software-with-ai-agents).
