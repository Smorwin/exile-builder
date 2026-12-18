# Exile Builder 0.6.0

Exile Builder is a Windows desktop workspace for the Path of Exile 2 reference library, private notes and an optional local AI reference assistant.

## What's in this version

- **Classic workspace home:** the original dark/gold Build Studio look, a hero panel, overview metrics and quick-start shortcuts.
- **Start Local AI:** launch and stop the Ollama service from inside the desktop app. The status panel distinguishes missing Ollama, a stopped service and a running service.
- **Character Codex:** searchable index of the 10 playable class names and 26 ascendancy-name mappings in the bundled 1.0 release snapshot.
- **Glossary:** plain-language explanations for common story, world and online terms.
- **Update journal:** selected dated release summaries for 1.0.0 and 1.0.0c.
- **Source registry:** source attribution metadata for the official Grinding Gear Games documents represented in this snapshot.
- **Favourites and personal notes:** save class favourites and private notes on classes or glossary entries. These stay on this PC.
- **JSON backup and restore:** export or import favourites and personal notes.
- **Local AI Guide:** chat with an Ollama model installed on this PC. Answers are grounded in the bundled class, ascendancy, glossary, source and release-summary data.
- **Offline-first reference library:** the bundled catalog works without an account or internet connection.

The dataset is a curated reference snapshot checked on **18 December 2026** for game version **1.0.0c**. It is not a live game-data feed, simulator or complete patch diff. The app avoids presenting unverified details as fact and does not invent missing information.

## Run on Windows

1. Install Node.js 24 LTS from https://nodejs.org/.
2. Open this folder in File Explorer.
3. Double-click `run-windows.bat`.
4. The first run installs the project dependencies and opens Exile Builder.

Alternatively, open a terminal in this folder and run:

```powershell
npm install
npm start
```

## Start Local AI

1. Install Ollama for Windows from https://ollama.com/download.
2. Install at least one model through Ollama's own setup interface or instructions. Model files can require several gigabytes; pick a model that your PC can run.
3. Open Exile Builder and press **Start Local AI** on the Overview page.
4. Open **Local AI Guide**, enter the exact installed model name shown by Ollama, and check the connection.
5. Ask a supported reference question.

The Start Local AI button launches the local `ollama serve` process when Ollama is installed but its service is not already running. If Ollama is already responding, the app detects and reuses it. The Stop Local AI button only stops the service process that Exile Builder itself started; it does not stop a service launched independently by Ollama or Windows.

AI prompts go only to `127.0.0.1:11434`. This app does not send prompts to a cloud endpoint. Chat history stays in the open app session and is not saved by Exile Builder. Model responses may be incorrect, so verify important game facts against official sources.

## Supported AI scope

The local assistant is a non-combat reference helper. It can explain class and ascendancy names, glossary terms, lore wording, source metadata and the selected release summaries bundled with this version. It does not generate character combat builds or provide gear, weapon, damage-optimization, combat or offensive gameplay advice.

## Build a Windows installer

Open PowerShell in this folder and run:

```powershell
.\build-windows.ps1
```

The installer is written to:

`dist\Exile-Builder-0.6.0-x64.exe`

The NSIS installer creates Start Menu and desktop shortcuts and lets you choose the install directory.

## GitHub Actions build

The repository includes `.github/workflows/build-windows.yml`. Pushing to `master` or `main` triggers a Windows x64 build directly from the tracked `exile-builder-windows/` source folder. You can also run the workflow manually from the Actions tab. When the run succeeds, download the `exile-builder-windows-installer` artifact; it contains the `.exe` installer.

## Local storage and privacy

- Favourites and reference notes are stored in this app's local browser storage on this PC.
- The selected local model name is stored in this app's local browser storage.
- AI chat runs against Ollama on `127.0.0.1`; there is no cloud AI API integration.
- Chat history is held in memory only for the current app session.
- The reference catalog is bundled in `game-data.js` and remains available offline.

## Project files

- `index.html`, `styles.css`, `app.js`, `ai-guide.js` — desktop interface, workspace navigation, library behavior and local AI UI
- `game-data.js` — versioned class, ascendancy, glossary, update and source records
- `game-data.schema.json` — dataset schema
- `validate-data.js` — reference dataset validation script
- `electron/main.cjs`, `electron/preload.cjs` — secure Electron shell and local Ollama process/chat bridge
- `package.json` — Electron and Windows installer configuration
- `run-windows.bat` — one-click developer launcher
- `build-windows.ps1` — creates the Windows NSIS installer
- `../PROJECT_HANDOFF.md` — project state and new-chat handoff

## License notes

The Exile Builder source is provided under the MIT license. Game names and game-related content belong to their respective owners. This fan-made application is not affiliated with or endorsed by Grinding Gear Games.
