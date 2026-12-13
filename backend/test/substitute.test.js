import test from 'node:test';
import assert from 'node:assert/strict';
import { substitute, MissingValueError } from '../src/engine/substitute.js';

const outputsOf = (data) => Object.assign(Object.create(null), data);
const outputs = outputsOf({ n1: { subject: 'Hello', count: 5, ok: true, labels: ['bug', 'ui'] } });

test('replaces references, with or without spaces', () => {
  assert.deepEqual(substitute({ text: 'Re: {{ n1.subject }} / {{n1.subject}}' }, outputs), {
    text: 'Re: Hello / Hello',
  });
});

test('values become text: numbers, booleans, arrays and objects', () => {
  const result = substitute(
    { a: '{{ n1.count }}', b: '{{ n1.ok }}', c: '{{ n1.labels }}' },
    outputs,
  );
  assert.deepEqual(result, { a: '5', b: 'true', c: '["bug","ui"]' });
});

test('nested objects and arrays are walked, and params are not mutated', () => {
  const params = { headers: { x: '{{ n1.subject }}' }, list: ['{{ n1.count }}', 'plain'], n: 3 };
  const copy = structuredClone(params);
  assert.deepEqual(substitute(params, outputs), {
    headers: { x: 'Hello' },
    list: ['5', 'plain'],
    n: 3,
  });
  assert.deepEqual(params, copy);
});

test('a missing node, key or null value throws and names the param and the reference', () => {
  const data = outputsOf({ n1: { subject: 'x', empty: null } });
  for (const text of ['{{ ghost.subject }}', '{{ n1.nope }}', '{{ n1.empty }}']) {
    assert.throws(
      () => substitute({ text }, data),
      (err) => {
        assert.ok(err instanceof MissingValueError);
        assert.equal(err.code, 'MISSING_VALUE');
        assert.ok(err.message.includes('params.text'));
        assert.ok(err.message.includes(text));
        return true;
      },
    );
  }
});

test('injection: inherited properties are never read', () => {
  for (const key of ['constructor', '__proto__', 'toString', 'hasOwnProperty']) {
    assert.throws(() => substitute({ t: `{{ n1.${key} }}` }, outputs), MissingValueError);
  }
  for (const node of ['constructor', '__proto__', 'toString']) {
    assert.throws(() => substitute({ t: `{{ ${node}.x }}` }, outputs), MissingValueError);
  }
  assert.equal({}.polluted, undefined);
});

test('injection: a bare {{ constructor }} is not a reference and stays literal text', () => {
  assert.deepEqual(substitute({ t: '{{ constructor }}' }, outputs), { t: '{{ constructor }}' });
  assert.deepEqual(substitute({ t: '{{ n1.constructor.name }}' }, outputs), {
    t: '{{ n1.constructor.name }}',
  });
});

test('injection: a published value is never expanded again', () => {
  const data = outputsOf({ n1: { evil: '{{ n1.secret }}', secret: 'TOP' } });
  assert.deepEqual(substitute({ t: '{{ n1.evil }}' }, data), { t: '{{ n1.secret }}' });
});

test('replacement patterns like $& in a value stay literal', () => {
  const data = outputsOf({ n1: { v: "$& $1 $' $`" } });
  assert.deepEqual(substitute({ t: 'x {{ n1.v }} y' }, data), { t: "x $& $1 $' $` y" });
});

test('a node id such as __proto__ is just a missing node', () => {
  const data = outputsOf({ n1: { a: 1 } });
  assert.throws(() => substitute({ t: '{{ __proto__.a }}' }, data), MissingValueError);
});

test('params without templates come back unchanged', () => {
  assert.deepEqual(substitute({ a: 'plain', b: 1, c: [true, null] }, outputs), {
    a: 'plain',
    b: 1,
    c: [true, null],
  });
});
