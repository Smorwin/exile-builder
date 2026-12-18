# Exile Builder — Project Handoff

> Read this file first when continuing the project in a new ChatGPT conversation. Then inspect the current repository files before proposing changes. This document is a guide to the repository, not a substitute for checking the source.

## Repository and current state

- Repository: https://github.com/Smorwin/exile-builder
- Main branch: `master`
- Current app version: **0.7.1**
- App source folder: `exile-builder-windows/`
- Desktop framework: Electron
- Target build: Windows x64 NSIS installer
- Game-data snapshot: Path of Exile 2 version `1.0.0c`, dataset `1.0.0c-reference.3`, checked 18 December 2026.
- The repository contains the real application files as ordinary tracked files. It is not an archive-only repository.

## What this project is

Exile Builder is currently a classic-style desktop workspace built around a searchable, offline game reference library, private user notes and an optional local AI reference assistant.

The visual direction is the original Exile Builder dark/gold Build Studio treatment: left sidebar, hero/overview dashboard, compact metric cards, quick-start panel and restrained gold accents. The current landing page restores this visual rhythm without restoring unsupported build-generation features.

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
| `exile-builder-windows/electron/main.cjs` | Electron main process, Ollama discovery/start/stop/status and local chat IPC |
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
- The main process validates the JSON structure (`classes`, `nodes`, `classStartIndex`), indexes node IDs/names/stats/outgoing links and returns relevant node matches plus candidate graph routes for each chat request.
- Candidate graph paths are not a complete allocation validator: ascendancy, unlock constraints and patch accuracy must be checked.
- The supplied dataset labels itself `Default`; it has no explicit game patch version metadata.
- The Electron bridge uses `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true`.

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
3. Smoke-test importing the user's passive-tree JSON, class-start lookup, node search and candidate graph routes against known examples.
4. Add tests for invalid passive-tree files, node connectivity, class starts and unlock-constraint handling.
5. Keep the root README and this handoff file synchronized whenever app architecture or version changes.

Do not claim the Ollama service lifecycle was smoke-tested on a real Windows desktop unless that test is actually run. GitHub Actions packaging passing is not the same as manually testing chat with a locally installed model.

## New-chat instruction

Paste this into a new conversation after attaching or linking this repository:

> Please read `PROJECT_HANDOFF.md` first, then inspect the current `master` branch and relevant source files before making changes. Continue Exile Builder from its current repository state. Preserve the restored classic dark/gold workspace and local Start Local AI flow, keep the reference library intact, and update this handoff whenever architecture or version changes.
