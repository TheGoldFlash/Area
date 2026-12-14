import { blockLabel } from './blockLabels';
import type { Block, Step } from './builderModel';

export type DataReference = { label: string; token: string };

const webhookLabels: Record<string, string> = {
  ref: 'Branch or tag ref',
  event: 'Event name',
  repository: 'Repository',
  sender: 'Sender',
  body: 'Request body',
};

export function publishedData(steps: Step[], index: number, blocks: Block[]): DataReference[] {
  if (index < 0) return [];
  const branch = steps[index].branch;
  return steps.slice(0, index).flatMap((step, sourceIndex) => {
    if ((step.branch && step.branch !== branch) || !/^[A-Za-z0-9_-]+$/.test(step.id)) return [];
    const source = blocks.find((block) => block.id === step.type);
    return Object.entries(source?.publishes.properties ?? {})
      .filter(([key]) => /^[A-Za-z0-9_]+$/.test(key))
      .map(([key, schema]) => ({
        label: `${sourceIndex + 1}. ${blockLabel(step.type)} · ${schema.title ?? (step.type === 'webhook.received' ? webhookLabels[key] : undefined) ?? key}`,
        token: `{{ ${step.id}.${key} }}`,
      }));
  });
}

function includesInValue(value: unknown, marker: string): boolean {
  if (typeof value === 'string') return value.includes(marker);
  if (!value || typeof value !== 'object') return false;
  return Object.values(value).some((item) => includesInValue(item, marker));
}

export function acceptsJsonInsertion(text: string, from: number, to: number) {
  let marker = '__area_data_reference__';
  while (text.includes(marker)) marker += '_';
  try {
    return includesInValue(JSON.parse(text.slice(0, from) + marker + text.slice(to)), marker);
  } catch {
    return false;
  }
}
