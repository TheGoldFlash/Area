# ADR: Missing values during substitution

## Status

Proposed (to confirm in review of #19)

## Context

At run time the engine replaces `{{ node.key }}` in the params of a node with
the value published by an earlier node (#19). The value can be missing: the
earlier node did not publish this key this time (an optional field of the
trigger payload), the node did not run, or the value is `null`.

References to unknown nodes or undeclared keys are already refused when the
workflow is saved (#15), so a miss at run time means the data is really absent.

## Decision

A missing value **fails the node**. The run stops as `failed`, and the error
names the param and the reference, for example
`params.text: {{ n1.subject }} has no value ("n1" did not publish "subject")`.

`null` counts as missing. Values are always inserted as text (objects and
arrays as JSON). A malformed reference is left as literal text.

## Alternatives considered

- **Replace by an empty string.** Never stops a run, but sends half-empty
  messages with no trace of why, which is hard to debug.

## Consequences

- Good: the run history shows exactly which value was missing.
- Bad: a workflow that reads an optional field fails when the field is absent.
  The user must guard it with a condition (`exists`) first.
- Bad: a block that expects a number must coerce text (`z.coerce.number()`),
  because substituted values are text.
