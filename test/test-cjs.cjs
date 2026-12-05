/**
 * CommonJS test suite.
 * Run: node --test test/test-cjs.js
 *
 * Verifies the CJS build (build/validator.cjs) exposes the same API as ESM.
 */
'use strict';

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');

// Load the CJS build
const V = require('../build/validator.cjs');

/* ============================================================
 * Module shape
 * ============================================================ */
describe('module exports (CJS)', () => {
  test('module.exports is V', () => {
    assert.equal(typeof V, 'object');
    assert.equal(typeof V.string, 'function');
    assert.equal(typeof V.number, 'function');
    assert.equal(typeof V.boolean, 'function');
    assert.equal(typeof V.date, 'function');
    assert.equal(typeof V.array, 'function');
    assert.equal(typeof V.object, 'function');
    assert.equal(typeof V.alternatives, 'function');
    assert.equal(typeof V.any, 'function');
  });

  test('named V matches module.exports', () => {
    assert.equal(V.V, V);
    assert.equal(V.default, V);
  });

  test('classes exposed', () => {
    assert.equal(typeof V.Ref, 'function');
    assert.equal(typeof V.Schema, 'function');
    assert.equal(typeof V.StringSchema, 'function');
    assert.equal(typeof V.NumberSchema, 'function');
    assert.equal(typeof V.BooleanSchema, 'function');
    assert.equal(typeof V.DateSchema, 'function');
    assert.equal(typeof V.ArraySchema, 'function');
    assert.equal(typeof V.ObjectSchema, 'function');
    assert.equal(typeof V.AlternativesSchema, 'function');
    assert.equal(typeof V.AnySchema, 'function');
  });

  test('helpers exposed', () => {
    assert.equal(typeof V.rule, 'function');
    assert.equal(typeof V.rules, 'function');
    assert.equal(typeof V.ruleAsync, 'function');
    assert.equal(typeof V.rulesAsync, 'function');
    assert.equal(typeof V.ref, 'function');
    assert.equal(typeof V.toQuasarRules, 'function');
  });

  test('assert helpers exposed', () => {
    assert.equal(typeof V.assert, 'function');
    assert.equal(typeof V.assertAsync, 'function');
  });

  test('instanceof works', () => {
    assert.ok(V.string() instanceof V.StringSchema);
    assert.ok(V.number() instanceof V.NumberSchema);
    assert.ok(V.boolean() instanceof V.BooleanSchema);
    assert.ok(V.date() instanceof V.DateSchema);
    assert.ok(V.array() instanceof V.ArraySchema);
    assert.ok(V.object() instanceof V.ObjectSchema);
    assert.ok(V.alternatives() instanceof V.AlternativesSchema);
    assert.ok(V.any() instanceof V.AnySchema);
    assert.ok(V.ref('x') instanceof V.Ref);
  });
});

/* ============================================================
 * Result shape
 * ============================================================ */
describe('result shape (CJS)', () => {
  test('valid result', () => {
    const r = V.string().required().validate('hi');
    assert.deepEqual(r, { valid: true, error: null, errors: [], value: 'hi' });
  });

  test('invalid result', () => {
    const r = V.string().min(3).validate('hi');
    assert.equal(r.valid, false);
    assert.equal(typeof r.error, 'string');
    assert.ok(Array.isArray(r.errors));
    assert.equal(r.errors.length, 1);
    assert.equal(r.errors[0], r.error);
  });
});

/* ============================================================
 * String validation
 * ============================================================ */
describe('V.string() (CJS)', () => {
  test('required', () => {
    assert.equal(V.string().required().validate('').valid, false);
    assert.equal(V.string().required().validate(null).valid, false);
    assert.equal(V.string().required().validate(undefined).valid, false);
    assert.equal(V.string().required().validate('ok').valid, true);
  });

  test('min / max', () => {
    assert.equal(V.string().min(2).validate('a').valid, false);
    assert.equal(V.string().min(2).validate('ab').valid, true);
    assert.equal(V.string().max(3).validate('abcd').valid, false);
  });

  test('email', () => {
    assert.equal(V.string().email().validate('test@example.com').valid, true);
    assert.equal(V.string().email().validate('bad').valid, false);
  });

  test('uuid', () => {
    assert.equal(
      V.string().uuid().validate('550e8400-e29b-41d4-a716-446655440000').valid,
      true
    );
    assert.equal(V.string().uuid().validate('nope').valid, false);
  });

  test('creditCard (Luhn)', () => {
    assert.equal(V.string().creditCard().validate('4111111111111111').valid, true);
    assert.equal(V.string().creditCard().validate('1234567890123456').valid, false);
  });

  test('ip', () => {
    assert.equal(V.string().ip().validate('192.168.0.1').valid, true);
    assert.equal(V.string().ip().validate('999.0.0.1').valid, false);
  });

  test('words — exactly N', () => {
    assert.equal(V.string().words(2).validate('John Doe').valid, true);
    assert.equal(V.string().words(2).validate('John').valid, false);
    assert.equal(V.string().words(2).validate('John M Doe').valid, false);
  });

  test('words — min/max', () => {
    assert.equal(V.string().words({ min: 2, max: 4 }).validate('John').valid, false);
    assert.equal(V.string().words({ min: 2, max: 4 }).validate('John Doe').valid, true);
    assert.equal(V.string().words({ min: 2, max: 4 }).validate('a b c d e').valid, false);
  });

  test('words — per-word min/max', () => {
    const s = V.string().words(2).min(2).max(10);
    assert.equal(s.validate('Jo Do').valid, true);
    assert.equal(s.validate('J Do').valid, false);
    assert.equal(s.validate('John Doe').valid, true);
  });

  test('words — wordPattern', () => {
    const s = V.string().words(2).wordPattern(/^[A-Za-z]+$/);
    assert.equal(s.validate('John Doe').valid, true);
    assert.equal(s.validate('John 123').valid, false);
  });

  test('words — splitBy custom', () => {
    const s = V.string().splitBy(/[,\s]+/).words(3);
    assert.equal(s.validate('a,b,c').valid, true);
    assert.equal(s.validate('a b c').valid, true);
    assert.equal(s.validate('a,b').valid, false);
  });
});

/* ============================================================
 * Number validation
 * ============================================================ */
describe('V.number() (CJS)', () => {
  test('type check', () => {
    assert.equal(V.number().validate(5).valid, true);
    assert.equal(V.number().validate('5').valid, false);
    assert.equal(V.number().validate(NaN).valid, false);
  });

  test('min / max', () => {
    assert.equal(V.number().min(0).max(10).validate(5).valid, true);
    assert.equal(V.number().min(0).validate(-1).valid, false);
    assert.equal(V.number().max(10).validate(11).valid, false);
  });

  test('integer', () => {
    assert.equal(V.number().integer().validate(5).valid, true);
    assert.equal(V.number().integer().validate(5.5).valid, false);
  });

  test('positive', () => {
    assert.equal(V.number().positive().validate(1).valid, true);
    assert.equal(V.number().positive().validate(0).valid, false);
  });

  test('port', () => {
    assert.equal(V.number().port().validate(80).valid, true);
    assert.equal(V.number().port().validate(0).valid, false);
    assert.equal(V.number().port().validate(70000).valid, false);
  });
});

/* ============================================================
 * Boolean validation
 * ============================================================ */
describe('V.boolean() (CJS)', () => {
  test('accepts boolean', () => {
    assert.equal(V.boolean().validate(true).valid, true);
    assert.equal(V.boolean().validate(false).valid, true);
  });

  test('accepts string/number by default', () => {
    assert.equal(V.boolean().validate('true').valid, true);
    assert.equal(V.boolean().validate(1).valid, true);
  });

  test('strict rejects strings', () => {
    assert.equal(V.boolean().strict().validate('true').valid, false);
  });

  test('truthy / falsy', () => {
    assert.equal(V.boolean().truthy(true, 'yes').validate('yes').valid, true);
    assert.equal(V.boolean().falsy(false, 'no').validate('no').valid, true);
  });
});

/* ============================================================
 * Date validation
 * ============================================================ */
describe('V.date() (CJS)', () => {
  test('valid date', () => {
    assert.equal(V.date().validate(new Date()).valid, true);
    assert.equal(V.date().validate('2025-01-01').valid, true);
    assert.equal(V.date().validate('nope').valid, false);
  });

  test('min / max', () => {
    assert.equal(V.date().min('2025-01-01').validate('2024-12-31').valid, false);
    assert.equal(V.date().max('2025-12-31').validate('2026-01-01').valid, false);
  });

  test('past / future', () => {
    const yesterday = new Date(Date.now() - 86400000);
    const tomorrow = new Date(Date.now() + 86400000);
    assert.equal(V.date().past().validate(yesterday).valid, true);
    assert.equal(V.date().future().validate(tomorrow).valid, true);
  });
});

/* ============================================================
 * Array validation
 * ============================================================ */
describe('V.array() (CJS)', () => {
  test('items', () => {
    const s = V.array().items(V.string().min(2));
    assert.equal(s.validate(['ab', 'cd']).valid, true);
    assert.equal(s.validate(['ab', 'c']).valid, false);
  });

  test('unique', () => {
    assert.equal(V.array().unique().validate([1, 2, 3]).valid, true);
    assert.equal(V.array().unique().validate([1, 1]).valid, false);
  });

  test('min / max / length', () => {
    assert.equal(V.array().min(2).validate([1]).valid, false);
    assert.equal(V.array().max(2).validate([1, 2, 3]).valid, false);
    assert.equal(V.array().length(2).validate([1, 2]).valid, true);
  });
});

/* ============================================================
 * Object validation
 * ============================================================ */
describe('V.object() (CJS)', () => {
  test('valid object', () => {
    const s = V.object({
      email: V.string().required().email(),
      age: V.number().min(18),
    });
    assert.equal(s.validate({ email: 'a@b.co', age: 25 }).valid, true);
  });

  test('invalid object', () => {
    const s = V.object({
      email: V.string().required().email(),
      age: V.number().min(18),
    });
    assert.equal(s.validate({ email: 'bad', age: 15 }).valid, false);
  });

  test('abortEarly(false) collects all errors', () => {
    const s = V.object({
      a: V.string().required(),
      b: V.string().required(),
    }).abortEarly(false);
    const r = s.validate({});
    assert.equal(r.valid, false);
    assert.equal(r.errors.length, 2);
  });

  test('strict rejects unknown keys', () => {
    const s = V.object({ name: V.string() }).strict();
    assert.equal(s.validate({ name: 'x', extra: 1 }).valid, false);
  });

  test('stripUnknown drops unknown keys', () => {
    const s = V.object({ name: V.string() }).stripUnknown();
    const r = s.validate({ name: 'x', extra: 1 });
    assert.equal(r.valid, true);
    assert.equal('extra' in r.value, false);
  });

  test('dependency', () => {
    const s = V.object({
      password: V.string(),
      confirm: V.string(),
    }).dependency('password', 'confirm');
    assert.equal(s.validate({ password: 'a', confirm: 'a' }).valid, true);
    assert.equal(s.validate({ password: 'a' }).valid, false);
  });
});

/* ============================================================
 * Cross-field references
 * ============================================================ */
describe('cross-field refs (CJS)', () => {
  test('password / confirm', () => {
    const s = V.object({
      password: V.string().required().min(8),
      confirm: V.string().required().custom(
        (v, ctx) => v === ctx.parent.password || 'Passwords do not match'
      ),
    });
    assert.equal(
      s.validate({ password: 'aaaaaaaa', confirm: 'aaaaaaaa' }).valid,
      true
    );
    assert.equal(
      s.validate({ password: 'aaaaaaaa', confirm: 'bbbbbbbb' }).valid,
      false
    );
  });

  test('date range with V.ref', () => {
    const s = V.object({
      startDate: V.date().required(),
      endDate: V.date().required().greater(V.ref('startDate')),
    });
    assert.equal(
      s.validate({ startDate: '2025-01-01', endDate: '2025-02-01' }).valid,
      true
    );
    assert.equal(
      s.validate({ startDate: '2025-02-01', endDate: '2025-01-01' }).valid,
      false
    );
  });

  test('number greaterRef', () => {
    const s = V.object({
      min: V.number().required(),
      max: V.number().required().greaterRef('min'),
    });
    assert.equal(s.validate({ min: 1, max: 5 }).valid, true);
    assert.equal(s.validate({ min: 5, max: 1 }).valid, false);
  });
});

/* ============================================================
 * Conditional (when)
 * ============================================================ */
describe('conditional when (CJS)', () => {
  test('company requires taxId', () => {
    const s = V.object({
      type: V.string().required().valid('personal', 'company'),
      taxId: V.string().when('type', {
        is: 'company',
        then: (x) => x.required().min(5),
        otherwise: (x) => x.optional(),
      }),
    });
    assert.equal(s.validate({ type: 'company', taxId: '12345' }).valid, true);
    assert.equal(s.validate({ type: 'company' }).valid, false);
    assert.equal(s.validate({ type: 'personal' }).valid, true);
  });
});

/* ============================================================
 * Alternatives
 * ============================================================ */
describe('alternatives (CJS)', () => {
  test('string or number', () => {
    const s = V.alternatives().try(
      V.string().uuid(),
      V.number().integer().positive()
    );
    assert.equal(s.validate('550e8400-e29b-41d4-a716-446655440000').valid, true);
    assert.equal(s.validate(42).valid, true);
    assert.equal(s.validate('nope').valid, false);
    assert.equal(s.validate(-5).valid, false);
  });
});

/* ============================================================
 * Defaults / failover
 * ============================================================ */
describe('defaults / failover (CJS)', () => {
  test('default value', () => {
    assert.equal(V.string().default('x').validate(undefined).value, 'x');
    assert.equal(V.number().default(10).validate(undefined).value, 10);
  });

  test('failover', () => {
    const r = V.number().min(100).failover(0).validate(50);
    assert.equal(r.valid, true);
    assert.equal(r.value, 0);
    assert.equal(r.failedOver, true);
  });
});

/* ============================================================
 * Async & external
 * ============================================================ */
describe('async validation (CJS)', () => {
  test('custom async success', async () => {
    const s = V.string().custom(async () => true);
    const r = await s.validateAsync('x');
    assert.equal(r.valid, true);
  });

  test('custom async failure', async () => {
    const s = V.string().custom(async () => 'nope');
    const r = await s.validateAsync('x');
    assert.equal(r.valid, false);
    assert.equal(r.error, 'nope');
  });

  test('external runs only after other rules pass', async () => {
    let called = false;
    const s = V.string()
      .min(10)
      .external(async () => { called = true; return true; });
    await s.validateAsync('short');
    assert.equal(called, false);
  });

  test('external runs when other rules pass', async () => {
    let called = false;
    const s = V.string()
      .min(2)
      .external(async () => { called = true; return true; });
    await s.validateAsync('ok');
    assert.equal(called, true);
  });

  test('sync validate throws on async rule', () => {
    const s = V.string().custom(async () => true);
    assert.throws(() => s.validate('x'), /Async/);
  });

  test('isValidAsync', async () => {
    const s = V.string().custom(async () => true);
    assert.equal(await s.isValidAsync('x'), true);
  });
});

/* ============================================================
 * Quasar / Vue rule helpers
 * ============================================================ */
describe('rule helpers (CJS)', () => {
  test('rule returns true|string', () => {
    const s = V.string().required().email();
    const r = V.rule(s);
    assert.equal(r('test@example.com'), true);
    assert.equal(typeof r('bad'), 'string');
  });

  test('rules returns array', () => {
    const s = V.string().required();
    const rs = V.rules(s);
    assert.ok(Array.isArray(rs));
    assert.equal(rs[0]('x'), true);
  });

  test('ruleAsync resolves', async () => {
    const s = V.string().custom(async () => true);
    const r = V.ruleAsync(s);
    assert.equal(await r('x'), true);
  });

  test('toQuasarRules alias works', () => {
    const s = V.string().required();
    const rs = V.toQuasarRules(s);
    assert.ok(Array.isArray(rs));
    assert.equal(rs[0]('x'), true);
  });
});

/* ============================================================
 * Assert helpers
 * ============================================================ */
describe('assert helpers (CJS)', () => {
  test('assert returns value', () => {
    assert.equal(V.assert(V.string().required(), 'ok'), 'ok');
  });

  test('assert throws on invalid', () => {
    assert.throws(() => V.assert(V.string().required(), ''), /required/);
  });

  test('assertAsync returns value', async () => {
    const v = await V.assertAsync(V.string().required(), 'ok');
    assert.equal(v, 'ok');
  });

  test('assertAsync throws', async () => {
    await assert.rejects(
      () => V.assertAsync(V.string().required(), ''),
      /required/
    );
  });
});

/* ============================================================
 * Backend usage pattern
 * ============================================================ */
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
    assert.equal(result.value.email, 'user@example.com');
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
