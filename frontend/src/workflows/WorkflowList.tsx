import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { api } from '../api';

type Workflow = { id: string; name: string; enabled: boolean };

const listKey = ['workflows'] as const;

export default function WorkflowList() {
  const client = useQueryClient();
  const [deleteTarget, setDeleteTarget] = useState<Workflow | null>(null);
  const workflows = useQuery({
    queryKey: listKey,
    queryFn: ({ signal }) => api<Workflow[]>('/workflows', { signal }),
  });
  const action = useMutation({
    mutationFn: async (change: { item: Workflow; kind: 'toggle' | 'delete' }) => {
      const path = `/workflows/${encodeURIComponent(change.item.id)}`;
      if (change.kind === 'delete') {
        await api(path, { method: 'DELETE' });
      } else {
        return api<Workflow>(`${path}/enabled`, {
          method: 'PATCH',
          body: { enabled: !change.item.enabled },
        });
      }
    },
    onSuccess: async (updated, change) => {
      if (updated) {
        client.setQueryData<Workflow[]>(listKey, (items) =>
          items?.map((item) => (item.id === updated.id ? updated : item)),
        );
      } else {
        client.setQueryData<Workflow[]>(listKey, (items) =>
          items?.filter((item) => item.id !== change.item.id),
        );
        setDeleteTarget(null);
      }
      await client.invalidateQueries({ queryKey: listKey });
    },
  });

  return (
    <section className="workflow-page" aria-labelledby="workflow-title">
      <div className="page-heading">
        <h1 id="workflow-title">Workflows</h1>
        <Link className="primary-button" to="/workflows/new">
          <span aria-hidden="true">+</span> New workflow
        </Link>
      </div>

      <div className="workflow-content">
        {workflows.isPending && (
          <p className="page-status" role="status">
            Loading workflows…
          </p>
        )}
        {workflows.isError && (
          <div className="status-message status-message--error workflow-feedback" role="alert">
            <span>{workflows.error.message}</span>
            <button
              className="secondary-button"
              type="button"
              onClick={() => void workflows.refetch()}
            >
              Retry
            </button>
          </div>
        )}
        {action.isError && (
          <p className="status-message status-message--error" role="alert">
            {action.error.message}
          </p>
        )}
        {workflows.data?.length === 0 && (
          <div className="workflow-empty">
            <h2>No workflows yet</h2>
            <p>Create a workflow to connect a trigger to one or more actions.</p>
          </div>
        )}
        {Boolean(workflows.data?.length) && (
          <ul className="workflow-list">
            {workflows.data?.map((item) => (
              <li className="workflow-card" key={item.id}>
                <div className="workflow-row">
                  <Link className="workflow-name" to={`/workflows/${encodeURIComponent(item.id)}`}>
                    <span>{item.name}</span>
                    <span className="workflow-open" aria-hidden="true">
                      →
                    </span>
                  </Link>
                  <span
                    className={`workflow-status${item.enabled ? ' workflow-status--active' : ''}`}
                  >
                    {item.enabled ? 'Enabled' : 'Disabled'}
                  </span>
                  <div className="workflow-actions">
                    <button
                      className="secondary-button"
                      type="button"
                      aria-label={`${item.enabled ? 'Disable' : 'Enable'} ${item.name}`}
                      disabled={action.isPending || Boolean(deleteTarget)}
                      onClick={() => action.mutate({ item, kind: 'toggle' })}
                    >
                      {item.enabled ? 'Disable' : 'Enable'}
                    </button>
                    <button
                      className="danger-quiet-button"
                      type="button"
                      aria-label={`Delete ${item.name}`}
                      disabled={action.isPending || Boolean(deleteTarget)}
                      onClick={() => {
                        action.reset();
                        setDeleteTarget(item);
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
                {deleteTarget?.id === item.id && (
                  <section className="delete-confirmation" aria-labelledby="delete-title">
                    <div>
                      <h2 id="delete-title">Delete {item.name}?</h2>
                      <p>This workflow and its run history will be removed.</p>
                    </div>
                    <div className="workflow-actions">
                      <button
                        className="secondary-button"
                        type="button"
                        disabled={action.isPending}
                        onClick={() => {
                          action.reset();
                          setDeleteTarget(null);
                        }}
                      >
                        Cancel
                      </button>
                      <button
                        className="danger-button"
                        type="button"
                        disabled={action.isPending}
                        onClick={() => action.mutate({ item, kind: 'delete' })}
                      >
                        Confirm deletion
                      </button>
                    </div>
                  </section>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
