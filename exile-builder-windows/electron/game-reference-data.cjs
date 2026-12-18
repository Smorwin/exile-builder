'use strict';

const {
  unzipEntries,
  parseUniqueItemsFromFiles,
  createUniqueItemContext,
  EXCLUDED_WEAPON_CATEGORIES
} = require('./unique-item-data.cjs');

const MAX_RECORD_CHARS = 2800;
const MAX_CONTEXT_RECORDS = 10;
const MAX_CONTEXT_CHARS = 26000;

const RESTRICTED_WEAPON_TEXT = /\b(?:weapon|weapons|axe|bow|shortbow|longbow|claw|crossbow|dagger|flail|mace|quiver|sceptre|shield|spear|staff|quarterstaff|warstaff|sword|wand|arrow|arrows|ammunition|ammo|bolt|bolts)\b/i;

function shouldIndexSourceFile(filePath) {
  const lower = String(filePath || '').toLocaleLowerCase();
  if (RESTRICTED_WEAPON_TEXT.test(lower)) return false;
  if (lower.startsWith('data/skills/')) return false;
  if (lower.startsWith('data/bases/')) {
    const category = lower.split('/').pop().replace(/\.lua$/i, '');
    return !EXCLUDED_WEAPON_CATEGORIES.has(category);
  }
  if (lower.startsWith('data/mod')) {
    return ['data/modjewel.lua', 'data/modflask.lua', 'data/modcharm.lua'].includes(lower);
  }
  if (['data/querymods.lua', 'data/tradesitestats.lua', 'data/rares.lua'].includes(lower)) return false;
  return true;
}


function classifySource(filePath) {
  const path = String(filePath || '').toLocaleLowerCase();
  if (path.includes('/bases/')) return 'item-bases';
  if (path.includes('/uniques/')) return 'unique-items';
  if (path.includes('/statdescriptions/')) return 'stat-descriptions';
  if (path.includes('/skills/')) return 'skills';
  if (path.endsWith('/gems.lua')) return 'gems';
  if (path.includes('moditem')) return 'item-modifiers';
  if (path.includes('modjewel')) return 'jewel-modifiers';
  if (path.includes('modrunes') || path.includes('modcharm') || path.includes('modflask')) return 'socketable-modifiers';
  if (path.includes('minion') || path.includes('spectre')) return 'minions-and-spectres';
  if (path.includes('boss')) return 'bosses';
  if (path.includes('currency') || path.includes('essence')) return 'currency-and-crafting';
  if (path.includes('timelessjewel')) return 'timeless-jewel-data';
  return 'game-reference';
}

function chunkSourceFile(file, firstIndex) {
  const text = file.content.toString('utf8').replace(/^\uFEFF/, '');
  const sourceLines = text.split(/\r?\n/);
  const lines = sourceLines
    .map((value, index) => ({ value, lineNumber: index + 1 }))
    .filter(entry => !RESTRICTED_WEAPON_TEXT.test(entry.value));
  const records = [];
  let chunk = [];
  let chunkChars = 0;
  let startLine = 1;
  let recordIndex = firstIndex;

  const pushChunk = (endLine) => {
    const content = chunk.join('\n').trim();
    if (content) {
      records.push({
        id: 'src:' + String(recordIndex++).padStart(6, '0'),
        sourceFile: file.path,
        sourceGroup: classifySource(file.path),
        startLine,
        endLine,
        text: content
      });
    }
    chunk = [];
    chunkChars = 0;
  };

  lines.forEach((entry, index) => {
    let remaining = entry.value;
    const lineNumber = entry.lineNumber;
    while (remaining.length > MAX_RECORD_CHARS) {
      const part = remaining.slice(0, MAX_RECORD_CHARS);
      if (chunk.length && chunkChars + part.length + 1 > MAX_RECORD_CHARS) pushChunk(lineNumber);
      if (!chunk.length) startLine = lineNumber;
      chunk.push(part);
      chunkChars += part.length + 1;
      pushChunk(lineNumber);
      remaining = remaining.slice(MAX_RECORD_CHARS);
    }
    if (chunk.length && chunkChars + remaining.length + 1 > MAX_RECORD_CHARS) {
      pushChunk(lines[index - 1]?.lineNumber || lineNumber);
    }
    if (!chunk.length) startLine = lineNumber;
    chunk.push(remaining);
    chunkChars += remaining.length + 1;
  });
  pushChunk(sourceLines.length);

  return { records, nextIndex: recordIndex };
}

function buildGameReferenceDatabase(input) {
  const files = unzipEntries(input);
  const dataFiles = files.filter(file => file.path.startsWith('Data/'));
  if (!dataFiles.length) {
    throw new Error('No Data/*.lua files were found. Select the complete Data.zip export, not just a uniques archive.');
  }

  const uniqueDatabase = parseUniqueItemsFromFiles(files);
  const sourceFiles = dataFiles.filter(file => !file.path.startsWith('Data/Uniques/') && shouldIndexSourceFile(file.path));
  const records = [];
  const fileCounts = {};
  const groupCounts = {};
  let nextIndex = 1;

  for (const file of sourceFiles.sort((a, b) => a.path.localeCompare(b.path))) {
    const group = classifySource(file.path);
    groupCounts[group] = (groupCounts[group] || 0) + 1;
    const topCategory = file.path.split('/')[1] || 'Data';
    fileCounts[topCategory] = (fileCounts[topCategory] || 0) + 1;
    const chunked = chunkSourceFile(file, nextIndex);
    records.push(...chunked.records);
    nextIndex = chunked.nextIndex;
  }

  if (!records.length) throw new Error('The archive contained no searchable Lua source records.');

  return {
    schemaVersion: 1,
    sourceFormat: 'Complete Lua game-data export',
    importedAt: new Date().toISOString(),
    declaredGamePatch: null,
    gameTreeIncluded: false,
    fileCount: dataFiles.length,
    sourceFileCount: sourceFiles.length,
    recordCount: records.length,
    sourceBytes: sourceFiles.reduce((sum, file) => sum + file.content.length, 0),
    fileCounts,
    groupCounts,
    uniqueDatabase,
    records,
    notes: [
      'The import includes static unique item definitions, item bases, regular and exclusive item modifiers, gems, skills, stat descriptions and other Lua reference modules present in the archive.',
      'The archive does not declare an explicit game patch version. Variant labels inside individual item records are retained.',
      'This archive does not contain the passive-tree node graph. Import the passive-tree data.json separately for exact passive node connections and allocation routes.',
      'Lua source is parsed as text only. No Lua code from the archive is executed.'
    ]
  };
}

function tokenize(value) {
  return [...new Set(String(value || '').toLocaleLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(token => token.length > 2))];
}

function createGameReferenceContext(database, query) {
  if (!database || !Array.isArray(database.records)) return null;
  const tokens = tokenize(query);
  const normalizedQuery = String(query || '').trim().toLocaleLowerCase();
  const ranked = [];

  if (tokens.length) {
    for (const record of database.records) {
      const path = record.sourceFile.toLocaleLowerCase();
      const text = record.text.toLocaleLowerCase();
      let score = 0;
      const matchedTerms = [];

      if (normalizedQuery.length > 4 && text.includes(normalizedQuery)) score += 12;
      for (const token of tokens) {
        let contribution = 0;
        if (path.includes(token)) contribution += 5;
        let position = -1;
        let occurrences = 0;
        while ((position = text.indexOf(token, position + 1)) >= 0 && occurrences < 4) occurrences += 1;
        if (occurrences) contribution += Math.min(occurrences, 4) * 2;
        if (contribution) {
          score += contribution;
          matchedTerms.push(token);
        }
      }
      if (score > 0) ranked.push({ record, score, matchedTerms });
    }
  }

  ranked.sort((a, b) => b.score - a.score ||
    a.record.sourceFile.localeCompare(b.record.sourceFile) ||
    a.record.startLine - b.record.startLine);

  const matchingSourceRecords = [];
  let usedChars = 0;
  for (const entry of ranked) {
    if (matchingSourceRecords.length >= MAX_CONTEXT_RECORDS || usedChars >= MAX_CONTEXT_CHARS) break;
    const remaining = MAX_CONTEXT_CHARS - usedChars;
    const text = entry.record.text.slice(0, Math.min(MAX_RECORD_CHARS, remaining));
    if (!text) continue;
    matchingSourceRecords.push({
      sourceFile: entry.record.sourceFile,
      sourceGroup: entry.record.sourceGroup,
      lines: entry.record.startLine === entry.record.endLine
        ? String(entry.record.startLine)
        : entry.record.startLine + '-' + entry.record.endLine,
      matchedTerms: entry.matchedTerms,
      relevanceScore: entry.score,
      text
    });
    usedChars += text.length;
  }

  const uniqueContext = createUniqueItemContext(database.uniqueDatabase, query, 8);
  return {
    sourceFormat: database.sourceFormat,
    importedAt: database.importedAt,
    declaredGamePatch: database.declaredGamePatch,
    fileCount: database.fileCount,
    sourceFileCount: database.sourceFileCount,
    indexedRecordCount: database.recordCount,
    uniqueItemCount: database.uniqueDatabase?.itemCount || 0,
    generatedUniqueDefinitions: database.uniqueDatabase?.generatedItems || [],
    gameTreeIncluded: false,
    matchingItems: uniqueContext?.matchingItems || [],
    matchingSourceRecords,
    notes: database.notes || []
  };
}

module.exports = {
  classifySource,
  chunkSourceFile,
  buildGameReferenceDatabase,
  createGameReferenceContext
};
