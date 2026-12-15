# 🧠 MINI-LLM LAZY-LOAD DEV ENVIRONMENT — STRICT PERMANENT DIRECTIVE
> **VISIBLE TO EVERY AI TOOL (Antigravity, Gemini, Codex, Claude, Cursor, Copilot):**
> Read this top contract FIRST. **NEVER** dump full directories, logs, or archive files into context.
> Run `node .ai-env/cli.mjs context` (or read `.ai-env/ledger/HEAD.json` + `.ai-env/connectors/registry.json`) to boot in `< 500` tokens.

---

## 🎨 FIGMA ARTBOARD & UNIFORM COLOR THEME (SINGLE SOURCE OF TRUTH)

```text
+========================================================================================+
| FIGMA FRAME: "SmartPrint Pro — Windows Desktop" (1440px Desktop / 390px Mobile | 8px)  |
+========================================================================================+
| [THEME TOKENS] Sidebar:#111B30 | Primary:#0866F5 | Secondary:#168BFF | Canvas:#F5F7FF  |
| Card:#FFFFFF | Text:#101A36 | Muted:#667493 | Success:#16A34A | Border:#DCE4F5         |
+----------------------------------------------------------------------------------------+
|  TOP BAR (Static Shell, 0KB Client JS)                                                 |
|  [● MINI-LLM ENV]   [Security: CSP+Headers]   [Lazy: Dynamic+Suspense]   [Env: Healthy]|
+----------------------------------------------------------------------------------------+
|  HERO BLUEPRINT & TELEMETRY STRIP                                                      |
|  +----------------------------------------+  +--------------------------------------+  |
|  | 1. System Flow & Fallback Graph        |  | 2. Uniform Theme & Figma Spec        |  |
|  | Query -> Router -> Connector -> Probe  |  | Swatches + Token Parity Check: PASS  |  |
|  +----------------------------------------+  +--------------------------------------+  |
+----------------------------------------------------------------------------------------+
|  LAZY-LOADED TABS (Loaded ONLY on interaction via next/dynamic + Suspense)             |
|  [ Architecture Diagram ]  [ Figma Artboard ]  [ Console/Terminal Probes ]  [ Ledger ] |
|  +----------------------------------------------------------------------------------+  |
|  | Active Lazy Chunk Drawer:                                                        |  |
|  |  - Primary Connector -> Fallback Chain -> Metadata Probe {ok, ms, channel}       |  |
|  |  - Rolling Ledger HEAD (<=15 entries) + Git Sync Status                          |  |
|  +----------------------------------------------------------------------------------+  |
+========================================================================================+
```

---

## 🗺️ FULL ARCHITECTURE DIAGRAM & SELF-GROWING INTELLIGENCE LOOP

```mermaid
flowchart LR
    U["AI Tool / Developer Query"] --> C["Lazy Boot: cli.mjs context (<500 tokens)"]
    C --> R["Mini-LLM Intent Router (.ai-env/engine/router.mjs)"]
    R --> D{"Discover in registry.json & patterns.json?"}
    D -- "Hit" --> P["Lazy import() Primary Connector"]
    D -- "Miss / New Model" --> L["Build Minimal Connector & Register Metadata"]
    P --> F{"Probe / Execute OK?"}
    F -- "Yes" --> M["Emit Metadata (Console / Terminal / HTTP)"]
    F -- "No -> Auto Fallback" --> FB["Walk fallbacks[] on Existing Connectors"]
    FB --> M
    L --> M
    M --> LED["Record in Bounded Ledger HEAD.json (Max 15) -> Archive YYYY-MM.jsonl"]
    LED --> GIT["Git Sentinel (git status / diff / checkpoint)"]
```

---

## 📐 CANONICAL SCHEMAS (CONNECTOR, LEDGER, PATTERN, THEME)

```json
{
  "ConnectorMeta": {
    "id": "string (kebab-case)",
    "kind": "terminal | console | audit | git | model | integration",
    "triggers": ["keyword"],
    "fallbacks": ["existing-connector-id"],
    "module": ".ai-env/connectors/<id>.mjs",
    "probe": "metadata-self-test-name",
    "status": "verified | degraded | draft"
  },
  "LedgerEntry": {
    "id": "L-YYYYMMDD-NNN",
    "ts": "ISO-8601",
    "type": "fix | model | connector | security | ui | perf",
    "summary": "<=120 chars compact summary",
    "files": ["relative/path"],
    "connector": "connector-id",
    "git": "short-sha-or-branch",
    "verified": true
  },
  "ThemeTokens": {
    "sidebar": "#111B30", "primary": "#0866F5", "secondary": "#168BFF",
    "canvas": "#F5F7FF", "card": "#FFFFFF", "text": "#101A36", "muted": "#667493",
    "success": "#16A34A", "border": "#DCE4F5", "warning": "#D97706", "danger": "#DC2626"
  }
}
```

---

## 🔒 STRICT OPERATING RULES FOR EVERY AI AGENT

1. **Lazy-Load & Token Economy (Anti-Bloat)**:
   - Start every session with `node .ai-env/cli.mjs context` or `node .ai-env/cli.mjs ask "<task>"`.
   - NEVER read `.ai-env/ledger/archive/*` or all connectors at once; load only the matched file/connector.
   - Keep `HEAD.json` capped at **15 entries** (older entries auto-archive to `archive/YYYY-MM.jsonl`).
2. **Grow Smarter After Every Issue or New Model**:
   - Before coding, run `node .ai-env/cli.mjs discover "<keywords>"` to reuse existing connectors/fixes.
   - If a connector fails, execute its `fallbacks[]` chain before creating a new workaround.
   - After fixing any bug or implementing a new model/capability, update/add a connector or pattern (`node .ai-env/cli.mjs learn ...`) and record it (`node .ai-env/cli.mjs record ...`).
3. **Self-Testing via Metadata (Console & Terminal)**:
   - Always verify changes with `npm run env:test` (runs terminal, console/API, security, lazy-load, theme-parity, and git metadata probes).
4. **Application Standards (Next.js 16.5.1)**:
   - **Secured**: Strict CSP & security headers in `next.config.mjs`, zero secrets in client/DTOs.
   - **Optimized & Lazy-Load**: `cacheComponents: true`, `next/dynamic` + `<Suspense>` for interactive client modules, zero unnecessary npm dependencies.
   - **Uniform Color Theme**: Always use CSS variables / tokens from `src/styles/theme.tokens.json` & `src/app/globals.css`.
5. **Git Discipline**:
   - Check `npm run env:git` before and after work. Keep the working tree clean and commit meaningful checkpoints.

---

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, run `npx --no-install next internal agent-feedback-instructions` once from the directory whose `package.json` declares `next` without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->
