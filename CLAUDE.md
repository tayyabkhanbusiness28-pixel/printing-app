# MINI-LLM LAZY-LOAD DEV ENVIRONMENT (Claude Code Entrypoint)
Read the top of `AGENTS.md` for the full Figma Artboard, Architecture Diagram, Schemas, and Strict Rules.

Quick Commands (Token-Economical Lazy Load):
1. Boot context (<500 tokens): `node .ai-env/cli.mjs context`
2. Match connector/fallback: `node .ai-env/cli.mjs ask "<issue or model>"`
3. Self-test metadata probes: `npm run env:test`
4. Grow intelligence & record ledger: `node .ai-env/cli.mjs learn ...` & `node .ai-env/cli.mjs record ...`
5. Git sync: `npm run env:git`
