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
    <section>
      <div className="page-heading">
        <h1>Workflows</h1>
        <Link className="primary-button" to="/workflows/new">
          New workflow
        </Link>
      </div>
      {workflows.isPending && <p role="status">Loading workflows…</p>}
      {workflows.isError && (
        <p role="alert">
          {workflows.error.message}{' '}
          <button type="button" onClick={() => void workflows.refetch()}>
            Retry
          </button>
        </p>
      )}
      {action.isError && (
        <p className="field-error" role="alert">
          {action.error.message}
        </p>
      )}
      {workflows.data?.length === 0 && <p>You have no workflows yet.</p>}
      {Boolean(workflows.data?.length) && (
        <ul className="workflow-list">
          {workflows.data?.map((item) => (
            <li key={item.id}>
              <Link to={`/workflows/${encodeURIComponent(item.id)}`}>
                <strong>{item.name}</strong>
              </Link>
              <span>{item.enabled ? 'Enabled' : 'Disabled'}</span>
              <button
                type="button"
                aria-label={`${item.enabled ? 'Disable' : 'Enable'} ${item.name}`}
                disabled={action.isPending || Boolean(deleteTarget)}
                onClick={() => action.mutate({ item, kind: 'toggle' })}
              >
                {item.enabled ? 'Disable' : 'Enable'}
              </button>
              <button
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
            </li>
          ))}
        </ul>
      )}
      {deleteTarget && (
        <section className="delete-confirmation" aria-labelledby="delete-title">
          <h2 id="delete-title">Delete {deleteTarget.name}?</h2>
          <button
            type="button"
            disabled={action.isPending}
            onClick={() => action.mutate({ item: deleteTarget, kind: 'delete' })}
          >
            Confirm deletion
          </button>{' '}
          <button
            type="button"
            disabled={action.isPending}
            onClick={() => {
              action.reset();
              setDeleteTarget(null);
            }}
          >
            Cancel
          </button>
        </section>
      )}
    </section>
  );
}

export function WorkflowBuilderPlaceholder() {
  return (
    <section>
      <h1>Workflow editor</h1>
      <Link to="/workflows">Back to workflows</Link>
    </section>
  );
}
