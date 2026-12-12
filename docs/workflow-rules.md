# Workflow rules

`validateWorkflow(definition)` (`backend/src/workflows/validateWorkflow.js`) runs when a
workflow is created or updated and returns every problem found, each with the id
of the faulty node. An empty list means the workflow is valid.

## Shape

A definition is `{ nodes: [...] }`, a flat list. Array order is execution order.
Nodes after the condition carry `branch: "true"` or `branch: "false"`.
Branches never merge and nothing can be nested, so cycles cannot be expressed.

## Rules

- Exactly one trigger, and it is the first node.
- At most one condition.
- No nested condition (a condition cannot be inside a branch).
- Every node after the condition belongs to a branch.
- `branch` is not allowed on nodes before or on the condition.
- Every node has a unique id, a known kind and a registered block of the same kind.
- The number of reactions is not limited. A workflow without a condition, or
  with a single reaction, is valid.

## Group decisions

1. **An empty branch is valid.** "If urgent, send to Discord, otherwise do
   nothing" is a common case. A condition whose two branches are both empty is
   refused (`EMPTY_CONDITION`) because it does nothing.
2. **At least one reaction is required** (`NO_REACTION`). A trigger alone does
   nothing. Revisit this if the builder must save drafts.
3. **Params are not checked against the block schema here.** Params can hold
   templates such as `{{n1.labels}}`, which would fail a strict schema
   (number, boolean). Here we only check that `params` is an object. Full
   validation comes with key path validation (#15), which understands templates.

## Key path references (#15)

Params can contain `{{ node.key }}`, where `node` is a node **id** and `key` a
key declared in the `publishes` schema of that node's block. Spaces inside the
braces are allowed. They are checked on save, in every string of the params
(nested objects and arrays included).

A node can only reference a node that:

- exists in the workflow;
- runs before it (not itself, not a later node);
- is on the same path: before the condition, or in the same branch.

Group decisions:

1. Key paths are checked only when the structure is valid, to avoid noise.
2. Only `node.key` is supported (one level). `{{ n1.a.b }}` is refused.
3. The parser lives in `references.js` so the engine can reuse it for runtime
   substitution (#19).

| Code              | Meaning                                          |
| ----------------- | ------------------------------------------------ |
| INVALID_REFERENCE | The braces do not hold `node.key`                |
| UNKNOWN_NODE      | The node id does not exist                       |
| NODE_NOT_BEFORE   | The node is the same node or runs later          |
| OTHER_BRANCH      | The node is in the other branch of the condition |
| UNKNOWN_KEY       | The block does not publish this key              |

## Error codes

| Code                 | Meaning                                                   |
| -------------------- | --------------------------------------------------------- |
| NO_NODES             | No nodes in the definition                                |
| INVALID_NODE_ID      | A node has no usable id                                   |
| DUPLICATE_NODE_ID    | Two nodes share an id                                     |
| UNKNOWN_KIND         | Kind is not trigger, condition or reaction                |
| UNKNOWN_BLOCK        | `type` is not in the block registry                       |
| KIND_MISMATCH        | The block's kind differs from the node's kind             |
| INVALID_PARAMS_SHAPE | `params` is not an object                                 |
| FIRST_NOT_TRIGGER    | The first node is not a trigger                           |
| MULTIPLE_TRIGGERS    | More than one trigger                                     |
| MULTIPLE_CONDITIONS  | More than one condition                                   |
| NESTED_CONDITION     | A condition inside a branch                               |
| UNEXPECTED_BRANCH    | `branch` used before or on the condition                  |
| MISSING_BRANCH       | A node after the condition has no branch (branches merge) |
| EMPTY_CONDITION      | Both branches of the condition are empty                  |
| NO_REACTION          | The workflow has no reaction                              |
