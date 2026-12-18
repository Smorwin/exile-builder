'use strict';

const zlib = require('node:zlib');

const MAX_ARCHIVE_BYTES = 64 * 1024 * 1024;
const MAX_TOTAL_UNCOMPRESSED = 36 * 1024 * 1024;
const MAX_ENTRY_UNCOMPRESSED = 8 * 1024 * 1024;
const MAX_DATA_FILES = 1500;

const EXCLUDED_WEAPON_CATEGORIES = new Set([
  'axe', 'bow', 'claw', 'crossbow', 'dagger', 'flail', 'mace',
  'quiver', 'sceptre', 'shield', 'spear', 'staff', 'sword', 'wand'
]);

const RESTRICTED_WEAPON_TEXT = /\b(?:weapon|weapons|axe|bow|shortbow|longbow|claw|crossbow|dagger|flail|mace|quiver|sceptre|shield|spear|staff|quarterstaff|warstaff|sword|wand|arrow|arrows|ammunition|ammo|bolt|bolts)\b/i;


const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xFFFFFFFF;
  for (const byte of buffer) crc = crcTable[(crc ^ byte) & 0xFF] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function safeRange(buffer, offset, length, label) {
  if (!Number.isInteger(offset) || !Number.isInteger(length) || offset < 0 ||
      length < 0 || offset + length > buffer.length) {
    throw new Error('The ZIP archive has an invalid ' + label + ' range.');
  }
}

function unzipEntries(input) {
  const buffer = Buffer.isBuffer(input) ? input : Buffer.from(input || []);
  if (!buffer.length || buffer.length > MAX_ARCHIVE_BYTES) {
    throw new Error('The ZIP archive is empty or larger than the 64 MB import limit.');
  }

  const minEocd = Math.max(0, buffer.length - 65557);
  let eocd = -1;
  for (let offset = buffer.length - 22; offset >= minEocd; offset -= 1) {
    if (buffer.readUInt32LE(offset) === 0x06054B50) {
      eocd = offset;
      break;
    }
  }
  if (eocd < 0) throw new Error('This file does not contain a valid ZIP directory.');

  const diskNumber = buffer.readUInt16LE(eocd + 4);
  const centralDisk = buffer.readUInt16LE(eocd + 6);
  const entriesOnDisk = buffer.readUInt16LE(eocd + 8);
  const entryCount = buffer.readUInt16LE(eocd + 10);
  const centralSize = buffer.readUInt32LE(eocd + 12);
  const centralOffset = buffer.readUInt32LE(eocd + 16);
  if (diskNumber !== 0 || centralDisk !== 0 || entriesOnDisk !== entryCount ||
      entryCount === 0xFFFF || centralSize === 0xFFFFFFFF || centralOffset === 0xFFFFFFFF) {
    throw new Error('Multi-disk and ZIP64 archives are not supported by this importer.');
  }
  safeRange(buffer, centralOffset, centralSize, 'central directory');

  const files = [];
  let cursor = centralOffset;
  let totalUncompressed = 0;

  for (let index = 0; index < entryCount; index += 1) {
    safeRange(buffer, cursor, 46, 'central directory entry');
    if (buffer.readUInt32LE(cursor) !== 0x02014B50) {
      throw new Error('The ZIP central directory contains an invalid entry.');
    }

    const flags = buffer.readUInt16LE(cursor + 8);
    const method = buffer.readUInt16LE(cursor + 10);
    const expectedCrc = buffer.readUInt32LE(cursor + 16);
    const compressedSize = buffer.readUInt32LE(cursor + 20);
    const uncompressedSize = buffer.readUInt32LE(cursor + 24);
    const fileNameLength = buffer.readUInt16LE(cursor + 28);
    const extraLength = buffer.readUInt16LE(cursor + 30);
    const commentLength = buffer.readUInt16LE(cursor + 32);
    const localHeaderOffset = buffer.readUInt32LE(cursor + 42);
    safeRange(buffer, cursor + 46, fileNameLength + extraLength + commentLength, 'central entry fields');

    const fileName = buffer.subarray(cursor + 46, cursor + 46 + fileNameLength).toString('utf8').replace(/\\/g, '/');
    cursor += 46 + fileNameLength + extraLength + commentLength;

    if (!fileName || fileName.endsWith('/')) continue;
    // Only read Lua source under the known data roots. Binary assets and unrelated paths are ignored.
    const normalizedPath = fileName;
    if (!/^(?:Data\/|Uniques\/).+\.lua$/i.test(normalizedPath)) continue;
    if (normalizedPath.split('/').some(part => part === '..')) throw new Error('The ZIP contains an unsafe source path.');
    if ((flags & 1) !== 0) throw new Error('Encrypted ZIP entries are not supported.');
    if (files.length >= MAX_DATA_FILES) throw new Error('The archive contains too many Lua data files.');
    if (uncompressedSize > MAX_ENTRY_UNCOMPRESSED) {
      throw new Error('The archive contains a Lua file larger than the 8 MB per-file import limit.');
    }
    totalUncompressed += uncompressedSize;
    if (totalUncompressed > MAX_TOTAL_UNCOMPRESSED) {
      throw new Error('The Lua files expand beyond the 36 MB total import limit.');
    }

    safeRange(buffer, localHeaderOffset, 30, 'local file header');
    if (buffer.readUInt32LE(localHeaderOffset) !== 0x04034B50) {
      throw new Error('The ZIP archive contains an invalid local file header.');
    }
    const localNameLength = buffer.readUInt16LE(localHeaderOffset + 26);
    const localExtraLength = buffer.readUInt16LE(localHeaderOffset + 28);
    const dataOffset = localHeaderOffset + 30 + localNameLength + localExtraLength;
    safeRange(buffer, dataOffset, compressedSize, 'compressed file data');
    const compressed = buffer.subarray(dataOffset, dataOffset + compressedSize);

    let data;
    if (method === 0) data = Buffer.from(compressed);
    else if (method === 8) data = zlib.inflateRawSync(compressed, { maxOutputLength: MAX_ENTRY_UNCOMPRESSED });
    else throw new Error('The ZIP archive uses an unsupported compression method (' + method + ').');

    if (data.length !== uncompressedSize || crc32(data) !== expectedCrc) {
      throw new Error('A file in the ZIP archive failed its size or integrity check: ' + fileName);
    }
    files.push({ path: fileName, content: data });
  }
  return files;
}

function parseLuaBlocks(source) {
  const text = String(source || '');
  const blocks = [];
  let cursor = 0;
  while (cursor < text.length) {
    const start = text.indexOf('[[', cursor);
    if (start < 0) break;
    const end = text.indexOf(']]', start + 2);
    if (end < 0) break;
    const block = text.slice(start + 2, end).replace(/\r\n/g, '\n').trim();
    if (block) blocks.push(block);
    cursor = end + 2;
  }
  return blocks;
}

function stripVariantPrefix(line) {
  return String(line || '').replace(/^\{variant:[^}]+\}/i, '').trim();
}

function parseItemBlock(rawText, category, index, sourcePath) {
  const lines = String(rawText).split('\n').map(line => line.trim()).filter(Boolean);
  if (lines.length < 2) return null;
  const name = lines[0];
  const baseLine = lines[1];
  const baseType = stripVariantPrefix(baseLine);
  const variants = lines.filter(line => /^(Variant|Version):\s*/i.test(line));
  const sources = lines.filter(line => /^Source:\s*/i.test(line));
  const leagues = lines.filter(line => /^League:\s*/i.test(line));
  const requirements = lines.filter(line => /^Requires Level\s+/i.test(line));
  const implicitCount = lines.find(line => /^Implicits:\s*/i.test(line)) || null;
  const tags = [...new Set([...rawText.matchAll(/\{tags:([^}]+)\}/g)].flatMap(match => match[1].split(',').map(tag => tag.trim()).filter(Boolean)))];
  const modifiers = lines.slice(2).filter(line =>
    !/^(Variant|Version|League|Source|Requires Level|Implicits|Limited to|Has Alt Variant|Selected Variant|Selected Alt Variant|Radius):/i.test(line)
  );

  return {
    id: category + ':' + String(index).padStart(3, '0') + ':' + name.toLocaleLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
    name,
    category,
    baseType,
    baseTypeLine: baseLine,
    variants,
    sources,
    leagues,
    requirements,
    implicitCount,
    tags,
    modifiers,
    rawText: String(rawText).trim(),
    sourceFile: sourcePath
  };
}

function findGeneratedUniqueDefinitions(source) {
  const generated = [];
  const seen = new Set();
  const allowedVariables = new Set(['against', 'fromNothing', 'prism', 'megalomaniac', 'fleshCrucible', 'kulemak', 'heart', 'loreweave']);
  const pattern = /local\s+([A-Za-z0-9_]+)\s*=\s*\{\s*"([^"]+)"\s*,\s*"([^"]+)"/g;
  let match;
  while ((match = pattern.exec(String(source || ''))) !== null) {
    if (!allowedVariables.has(match[1])) continue;
    const name = match[2].trim();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    const baseType = match[3].trim();
    if (RESTRICTED_WEAPON_TEXT.test(name + ' ' + baseType)) continue;
    generated.push({
      name,
      baseType,
      complete: false,
      definitionFile: 'Uniques/Special/Generated.lua',
      note: 'This unique is generated dynamically from external item-modifier, passive-tree or gem data that is not included in this ZIP.'
    });
  }
  return generated;
}

function parseUniqueItemsFromFiles(files) {
  const categoryFiles = files.filter(file => {
    const canonical = file.path.replace(/^Data\//i, '');
    if (!/^Uniques\/[^/]+\.lua$/i.test(canonical)) return false;
    const category = canonical.split('/').pop().replace(/\.lua$/i, '').toLocaleLowerCase();
    return !EXCLUDED_WEAPON_CATEGORIES.has(category);
  });
  if (!categoryFiles.length) {
    throw new Error('No supported non-weapon Uniques/*.lua category files were found in this ZIP.');
  }

  const items = [];
  const categoryCounts = {};
  const emptyCategories = [];
  for (const file of categoryFiles.sort((a, b) => a.path.localeCompare(b.path))) {
    const canonical = file.path.replace(/^Data\//i, '');
    const category = canonical.split('/').pop().replace(/\.lua$/i, '').toLocaleLowerCase();
    const source = file.content.toString('utf8').replace(/^\uFEFF/, '');
    if (!source.includes('return')) continue;
    const blocks = parseLuaBlocks(source);
    if (!blocks.length) {
      emptyCategories.push(category);
      continue;
    }
    categoryCounts[category] = blocks.length;
    blocks.forEach((block, index) => {
      const item = parseItemBlock(block, category, index + 1, file.path);
      if (item && !RESTRICTED_WEAPON_TEXT.test(item.rawText)) items.push(item);
    });
  }

  if (!items.length) throw new Error('The ZIP was readable, but no unique-item records were found.');

  const specialFile = files.find(file => file.path.replace(/^Data\//i, '') === 'Uniques/Special/Generated.lua');
  const generatedSource = specialFile ? specialFile.content.toString('utf8') : '';
  const generatedItems = findGeneratedUniqueDefinitions(generatedSource);

  return {
    schemaVersion: 1,
    sourceFormat: 'Lua unique-item category definitions',
    importedAt: new Date().toISOString(),
    declaredGamePatch: null,
    itemCount: items.length,
    generatedItemCount: generatedItems.length,
    generatedItemsComplete: false,
    categoryCounts,
    emptyCategories: emptyCategories.sort(),
    items,
    generatedItems,
    notes: [
      'Static unique records retain raw modifier text, variant labels, tags, base types and available drop-source lines.',
      'Generated uniques are listed separately because complete variants can depend on external passive-tree, modifier or gem datasets.',
      'No explicit game patch version was declared by the imported archive. Variant labels are preserved exactly as supplied.'
    ],
    sourceFiles: files.filter(file => file.path.replace(/^Data\//i, '').startsWith('Uniques/Special/')).map(file => ({
      path: file.path
    }))
  };
}

function parseUniqueItemsArchive(input) {
  return parseUniqueItemsFromFiles(unzipEntries(input));
}

function tokenize(value) {
  return [...new Set(String(value || '').toLocaleLowerCase().split(/[^a-z0-9]+/).filter(token => token.length > 2))];
}

function createUniqueItemContext(database, query, limit = 18) {
  if (!database || !Array.isArray(database.items)) return null;
  const tokens = tokenize(query);
  const ranked = [];
  if (tokens.length) {
    for (const item of database.items) {
      const name = item.name.toLocaleLowerCase();
      const base = (item.baseType || '').toLocaleLowerCase();
      const raw = item.rawText.toLocaleLowerCase();
      let score = 0;
      const matchedTerms = [];
      for (const token of tokens) {
        let contribution = 0;
        if (name.includes(token)) contribution += 20;
        if (base.includes(token)) contribution += 7;
        if (raw.includes(token)) contribution += 2;
        if (contribution) {
          score += contribution;
          matchedTerms.push(token);
        }
      }
      if (score) ranked.push({ item, score, matchedTerms });
    }
  }
  ranked.sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name));
  return {
    sourceFormat: database.sourceFormat,
    declaredGamePatch: database.declaredGamePatch,
    totalUniqueRecords: database.itemCount,
    generatedUniqueDefinitions: database.generatedItems || [],
    matchingItems: ranked.slice(0, Math.max(1, Math.min(30, limit))).map(({ item, score, matchedTerms }) => ({
      name: item.name,
      category: item.category,
      baseType: item.baseType,
      variants: item.variants,
      sources: item.sources,
      leagues: item.leagues,
      requirements: item.requirements,
      tags: item.tags,
      modifiers: item.modifiers,
      rawText: item.rawText,
      matchedTerms,
      relevanceScore: score
    })),
    notes: database.notes || []
  };
}

module.exports = {
  crc32,
  unzipEntries,
  parseLuaBlocks,
  parseUniqueItemsArchive,
  parseUniqueItemsFromFiles,
  createUniqueItemContext,
  EXCLUDED_WEAPON_CATEGORIES
};
