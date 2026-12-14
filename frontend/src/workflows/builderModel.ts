export type Schema = {
  type?: string | string[];
  title?: string;
  description?: string;
  properties?: Record<string, Schema>;
  required?: string[];
  enum?: unknown[];
  default?: unknown;
};

export type Block = {
  id: string;
  description: string;
  params: Schema;
  publishes: Schema;
};

export type Catalogue = {
  services: { actions: Block[]; reactions: Block[]; conditions: Block[] }[];
};

export type Step = {
  id: string;
  kind: 'trigger' | 'reaction' | 'condition';
  type: string;
  params?: Record<string, unknown>;
  branch?: 'true' | 'false';
  position?: { x: number; y: number };
};

export type Workflow = { id: string; name: string; definition: { nodes: Step[] } };

export function createStep(kind: Step['kind'], block: Block): Step {
  const params = Object.fromEntries(
    Object.entries(block.params.properties ?? {})
      .filter(([, schema]) => schema.default !== undefined)
      .map(([key, schema]) => [key, schema.default]),
  );
  return {
    id: `n${crypto.getRandomValues(new Uint32Array(2)).join('')}`,
    kind,
    type: block.id,
    params,
  };
}

export function requiredFields(step: Step, block?: Block) {
  const required = block?.params.required ?? [];
  if (step.type !== 'core.if') return required;
  const fields = required.filter((name) => name !== 'right');
  return step.params?.operator && step.params.operator !== 'exists' ? [...fields, 'right'] : fields;
}
