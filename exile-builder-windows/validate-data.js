/* Run with: npm run validate:data */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = __dirname;
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'game-data.js'), 'utf8'), sandbox);
const data = sandbox.window.EXILE_GAME_DATA;
const schema = JSON.parse(fs.readFileSync(path.join(root, 'game-data.schema.json'), 'utf8'));
const errors = [];

if (!data || data.schemaVersion !== 1) errors.push('Missing or unsupported dataset schemaVersion.');
if (!schema || schema.properties?.datasetVersion?.type !== 'string') errors.push('Dataset schema is missing the datasetVersion definition.');
if (!Array.isArray(data?.classes) || data.classes.length !== 10) errors.push(`Expected 10 class records; found ${data?.classes?.length ?? 0}.`);
if (!Array.isArray(data?.glossary)) errors.push('Glossary must be an array.');
if (!Array.isArray(data?.updates)) errors.push('Update journal must be an array.');
if (!Array.isArray(data?.sources)) errors.push('Sources must be an array.');

const sourceIds = new Set((data?.sources || []).map(source => source.id));
const classIds = new Set();
const classNames = new Set();
const ascNames = new Set();
for (const item of data?.classes || []) {
  if (classIds.has(item.id)) errors.push(`Duplicate class id: ${item.id}`);
  if (classNames.has(item.name)) errors.push(`Duplicate class name: ${item.name}`);
  classIds.add(item.id); classNames.add(item.name);
  if (!Array.isArray(item.ascendancies) || !item.ascendancies.length) errors.push(`Class ${item.name} has no ascendancy name records.`);
  for (const name of item.ascendancies || []) {
    if (ascNames.has(name)) errors.push(`Duplicate ascendancy name: ${name}`);
    ascNames.add(name);
  }
  for (const id of item.sourceIds || []) if (!sourceIds.has(id)) errors.push(`Unknown source id ${id} on class ${item.name}.`);
}
if (ascNames.size !== 26) errors.push(`Expected 26 distinct ascendancy names; found ${ascNames.size}.`);

const glossaryTerms = new Set();
for (const item of data?.glossary || []) {
  if (glossaryTerms.has(item.term)) errors.push(`Duplicate glossary term: ${item.term}`);
  glossaryTerms.add(item.term);
  for (const id of item.sourceIds || []) if (!sourceIds.has(id)) errors.push(`Unknown source id ${id} on glossary term ${item.term}.`);
}
for (const item of data?.updates || []) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(item.date || '')) errors.push(`Invalid update date for ${item.version}.`);
  for (const id of item.sourceIds || []) if (!sourceIds.has(id)) errors.push(`Unknown source id ${id} on update ${item.version}.`);
}
for (const source of data?.sources || []) {
  if (source.url) errors.push(`Offline source registry must not contain external URL fields: ${source.id}`);
  if (!source.title || !source.publisher || !source.kind) errors.push(`Source ${source.id} is missing required attribution fields.`);
}
if (data.playableClassCount !== classIds.size) errors.push('playableClassCount does not match the class records.');
if (data.ascendancyCount !== ascNames.size) errors.push('ascendancyCount does not match the ascendancy records.');

if (errors.length) {
  console.error('Reference data validation failed:');
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}
console.log(`Reference data valid: ${classIds.size} classes, ${ascNames.size} ascendancies, ${glossaryTerms.size} glossary terms, ${(data.updates || []).length} updates and ${(data.sources || []).length} sources.`);
