import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Background, Controls, ReactFlow } from '@xyflow/react';
import { Link, useNavigate, useParams } from 'react-router';
import { api, ApiError } from '../api';
import ParameterField from './ParameterField';
import { createStep } from './builderModel';
import type { Catalogue, Workflow } from './builderModel';
import '@xyflow/react/dist/style.css';
import './builder.css';

export default function WorkflowBuilder() {
  const { id } = useParams();
  const catalogue = useQuery({
    queryKey: ['catalogue'],
    queryFn: ({ signal }) => api<Catalogue>('/about.json', { signal, auth: false }),
  });
  const workflow = useQuery({
    queryKey: ['workflow', id],
    enabled: Boolean(id),
    queryFn: ({ signal }) =>
      api<Workflow>(`/workflows/${encodeURIComponent(id ?? '')}`, { signal }),
  });

  if (catalogue.error || workflow.error) {
    return <p role="alert">{(catalogue.error ?? workflow.error)?.message}</p>;
  }
  if (!catalogue.data || (id && !workflow.data)) return <p role="status">Loading editor…</p>;

  return <Editor key={id ?? 'new'} catalogue={catalogue.data} workflow={workflow.data} />;
}

function Editor({ catalogue, workflow }: { catalogue: Catalogue; workflow?: Workflow }) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const [name, setName] = useState(workflow?.name ?? '');
  const [steps, setSteps] = useState(workflow?.definition.nodes ?? []);
  const [selectedId, setSelectedId] = useState<string | undefined>(steps[0]?.id);
  const [reactionType, setReactionType] = useState('');
  const [drafts, setDrafts] = useState<Record<string, { text: string; valid: boolean }>>({});

  const triggers = catalogue.services.flatMap((service) => service.actions);
  const reactions = catalogue.services.flatMap((service) => service.reactions);
  const conditions = catalogue.services.flatMap((service) => service.conditions);
  const trigger = steps.find((step) => step.kind === 'trigger');
  const selected = steps.find((step) => step.id === selectedId);
  const selectedBlock = [...triggers, ...reactions, ...conditions].find(
    (block) => block.id === selected?.type,
  );

  const save = useMutation({
    mutationFn: () =>
      api<Workflow>(workflow ? `/workflows/${encodeURIComponent(workflow.id)}` : '/workflows', {
        method: workflow ? 'PUT' : 'POST',
        body: { name: name.trim(), definition: { nodes: steps } },
      }),
    onSuccess: async (saved) => {
      client.setQueryData(['workflow', saved.id], saved);
      await client.invalidateQueries({ queryKey: ['workflows'] });
      navigate('/workflows', { replace: true });
    },
  });
  const errors = save.error instanceof ApiError ? save.error.details : [];
  const selectedIndex = steps.findIndex((step) => step.id === selectedId);
  const missingParams = steps.some((step) => {
    const block = [...triggers, ...reactions, ...conditions].find(
      (entry) => entry.id === step.type,
    );
    return block?.params.required?.some((key) => step.params?.[key] === undefined);
  });

  function selectTrigger(type: string) {
    const block = triggers.find((entry) => entry.id === type);
    if (!block) return;
    const step = createStep('trigger', block);
    if (trigger) step.id = trigger.id;
    setSteps([step, ...steps.filter((entry) => entry.kind !== 'trigger')]);
    setSelectedId(step.id);
    clearDrafts(step.id);
    save.reset();
  }

  function addReaction() {
    const block = reactions.find((entry) => entry.id === reactionType);
    if (!block) return;
    const step = createStep('reaction', block);
    setSteps([...steps, step]);
    setSelectedId(step.id);
    setReactionType('');
    save.reset();
  }

  function clearDrafts(id: string) {
    setDrafts((current) =>
      Object.fromEntries(Object.entries(current).filter(([field]) => !field.startsWith(`${id}:`))),
    );
  }

  function updateParam(id: string, key: string, value: unknown) {
    setSteps((current) =>
      current.map((step) => {
        if (step.id !== id) return step;
        const params = { ...step.params, [key]: value };
        if (value === undefined) delete params[key];
        return { ...step, params };
      }),
    );
    save.reset();
  }

  function moveReaction(direction: -1 | 1) {
    const target = selectedIndex + direction;
    if (selected?.kind !== 'reaction' || steps[target]?.kind !== 'reaction') return;
    const reordered = [...steps];
    [reordered[target], reordered[selectedIndex]] = [reordered[selectedIndex], reordered[target]];
    setSteps(reordered);
    save.reset();
  }

  function removeReaction() {
    if (selected?.kind !== 'reaction') return;
    setSteps(steps.filter((step) => step.id !== selected.id));
    clearDrafts(selected.id);
    setSelectedId(trigger?.id);
    save.reset();
  }

  const nodes = steps.map((step, index) => ({
    id: step.id,
    type: index === 0 ? 'input' : 'default',
    position: { x: 30, y: 30 + index * 90 },
    data: { label: `${step.kind === 'trigger' ? 'Trigger' : 'Reaction'} · ${step.type}` },
    selected: step.id === selectedId,
    className: errors.some((error) => error.nodeId === step.id) ? 'flow-node-error' : undefined,
  }));
  const edges = steps.slice(1).map((step, index) => ({
    id: `${steps[index].id}-${step.id}`,
    source: steps[index].id,
    target: step.id,
  }));

  return (
    <section>
      <Link to="/workflows">Back to workflows</Link>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!save.isPending) save.mutate();
        }}
      >
        <div className="page-heading">
          <h1>{workflow ? 'Edit workflow' : 'New workflow'}</h1>
          <button
            type="submit"
            className="primary-button"
            disabled={
              save.isPending ||
              !name.trim() ||
              Object.values(drafts).some((draft) => !draft.valid) ||
              missingParams
            }
          >
            {save.isPending ? 'Saving…' : 'Save workflow'}
          </button>
        </div>
        <fieldset className="builder-fields" disabled={save.isPending}>
          <div className="builder-toolbar">
            <label>
              Workflow name
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={100}
                required
              />
            </label>
            <label>
              Trigger
              <select
                value={trigger?.type ?? ''}
                onChange={(event) => selectTrigger(event.target.value)}
              >
                <option value="" disabled>
                  Choose a trigger
                </option>
                {triggers.map((block) => (
                  <option key={block.id} value={block.id}>
                    {block.id}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Reaction
              <select
                value={reactionType}
                onChange={(event) => setReactionType(event.target.value)}
              >
                <option value="">Choose a reaction</option>
                {reactions.map((block) => (
                  <option key={block.id} value={block.id}>
                    {block.id}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" disabled={!trigger || !reactionType} onClick={addReaction}>
              Add reaction
            </button>
          </div>
          {missingParams && <p role="status">Fill in the required step settings before saving.</p>}
          <div className="builder-workspace">
            <div className="builder-canvas">
              <ReactFlow
                nodes={nodes}
                edges={edges}
                fitView
                fitViewOptions={{ maxZoom: 1.2 }}
                nodesDraggable={false}
                nodesConnectable={false}
                deleteKeyCode={null}
                onNodeClick={(_, node) => setSelectedId(node.id)}
              >
                <Background />
                <Controls showInteractive={false} />
              </ReactFlow>
            </div>
            <aside className="builder-panel" aria-label="Step settings">
              {steps.length > 0 && (
                <label className="parameter">
                  Select step
                  <select
                    value={selectedId ?? ''}
                    onChange={(event) => setSelectedId(event.target.value)}
                  >
                    {steps.map((step, index) => (
                      <option key={step.id} value={step.id}>
                        {index + 1}. {step.type}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {selected ? (
                <>
                  <h2>{selected.type}</h2>
                  {selectedBlock?.description && <p>{selectedBlock.description}</p>}
                  {Object.entries(selectedBlock?.params.properties ?? {}).map(([key, schema]) => (
                    <ParameterField
                      key={`${selected.id}:${selected.type}:${key}`}
                      name={key}
                      schema={schema}
                      value={selected.params?.[key]}
                      required={selectedBlock?.params.required?.includes(key) ?? false}
                      onChange={(value) => updateParam(selected.id, key, value)}
                      draft={drafts[`${selected.id}:${key}`]}
                      onDraftChange={(text, valid) =>
                        setDrafts((current) => ({
                          ...current,
                          [`${selected.id}:${key}`]: { text, valid },
                        }))
                      }
                    />
                  ))}
                  {selected.kind === 'reaction' && (
                    <div className="builder-toolbar">
                      <button
                        type="button"
                        disabled={steps[selectedIndex - 1]?.kind !== 'reaction'}
                        onClick={() => moveReaction(-1)}
                      >
                        Move up
                      </button>
                      <button
                        type="button"
                        disabled={steps[selectedIndex + 1]?.kind !== 'reaction'}
                        onClick={() => moveReaction(1)}
                      >
                        Move down
                      </button>
                      <button type="button" onClick={removeReaction}>
                        Remove reaction
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <p>Select a step to edit its settings.</p>
              )}
            </aside>
          </div>
        </fieldset>
        {save.isError && (
          <div className="field-error" role="alert">
            <p>{save.error.message}</p>
            {Boolean(errors.length) && (
              <ul>
                {errors.map((error, index) => (
                  <li key={index}>
                    {error.nodeId &&
                      `${steps.find((step) => step.id === error.nodeId)?.type ?? error.nodeId}: `}
                    {error.message}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </form>
    </section>
  );
}
