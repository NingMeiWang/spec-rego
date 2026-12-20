// L066-json-marshal-options edge-case tests matching OPA v1.23.0 semantics.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rego } from '../src/index.js';

function evalStr(query, extra = {}) {
  const rows = JSON.parse(rego({ query, ...extra }));
  assert.equal(rows.length, 1);
  return rows[0].expressions[0].value;
}

test('json.marshal_with_options handles compact, implicit pretty, explicit pretty, prefix, indent', () => {
  assert.equal(evalStr('json.marshal_with_options({"b": 2, "a": [1, "<&>"]}, {})'), '{"a":[1,"\\u003c\\u0026\\u003e"],"b":2}');
  assert.equal(
    evalStr('json.marshal_with_options({"a": [1, 2], "b": {}}, {"pretty": true})'),
    '{\n\t"a": [\n\t\t1,\n\t\t2\n\t],\n\t"b": {}\n}',
  );
  assert.equal(
    evalStr('json.marshal_with_options({"a": [1]}, {"indent": "  ", "prefix": "> "})'),
    '> {\n>   "a": [\n>     1\n>   ]\n> }',
  );
  assert.equal(
    evalStr('json.marshal_with_options({"a": 1}, {"indent": "  ", "prefix": "> ", "pretty": false})'),
    '{"a":1}',
  );
  assert.equal(evalStr('json.marshal_with_options(42, {"prefix": ">>"})'), '>>42');
  assert.equal(evalStr('json.marshal_with_options([], {"pretty": true})'), '[]');
  assert.equal(evalStr('json.marshal_with_options(set(), {"pretty": true})'), '[]');
});

test('json.marshal_with_options enforces exact OPA option error messages', () => {
  assert.throws(
    () => rego({ query: 'json.marshal_with_options(1, input.o)', input: '{"o": 5}', strict: true }),
    (err) => err.code === 'eval_type_error' && err.message === 'json.marshal_with_options: operand 2 must be object but got number',
  );
  assert.throws(
    () => rego({ query: 'json.marshal_with_options(1, input.o)', input: '{"o": {"foo": true}}', strict: true }),
    (err) => err.code === 'eval_type_error' && err.message === 'json.marshal_with_options: operand 2 object contained unknown key foo',
  );
  assert.throws(
    () => rego({ query: 'json.marshal_with_options(1, input.o)', input: '{"o": {"pretty": "yes"}}', strict: true }),
    (err) => err.code === 'eval_type_error' && err.message === 'json.marshal_with_options: operand 2 key pretty failed cast to bool',
  );
  assert.throws(
    () => rego({ query: 'json.marshal_with_options(1, input.o)', input: '{"o": {"indent": 2}}', strict: true }),
    (err) => err.code === 'eval_type_error' && err.message === 'json.marshal_with_options: operand 2 key indent failed cast to string: operand 0 must be string but got number',
  );
  assert.throws(
    () => rego({ query: 'json.marshal_with_options(1, {input.k: "x"})', input: '{"k": 1}', strict: true }),
    (err) => err.code === 'eval_type_error' && err.message === 'json.marshal_with_options: operand 2 failed to stringify key 1 at index 0: operand 0 must be string but got number',
  );
});
