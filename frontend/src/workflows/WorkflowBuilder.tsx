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
  comparisonLabels,
  parameterHelp,
  parameterLabel,
  stepPreview,
} from './blockLabels';
import { createStep, requiredFields } from './builderModel';
import type { Catalogue, Step, Workflow } from './builderModel';
import { branchLabels, layoutWorkflow } from './conditionLayout';
import { publishedData } from './publishedData';
import '@xyflow/react/dist/style.css';
import './builder.css';

const nodeTypes = { step: WorkflowStepNode };

function FitSteps({
  width: graphWidth,
  height: graphHeight,
  canvas,
}: {
  width: number;
  height: number;
  canvas: HTMLDivElement | null;
}) {
  const { setViewport, viewportInitialized } = useReactFlow();
  useEffect(() => {
    if (!canvas || !viewportInitialized || graphHeight === 0) return;
    const element = canvas;

    function fit() {
      const width = element.clientWidth;
      const height = element.clientHeight;
      const zoom = Math.max(
        0.25,
        Math.min(1.05, (width - 56) / graphWidth, (height - 48) / graphHeight),
      );
      void setViewport({
        x: Math.max(18, (width - graphWidth * zoom) / 2),
        y: Math.max(16, (height - graphHeight * zoom) / 2),
        zoom,
      });
    }

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    return () => observer.disconnect();
  }, [canvas, graphWidth, graphHeight, setViewport, viewportInitialized]);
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
  const [reactionBranch, setReactionBranch] = useState<NonNullable<Step['branch']>>('true');
  const [canvas, setCanvas] = useState<HTMLDivElement | null>(null);
  const [mobileView, setMobileView] = useState<'workflow' | 'settings'>('workflow');
  const [drafts, setDrafts] = useState<Record<string, { text: string; valid: boolean }>>({});

  const triggers = catalogue.services.flatMap((service) => service.actions);
  const reactions = catalogue.services.flatMap((service) => service.reactions);
  const conditions = catalogue.services.flatMap((service) => service.conditions);
  const trigger = steps.find((step) => step.kind === 'trigger');
  const condition = steps.find((step) => step.kind === 'condition');
  const catalogueBlocks = [...triggers, ...reactions, ...conditions];
  const selected = steps.find((step) => step.id === selectedId);
  const selectedBlock = catalogueBlocks.find((block) => block.id === selected?.type);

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
  const references = publishedData(steps, selectedIndex, catalogueBlocks);
  const siblings = steps.filter(
    (step) => step.kind === 'reaction' && step.branch === selected?.branch,
  );
  const siblingIndex = siblings.findIndex((step) => step.id === selectedId);
  const reactionBlock = reactions.find((block) => block.id === reactionType);
  const requiredKeys = selected ? requiredFields(selected, selectedBlock) : [];
  const fields = Object.entries(selectedBlock?.params.properties ?? {}).filter(
    ([key]) =>
      selected?.type !== 'core.if' ||
      key !== 'right' ||
      (selected.params?.operator && selected.params.operator !== 'exists'),
  );
  const missingSettings = steps.flatMap((step, index) => {
    const block = catalogueBlocks.find((entry) => entry.id === step.type);
    const fields = requiredFields(step, block).filter((key) => step.params?.[key] === undefined);
    return fields.length ? [{ step, index, fields, block }] : [];
  });
  const firstIncomplete = missingSettings[0];

  const setupHint = !name.trim()
    ? 'Give your workflow a name.'
    : !trigger
      ? 'Choose what starts the workflow.'
      : !condition && !steps.some((step) => step.kind === 'reaction')
        ? 'Add at least one action.'
        : Object.values(drafts).some((draft) => !draft.valid)
          ? 'Correct the invalid settings before saving.'
          : '';
  const branchHint =
    condition && !steps.some((step) => step.branch) ? 'Add an action to at least one branch.' : '';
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
  const saveHint = setupHint || missingHint || branchHint;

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
    if (condition) step.branch = reactionBranch;
    setSteps([...steps, step]);
    setSelectedId(step.id);
    setReactionType('');
    setMobileView('settings');
    save.reset();
  }

  function addCondition() {
    const block = conditions.find((entry) => entry.id === 'core.if');
    if (!trigger || condition || !block) return;
    const step = createStep('condition', block);
    setSteps([...steps, step]);
    setSelectedId(step.id);
    setReactionBranch('true');
    setMobileView('settings');
    save.reset();
  }

  function removeCondition() {
    if (!condition) return;
    setSteps(
      steps
        .filter((step) => step.id !== condition.id)
        .map((step) => {
          if (!step.branch) return step;
          const linearStep = { ...step };
          delete linearStep.branch;
          return linearStep;
        }),
    );
    clearDrafts(condition.id);
    setSelectedId(trigger?.id);
    setMobileView('workflow');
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
        if (step.type === 'core.if' && key === 'operator' && value === 'exists')
          delete params.right;
        return { ...step, params };
      }),
    );
    save.reset();
  }

  function moveReaction(direction: -1 | 1) {
    const neighbour = siblings[siblingIndex + direction];
    if (selected?.kind !== 'reaction' || !neighbour) return;
    const target = steps.findIndex((step) => step.id === neighbour.id);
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

  const { positions, edges, width, height } = layoutWorkflow(steps);
  const sourceIds = new Set(edges.map((edge) => edge.source));
  const nodes: WorkflowStep[] = steps.map((step, index) => ({
    id: step.id,
    type: 'step',
    position: positions[index],
    data: {
      label: blockLabel(step.type),
      preview: stepPreview(step),
      missing: missingSettings.find((entry) => entry.step.id === step.id)?.fields.length ?? 0,
      order: index + 1,
      kind: step.kind,
      last: !sourceIds.has(step.id),
      branchLabel: step.branch && branchLabels[step.branch],
    },
    selected: step.id === selectedId,
    className: errors.some((error) => error.nodeId === step.id) ? 'flow-node-error' : undefined,
  }));

  function renderField([key, schema]: (typeof fields)[number]) {
    if (!selected) return null;
    return (
      <ParameterField
        key={`${selected.id}:${selected.type}:${key}`}
        name={key}
        schema={schema}
        references={references}
        displayName={parameterLabel(selected.type, key)}
        optionLabels={
          selected.type === 'core.if' && key === 'operator' ? comparisonLabels : undefined
        }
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
                <div>
                  <h2>Workflow steps</h2>
                  {trigger && (
                    <small>
                      {condition
                        ? 'Only the matching branch runs.'
                        : 'Steps run from top to bottom.'}
                    </small>
                  )}
                </div>
                {trigger && conditions.some((block) => block.id === 'core.if') && (
                  <button
                    className="builder-button"
                    type="button"
                    disabled={Boolean(condition)}
                    onClick={addCondition}
                  >
                    Add condition
                  </button>
                )}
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
                    <FitSteps width={width} height={height} canvas={canvas} />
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
                  <div
                    className={`builder-add-controls${condition ? ' builder-add-controls--branch' : ''}`}
                  >
                    {condition && (
                      <label>
                        <span>Add to branch</span>
                        <select
                          value={reactionBranch}
                          onChange={(event) =>
                            setReactionBranch(event.target.value === 'false' ? 'false' : 'true')
                          }
                        >
                          <option value="true">If true</option>
                          <option value="false">If false</option>
                        </select>
                      </label>
                    )}
                    <label>
                      <span>{condition ? 'Action' : 'Then do this'}</span>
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
                        {step.branch && ` · ${branchLabels[step.branch]}`}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {selected ? (
                <div className="builder-step-settings">
                  <h3>{blockLabel(selected.type)}</h3>
                  <p>{blockDescription(selected.type, selectedBlock?.description)}</p>
                  {selected.branch && <p>Branch: {branchLabels[selected.branch]}</p>}
                  {selected.kind === 'reaction' && (
                    <div className="builder-toolbar" role="group" aria-label="Action order">
                      <button
                        className="builder-button"
                        type="button"
                        disabled={siblingIndex <= 0}
                        onClick={() => moveReaction(-1)}
                      >
                        ↑ Move up
                      </button>
                      <button
                        className="builder-button"
                        type="button"
                        disabled={siblingIndex >= siblings.length - 1}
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
                  {selected.kind === 'condition' && (
                    <div className="builder-condition-remove">
                      <button className="builder-remove" type="button" onClick={removeCondition}>
                        Remove condition
                      </button>
                      <p>Actions from both branches will remain in one sequence.</p>
                    </div>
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
