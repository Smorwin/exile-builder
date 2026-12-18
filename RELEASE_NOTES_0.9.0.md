# Exile Builder 0.9.0

Windows x64 desktop installer.

## Highlights

- Full local import of the supplied `Data.zip` game-data export.
- Searchable context for supported non-weapon unique equipment, non-weapon bases, eligible modifiers and general game-reference records.
- Weapon item records, weapon bases and weapon-specific source records are excluded from the searchable index.
- Lua source is read as text only and is never executed; binary assets are ignored.
- Dynamically generated unique definitions remain marked incomplete when their exact modifiers depend on additional runtime data.
- The imported game-data archive does not declare an explicit patch version, so the app does not assume one.
- Imported data is stored locally on the user's PC and is not uploaded to a cloud service.
- Passive-tree data remains a separate local import, with connected candidate allocation generation.
- Local Ollama model selection and chat remain supported.

## First use

1. Install Exile Builder.
2. Install and start Ollama if you want to use the local AI assistant.
3. Open Local AI Guide and import the complete `Data.zip` archive under Full Game Data.
4. Import passive-tree `data.json` separately under Passive Tree Data to enable exact node and graph lookups.

The source archive does not declare its game patch. The app preserves source distinctions and flags incomplete generated definitions rather than inventing missing details.
