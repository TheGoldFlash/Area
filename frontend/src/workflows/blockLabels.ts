import type { Step } from './builderModel';

const names: Record<string, { label: string; description: string }> = {
  'echo.manual': {
    label: 'Manual test',
    description: 'Use this to test the editor without running the workflow automatically.',
  },
  'echo.tick': {
    label: 'Recurring timer',
    description: 'Runs on the server’s polling schedule once the workflow is enabled.',
  },
  'webhook.received': {
    label: 'Incoming webhook',
    description: 'Runs when another app sends a POST request to this workflow’s webhook URL.',
  },
  'echo.say': {
    label: 'Record a message',
    description: 'Writes your message to the run result. It does not send it to another app.',
  },
  'http.request': {
    label: 'Send an HTTP request',
    description: 'Calls an external URL and returns the status and response body.',
  },
  'discord.send_message': {
    label: 'Send a Discord message',
    description: 'Posts a message in the channel connected to the Discord webhook.',
  },
  'core.if': {
    label: 'Compare two values',
    description: 'Uses the comparison result to choose which branch runs.',
  },
};

export function blockLabel(id: string) {
  return names[id]?.label ?? id;
}

export function blockDescription(id: string, fallback?: string) {
  return names[id]?.description ?? fallback;
}

export function stepPreview(step: Step) {
  const message =
    step.type === 'echo.say'
      ? step.params?.text
      : step.type === 'discord.send_message'
        ? step.params?.content
        : undefined;
  if (typeof message !== 'string') return undefined;
  const summary = message.trim().replace(/\s+/g, ' ');
  if (summary.length > 40) return `${summary.slice(0, 37)}…`;
  return summary || undefined;
}

export function parameterLabel(block: string, name: string) {
  if (block === 'echo.tick' && name === 'fixedKey') return 'Deduplication key';
  if (block === 'core.if' && name === 'left') return 'First value';
  if (block === 'core.if' && name === 'operator') return 'Comparison';
  if (block === 'core.if' && name === 'right') return 'Second value';
  if (name === 'text' || name === 'content') return 'Message';
  if (name === 'webhookUrl') return 'Discord webhook URL';
  if (name === 'url') return 'URL';
  if (name === 'method') return 'HTTP method';
  if (name === 'headers') return 'HTTP headers';
  if (name === 'body') return 'Request body';
  return undefined;
}

export function parameterHelp(block: string, name: string) {
  if (block === 'echo.tick' && name === 'fixedKey') {
    return 'Leave blank to run on every check. A fixed key makes this workflow process it only once.';
  }
  if (name === 'headers') return 'Optional headers as a JSON object.';
  return undefined;
}

export const comparisonLabels: Record<string, string> = {
  equals: 'Equals',
  notEquals: 'Does not equal',
  contains: 'Contains',
  gt: 'Is greater than',
  lt: 'Is less than',
  exists: 'Exists',
};
