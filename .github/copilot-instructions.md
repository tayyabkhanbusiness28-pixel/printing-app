# MINI-LLM LAZY-LOAD DEV ENVIRONMENT (GitHub Copilot Instructions)
Follow the canonical diagram, Figma artboard, schemas, and strict rules at the top of `AGENTS.md`.
- Boot lazily with `node .ai-env/cli.mjs context` and query `node .ai-env/cli.mjs ask "<task>"`.
- Reuse or fall back on connectors in `.ai-env/connectors/registry.json`; register newly solved issues/models via `learn` and log changes via `record` into the bounded 15-entry `HEAD.json` ledger.
- Verify via `npm run env:test` and `npm run env:git`. Keep the Next.js app secured, lazy-loaded (`next/dynamic` + `Suspense`), and styled with the uniform theme in `src/styles/theme.tokens.json`.
