# Exile Builder — Project Handoff

> Read this file first when continuing the project in a new ChatGPT conversation. Then inspect the current repository files before proposing changes. This document is a guide to the repository, not a substitute for checking the source.

## Repository and current state

- Repository: https://github.com/Smorwin/exile-builder
- Main branch: `master`
- Current app version: **0.9.0**
- App source folder: `exile-builder-windows/`
- Desktop framework: Electron
- Target build: Windows x64 NSIS installer
- Game-data snapshot: Path of Exile 2 version `1.0.0c`, dataset `1.0.0c-reference.3`, checked 18 December 2026.
- The repository contains the real application files as ordinary tracked files. It is not an archive-only repository.

## What this project is

Exile Builder is currently a classic-style desktop workspace built around a searchable, offline game reference library, private user notes and an optional local AI reference assistant.

The visual direction is the original Exile Builder dark/gold Build Studio treatment: left sidebar, hero/overview dashboard, compact metric cards, quick-start panel and restrained gold accents. The Local AI Guide now includes a deterministic Passive Tree Generator that creates connected candidate allocations from imported node data. It also imports a full local Lua game-data export for item, modifier, gem, skill and stat-description grounding.

## Main source files

| Path | Purpose |
| --- | --- |
| `exile-builder-windows/index.html` | Main screen markup, navigation and dashboard |
| `exile-builder-windows/styles.css` | Dark/gold visual system and responsive layout |
| `exile-builder-windows/app.js` | Workspace navigation, codex search, favourites, notes, glossary, update journal and sources |
| `exile-builder-windows/ai-guide.js` | AI Guide UI, local service buttons, model selection and chat |
| `exile-builder-windows/game-data.js` | Bundled reference snapshot |
| `exile-builder-windows/game-data.schema.json` | Reference-data schema |
| `exile-builder-windows/validate-data.js` | Offline dataset validator |
| `exile-builder-windows/electron/main.cjs` | Electron main process, Ollama discovery/start/stop/status, passive-tree import and generator IPC |
| `exile-builder-windows/electron/passive-tree-builder.cjs` | Class-start derivation, graph adjacency, shortest-path search and focus-ranked passive allocation generator |
| `exile-builder-windows/electron/passive-tree-builder.test.cjs` | Node built-in unit tests for class starts, graph links and generated allocations |
| `exile-builder-windows/electron/unique-item-data.cjs` | Safe ZIP central-directory reader, Lua long-string parser, unique-item normalizer and item-context search |
| `exile-builder-windows/electron/unique-item-data.test.cjs` | ZIP parser, CRC, item extraction and item-context unit tests |
| `exile-builder-windows/electron/game-reference-data.cjs` | Full Data.zip Lua-source index, file chunking and query-ranked local game-data context |
| `exile-builder-windows/electron/game-reference-data.test.cjs` | Full game-data archive, binary-asset filtering and context-search tests |
| `exile-builder-windows/electron/preload.cjs` | Small, context-isolated bridge exposed to the UI |
| `exile-builder-windows/package.json` | Dependencies, scripts, app packaging metadata |
| `.github/workflows/build-windows.yml` | Windows CI build and installer artifact upload |

## Local AI architecture

- Runtime: Ollama, local endpoint `http://127.0.0.1:11434`.
- The Overview page and AI Guide both expose **Start Local AI**. The app searches PATH and common Windows install locations for `ollama.exe`, then starts `ollama serve` if no local service is already responding.
- A running Ollama instance is reused. The app's Stop button only sends a stop request to the child process the app started; it does not stop a service started independently.
- Preferred model: `qwen3.5:4b` (Qwen 3.5 4B); it is a preference only and is not downloaded automatically.
- The AI Guide lists installed models in a dropdown populated from Ollama's `/api/tags` response.
- Users can explicitly install a model through Ollama's local `/api/pull` endpoint. The app streams status and byte progress to the UI; model identifiers are validated before use.
- The install field defaults to `qwen3.5:4b`, with `qwen3.5:2b` described as a smaller option. Any compatible Ollama library model identifier can be entered.
- Model selection is stored in browser localStorage under `exile-builder-ai-model-v1`.
- The AI chat uses only local Ollama HTTP calls. There is no cloud AI provider or API key configured.
- Passive-tree source data is imported by the user through the AI Guide and copied to `app.getPath('userData')/passive-tree-data.json`; it is not embedded in the installer or uploaded to a cloud service.
- The main process validates the JSON structure (`classes`, `nodes`) and derives class starts either from a top-level `classStartIndex` object or the per-node `classStartIndex` arrays used by the supplied export format.
- Graph identity is the key in `data.nodes`; `node.id` is retained separately as an internal/display label because `out` and `in` links reference the node-map keys. Adjacency is built symmetrically from both `out` and `in` arrays.
- Node positions (`x`, `y`), ascendancy IDs, mastery flags, multiple-choice flags and explicit unlock constraints are retained in the local index.
- Candidate graph paths are not a complete allocation validator: ascendancy, unlock constraints and patch accuracy must be checked.
- The supplied dataset labels itself `Default`; it has no explicit game patch version metadata.
- The Electron bridge uses `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true`.

## Passive Tree Generator (0.8.0)

- Available in the Local AI Guide above the chat panel. It does not require the Ollama service; it runs in the Electron main process using the imported local tree file.
- Inputs: character class, optional ascendancy label, free-text build focus and a point budget from 1 to 160.
- The generator tokenizes focus terms, scores node names and stat text, adds small notable/keystone bonuses, then greedily adds the highest-efficiency candidate path reachable from the already allocated graph.
- Each allocated node records the key-based node ID, source internal ID, stat text, matched focus terms, coordinates and the node it connects from. The UI draws the route and lists allocations in order; users can copy IDs or export the plan to JSON.
- The selected ascendancy is metadata only. The generator deliberately excludes ascendancy nodes, mastery choices, multiple-choice variants and any node with an explicit unlock constraint. It does not simulate skill/weapon requirements, quest unlocks, damage output, defensive outcomes, jewel effects or all game allocation rules.
- Plans are heuristic candidate allocations, not guaranteed optimal builds or verified legal trees. The imported dataset labels itself `Default` and does not provide an explicit game patch version.
- Run the generator tests from `exile-builder-windows/` with `npm run test:tree`. Windows CI also runs these tests before packaging.

## Full Game Data Import (0.9.0)

- Users import `Data.zip` through **Local AI Guide → Full Game Data → Import Data.zip**.
- `electron/unique-item-data.cjs` reads the ZIP central directory, validates ranges/sizes/CRC, supports stored and deflated entries, and only decompresses `.lua` files rooted under `Data/` or `Uniques/`. Binary assets are ignored. Current limits: 64 MB archive, 36 MB aggregate Lua data, 8 MB per Lua file and 1,500 source files.
- The ZIP's Lua code is never executed. Unique items are parsed from static `[[...]]` blocks. Eight generated unique definitions are identified separately; incomplete runtime-generated modifier lists must not be presented as complete item data.
- `EXCLUDED_WEAPON_CATEGORIES` filters weapon-related unique categories and bases. `RESTRICTED_WEAPON_TEXT` removes matching weapon-specific paths/lines from the wider data index. The indexed unique set is non-weapon equipment only; supported base/modifier sources and general reference records are similarly filtered.
- `electron/game-reference-data.cjs` chunks supported Lua source files into line-addressed searchable records. It indexes non-weapon bases, supported jewel/flask/charm modifier sources, gems and general stat/mechanics sources. `Data/Skills/`, broad mixed weapon modifier sources and explicitly weapon-specific paths are not indexed.
- The uploaded archive contains 1,148 Lua files; `sourceFileCount` in the imported database is the subset actually indexed after filtering. Its game patch version is not explicitly declared. The per-item variant labels retained in supported unique records are preserved.
- The source archive does not contain the passive-tree node graph. Users must separately import `passive-tree-data.json` for passive node IDs and graph connections.
- The normalized database is stored at `app.getPath('userData')/game-reference-data.json`. It is not bundled into the public repo or uploaded. Importing another full archive replaces this local index.
- Each chat prompt queries local records and sends up to 10 matching source chunks plus up to 8 supported unique records to Ollama. The system prompt directs the model to cite the source path, distinguish unknown patch metadata, and not invent missing modifiers or roll ranges.
- Tests: `npm run test:game-data`; CI runs `node --test electron/game-reference-data.test.cjs` before packaging.
## Reference library

The current snapshot includes:
- 10 class records.
- 26 ascendancy name mappings.
- 10 glossary terms.
- 2 dated high-level update summaries.
- 4 source-attribution records.

The data is a small, historical, offline reference snapshot. It is not a live data feed or full game database. Add information only with accurate source metadata and explicit verification status. Keep unknown data unknown rather than inventing details.

## Safety and product scope

The assistant supports character build planning and passive skill-tree questions. The imported Default tree JSON provides node IDs, names, stat descriptions and graph connections. Do not invent missing tree facts. Distinguish candidate graph routes from paths validated against all ascendancy and unlock constraints. The imported source file does not state its game patch version.

## Run and build

From `exile-builder-windows/` on Windows with Node.js 24 LTS:

```powershell
npm install
npm start
```

The one-click launcher is `run-windows.bat`.

Validate bundled data:

```powershell
node validate-data.js
```

Build a Windows x64 installer:

```powershell
npm run dist:win
```

Or run `build-windows.ps1`. The output is placed in `dist/`.

Pushing to `master` or `main` runs `.github/workflows/build-windows.yml`. The workflow uses the tracked project source directly and uploads the `exile-builder-windows-installer` artifact.

## Current known limitations / next sensible tasks

1. Smoke-test **Start Local AI** on a Windows machine with Ollama installed, including service already running, service stopped, Ollama missing, and no model installed.
2. Smoke-test model installation, progress updates and switching between installed Ollama models on Windows.
3. Smoke-test importing the user's passive-tree JSON, class-start lookup, node search and generated routes on a Windows desktop.
4. Test generation against additional imported tree versions, especially class-specific branches, special unlock mechanics and point budgets where some requested points cannot be placed.
5. Keep the root README, app README and this handoff file synchronized whenever app architecture or version changes.

Do not claim the Ollama service lifecycle was smoke-tested on a real Windows desktop unless that test is actually run. GitHub Actions packaging passing is not the same as manually testing chat with a locally installed model.

## New-chat instruction

Paste this into a new conversation after attaching or linking this repository:

> Please read `PROJECT_HANDOFF.md` first, then inspect the current `master` branch and relevant source files before making changes. Continue Exile Builder from its current repository state. Preserve the classic dark/gold workspace and local Start Local AI flow, keep the reference library intact, build on the imported-data Passive Tree Generator, and update this handoff whenever architecture or version changes.
