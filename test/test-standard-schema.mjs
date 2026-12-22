/**
 * Valcore — Standard Schema compliance tests.
 * Run: node --test test/test-standard-schema.mjs
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import V from '../src/index.js';

describe('~standard — shape', () => {
  test('every schema exposes ~standard', () => {
    const s = V.string().required();
    assert.ok(s['~standard']);
    assert.equal(s['~standard'].version, 1);
    assert.equal(s['~standard'].vendor, 'valcore');
    assert.equal(typeof s['~standard'].validate, 'function');
  });
});

describe('~standard — success', () => {
  test('returns { value } on success', () => {
    const s = V.string().required().email();
    const r = s['~standard'].validate('test@example.com');
    assert.equal(r.value, 'test@example.com');
    assert.equal(r.issues, undefined);
  });
});

describe('~standard — failure', () => {
  test('returns { issues } on failure', () => {
    const s = V.string().required().email();
    const r = s['~standard'].validate('bad');
    assert.ok(Array.isArray(r.issues));
    assert.ok(r.issues.length > 0);
    assert.equal(typeof r.issues[0].message, 'string');
  });

  test('issues include paths for nested objects', () => {
    const s = V.object({
      user: V.object({
        email: V.string().required().email(),
      }),
    });
    const r = s['~standard'].validate({ user: { email: 'bad' } });
    assert.ok(r.issues);
    assert.ok(r.issues.some((i) => Array.isArray(i.path) && i.path.length > 0));
  });
});

describe('~standard — jsonSchema accessor', () => {
  test('returns JSON Schema for string', () => {
    const js = V.string().required().email()['~standard'].jsonSchema;
    assert.equal(js.type, 'string');
  });
});
