/*
 * Exile Builder reference dataset.
 * Offline, read-only snapshot for the character and general game-reference library.
 * Source records preserve offline provenance metadata for the bundled snapshot.
 */
(() => {
  'use strict';

  window.EXILE_GAME_DATA = {
    schemaVersion: 1,
    datasetVersion: '1.0.0c-reference.3',
    gameVersion: '1.0.0c',
    verifiedAt: '2026-12-18',
    verificationLabel: '18 Dec 2026',
    playableClassCount: 10,
    ascendancyCount: 26,
    sources: [
      {
        id: 'ggg-early-access-overview',
        title: 'Path of Exile 2 — Early Access Overview',
        publisher: 'Grinding Gear Games',
        kind: 'Official game overview',
        note: 'Primary-source context for the original Early Access character roster. This offline record stores attribution metadata only.'
      },
      {
        id: 'ggg-full-release-faq',
        title: 'Path of Exile 2: 1.0 Full Release FAQ',
        publisher: 'Grinding Gear Games',
        kind: 'Official announcement',
        publishedAt: '2026-12-07',
        note: 'Confirms the full-release date, completion of the campaign, the new character classes and the launch league.'
      },
      {
        id: 'ggg-1-0-release-notes',
        title: 'Content Update 1.0.0 — Path of Exile 2: Full Release',
        publisher: 'Grinding Gear Games',
        kind: 'Official release notes',
        publishedAt: '2026-12-11',
        note: 'Official full-release source used for the names of the two new character classes and their specialisations.'
      },
      {
        id: 'ggg-1-0-0c-notes',
        title: '1.0.0c Patch Notes',
        publisher: 'Grinding Gear Games',
        kind: 'Official patch notes',
        publishedAt: '2026-12-17',
        note: 'Official update record used for the dated 1.0.0c journal summary.'
      }
    ],
    classes: [
      { id: 'warrior', name: 'Warrior', symbol: '♜', releaseGroup: 'early-access', releaseLabel: 'Early Access roster', summary: 'A character class from the original Early Access roster.', ascendancies: ['Titan', 'Warbringer', 'Smith of Kitava'], sourceIds: ['ggg-early-access-overview'] },
      { id: 'ranger', name: 'Ranger', symbol: '⌁', releaseGroup: 'early-access', releaseLabel: 'Early Access roster', summary: 'A character class from the original Early Access roster.', ascendancies: ['Deadeye', 'Pathfinder'], sourceIds: ['ggg-early-access-overview'] },
      { id: 'huntress', name: 'Huntress', symbol: '❖', releaseGroup: 'early-access', releaseLabel: 'Early Access roster', summary: 'An Azmeri character class introduced during Early Access.', ascendancies: ['Amazon', 'Spirit Walker', 'Ritualist'], sourceIds: ['ggg-early-access-overview'] },
      { id: 'mercenary', name: 'Mercenary', symbol: '⚒', releaseGroup: 'early-access', releaseLabel: 'Early Access roster', summary: 'A character class from the original Early Access roster.', ascendancies: ['Tactician', 'Witchhunter', 'Gemling Legionnaire'], sourceIds: ['ggg-early-access-overview'] },
      { id: 'monk', name: 'Monk', symbol: '☯', releaseGroup: 'early-access', releaseLabel: 'Early Access roster', summary: 'A character class connected to the traditions of Chayula.', ascendancies: ['Martial Artist', 'Invoker', 'Acolyte of Chayula'], sourceIds: ['ggg-early-access-overview'] },
      { id: 'witch', name: 'Witch', symbol: '✧', releaseGroup: 'early-access', releaseLabel: 'Early Access roster', summary: 'A character class from the original Early Access roster.', ascendancies: ['Infernalist', 'Blood Mage', 'Lich'], sourceIds: ['ggg-early-access-overview'] },
      { id: 'sorceress', name: 'Sorceress', symbol: '◇', releaseGroup: 'early-access', releaseLabel: 'Early Access roster', summary: 'A character class from the original Early Access roster.', ascendancies: ['Stormweaver', 'Chronomancer', 'Disciple of Varashta'], sourceIds: ['ggg-early-access-overview'] },
      { id: 'druid', name: 'Druid', symbol: '♧', releaseGroup: 'early-access', releaseLabel: 'Early Access roster', summary: 'A character class introduced during Early Access.', ascendancies: ['Oracle', 'Shaman'], sourceIds: ['ggg-early-access-overview'] },
      { id: 'duelist', name: 'Duelist', symbol: '⚜', releaseGroup: '1.0', releaseLabel: 'Added in 1.0', summary: 'A character from Oriath’s arena tradition, introduced with the full release.', ascendancies: ['Knight', 'Master at Arms'], sourceIds: ['ggg-full-release-faq', 'ggg-1-0-release-notes'] },
      { id: 'shadow', name: 'Shadow', symbol: '◈', releaseGroup: '1.0', releaseLabel: 'Added in 1.0', summary: 'A Perandus descendant with a debt to the dark god Prospero, introduced with the full release.', ascendancies: ['Assassin', 'Infiltrator'], sourceIds: ['ggg-full-release-faq', 'ggg-1-0-release-notes'] }
    ],
    glossary: [
      { term: 'Act', category: 'Campaign', definition: 'A chapter of the main story campaign. The 1.0 release completes the campaign with six acts.', sourceIds: ['ggg-full-release-faq'] },
      { term: 'Ascendancy', category: 'Character', definition: 'A specialised character progression path associated with a base class. The available names are listed in the Classes tab.', sourceIds: ['ggg-early-access-overview'] },
      { term: 'Atlas', category: 'World', definition: 'The world-map and progression layer associated with the game’s endgame.', sourceIds: ['ggg-1-0-0c-notes'] },
      { term: 'Campaign', category: 'Campaign', definition: 'The main story journey through the acts of Path of Exile 2.', sourceIds: ['ggg-full-release-faq'] },
      { term: 'Checkpoint', category: 'World', definition: 'A marked location in an area that supports navigation through the campaign world.', sourceIds: ['ggg-1-0-0c-notes'] },
      { term: 'Challenge League', category: 'Game modes', definition: 'A separate game environment with its own featured mechanics and rewards. League details can change between releases.', sourceIds: ['ggg-full-release-faq'] },
      { term: 'Conquerors of Wraeclast', category: 'Game modes', definition: 'The Challenge League introduced alongside the 1.0 full release.', sourceIds: ['ggg-full-release-faq'] },
      { term: 'Hideout', category: 'World', definition: 'A personal space that can be customised and used as a home base.', sourceIds: [] },
      { term: 'Realm', category: 'Online', definition: 'The online game environment players connect to. Realm availability can be affected by maintenance and updates.', sourceIds: ['ggg-full-release-faq'] },
      { term: 'Waystone', category: 'World', definition: 'A game item associated with entering endgame map areas. Its exact behaviour is patch-sensitive.', sourceIds: ['ggg-1-0-0c-notes'] }
    ],
    updates: [
      {
        version: '1.0.0c', date: '2026-12-17', title: '1.0.0c update',
        summary: 'This update includes adjustments to Conquerors of Wraeclast systems and a range of general fixes. Read the official notes for the complete change list.',
        sourceIds: ['ggg-1-0-0c-notes']
      },
      {
        version: '1.0.0', date: '2026-12-11', title: 'Path of Exile 2 full release',
        summary: 'The game leaves Early Access, completes the six-act campaign, introduces Duelist and Shadow, and launches the Conquerors of Wraeclast Challenge League.',
        sourceIds: ['ggg-full-release-faq', 'ggg-1-0-release-notes']
      }
    ]
  };
})();
