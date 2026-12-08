export const echoService = {
  name: 'echo',
  description: 'Service de test',
  nodes: [
    {
      name: 'say',
      kind: 'reaction',
      configSchema: {
        type: 'object',
        properties: { text: { type: 'string' } },
        required: ['text'],
      },
      outputSchema: {
        type: 'object',
        properties: { echoed: { type: 'string' } },
      },
      async execute(config) {
        return { echoed: config.text };
      },
    },
  ],
};
