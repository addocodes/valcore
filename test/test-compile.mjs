/**
 * Valcore — AOT compile tests.
 * Run: node --test test/test-compile.mjs
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import V from '../src/index.js';

describe('AOT compile', () => {
  test('compiled schema validates same as uncompiled', () => {
    const a = V.string().required().min(2).email();
    const b = a.compile();
    for (const v of ['test@example.com', 'bad', '']) {
      assert.equal(a.validate(v).valid, b.validate(v).valid);
    }
  });

  test('compile() is idempotent', () => {
    const a = V.string().required();
    const c1 = a.compile();
    const c2 = a.compile();
    assert.equal(c1, c2);
  });

  test('compiled object schema works', () => {
    const schema = V.object({
      email: V.string().required().email(),
      age: V.number().required().integer().min(18),
    }).compile();
    assert.equal(schema.validate({ email: 'x@y.co', age: 25 }).valid, true);
    assert.equal(schema.validate({ email: 'bad', age: 25 }).valid, false);
  });
});
