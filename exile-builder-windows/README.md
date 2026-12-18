# Exile Builder 0.5.0

Exile Builder is a Windows desktop companion with an offline Path of Exile 2 reference library and an optional local AI reference assistant.

## What's in this version

- **Character Codex:** searchable index of the 10 playable class names and 26 ascendancy name mappings in the bundled 1.0 release snapshot.
- **Glossary:** plain-language explanations for common story, world and online terms.
- **Update journal:** selected dated release summaries for 1.0.0 and 1.0.0c.
- **Source registry:** source attribution metadata for the official Grinding Gear Games documents represented in this snapshot.
- **Favourites and personal notes:** save class favourites and private notes on classes or glossary entries. These stay on this PC.
- **JSON backup and restore:** export or import favourites and personal notes.
- **Local AI Guide:** optional chat with an Ollama model already installed on this PC. The assistant can explain the bundled classes, ascendancy names, glossary, source records and included release summaries. It is not a combat build generator and does not provide gear, weapon, combat or damage-optimization advice.
- **Offline-first reference library:** the bundled catalog works without an account or internet connection. Ollama must be installed and running locally to use AI chat.

The dataset is a curated reference snapshot checked on **18 December 2026** for game version **1.0.0c**. It is not a live game-data feed, simulator, or complete patch diff. The app avoids presenting unverified details as fact and does not invent missing information.

## Run on Windows

1. Install Node.js 24 LTS: https://nodejs.org/
2. Extract this folder to a normal user-writable location.
3. Double-click `run-windows.bat`.
4. The first run installs the project dependencies and opens Exile Builder.

## Enable local AI chat

1. Install Ollama for Windows separately, then start its local service.
2. Download a model using Ollama's own setup instructions. Model storage can require several gigabytes; choose one that your PC can run.
3. Open **AI Guide** in Exile Builder.
4. Enter the exact installed model name shown by Ollama and choose **Check local connection**.
5. When the status shows that the model is available, ask a supported reference question.

AI prompts are sent to the local Ollama service at `127.0.0.1:11434`; this app does not send them to a cloud endpoint. Chat history stays in the open app session and is not saved by Exile Builder. Model responses may be incorrect, so verify important game facts against official sources.

## Build a Windows installer

Open PowerShell in this folder and run:

```powershell
.\build-windows.ps1
```

The installer is written to:

`dist\Exile-Builder-0.5.0-x64.exe`

The NSIS installer creates Start Menu and desktop shortcuts and lets you choose the install directory.

## GitHub Actions build

The repository includes `.github/workflows/build-windows.yml`. Pushing to `master` or `main` triggers a Windows x64 build. You can also run the workflow manually from the Actions tab. When the run succeeds, download the `exile-builder-windows-installer` artifact; it contains the `.exe` installer.

## Local storage and privacy

- Favourites, reference notes and the selected local model name are stored in this app's local browser storage on this PC.
- AI chat runs against Ollama on `127.0.0.1`; there is no cloud AI API integration.
- Chat history is held in memory only for the current app session.
- The reference catalog is bundled in `game-data.js` and remains available offline.

## Project files

- `index.html`, `styles.css`, `app.js`, `ai-guide.js` — desktop interface, library behavior and local AI chat UI
- `game-data.js` — versioned class, ascendancy, glossary, update and source records
- `game-data.schema.json` — dataset schema
- `validate-data.js` — reference dataset validation script
- `electron/main.cjs`, `electron/preload.cjs` — secure Electron shell and local Ollama bridge
- `package.json` — Electron and Windows installer configuration
- `run-windows.bat` — one-click developer launcher
- `build-windows.ps1` — creates the Windows NSIS installer
- `.github/workflows/build-windows.yml` — automated GitHub Actions Windows build

## License notes

The Exile Builder source is provided under the MIT license. Game names and game-related content belong to their respective owners. This fan-made application is not affiliated with or endorsed by Grinding Gear Games.
