import type { Edge } from '@xyflow/react';
import type { Step } from './builderModel';

export const stepWidth = 235;
const stepHeight = 86;
const conditionHeight = 98;
const rowGap = 31;
const branchGap = 36;
const branchStride = stepWidth + branchGap;

export const branchLabels = { true: 'If true', false: 'If false' } as const;

export function layoutWorkflow(steps: Step[]) {
  const condition = steps.find((step) => step.kind === 'condition');
  const trunkX = condition ? branchStride / 2 : 0;
  let trunkY = 0;
  let previous: string | undefined;
  const branchTail: Record<'true' | 'false', string | undefined> = {
    true: undefined,
    false: undefined,
  };
  const branchY: Record<'true' | 'false', number> = { true: 0, false: 0 };
  const edges: Edge[] = [];
  let height = 0;

  const positions = steps.map((step) => {
    const branch = step.branch;
    const position =
      branch && condition
        ? { x: branch === 'true' ? 0 : branchStride, y: branchY[branch] }
        : { x: trunkX, y: trunkY };
    const source = branch && condition ? (branchTail[branch] ?? condition.id) : previous;
    if (source) {
      edges.push({
        id: `${source}-${step.id}`,
        source,
        target: step.id,
        sourceHandle:
          source === condition?.id && branch ? (branch === 'true' ? 'then' : 'else') : undefined,
      });
    }

    const bottom = position.y + (step.kind === 'condition' ? conditionHeight : stepHeight);
    height = Math.max(height, bottom);
    if (branch && condition) {
      branchTail[branch] = step.id;
      branchY[branch] = bottom + rowGap;
    } else {
      previous = step.id;
      trunkY = bottom + rowGap;
      if (step.kind === 'condition') branchY.true = branchY.false = trunkY;
    }
    return position;
  });

  return { positions, edges, width: condition ? stepWidth + branchStride : stepWidth, height };
}
