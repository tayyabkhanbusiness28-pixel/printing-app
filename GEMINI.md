# MINI-LLM LAZY-LOAD DEV ENVIRONMENT (Antigravity / Gemini Entrypoint)
Canonical Diagram, Figma Artboard, Schemas & Strict Rules live at the top of `AGENTS.md`.

- **Boot (<500 tokens):** Run `node .ai-env/cli.mjs context` (never dump `archive/` or all files).
- **Discover & Fallback:** Run `node .ai-env/cli.mjs ask "<query>"` before inventing solutions; prefer existing connectors & `fallbacks[]`.
- **Self-Grow & Record:** After resolving an issue or building a new model, run `node .ai-env/cli.mjs learn ...` and `node .ai-env/cli.mjs record ...`.
- **Self-Test & Git:** Run `npm run env:test` (console/terminal metadata probes) and `npm run env:git`.
- **App Rules:** Uniform theme (`src/styles/theme.tokens.json`), lazy-load (`next/dynamic` + `<Suspense>`), strict security headers (`next.config.mjs`).
