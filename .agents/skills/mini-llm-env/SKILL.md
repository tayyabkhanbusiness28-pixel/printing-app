---
name: mini-llm-env
description: >-
  Operate the self-growing, lazy-load Mini-LLM development environment: boot minimal
  context, discover connectors and fallback chains, run console/terminal metadata
  self-tests, learn new patterns/models without token bloat, and record changes to
  the bounded ledger and Git. Use at the start and end of every engineering task.
---

# Mini-LLM Lazy-Load Environment Workflow

1. **Lazy Boot (<500 tokens)**:
   ```powershell
   node .ai-env/cli.mjs context
   ```
   Returns only the bounded `HEAD.json` ledger (<=15 recent changes), active connector index, and git head.

2. **Discover Connector / Fallback Chain**:
   ```powershell
   node .ai-env/cli.mjs ask "<error, model, or capability>"
   ```
   Matches local `patterns.json` and `registry.json` in <10ms with zero AI tokens, returning primary connector, `fallbacks[]`, and exact file paths.

3. **Run Metadata Self-Tests (Terminal, Console/API, Security, Lazy, Theme, Git)**:
   ```powershell
   npm run env:test
   ```
   Runs connectors with automatic fallback if any primary probe fails.

4. **Learn & Grow Intelligence (After Fixing Issues or Adding Models)**:
   ```powershell
   node .ai-env/cli.mjs learn --id "<id>" --kind "<kind>" --triggers "a,b,c" --fallbacks "existing-id" --summary "<fix or model>"
   ```
   Updates or registers a compact connector/pattern without duplicating bloat.

5. **Record to Bounded Ledger & Git**:
   ```powershell
   node .ai-env/cli.mjs record --type "<fix|model|connector|security|ui|perf>" --summary "<=120 chars>" --files "a,b" --connector "<id>"
   npm run env:git
   ```
   Keeps `HEAD.json` <= 15 entries and archives overflow to `.ai-env/ledger/archive/YYYY-MM.jsonl`.
