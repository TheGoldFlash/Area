# Workflow rules

`validateWorkflow(definition)` (`backend/src/workflows/validate.js`) runs when a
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
