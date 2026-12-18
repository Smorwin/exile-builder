'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  deriveClassStartIndices,
  createAdjacency,
  generatePassiveTreePlan
} = require('./passive-tree-builder.cjs');

const sourceData = {
  classes: [
    { name: 'Ranger', ascendancies: [{ id: 'Ranger1', name: 'Deadeye' }] },
    { name: 'Huntress', ascendancies: [{ id: 'Huntress1', name: 'Amazon' }] }
  ],
  nodes: {
    start: { name: 'RANGER', classStartIndex: [0, 1], out: ['dex'], in: [] },
    dex: { id: 'dexNode', name: 'Dexterity', stats: ['+5 to Dexterity'], out: ['lightning'], in: ['start'] },
    lightning: { name: 'Storm Focus', isNotable: true, stats: ['10% increased Lightning Damage'], out: [], in: ['dex'] }
  }
};

test('derives class starts from classStartIndex arrays on node records', () => {
  assert.deepEqual(deriveClassStartIndices(sourceData), { Ranger: 'start', Huntress: 'start' });
});

test('builds a symmetric graph from in and out node references', () => {
  const nodes = new Map([
    ['start', { id: 'start', out: ['dex'], in: [] }],
    ['dex', { id: 'dex', out: [], in: ['start'] }]
  ]);
  const adjacency = createAdjacency(nodes);
  assert.deepEqual(adjacency.get('start'), ['dex']);
  assert.deepEqual(adjacency.get('dex'), ['start']);
});

test('generates a connected path within the requested point budget', () => {
  const nodes = new Map(Object.entries(sourceData.nodes).map(([id, source]) => [id, {
    id,
    internalId: source.id || null,
    name: source.name || '',
    stats: source.stats || [],
    out: source.out || [],
    in: source.in || [],
    x: null,
    y: null,
    isNotable: Boolean(source.isNotable),
    isKeystone: false,
    isMastery: false,
    isJewelSocket: false,
    isMultipleChoiceVariant: false,
    ascendancyId: null,
    unlockConstraint: null
  }]));
  const classes = sourceData.classes.map(item => ({
    name: item.name,
    ascendancies: item.ascendancies
  }));
  const tree = {
    nodes,
    adjacency: createAdjacency(nodes),
    classes,
    startIndices: deriveClassStartIndices(sourceData),
    summary: { tree: 'Default', version: null }
  };
  const plan = generatePassiveTreePlan(tree, {
    className: 'Ranger',
    ascendancyName: 'Deadeye',
    focus: 'lightning damage',
    points: 2
  });
  assert.equal(plan.className, 'Ranger');
  assert.equal(plan.ascendancyName, 'Deadeye');
  assert.equal(plan.pointBudget, 2);
  assert.equal(plan.allocatedPoints, 2);
  assert.deepEqual(plan.allocatedNodeIds, ['dex', 'lightning']);
  assert.equal(plan.nodes[0].connectedFrom, 'start');
  assert.equal(plan.nodes[1].connectedFrom, 'dex');
});

test('rejects point budgets outside the supported range', () => {
  const tree = { classes: [], nodes: new Map(), startIndices: {}, adjacency: new Map() };
  assert.throws(() => generatePassiveTreePlan(tree, { className: 'Ranger', focus: 'lightning', points: 0 }), /between 1 and 160/);
});
