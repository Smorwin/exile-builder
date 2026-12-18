# Exile Builder 0.9.0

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
- **Local AI Guide:** Qwen 3.5 4B is the preferred default, with an installed-model dropdown, explicit model downloads, visible pull progress and support for other compatible Ollama model identifiers. The assistant can also use an imported passive-tree `data.json` file for node-aware lookup and graph routes.
- **Passive Tree Generator:** create a connected candidate allocation by selecting a class, optional ascendancy label, build focus terms and passive-point budget. The generator prioritizes imported node names and stat text, draws the allocated route, lists node IDs and exports the plan as JSON.
- **Full Game Data Import:** import the complete `Data.zip` Lua export. It indexes unique items, item bases, regular and exclusive modifiers, gems, skills, stat descriptions, minions, spectres and other available source modules. The Local AI Guide searches relevant records for each prompt.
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

## Start Local AI and manage models

1. Install Ollama for Windows from https://ollama.com/download.
2. Open Exile Builder and press **Start Local AI** on the Overview page or in Local AI Guide.
3. In **Local AI Guide**, install the suggested **Qwen 3.5 4B** model by leaving `qwen3.5:4b` in the install field and pressing **Download & install model**. The download is approximately 3.3–4.0 GB.
4. For a smaller Qwen option, enter `qwen3.5:2b`. You can also enter another compatible model identifier from the Ollama library.
5. Once installed, select the model from **Active Local Model** and ask a supported reference question.

The preferred model defaults to `qwen3.5:4b`; the app does not download it automatically. Model downloads begin only after you press the install button and are handled by your local Ollama service. Progress is shown in the app. Installed models appear in the model dropdown, so you can switch between them without reinstalling or changing the app.

The Start Local AI button launches the local `ollama serve` process when Ollama is installed but its service is not already running. If Ollama is already responding, the app detects and reuses it. The Stop Local AI button only stops the service process that Exile Builder itself started; it does not stop a service launched independently by Ollama or Windows.

AI prompts go only to `127.0.0.1:11434`. This app does not send prompts to a cloud endpoint. Chat history stays in the open app session and is not saved by Exile Builder. Model responses may be incorrect, so verify important game facts against official sources.

## AI and passive-tree data

The assistant can help with character build planning, passive skill-tree questions, game mechanics and the bundled reference library. To enable exact passive-tree lookups:

1. Start Ollama from the Overview or AI Guide page.
2. Open **Local AI Guide** and press **Import data.json** under Passive Tree Data.
3. Select the passive-tree JSON export on your PC. Exile Builder validates it and copies it into the app's local user-data folder.
4. Ask about a class, ascendancy, node name or passive-tree route.
5. In **Passive Tree Generator** above the chat, select a class, optionally label the intended ascendancy, enter focus terms (for example `minions, lightning, energy shield`) and choose a point budget. Press **Generate Tree** to create a connected candidate allocation. Review its route and node list, copy the node IDs or export the plan as JSON.

The imported tree is processed locally and is not uploaded to a cloud service. The included source file labels its tree **Default** and does not provide a game patch version. The AI receives relevant node IDs, names, stat text and graph connections for each request. Suggested routes are graph paths; ascendancy and other unlock constraints still need to be checked. Never treat a candidate route as verified when those conditions are unresolved.

The assistant should use imported node data rather than guessing node names or effects. The built-in generator is a local heuristic: it ranks nodes by text matches against the requested focus, then joins them to the currently allocated graph using shortest available routes. It excludes ascendancy nodes, mastery choices, multiple-choice variants and nodes with explicit unlock constraints. The selected ascendancy is recorded as build metadata; ascendancy allocations are not generated. It is not a damage simulator or a full legality validator. Model responses and generated routes may still be incorrect, so review node IDs and allocation requirements before relying on a plan.

## AI and full game-data import

To give the local assistant the wider item and skill reference data:

1. Open **Local AI Guide** and choose **Import Data.zip** under Full Game Data.
2. Select the complete archive that contains the `Data/` folder.
3. Exile Builder reads Lua source files under `Data/`, ignores binary assets, and parses the source as text without executing Lua. It builds a searchable local index and saves it in the app's local user-data folder.
4. Ask Exile Guide about an item, base type, modifier, gem, skill, minion or stat. Relevant source records and unique-item entries are searched locally and passed to Ollama as reference context.

The supplied archive contains **1,148 Lua source files**, including **435 explicit unique-item records** across 20 non-empty categories and eight dynamic unique definitions. The source files include item bases, regular and exclusive modifiers, gems, skill data, stat descriptions, minions, spectres, crafting and other game reference modules. Binary DDS/Zstandard assets are ignored.

The eight dynamically generated unique definitions are identified separately because some of their final variants require other data modules (especially passive-tree or modifier data). The imported source archive does not declare an explicit game patch version. Variant labels are retained as supplied; the assistant is instructed not to treat an unknown patch as current.

**The archive does not include the passive-tree node graph.** Continue importing the separate passive-tree `data.json` file under Passive Tree Data for exact node connections and allocation routes.

The normalized data index stays on this PC and is not uploaded or committed to the public repository. Importing a new Data.zip replaces the previous local game-data index. The app does not execute Lua source from the archive.
## Build a Windows installer

Open PowerShell in this folder and run:

```powershell
.\build-windows.ps1
```

The installer is written to:

`dist\Exile-Builder-0.7.1-x64.exe`

The NSIS installer creates Start Menu and desktop shortcuts and lets you choose the install directory.

## GitHub Actions build

The repository includes `.github/workflows/build-windows.yml`. Pushing to `master` or `main` triggers a Windows x64 build directly from the tracked `exile-builder-windows/` source folder. The workflow checks JavaScript syntax and runs the passive-tree generator unit tests before packaging. You can also run the workflow manually from the Actions tab. When the run succeeds, download the `exile-builder-windows-installer` artifact; it contains the `.exe` installer.

## Local storage and privacy

- Favourites and reference notes are stored in this app's local browser storage on this PC.
- The preferred local model name is stored in this app's local browser storage. Model files remain managed by Ollama.
- AI chat runs against Ollama on `127.0.0.1`; there is no cloud AI API integration.
- Chat history is held in memory only for the current app session.
- The reference catalog is bundled in `game-data.js` and remains available offline.

## Project files

- `index.html`, `styles.css`, `app.js`, `ai-guide.js` — desktop interface, workspace navigation, library behavior and local AI UI
- `game-data.js` — versioned class, ascendancy, glossary, update and source records
- `game-data.schema.json` — dataset schema
- `validate-data.js` — reference dataset validation script
- `electron/main.cjs`, `electron/preload.cjs` — secure Electron shell, Ollama process/chat bridge, model-pull progress and local passive-tree import/search APIs
- `package.json` — Electron and Windows installer configuration
- `run-windows.bat` — one-click developer launcher
- `build-windows.ps1` — creates the Windows NSIS installer
- `../PROJECT_HANDOFF.md` — project state and new-chat handoff

## License notes

The Exile Builder source is provided under the MIT license. Game names and game-related content belong to their respective owners. This fan-made application is not affiliated with or endorsed by Grinding Gear Games.
