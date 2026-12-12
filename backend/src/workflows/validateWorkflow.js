import { HttpError } from '../errors.js';
import { registry as defaultRegistry } from '../blocks/registry.js';
import { validateKeyPaths } from './key-paths.js';

const KINDS = ['trigger', 'condition', 'reaction'];
const BRANCHES = ['true', 'false'];

const isPlainObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

export function validateWorkflow(definition, registry = defaultRegistry) {
  const errors = [];
  const add = (nodeId, code, message) => errors.push({ nodeId, code, message });

  const nodes = definition?.nodes;
  if (!Array.isArray(nodes) || nodes.length === 0) {
    add(null, 'NO_NODES', 'A workflow needs at least one node');
    return errors;
  }

  const ids = new Set();
  nodes.forEach((node, index) => {
    const id = typeof node?.id === 'string' && node.id !== '' ? node.id : null;
    if (id === null) add(null, 'INVALID_NODE_ID', `Node #${index + 1} has no valid id`);
    else if (ids.has(id)) add(id, 'DUPLICATE_NODE_ID', `Node id "${id}" is used twice`);
    else ids.add(id);

    if (!KINDS.includes(node?.kind)) {
      add(id, 'UNKNOWN_KIND', `Node kind must be one of ${KINDS.join(', ')}`);
      return;
    }
    if (!registry.hasBlock(node.type)) {
      add(id, 'UNKNOWN_BLOCK', `Unknown block: ${node.type}`);
    } else if (registry.getBlock(node.type).kind !== node.kind) {
      add(id, 'KIND_MISMATCH', `Block ${node.type} is not a ${node.kind}`);
    }
    if (node.params !== undefined && !isPlainObject(node.params)) {
      add(id, 'INVALID_PARAMS_SHAPE', 'params must be an object');
    }
  });

  const firstIsTrigger = nodes[0]?.kind === 'trigger';
  if (!firstIsTrigger) {
    add(nodes[0]?.id ?? null, 'FIRST_NOT_TRIGGER', 'The first node must be a trigger');
  } else {
    nodes.forEach((node, i) => {
      if (i > 0 && node?.kind === 'trigger') {
        add(node.id, 'MULTIPLE_TRIGGERS', 'Only one trigger is allowed');
      }
    });
  }

  const firstCondition = nodes.findIndex((n) => n?.kind === 'condition');
  nodes.forEach((node, i) => {
    if (node?.kind === 'condition' && i > firstCondition) {
      if (node.branch !== undefined) {
        add(node.id, 'NESTED_CONDITION', 'A condition cannot be inside a branch');
      } else {
        add(node.id, 'MULTIPLE_CONDITIONS', 'Only one condition is allowed');
      }
    }
  });

  const head = nodes.slice(0, firstCondition < 0 ? nodes.length : firstCondition + 1);
  const tail = firstCondition < 0 ? [] : nodes.slice(firstCondition + 1);

  for (const node of head) {
    if (node?.branch !== undefined) {
      add(node.id ?? null, 'UNEXPECTED_BRANCH', 'branch is only allowed after the condition');
    }
  }
  const branchCount = { true: 0, false: 0 };
  for (const node of tail) {
    if (node?.kind === 'condition') continue;
    if (BRANCHES.includes(node?.branch)) {
      branchCount[node.branch] += 1;
    } else {
      add(
        node?.id ?? null,
        'MISSING_BRANCH',
        'Every node after the condition must be in branch "true" or "false" (branches never merge)',
      );
    }
  }
  if (firstCondition >= 0 && branchCount.true === 0 && branchCount.false === 0) {
    add(
      nodes[firstCondition].id ?? null,
      'EMPTY_CONDITION',
      'At least one branch needs a reaction',
    );
  }

  if (!nodes.some((n) => n?.kind === 'reaction')) {
    add(null, 'NO_REACTION', 'A workflow needs at least one reaction');
  }
  if (errors.length === 0) errors.push(...validateKeyPaths(nodes, registry));

  return errors;
}

export function assertValidWorkflow(definition, registry) {
  const errors = validateWorkflow(definition, registry);
  if (errors.length > 0) {
    throw new HttpError(
      400,
      'validation_failed',
      'Invalid workflow',
      errors.map((e) => ({ path: e.nodeId ?? 'definition', message: `${e.code}: ${e.message}` })),
    );
  }
}
