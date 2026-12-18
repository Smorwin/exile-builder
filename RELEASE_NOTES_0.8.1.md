# Exile Builder 0.8.1

Windows x64 release.

## Highlights

- Import local unique-item ZIP archives containing static Lua category records.
- Index 435 explicit unique-item records across 20 non-empty categories, including weapons.
- Preserve item base types, modifier text, variants, tags, level requirements and available source notes.
- Pass relevant imported unique-item records to the local Ollama model as reference context.
- Keep generated unique definitions that require external game data marked as incomplete.
- Retain the passive-tree importer and connected passive allocation generator.

## Data notes

The supplied unique-item archive does not declare an explicit game patch version. Eight dynamic unique definitions are listed separately because their complete modifier data depends on external item-modifier, passive-tree or gem datasets not included in the archive.

Import your passive-tree JSON and Uniques.zip through the Local AI Guide. Both databases are stored locally on the PC and are not uploaded to a cloud service.