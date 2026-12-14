import { Handle, Position } from '@xyflow/react';
import type { Node, NodeProps } from '@xyflow/react';

export type WorkflowStep = Node<
  {
    label: string;
    preview?: string;
    missing: number;
    order: number;
    kind: 'trigger' | 'reaction' | 'condition';
    branchLabel?: string;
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
          {data.kind === 'trigger'
            ? 'Starts when'
            : data.kind === 'condition'
              ? 'Condition'
              : (data.branchLabel ?? 'Then')}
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
      {data.kind === 'condition' ? (
        <div className="workflow-condition-branches">
          <span>If true</span>
          <span>If false</span>
          <Handle id="then" type="source" position={Position.Bottom} style={{ left: '25%' }} />
          <Handle id="else" type="source" position={Position.Bottom} style={{ left: '75%' }} />
        </div>
      ) : (
        !data.last && <Handle type="source" position={Position.Bottom} />
      )}
    </div>
  );
}
