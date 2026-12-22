/**
 * Valcore — mini functional API tests.
 * Run: node --test test/test-mini.mjs
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  string, number, boolean, date, array, object, any,
  pipe, toValidator,
  required, email, min, max, integer, oneOf,
} from '../src/mini.js';

describe('mini — descriptor factories', () => {
  test('string() returns a descriptor', () => {
    const d = string();
    assert.equal(d.kind, 'string');
    assert.equal(d.rules.length, 0);
  });
  test('all factories produce descriptors', () => {
    for (const f of [string, number, boolean, date, any]) {
      const d = f();
      assert.equal(typeof d.kind, 'string');
      assert.ok(Array.isArray(d.rules));
    }
    assert.equal(array(string()).item.kind, 'string');
    assert.equal(object({ email: string() }).shape.email.kind, 'string');
  });
});

describe('mini — pipe', () => {
  test('pipe applies operators', () => {
    const d = pipe(string(), required(), min(2), email());
    assert.equal(d.rules.length, 3);
  });
});

describe('mini — toValidator', () => {
  test('validates success', () => {
    const schema = pipe(string(), required(), email());
    const validate = toValidator(schema);
    assert.equal(validate('test@example.com').valid, true);
  });
  test('validates failure', () => {
    const schema = pipe(string(), required(), email());
    const validate = toValidator(schema);
    const r = validate('bad');
    assert.equal(r.valid, false);
    assert.equal(typeof r.error, 'string');
  });
  test('min / max on numbers', () => {
    const schema = pipe(number(), required(), min(18), max(120));
    const validate = toValidator(schema);
    assert.equal(validate(25).valid, true);
    assert.equal(validate(15).valid, false);
  });
  test('items inside array', () => {
    const schema = pipe(array(), required()); // simple check
    const validate = toValidator(schema);
    assert.equal(validate(['a', 'b']).valid, true);
    assert.equal(validate('not-array').valid, false);
  });
  test('oneOf', () => {
    const schema = pipe(string(), oneOf(['a', 'b']));
    const validate = toValidator(schema);
    assert.equal(validate('a').valid, true);
    assert.equal(validate('c').valid, false);
  });
});
