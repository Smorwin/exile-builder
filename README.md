# Exile Builder 0.9.0

A Windows desktop workspace with the original dark/gold Build Studio feel, an offline Path of Exile 2 character codex, and a one-click **Start Local AI** control for Ollama.

## In the repository

- `exile-builder-windows/` — complete Electron desktop application source.
- `PROJECT_HANDOFF.md` — architecture, current state, setup instructions and continuation notes for a new ChatGPT conversation.
- `.github/workflows/build-windows.yml` — builds the Windows x64 installer directly from the tracked source tree.

## Main features

- Workspace home with overview metrics, quick-start cards and Start Local AI / Stop Local AI controls.
- Searchable character and ascendancy reference library, glossary, selected release summaries and source attribution.
- Local favourites and private notes with JSON backup and restore.
- Optional Ollama-powered local assistant, with Qwen 3.5 4B preferred by default, installed-model switching and explicit model installation.
- Import the complete passive-tree `data.json` locally so the assistant can reference real node IDs, names, stats and graph connections for build-planning questions. The file stays on the PC; no cloud AI key is required.
- Generate a connected passive-tree allocation from class, build-focus keywords and a point budget. Review the node route, copy allocated node IDs or export the generated candidate plan as JSON.
- Import the complete `Data.zip` Lua game-data export. The local model can retrieve relevant unique items, item bases, normal and unique modifiers, gems, skills, stat descriptions, minions, spectres and other indexed records. Binary assets are ignored; source data remains local and Lua code is never executed.

The passive-tree generator uses a deterministic local heuristic over imported node data; it is not a game simulator or a complete allocation validator. Ascendancy nodes, mastery choices and explicit unlock constraints are excluded.

See [the desktop application README](exile-builder-windows/README.md) for installation and AI setup. Read [PROJECT_HANDOFF.md](PROJECT_HANDOFF.md) before continuing development in a new chat.

This is a fan-made companion and is not affiliated with Grinding Gear Games.
