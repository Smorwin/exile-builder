'use strict';

function deriveClassStartIndices(data) {
  const starts = {};
  if (data?.classStartIndex && typeof data.classStartIndex === 'object' && !Array.isArray(data.classStartIndex)) {
    for (const [className, nodeId] of Object.entries(data.classStartIndex)) {
      if (className && nodeId != null) starts[className] = String(nodeId);
    }
  }
  for (const [nodeKey, node] of Object.entries(data?.nodes || {})) {
    if (!Array.isArray(node?.classStartIndex)) continue;
    for (const rawIndex of node.classStartIndex) {
      const classRecord = data.classes?.[Number(rawIndex)];
      if (classRecord?.name) starts[String(classRecord.name)] = String(nodeKey);
    }
  }
  return starts;
}

function createAdjacency(nodes) {
  const adjacency = new Map([...nodes.keys()].map(id => [id, new Set()]));
  for (const node of nodes.values()) {
    const neighbours = [...(node.out || []), ...(node.in || [])];
    for (const rawNext of neighbours) {
      const next = String(rawNext);
      if (next === node.id || !nodes.has(next)) continue;
      adjacency.get(node.id).add(next);
      adjacency.get(next).add(node.id);
    }
  }
  return new Map([...adjacency].map(([id, neighbours]) => [id, [...neighbours]]));
}

function reconstructPath(previous, targetId, roots) {
  const path = [];
  let current = targetId;
  while (current != null && !roots.has(current)) {
    path.push(current);
    current = previous.get(current);
  }
  if (current == null) return null;
  return path.reverse();
}

function findPassiveTreePath(tree, startId, targetId, canTraverse = null) {
  const start = String(startId);
  const target = String(targetId);
  if (!tree.nodes.has(start) || !tree.nodes.has(target)) return null;
  if (start === target) return [start];
  const blockedStarts = new Set(Object.values(tree.startIndices || {}).map(String));
  const queue = [start];
  const previous = new Map([[start, null]]);
  let cursor = 0;
  while (cursor < queue.length && previous.size <= 20000) {
    const current = queue[cursor++];
    for (const next of tree.adjacency.get(current) || []) {
      if (previous.has(next)) continue;
      if (blockedStarts.has(next) && next !== start) continue;
      const node = tree.nodes.get(next);
      if (canTraverse && !canTraverse(node)) continue;
      previous.set(next, current);
      if (next === target) return [start, ...reconstructPath(previous, target, new Set([start]))];
      queue.push(next);
    }
  }
  return null;
}

function buildTokens(value) {
  return [...new Set(String(value || '').toLocaleLowerCase().split(/[^a-z0-9]+/).filter(token => token.length > 2))];
}

function nodeIsEligible(node, startIds) {
  if (!node || startIds.has(node.id)) return false;
  if (node.ascendancyId || node.isMastery || node.isMultipleChoiceVariant || node.unlockConstraint) return false;
  if (String(node.internalId || '').startsWith('Ascendancy')) return false;
  return true;
}

function scoreNode(node, tokens) {
  const name = String(node.name || '').toLocaleLowerCase();
  const stats = (node.stats || []).join(' ').toLocaleLowerCase();
  let score = 0;
  const matchedTerms = [];
  for (const token of tokens) {
    const inName = name.includes(token);
    const inStats = stats.includes(token);
    if (inName || inStats) {
      matchedTerms.push(token);
      score += (inName ? 8 : 0) + (inStats ? 5 : 0);
    }
  }
  if (score > 0) {
    if (node.isKeystone) score += 3;
    if (node.isNotable) score += 1.5;
    if (node.isJewelSocket) score += 0.5;
  }
  return { score, matchedTerms };
}

function findReachablePaths(tree, roots, canTraverse) {
  const queue = [...roots];
  const previous = new Map([...roots].map(id => [id, null]));
  let cursor = 0;
  while (cursor < queue.length && previous.size <= 20000) {
    const current = queue[cursor++];
    for (const next of tree.adjacency.get(current) || []) {
      if (previous.has(next)) continue;
      const node = tree.nodes.get(next);
      if (!canTraverse(node)) continue;
      previous.set(next, current);
      queue.push(next);
    }
  }
  return previous;
}

function generatePassiveTreePlan(tree, request = {}) {
  const className = String(request.className || '').trim();
  const focus = String(request.focus || '').trim();
  const pointBudget = Number(request.points);
  if (!className) throw new Error('Choose a character class.');
  if (focus.length < 3) throw new Error('Describe the build focus with at least three characters.');
  if (!Number.isInteger(pointBudget) || pointBudget < 1 || pointBudget > 160) {
    throw new Error('Enter a whole-number point budget between 1 and 160.');
  }

  const classRecord = tree.classes.find(item => item.name.toLocaleLowerCase() === className.toLocaleLowerCase());
  if (!classRecord) throw new Error('The imported tree does not contain the class "' + className + '".');
  const startNodeId = tree.startIndices?.[classRecord.name];
  const startNode = startNodeId ? tree.nodes.get(String(startNodeId)) : null;
  if (!startNode) throw new Error('No class-start node was found for ' + classRecord.name + '.');

  const ascendancyName = String(request.ascendancyName || '').trim();
  if (ascendancyName && !classRecord.ascendancies.some(item => item.name?.toLocaleLowerCase() === ascendancyName.toLocaleLowerCase())) {
    throw new Error(ascendancyName + ' is not listed as an ascendancy for ' + classRecord.name + ' in this imported tree.');
  }

  const tokens = buildTokens(focus);
  if (!tokens.length) throw new Error('Add one or more useful build-focus words, such as minions, fire spells, or armour.');
  const allStartIds = new Set(Object.values(tree.startIndices || {}).map(String));
  const allowed = node => nodeIsEligible(node, allStartIds);
  const scores = new Map();
  const matches = new Map();
  for (const node of tree.nodes.values()) {
    if (!allowed(node)) continue;
    const result = scoreNode(node, tokens);
    if (result.score > 0) {
      scores.set(node.id, result.score);
      matches.set(node.id, result.matchedTerms);
    }
  }

  const allocated = new Set([String(startNodeId)]);
  const ordered = [];
  while (ordered.length < pointBudget) {
    const remaining = pointBudget - ordered.length;
    const previous = findReachablePaths(tree, allocated, allowed);
    let best = null;

    for (const [targetId, targetScore] of scores) {
      if (allocated.has(targetId) || !previous.has(targetId)) continue;
      const path = reconstructPath(previous, targetId, allocated);
      if (!path?.length || path.length > remaining) continue;
      const pathValue = path.reduce((total, id) => total + (scores.get(id) || 0), 0);
      const efficiency = pathValue / Math.pow(path.length, 0.82);
      const candidate = { targetId, targetScore, path, efficiency, pathValue };
      if (!best || candidate.efficiency > best.efficiency ||
          (candidate.efficiency === best.efficiency && candidate.targetScore > best.targetScore) ||
          (candidate.efficiency === best.efficiency && candidate.targetScore === best.targetScore && candidate.path.length < best.path.length)) {
        best = candidate;
      }
    }

    if (!best) break;
    let connectedFrom = previous.get(best.path[0]);
    for (const id of best.path) {
      if (allocated.has(id)) continue;
      const node = tree.nodes.get(id);
      const nodeMatches = matches.get(id) || [];
      ordered.push({
        id: node.id,
        internalId: node.internalId || null,
        name: node.name || 'Small passive node',
        stats: node.stats || [],
        flags: [
          node.isKeystone && 'Keystone',
          node.isNotable && 'Notable',
          node.isJewelSocket && 'Jewel socket'
        ].filter(Boolean),
        matchedTerms: nodeMatches,
        reason: nodeMatches.length ? 'Matches ' + nodeMatches.join(', ') : 'Connection node on the shortest available route',
        x: Number.isFinite(node.x) ? node.x : null,
        y: Number.isFinite(node.y) ? node.y : null,
        connectedFrom: connectedFrom == null ? String(startNodeId) : String(connectedFrom)
      });
      allocated.add(id);
      connectedFrom = id;
    }
  }

  return {
    tree: tree.summary?.tree || 'Default',
    treeVersion: tree.summary?.version || null,
    className: classRecord.name,
    ascendancyName: ascendancyName || null,
    focus,
    pointBudget,
    allocatedPoints: ordered.length,
    remainingPoints: pointBudget - ordered.length,
    startNode: {
      id: startNode.id,
      name: startNode.name || (classRecord.name + ' start'),
      x: Number.isFinite(startNode.x) ? startNode.x : null,
      y: Number.isFinite(startNode.y) ? startNode.y : null
    },
    nodes: ordered,
    allocatedNodeIds: ordered.map(node => node.id),
    notes: [
      'This is a candidate allocation generated from the imported graph and the focus words you supplied.',
      'The generator excludes ascendancy nodes, mastery choices, multiple-choice variants and nodes with explicit unlock constraints.',
      'It does not simulate quests, weapon restrictions, keystone trade-offs, stat requirements, jewel effects or every game-specific allocation rule.',
      'The imported tree labels itself Default and does not declare a game patch version. Verify the plan in a current in-game tree before using it.'
    ]
  };
}

module.exports = {
  deriveClassStartIndices,
  createAdjacency,
  findPassiveTreePath,
  generatePassiveTreePlan
};
