import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Background, Controls, ReactFlow, useReactFlow } from '@xyflow/react';
import { Link, useNavigate, useParams } from 'react-router';
import { api, ApiError } from '../api';
import ParameterField from './ParameterField';
import WorkflowStepNode from './WorkflowStepNode';
import type { WorkflowStep } from './WorkflowStepNode';
import {
  blockDescription,
  blockLabel,
  parameterHelp,
  parameterLabel,
  stepPreview,
} from './blockLabels';
import { createStep } from './builderModel';
import type { Catalogue, Workflow } from './builderModel';
import '@xyflow/react/dist/style.css';
import './builder.css';

const nodeTypes = { step: WorkflowStepNode };

function FitSteps({ count, canvas }: { count: number; canvas: HTMLDivElement | null }) {
  const { setViewport, viewportInitialized } = useReactFlow();
  useEffect(() => {
    if (!canvas || !viewportInitialized || count === 0) return;
    const element = canvas;

    function fit() {
      const width = element.clientWidth;
      const height = element.clientHeight;
      const graphHeight = (count - 1) * 110 + 86;
      const zoom = Math.max(0.25, Math.min(1.05, (width - 56) / 235, (height - 48) / graphHeight));
      void setViewport({
        x: Math.max(18, (width - 235 * zoom) / 2),
        y: Math.max(16, (height - graphHeight * zoom) / 2),
        zoom,
      });
    }

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    return () => observer.disconnect();
  }, [canvas, count, setViewport, viewportInitialized]);
  return null;
}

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
  const [canvas, setCanvas] = useState<HTMLDivElement | null>(null);
  const [mobileView, setMobileView] = useState<'workflow' | 'settings'>('workflow');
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
  const reactionBlock = reactions.find((block) => block.id === reactionType);
  const requiredKeys = selectedBlock?.params.required ?? [];
  const fields = Object.entries(selectedBlock?.params.properties ?? {});
  const missingSettings = steps.flatMap((step, index) => {
    const block = [...triggers, ...reactions, ...conditions].find(
      (entry) => entry.id === step.type,
    );
    const fields = block?.params.required?.filter((key) => step.params?.[key] === undefined) ?? [];
    return fields.length ? [{ step, index, fields, block }] : [];
  });
  const firstIncomplete = missingSettings[0];

  const setupHint = !name.trim()
    ? 'Give your workflow a name.'
    : !trigger
      ? 'Choose what starts the workflow.'
      : !steps.some((step) => step.kind === 'reaction')
        ? 'Add at least one action.'
        : Object.values(drafts).some((draft) => !draft.valid)
          ? 'Correct the invalid settings before saving.'
          : '';
  const missingHint = firstIncomplete
    ? `Step ${firstIncomplete.index + 1}: ${firstIncomplete.fields
        .map(
          (name) =>
            parameterLabel(firstIncomplete.step.type, name) ??
            firstIncomplete.block?.params.properties?.[name]?.title ??
            name,
        )
        .join(', ')} required`
    : '';
  const saveHint = setupHint || missingHint;

  function openMissingSettings() {
    if (!firstIncomplete) return;
    setSelectedId(firstIncomplete.step.id);
    setMobileView('settings');
    requestAnimationFrame(() => {
      document.getElementById(`param-${firstIncomplete.fields[0]}`)?.focus();
    });
  }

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
    setMobileView('settings');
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
    setSelectedId(steps[selectedIndex + 1]?.id ?? steps[selectedIndex - 1]?.id);
    save.reset();
  }

  const nodes: WorkflowStep[] = steps.map((step, index) => ({
    id: step.id,
    type: 'step',
    position: { x: 0, y: index * 110 },
    data: {
      label: blockLabel(step.type),
      preview: stepPreview(step),
      missing: missingSettings.find((entry) => entry.step.id === step.id)?.fields.length ?? 0,
      order: index + 1,
      kind: step.kind,
      last: index === steps.length - 1,
    },
    selected: step.id === selectedId,
    className: errors.some((error) => error.nodeId === step.id) ? 'flow-node-error' : undefined,
  }));
  const edges = steps.slice(1).map((step, index) => ({
    id: `${steps[index].id}-${step.id}`,
    source: steps[index].id,
    target: step.id,
  }));

  function renderField([key, schema]: (typeof fields)[number]) {
    if (!selected) return null;
    return (
      <ParameterField
        key={`${selected.id}:${selected.type}:${key}`}
        name={key}
        schema={schema}
        displayName={parameterLabel(selected.type, key)}
        help={parameterHelp(selected.type, key)}
        value={selected.params?.[key]}
        required={requiredKeys.includes(key)}
        missing={requiredKeys.includes(key) && selected.params?.[key] === undefined}
        onChange={(value) => updateParam(selected.id, key, value)}
        draft={drafts[`${selected.id}:${key}`]}
        onDraftChange={(text, valid) =>
          setDrafts((current) => ({ ...current, [`${selected.id}:${key}`]: { text, valid } }))
        }
      />
    );
  }

  return (
    <section className="workflow-builder">
      <Link className="builder-back" to="/workflows">
        ← All workflows
      </Link>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!save.isPending && !saveHint) save.mutate();
        }}
      >
        <div className="builder-heading">
          <h1>{workflow ? 'Edit workflow' : 'New workflow'}</h1>
          <div className="builder-save">
            <button
              type="submit"
              className="primary-button"
              aria-describedby={saveHint ? 'save-hint' : undefined}
              disabled={save.isPending || Boolean(saveHint)}
            >
              {save.isPending ? 'Saving…' : 'Save workflow'}
            </button>
            {saveHint && (
              <small id="save-hint" role="status">
                {!setupHint && firstIncomplete ? (
                  <button
                    className="builder-missing-link"
                    type="button"
                    onClick={openMissingSettings}
                  >
                    {saveHint}
                    {missingSettings.length > 1 && ` · +${missingSettings.length - 1} more`}
                  </button>
                ) : (
                  saveHint
                )}
              </small>
            )}
          </div>
        </div>

        <fieldset className="builder-fields" disabled={save.isPending}>
          <div className="builder-setup">
            <label>
              <span>Workflow name</span>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={100}
                placeholder="e.g. Notify my team"
                required
              />
            </label>
            <label>
              <span>Start when</span>
              <select
                value={trigger?.type ?? ''}
                onChange={(event) => selectTrigger(event.target.value)}
              >
                <option value="" disabled>
                  Choose a trigger
                </option>
                {triggers.map((block) => (
                  <option key={block.id} value={block.id}>
                    {blockLabel(block.id)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {save.isError && (
            <div className="builder-error" role="alert">
              <strong>Could not save workflow</strong>
              <p>{save.error.message}</p>
              {Boolean(errors.length) && (
                <ul>
                  {errors.map((error, index) => {
                    const step = steps.find((entry) => entry.id === error.nodeId);
                    return (
                      <li key={index}>
                        {step && (
                          <button
                            type="button"
                            className="builder-error-link"
                            onClick={() => {
                              setSelectedId(step.id);
                              setMobileView('settings');
                            }}
                          >
                            {blockLabel(step.type)}
                          </button>
                        )}{' '}
                        {error.message}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          <div className="builder-view-switch" role="group" aria-label="Editor view">
            <button
              type="button"
              aria-pressed={mobileView === 'workflow'}
              onClick={() => setMobileView('workflow')}
            >
              Workflow
            </button>
            <button
              type="button"
              aria-pressed={mobileView === 'settings'}
              disabled={steps.length === 0}
              onClick={() => setMobileView('settings')}
            >
              Step settings
            </button>
          </div>
          <div className="builder-workspace" data-mobile-view={mobileView}>
            <div className="builder-flow">
              <div className="builder-flow-header">
                <h2>Workflow steps</h2>
                {trigger && <small>Steps run from top to bottom.</small>}
              </div>
              {trigger ? (
                <div className="builder-canvas" ref={setCanvas}>
                  <ReactFlow
                    nodes={nodes}
                    edges={edges}
                    nodeTypes={nodeTypes}
                    minZoom={0.25}
                    nodesDraggable={false}
                    nodesConnectable={false}
                    deleteKeyCode={null}
                    onNodeClick={(_, node) => {
                      setSelectedId(node.id);
                      setMobileView('settings');
                    }}
                    onSelectionChange={({ nodes: selectedNodes }) => {
                      if (selectedNodes[0]) setSelectedId(selectedNodes[0].id);
                    }}
                  >
                    <FitSteps count={steps.length} canvas={canvas} />
                    <Background gap={20} color="#c6d5e9" />
                    <Controls showInteractive={false} />
                  </ReactFlow>
                </div>
              ) : (
                <div className="builder-empty">
                  <strong>Choose what starts your workflow</strong>
                  <p>Select a trigger under Start when. Then add the actions that should follow.</p>
                </div>
              )}
              {trigger && (
                <div className="builder-add">
                  <div className="builder-add-controls">
                    <label>
                      <span>Then do this</span>
                      <select
                        value={reactionType}
                        onChange={(event) => setReactionType(event.target.value)}
                      >
                        <option value="">Choose an action</option>
                        {reactions.map((block) => (
                          <option key={block.id} value={block.id}>
                            {blockLabel(block.id)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      className="builder-button builder-add-button"
                      type="button"
                      disabled={!reactionType}
                      onClick={addReaction}
                    >
                      Add action
                    </button>
                  </div>
                  {reactionBlock && (
                    <small>{blockDescription(reactionBlock.id, reactionBlock.description)}</small>
                  )}
                </div>
              )}
            </div>

            <aside className="builder-panel" aria-label="Step settings">
              <h2>Step settings</h2>
              {steps.length > 0 && (
                <label className="parameter">
                  <span>Select step</span>
                  <select
                    value={selectedId ?? ''}
                    onChange={(event) => setSelectedId(event.target.value)}
                  >
                    {steps.map((step, index) => (
                      <option key={step.id} value={step.id}>
                        {index + 1}. {blockLabel(step.type)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {selected ? (
                <div className="builder-step-settings">
                  <h3>{blockLabel(selected.type)}</h3>
                  <p>{blockDescription(selected.type, selectedBlock?.description)}</p>
                  {selected.kind === 'reaction' && (
                    <div className="builder-toolbar" role="group" aria-label="Action order">
                      <button
                        className="builder-button"
                        type="button"
                        disabled={steps[selectedIndex - 1]?.kind !== 'reaction'}
                        onClick={() => moveReaction(-1)}
                      >
                        ↑ Move up
                      </button>
                      <button
                        className="builder-button"
                        type="button"
                        disabled={steps[selectedIndex + 1]?.kind !== 'reaction'}
                        onClick={() => moveReaction(1)}
                      >
                        ↓ Move down
                      </button>
                    </div>
                  )}
                  {fields.filter(([key]) => requiredKeys.includes(key)).map(renderField)}
                  {fields.some(([key]) => !requiredKeys.includes(key)) && (
                    <details className="builder-advanced" key={selected.id}>
                      <summary>Optional settings</summary>
                      {fields.filter(([key]) => !requiredKeys.includes(key)).map(renderField)}
                    </details>
                  )}
                  {selected.kind === 'reaction' && (
                    <button className="builder-remove" type="button" onClick={removeReaction}>
                      Remove action
                    </button>
                  )}
                </div>
              ) : (
                <p className="builder-panel-empty">Choose a trigger to see its settings.</p>
              )}
            </aside>
          </div>
        </fieldset>
      </form>
    </section>
  );
}
