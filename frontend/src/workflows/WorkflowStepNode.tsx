import { Handle, Position } from '@xyflow/react';
import type { Node, NodeProps } from '@xyflow/react';

export type WorkflowStep = Node<
  {
    label: string;
    preview?: string;
    missing: number;
    order: number;
    kind: 'trigger' | 'reaction' | 'condition';
    last: boolean;
  },
  'step'
>;

export default function WorkflowStepNode({ data }: NodeProps<WorkflowStep>) {
  return (
    <div
      className={`workflow-step workflow-step--${data.kind}${data.missing ? ' workflow-step--missing' : ''}`}
    >
      {data.order > 1 && <Handle type="target" position={Position.Top} />}
      <span className="workflow-step-index" aria-hidden="true">
        {data.order}
      </span>
      <div className="workflow-step-copy">
        <span className="workflow-step-kind">
          {data.kind === 'trigger' ? 'Starts when' : 'Then'}
        </span>
        <strong>{data.label}</strong>
        {data.missing ? (
          <span className="workflow-step-warning">
            {data.missing} required {data.missing === 1 ? 'field' : 'fields'}
          </span>
        ) : (
          data.preview && <span className="workflow-step-preview">{data.preview}</span>
        )}
      </div>
      {!data.last && <Handle type="source" position={Position.Bottom} />}
    </div>
  );
}
