import { parseReferences, walkStrings } from './references.js';

export function validateKeyPaths(nodes, registry) {
  const errors = [];

  const indexById = new Map();
  nodes.forEach((node, index) => {
    if (!indexById.has(node.id)) indexById.set(node.id, index);
  });

  nodes.forEach((node, index) => {
    for (const [path, text] of walkStrings(node.params)) {
      for (const ref of parseReferences(text)) {
        const problem = checkReference(ref, node, index, nodes, indexById, registry);
        if (problem) {
          errors.push({
            nodeId: node.id,
            code: problem.code,
            message: `${path}: ${ref.raw} ${problem.message}`,
          });
        }
      }
    }
  });

  return errors;
}

function checkReference(ref, node, index, nodes, indexById, registry) {
  if (!ref.valid) {
    return { code: 'INVALID_REFERENCE', message: 'is not valid, expected {{ node.key }}' };
  }

  const targetIndex = indexById.get(ref.node);
  if (targetIndex === undefined) {
    return {
      code: 'UNKNOWN_NODE',
      message: `refers to "${ref.node}", which is not a node of this workflow`,
    };
  }
  if (targetIndex >= index) {
    return {
      code: 'NODE_NOT_BEFORE',
      message: `refers to "${ref.node}", which does not run before this node`,
    };
  }

  const target = nodes[targetIndex];
  if (target.branch !== undefined && target.branch !== node.branch) {
    return {
      code: 'OTHER_BRANCH',
      message: `refers to "${ref.node}", which is in the other branch`,
    };
  }

  if (!registry.hasBlock(target.type)) return null; // reported by the structure checks
  const published = Object.keys(registry.getBlock(target.type).publishes.shape ?? {});
  if (!published.includes(ref.key)) {
    return {
      code: 'UNKNOWN_KEY',
      message: `"${ref.key}" is not published by "${ref.node}" (${target.type}); available: ${published.join(', ') || 'none'}`,
    };
  }
  return null;
}
