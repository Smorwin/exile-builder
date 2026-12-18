'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const {
  crc32,
  unzipEntries,
  parseLuaBlocks,
  parseUniqueItemsArchive,
  createUniqueItemContext
} = require('./unique-item-data.cjs');

function makeZip(entries) {
  const localParts = [];
  const centralParts = [];
  let localOffset = 0;

  for (const [fileName, source] of Object.entries(entries)) {
    const name = Buffer.from(fileName, 'utf8');
    const data = Buffer.from(source, 'utf8');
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

const sampleItems = [
  '-- Item data',
  'return {',
  '[[',
  'Storm Pendant',
  'Azure Amulet',
  'Variant: Current',
  'Requires Level 30',
  '{tags:lightning}+(20-30)% to Lightning Resistance',
  '+(40-60) to maximum Mana',
  ']], [[',
  'Ashen Crown',
  'Iron Hat',
  '(50-80)% increased Armour',
  ']],',
  '}'
].join('\n');

test('extracts deflated ZIP entries and validates CRC values', () => {
  const archive = makeZip({ 'Uniques/ring.lua': sampleItems });
  const entries = unzipEntries(archive);
  assert.equal(entries.length, 1);
  assert.match(entries[0].content.toString('utf8'), /Storm Pendant/);
});

test('parses Lua long-string item blocks without executing Lua', () => {
  const blocks = parseLuaBlocks(sampleItems);
  assert.equal(blocks.length, 2);
  assert.match(blocks[0], /Storm Pendant/);
});

test('normalizes static unique entries and preserves their raw modifier data', () => {
  const archive = makeZip({
    'Uniques/amulet.lua': sampleItems,
    'Uniques/axe.lua': '-- empty category\nreturn {}',
    'Uniques/Special/Generated.lua': 'local against = {\n  "Generated Charm",\n  "Prismatic Base",\n}',
    'Uniques/Special/New.lua': 'data.uniques.new = {}'
  });
  const database = parseUniqueItemsArchive(archive);
  assert.equal(database.itemCount, 2);
  assert.equal(database.generatedItemCount, 1);
  assert.equal(database.generatedItems[0].name, 'Generated Charm');
  assert.equal(database.items[0].name, 'Storm Pendant');
  assert.equal(database.items[0].baseType, 'Azure Amulet');
  assert.deepEqual(database.items[0].tags, ['lightning']);
  assert.match(database.items[0].rawText, /20-30/);
  assert.ok(!database.categoryCounts.axe);
  assert.ok(!database.items.some(item => item.category === 'axe'));
});

test('returns relevant items and distinguishes dynamic generated records', () => {
  const database = parseUniqueItemsArchive(makeZip({
    'Uniques/amulet.lua': sampleItems,
    'Uniques/Special/Generated.lua': 'local against = {\n  "Generated Charm",\n  "Prismatic Base",\n}'
  }));
  const context = createUniqueItemContext(database, 'lightning mana', 5);
  assert.equal(context.matchingItems[0].name, 'Storm Pendant');
  assert.equal(context.generatedUniqueDefinitions[0].complete, false);
  assert.equal(context.totalUniqueRecords, 2);
});

test('rejects invalid archives', () => {
  assert.throws(() => unzipEntries(Buffer.from('not a zip')), /valid ZIP directory/);
});
