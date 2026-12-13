import { z } from 'zod';
import { defineBlock } from '../block.js';

export const OPERATORS = ['equals', 'notEquals', 'contains', 'gt', 'lt', 'exists'];

const text = (value) => (value === undefined || value === null ? '' : String(value));
const num = (value) =>
  value === undefined || value === null || value === '' ? NaN : Number(value);

export function evaluateCondition(left, operator, right) {
  switch (operator) {
    case 'equals':
      return text(left) === text(right);
    case 'notEquals':
      return text(left) !== text(right);
    case 'contains':
      return Array.isArray(left)
        ? left.some((item) => text(item) === text(right))
        : text(left).includes(text(right));
    case 'gt':
      return num(left) > num(right);
    case 'lt':
      return num(left) < num(right);
    case 'exists':
      return left !== undefined && left !== null && left !== '';
    default:
      throw new Error(`Unknown operator: ${operator}`);
  }
}

export const conditionBlock = defineBlock({
  id: 'core.if',
  kind: 'condition',
  description: 'Compares two values and follows the "true" or "false" branch',
  params: z
    .object({
      left: z.unknown(),
      operator: z.enum(OPERATORS),
      right: z.unknown().optional(),
    })
    .refine((p) => p.operator === 'exists' || p.right !== undefined, {
      message: 'right is required for this operator',
      path: ['right'],
    }),
  publishes: z.object({ result: z.boolean() }),
  async execute({ params }) {
    return { result: evaluateCondition(params.left, params.operator, params.right) };
  },
});
