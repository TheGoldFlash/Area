# Conditions

The `core.if` block compares two values and decides which branch runs.
Params: `{ left, operator, right }`. It publishes `{ result: boolean }`.

After a condition, the engine runs only the nodes of branch `"true"` (result
true) or `"false"` (result false). The nodes of the other branch are stored in
`node_results` with status `skipped`. An empty branch is valid.

Any condition block must publish a boolean `result`; the engine reads only that.

## Operators

| Operator    | True when                                                      | `right` |
| ----------- | -------------------------------------------------------------- | ------- |
| `equals`    | `left` and `right` are the same text (`1` equals `"1"`)        | needed  |
| `notEquals` | `left` and `right` are different text                          | needed  |
| `contains`  | `left` text contains `right`, or `left` is an array holding it | needed  |
| `gt`        | `left` > `right`, as numbers                                   | needed  |
| `lt`        | `left` < `right`, as numbers                                   | needed  |
| `exists`    | `left` is not missing, `null` or `""` (`0` and `false` exist)  | ignored |

Notes:

- Values coming from `{{ node.key }}` are text, so text and number comparisons
  are done on purpose: `"10" gt "9"` is true.
- A missing value counts as empty text for `equals`, `notEquals` and `contains`.
- `gt` and `lt` are false when a side is empty or not a number.
- There are no free expressions: nothing is evaluated, which keeps it safe and
  easy to show in the builder.
