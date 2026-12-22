/**
 * Valcore — CommonJS test suite.
 * Run: node --test test/test-cjs.cjs
 *
 * Requires `npm run build` first (loads build/validator.cjs).
 */
'use strict';

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const bundle = path.join(__dirname, '..', 'build', 'validator.cjs');
if (!fs.existsSync(bundle)) {
  console.error('❌ build/validator.cjs not found. Run `npm run build` first.');
  process.exit(1);
}

const V = require(bundle);

describe('module exports (CJS)', () => {
  test('module.exports is V', () => {
    assert.equal(typeof V, 'object');
    assert.equal(typeof V.string, 'function');
    assert.equal(typeof V.number, 'function');
    assert.equal(typeof V.object, 'function');
  });
  test('named V / default attached', () => {
    assert.equal(V.V, V);
    assert.equal(V.default, V);
  });
  test('classes exposed', () => {
    for (const k of ['Ref', 'Schema', 'StringSchema', 'NumberSchema', 'BooleanSchema', 'DateSchema', 'ArraySchema', 'ObjectSchema', 'AlternativesSchema', 'AnySchema']) {
      assert.equal(typeof V[k], 'function', `V.${k}`);
    }
  });
  test('adapters exposed', () => {
    for (const k of ['validate', 'validateAsync', 'bind', 'forVue', 'forReact', 'forSvelte', 'forSolid', 'forAngular', 'forAlpine', 'forVanilla', 'adapter', 'detectFramework']) {
      assert.equal(typeof V[k], 'function', `V.${k}`);
    }
  });
  test('integrations exposed', () => {
    for (const k of ['quasar', 'vuetify', 'mui', 'shadcn', 'express', 'fastify', 'hono', 'koa', 'nest', 'next', 'remix', 'nuxt']) {
      assert.equal(typeof V[k], 'function', `V.${k}`);
    }
  });
  test('presets exposed', () => {
    assert.equal(typeof V.presets, 'object');
    assert.equal(typeof V.presets.email.validate, 'function');
    assert.equal(typeof V.presets.loginForm, 'function');
    assert.equal(typeof V.presets.toRulesMap, 'function');
  });
  test('locale API exposed', () => {
    assert.equal(typeof V.setLocale, 'function');
    assert.equal(typeof V.getLocale, 'function');
    assert.equal(typeof V.addLocale, 'function');
    assert.equal(typeof V.getLocales, 'function');
    assert.equal(typeof V.prettifyError, 'function');
  });
});

describe('result shape (CJS)', () => {
  test('valid result has full shape', () => {
    const r = V.string().required().validate('hi');
    assert.equal(r.valid, true);
    assert.equal(r.error, null);
    assert.ok(Array.isArray(r.errors));
    assert.ok(Array.isArray(r.details));
    assert.equal(r.value, 'hi');
  });
  test('invalid result has full shape', () => {
    const r = V.string().min(3).validate('hi');
    assert.equal(r.valid, false);
    assert.equal(typeof r.error, 'string');
    assert.ok(Array.isArray(r.details));
  });
});

describe('core validation (CJS)', () => {
  test('string validators', () => {
    assert.equal(V.string().email().validate('test@example.com').valid, true);
    assert.equal(V.string().email().validate('bad').valid, false);
    assert.equal(V.string().uuid().validate('550e8400-e29b-41d4-a716-446655440000').valid, true);
    assert.equal(V.string().creditCard().validate('4111111111111111').valid, true);
  });
  test('number / boolean / date', () => {
    assert.equal(V.number().integer().min(18).validate(25).valid, true);
    assert.equal(V.boolean().strict().validate('true').valid, false);
    assert.equal(V.date().past().validate(new Date(Date.now() - 1000)).valid, true);
  });
  test('object schema', () => {
    const s = V.object({
      email: V.string().required().email(),
      age: V.number().min(18),
    });
    assert.equal(s.validate({ email: 'a@b.co', age: 25 }).valid, true);
    assert.equal(s.validate({ email: 'bad', age: 15 }).valid, false);
  });
  test('words multi-word', () => {
    const s = V.string().words(2).min(2);
    assert.equal(s.validate('John Doe').valid, true);
    assert.equal(s.validate('J D').valid, false);
  });
  test('cross-field reference', () => {
    const s = V.object({
      a: V.number().required(),
      b: V.number().required().greaterRef('a'),
    });
    assert.equal(s.validate({ a: 1, b: 5 }).valid, true);
    assert.equal(s.validate({ a: 5, b: 1 }).valid, false);
  });
  test('async validation works in CJS', async () => {
    const s = V.string().custom(async () => true);
    const r = await s.validateAsync('x');
    assert.equal(r.valid, true);
  });
  test('rule helper produces Quasar rule', () => {
    const r = V.rule(V.string().required());
    assert.equal(r('ok'), true);
    assert.equal(typeof r(''), 'string');
  });
});

describe('backend usage pattern (CJS)', () => {
  test('Express-like body validation', async () => {
    const bodySchema = V.object({
      email: V.string().required().email(),
      password: V.string().required().min(8),
      fullName: V.string().required().words(2),
    }).abortEarly(false);
    const result = await bodySchema.validateAsync({
      email: 'user@example.com',
      password: 'longenough',
      fullName: 'John Doe',
    });
    assert.equal(result.valid, true);
  });
  test('422-style failure returns all errors', async () => {
    const bodySchema = V.object({
      email: V.string().required().email(),
      age: V.number().required().min(18),
    }).abortEarly(false);
    const result = await bodySchema.validateAsync({});
    assert.equal(result.valid, false);
    assert.ok(result.errors.length >= 2);
  });
});

describe('instanceof (CJS)', () => {
  test('returned schema is instance of exported class', () => {
    assert.ok(V.string() instanceof V.StringSchema);
    assert.ok(V.object() instanceof V.ObjectSchema);
  });
  test('Ref is instance of exported Ref', () => {
    assert.ok(V.ref('x') instanceof V.Ref);
  });
});
