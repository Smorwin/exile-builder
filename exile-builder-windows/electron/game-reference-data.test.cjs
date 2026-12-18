'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const {
  crc32,
  unzipEntries
} = require('./unique-item-data.cjs');
const {
  buildGameReferenceDatabase,
  createGameReferenceContext
} = require('./game-reference-data.cjs');

function makeZip(entries) {
  const localParts = [];
  const centralParts = [];
  let localOffset = 0;

  for (const [fileName, source] of Object.entries(entries)) {
    const name = Buffer.from(fileName, 'utf8');
    const data = Buffer.isBuffer(source) ? source : Buffer.from(source, 'utf8');
    const compressed = zlib.deflateRawSync(data);
    const crc = crc32(data);

    const local = Buffer.alloc(30 + name.length);
    local.writeUInt32LE(0x04034B50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    name.copy(local, 30);
    localParts.push(local, compressed);

    const central = Buffer.alloc(46 + name.length);
    central.writeUInt32LE(0x02014B50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt32LE(localOffset, 42);
    name.copy(central, 46);
    centralParts.push(central);
    localOffset += local.length + compressed.length;
  }

  const central = Buffer.concat(centralParts);
  const local = Buffer.concat(localParts);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054B50, 0);
  end.writeUInt16LE(Object.keys(entries).length, 8);
  end.writeUInt16LE(Object.keys(entries).length, 10);
  end.writeUInt32LE(central.length, 12);
  end.writeUInt32LE(local.length, 16);
  return Buffer.concat([local, central, end]);
}

const uniqueLua = [
  '-- Item data',
  'return {',
  '[[',
  'Storm Pendant',
  'Azure Amulet',
  'Variant: Current',
  'Requires Level 30',
  '{tags:lightning}+(20-30)% to Lightning Resistance',
  '+(40-60) to maximum Mana',
  ']],',
  '}'
].join('\n');

const baseLua = [
  'return function(itemBases)',
  'itemBases["Metadata/Items/Rings/FourRing1"] = {',
  '  name = "Iron Ring",',
  '  type = "Ring",',
  '  implicit = "Adds 1 to 4 Physical Damage to Attacks",',
  '  req = { level = 1, },',
  '}',
  'end'
].join('\n');

const gemLua = [
  'return {',
  '["Metadata/Items/Gems/SkillGemLightningNova"] = {',
  '  name = "Lightning Nova",',
  '  baseTypeName = "Lightning Nova",',
  '  gemType = "Attack",',
  '  tagString = "Projectile, Lightning, Attack",',
  '},',
  '}'
].join('\n');

const modifierLua = [
  'return {',
  '["LightningJewelModifier"] = { affix = "", "+(10-15)% increased Lightning Damage", modTags = { "lightning", "damage" } },',
  '}'
].join('\n');

const excludedItemLua = [
  '-- Excluded category fixture only',
  'return {',
  '[[',
  'Excluded sample record',
  'Excluded sample base',
  'A synthetic record that must not enter the search index',
  ']],',
  '}'
].join('\n');

test('filters binary assets and reads Lua sources from a Data archive', () => {
  const zip = makeZip({
    'Data/Uniques/ring.lua': uniqueLua,
    'Data/Bases/ring.lua': baseLua,
    'Data/Gems.lua': gemLua,
    'Data/ModJewel.lua': modifierLua,
    'Data/ModItemExclusive.lua': 'return { ["RestrictedMod"] = { text = "must not be indexed" } }',
    'Data/Uniques/bow.lua': excludedItemLua,
    'Data/Bases/bow.lua': 'return function(itemBases) itemBases["Test/Excluded"] = { name = "Excluded sample base" } end',
    'Data/Skills/gem-icons.dds.zst': Buffer.from([0, 1, 2, 3, 4])
  });
  const files = unzipEntries(zip);
  assert.equal(files.length, 7);
  assert.ok(files.every(file => file.path.endsWith('.lua')));
});

test('indexes unique records and broader game-reference source files', () => {
  const database = buildGameReferenceDatabase(makeZip({
    'Data/Uniques/ring.lua': uniqueLua,
    'Data/Bases/ring.lua': baseLua,
    'Data/Gems.lua': gemLua,
    'Data/ModJewel.lua': modifierLua,
    'Data/ModItemExclusive.lua': 'return { ["RestrictedMod"] = { text = "must not be indexed" } }',
    'Data/Uniques/bow.lua': excludedItemLua,
    'Data/Bases/bow.lua': 'return function(itemBases) itemBases["Test/Excluded"] = { name = "Excluded sample base" } end',
    'Data/Skills/gem-icons.dds.zst': Buffer.from([0, 1, 2, 3, 4])
  }));
  assert.equal(database.uniqueDatabase.itemCount, 1);
  assert.equal(database.fileCount, 7);
  assert.equal(database.sourceFileCount, 3);
  assert.ok(database.recordCount >= 3);
  assert.equal(database.gameTreeIncluded, false);
  assert.equal(database.declaredGamePatch, null);
});

test('returns source-backed unique, base, gem and modifier context for a query', () => {
  const database = buildGameReferenceDatabase(makeZip({
    'Data/Uniques/ring.lua': uniqueLua,
    'Data/Bases/ring.lua': baseLua,
    'Data/Gems.lua': gemLua,
    'Data/ModJewel.lua': modifierLua,
    'Data/ModItemExclusive.lua': 'return { ["RestrictedMod"] = { text = "must not be indexed" } }',
    'Data/Uniques/bow.lua': excludedItemLua,
    'Data/Bases/bow.lua': 'return function(itemBases) itemBases["Test/Excluded"] = { name = "Excluded sample base" } end',
  }));
  const context = createGameReferenceContext(database, 'lightning attack');
  assert.equal(context.uniqueItemCount, 1);
  assert.equal(context.matchingItems[0].name, 'Storm Pendant');
  assert.ok(context.matchingSourceRecords.some(record => record.sourceGroup === 'gems'));
  assert.ok(context.matchingSourceRecords.some(record => record.sourceGroup === 'jewel-modifiers'));
  assert.ok(context.matchingSourceRecords.every(record => !/weapon|axe|bow|crossbow|sword|mace|spear|staff|wand/i.test(record.text)));
  assert.ok(context.matchingSourceRecords.every(record => !record.sourceFile.includes('ModItemExclusive')));
  assert.ok(!database.uniqueDatabase.items.some(item => item.sourceFile.endsWith('/bow.lua')));
});

test('rejects a uniques-only archive when a full Data export is required', () => {
  assert.throws(() => buildGameReferenceDatabase(makeZip({
    'Uniques/ring.lua': uniqueLua
  })), error => error instanceof Error && error.message.includes('No Data/*.lua files were found'));
});
