/**
 * Valcore — JSON Schema output tests.
 * Run: node --test test/test-json-schema.mjs
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import V from '../src/index.js';

describe('toJSONSchema', () => {
  test('string email', () => {
    const js = V.string().required().email().toJSONSchema();
    assert.equal(js.type, 'string');
    assert.equal(js.format, 'email');
  });
  test('number with min/max', () => {
    const js = V.number().required().min(0).max(100).toJSONSchema();
    assert.equal(js.type, 'number');
    assert.equal(js.minimum, 0);
    assert.equal(js.maximum, 100);
  });
  test('object with required fields', () => {
    const js = V.object({
      email: V.string().required().email(),
      age: V.number().required().min(18),
    }).toJSONSchema();
    assert.equal(js.type, 'object');
    assert.ok(js.properties);
    assert.ok(js.required.includes('email'));
    assert.ok(js.required.includes('age'));
  });
  test('~standard.jsonSchema accessor', () => {
    const js = V.string().required().email()['~standard'].jsonSchema;
    assert.equal(js.type, 'string');
    assert.equal(js.format, 'email');
  });
});
