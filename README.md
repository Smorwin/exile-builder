# Exile Builder 0.7.0

A Windows desktop workspace with the original dark/gold Build Studio feel, an offline Path of Exile 2 character codex, and a one-click **Start Local AI** control for Ollama.

## In the repository

- `exile-builder-windows/` — complete Electron desktop application source.
- `PROJECT_HANDOFF.md` — architecture, current state, setup instructions and continuation notes for a new ChatGPT conversation.
- `.github/workflows/build-windows.yml` — builds the Windows x64 installer directly from the tracked source tree.

## Main features

- Workspace home with overview metrics, quick-start cards and Start Local AI / Stop Local AI controls.
- Searchable character and ascendancy reference library, glossary, selected release summaries and source attribution.
- Local favourites and private notes with JSON backup and restore.
- Optional Ollama-powered reference assistant, with Qwen 3.5 4B preferred by default, an installed-model dropdown, explicit model installation and visible download progress. Prompts stay on the PC; no cloud AI key is required.
- The assistant is for non-combat reference help only. It does not generate combat builds or provide gear, weapon, damage-optimization or combat advice.

See [the desktop application README](exile-builder-windows/README.md) for installation and AI setup. Read [PROJECT_HANDOFF.md](PROJECT_HANDOFF.md) before continuing development in a new chat.

This is a fan-made companion and is not affiliated with Grinding Gear Games.
