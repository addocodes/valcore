/**
 * ESM test suite.
 * Run: node --test test/test-esm.mjs
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import V, {
  V as namedV,
  ref,
  Ref,
  StringSchema,
  NumberSchema,
  BooleanSchema,
  DateSchema,
  ArraySchema,
  ObjectSchema,
  AlternativesSchema,
  AnySchema,
  rule,
  rules,
  ruleAsync,
  rulesAsync,
} from '../src/index.js';

/* ============================================================
 * Module shape
 * ============================================================ */
describe('module exports (ESM)', () => {
  test('default export is V', () => {
    assert.equal(typeof V, 'object');
    assert.equal(typeof V.string, 'function');
  });
  test('named V is same as default', () => {
    assert.equal(namedV, V);
  });
  test('all classes exported', () => {
    assert.equal(typeof StringSchema, 'function');
    assert.equal(typeof NumberSchema, 'function');
    assert.equal(typeof BooleanSchema, 'function');
    assert.equal(typeof DateSchema, 'function');
    assert.equal(typeof ArraySchema, 'function');
    assert.equal(typeof ObjectSchema, 'function');
    assert.equal(typeof AlternativesSchema, 'function');
    assert.equal(typeof AnySchema, 'function');
    assert.equal(typeof Ref, 'function');
  });
  test('helpers exported', () => {
    assert.equal(typeof rule, 'function');
    assert.equal(typeof rules, 'function');
    assert.equal(typeof ruleAsync, 'function');
    assert.equal(typeof rulesAsync, 'function');
    assert.equal(typeof ref, 'function');
  });
});

/* ============================================================
 * Result shape
 * ============================================================ */
describe('result shape', () => {
  test('valid result has full shape', () => {
    const r = V.string().validate('hi');
    assert.deepEqual(r, { valid: true, error: null, errors: [], value: 'hi' });
  });
  test('invalid result has full shape', () => {
    const r = V.string().min(3).validate('hi');
    assert.equal(r.valid, false);
    assert.equal(typeof r.error, 'string');
    assert.ok(Array.isArray(r.errors));
    assert.equal(r.errors.length, 1);
    assert.equal(r.errors[0], r.error);
    assert.equal(r.value, 'hi');
  });
});

/* ============================================================
 * String
 * ============================================================ */
describe('V.string()', () => {
  test('required — empty string fails', () => {
    const r = V.string().required().validate('');
    assert.equal(r.valid, false);
    assert.match(r.error, /required/);
  });
  test('required — null fails', () => {
    assert.equal(V.string().required().validate(null).valid, false);
  });
  test('required — undefined fails', () => {
    assert.equal(V.string().required().validate(undefined).valid, false);
  });
  test('required — custom message', () => {
    assert.equal(
      V.string().required('Name is required').validate('').error,
      'Name is required'
    );
  });
  test('optional accepts empty', () => {
    assert.equal(V.string().validate('').valid, true);
    assert.equal(V.string().validate(undefined).valid, true);
  });
  test('min / max', () => {
    assert.equal(V.string().min(3).validate('ab').valid, false);
    assert.equal(V.string().min(3).validate('abc').valid, true);
    assert.equal(V.string().max(2).validate('abc').valid, false);
    assert.equal(V.string().max(2).validate('ab').valid, true);
  });
  test('length', () => {
    assert.equal(V.string().length(3).validate('abc').valid, true);
    assert.equal(V.string().length(3).validate('ab').valid, false);
  });
  test('pattern', () => {
    assert.equal(V.string().pattern(/^\d+$/).validate('123').valid, true);
    assert.equal(V.string().pattern(/^\d+$/).validate('abc').valid, false);
  });
  test('email', () => {
    assert.equal(V.string().email().validate('test@example.com').valid, true);
    assert.equal(V.string().email().validate('not-an-email').valid, false);
    assert.equal(V.string().email().validate('a@b').valid, false);
    assert.equal(V.string().email().validate('a@b.co').valid, true);
  });
  test('url', () => {
    assert.equal(V.string().url().validate('https://example.com').valid, true);
    assert.equal(V.string().url().validate('http://x.co/path?q=1').valid, true);
    assert.equal(V.string().url().validate('not a url').valid, false);
    assert.equal(V.string().url().validate('ftp://x.co').valid, false);
  });
  test('uuid', () => {
    assert.equal(
      V.string().uuid().validate('550e8400-e29b-41d4-a716-446655440000').valid,
      true
    );
    assert.equal(V.string().uuid().validate('not-a-uuid').valid, false);
  });
  test('alphanum', () => {
    assert.equal(V.string().alphanum().validate('abc123').valid, true);
    assert.equal(V.string().alphanum().validate('abc-123').valid, false);
  });
  test('creditCard (Luhn)', () => {
    assert.equal(V.string().creditCard().validate('4111111111111111').valid, true);
    assert.equal(V.string().creditCard().validate('1234567890123456').valid, false);
  });
  test('hex', () => {
    assert.equal(V.string().hex().validate('deadBEEF').valid, true);
    assert.equal(V.string().hex().validate('xyz').valid, false);
    assert.equal(V.string().hex({ byteAligned: true }).validate('abc').valid, false);
    assert.equal(V.string().hex({ byteAligned: true }).validate('abcd').valid, true);
  });
  test('base64', () => {
    assert.equal(V.string().base64().validate('aGVsbG8=').valid, true);
    assert.equal(V.string().base64().validate('not base64!').valid, false);
  });
  test('dataUri', () => {
    assert.equal(
      V.string().dataUri().validate('data:image/png;base64,iVBORw0KGgo=').valid,
      true
    );
    assert.equal(V.string().dataUri().validate('not-data-uri').valid, false);
  });
  test('ip — ipv4', () => {
    assert.equal(V.string().ip({ version: ['ipv4'] }).validate('192.168.0.1').valid, true);
    assert.equal(V.string().ip({ version: ['ipv4'] }).validate('999.0.0.1').valid, false);
  });
  test('ip — ipv6', () => {
    assert.equal(
      V.string().ip({ version: ['ipv6'] }).validate('2001:0db8:0000:0000:0000:0000:0000:0001').valid,
      true
    );
  });
  test('ip — cidr required', () => {
    assert.equal(
      V.string().ip({ version: ['ipv4'], cidr: 'required' }).validate('192.168.0.0/24').valid,
      true
    );
    assert.equal(
      V.string().ip({ version: ['ipv4'], cidr: 'required' }).validate('192.168.0.1').valid,
      false
    );
  });
  test('ip — cidr forbidden', () => {
    assert.equal(
      V.string().ip({ version: ['ipv4'], cidr: 'forbidden' }).validate('192.168.0.0/24').valid,
      false
    );
    assert.equal(
      V.string().ip({ version: ['ipv4'], cidr: 'forbidden' }).validate('192.168.0.1').valid,
      true
    );
  });
  test('uri — scheme allow-list', () => {
    assert.equal(
      V.string().uri({ scheme: ['https'] }).validate('https://x.co').valid,
      true
    );
    assert.equal(
      V.string().uri({ scheme: ['https'] }).validate('ftp://x.co').valid,
      false
    );
  });
  test('uri — relative allowed', () => {
    assert.equal(
      V.string().uri({ allowRelative: true }).validate('/path/to/x').valid,
      true
    );
    assert.equal(V.string().uri().validate('/path/to/x').valid, false);
  });
  test('uri — relativeOnly', () => {
    assert.equal(V.string().uri({ relativeOnly: true }).validate('/a/b').valid, true);
    assert.equal(V.string().uri({ relativeOnly: true }).validate('https://x.co').valid, false);
  });
  test('domain', () => {
    assert.equal(V.string().domain().validate('example.com').valid, true);
    assert.equal(V.string().domain().validate('a.co.uk').valid, true);
    assert.equal(V.string().domain({ minDomainSegments: 3 }).validate('a.co').valid, false);
    assert.equal(V.string().domain().validate('no-tld').valid, false);
  });
  test('valid / invalid', () => {
    assert.equal(V.string().valid('a', 'b').validate('a').valid, true);
    assert.equal(V.string().valid('a', 'b').validate('c').valid, false);
    assert.equal(V.string().invalid('root', 'admin').validate('user').valid, true);
    assert.equal(V.string().invalid('root', 'admin').validate('root').valid, false);
  });
  test('in / notIn aliases', () => {
    assert.equal(V.string().in(['a', 'b']).validate('a').valid, true);
    assert.equal(V.string().notIn(['a']).validate('b').valid, true);
  });
  test('password preset', () => {
    const s = V.string().password(8);
    assert.equal(s.validate('Aa1!aaaa').valid, true);
    assert.equal(s.validate('aaaa').valid, false);
    assert.equal(s.validate('AAAAAAAA1!').valid, false); // no lowercase
    assert.equal(s.validate('Aaaaaaaa!').valid, false);   // no digit
  });
  test('trim / lowercase / uppercase transforms', () => {
    assert.equal(V.string().trim().validate('  hi  ').value, 'hi');
    assert.equal(V.string().lowercase().validate('HI').value, 'hi');
    assert.equal(V.string().uppercase().validate('hi').value, 'HI');
  });
  test('strMin / strMax', () => {
    assert.equal(V.string().strMin(3).validate('ab').valid, false);
    assert.equal(V.string().strMax(2).validate('abc').valid, false);
  });
});

/* ============================================================
 * Words (multi-word)
 * ============================================================ */
describe('V.string().words()', () => {
  test('default at least 1 word', () => {
    assert.equal(V.string().words().validate('John').valid, true);
    assert.equal(V.string().words().validate('John Doe').valid, true);
  });
  test('exactly N words', () => {
    assert.equal(V.string().words(2).validate('John Doe').valid, true);
    assert.equal(V.string().words(2).validate('John').valid, false);
    assert.equal(V.string().words(2).validate('John M Doe').valid, false);
  });
  test('min / max words', () => {
    assert.equal(V.string().words({ min: 2, max: 4 }).validate('John').valid, false);
    assert.equal(V.string().words({ min: 2, max: 4 }).validate('John Doe').valid, true);
    assert.equal(V.string().words({ min: 2, max: 4 }).validate('a b c d e').valid, false);
  });
  test('per-word min / max', () => {
    const s = V.string().words(2).min(2).max(5);
    assert.equal(s.validate('Jo Do').valid, true);
    assert.equal(s.validate('J Do').valid, false);
    assert.equal(s.validate('John Doe').valid, true);
    assert.equal(s.validate('Jonathan Doe').valid, false);
  });
  test('wordPattern', () => {
    const s = V.string().words(2).wordPattern(/^[A-Za-z]+$/);
    assert.equal(s.validate('John Doe').valid, true);
    assert.equal(s.validate('John 123').valid, false);
  });
  test('splitBy custom', () => {
    const s = V.string().splitBy(/[,\s]+/).words(3);
    assert.equal(s.validate('a,b,c').valid, true);
    assert.equal(s.validate('a b c').valid, true);
    assert.equal(s.validate('a,b').valid, false);
  });
});

/* ============================================================
 * Number
 * ============================================================ */
describe('V.number()', () => {
  test('type check', () => {
    assert.equal(V.number().validate(5).valid, true);
    assert.equal(V.number().validate('5').valid, false);
    assert.equal(V.number().validate(NaN).valid, false);
  });
  test('min / max', () => {
    assert.equal(V.number().min(0).validate(-1).valid, false);
    assert.equal(V.number().max(10).validate(11).valid, false);
    assert.equal(V.number().min(0).max(10).validate(5).valid, true);
  });
  test('greater / less', () => {
    assert.equal(V.number().greater(0).validate(0).valid, false);
    assert.equal(V.number().greater(0).validate(1).valid, true);
    assert.equal(V.number().less(10).validate(10).valid, false);
  });
  test('integer', () => {
    assert.equal(V.number().integer().validate(5).valid, true);
    assert.equal(V.number().integer().validate(5.5).valid, false);
  });
  test('positive / negative', () => {
    assert.equal(V.number().positive().validate(1).valid, true);
    assert.equal(V.number().positive().validate(0).valid, false);
    assert.equal(V.number().negative().validate(-1).valid, true);
  });
  test('multiple', () => {
    assert.equal(V.number().multiple(5).validate(10).valid, true);
    assert.equal(V.number().multiple(5).validate(7).valid, false);
  });
  test('precision', () => {
    assert.equal(V.number().precision(2).validate(1.23).valid, true);
    assert.equal(V.number().precision(2).validate(1.234).valid, false);
  });
  test('port', () => {
    assert.equal(V.number().port().validate(80).valid, true);
    assert.equal(V.number().port().validate(0).valid, false);
    assert.equal(V.number().port().validate(70000).valid, false);
  });
  test('greaterRef (cross-field)', () => {
    const s = V.object({
      min: V.number().required(),
      max: V.number().required().greaterRef('min'),
    });
    assert.equal(s.validate({ min: 1, max: 5 }).valid, true);
    assert.equal(s.validate({ min: 5, max: 1 }).valid, false);
  });
});

/* ============================================================
 * Boolean
 * ============================================================ */
describe('V.boolean()', () => {
  test('accepts boolean', () => {
    assert.equal(V.boolean().validate(true).valid, true);
    assert.equal(V.boolean().validate(false).valid, true);
  });
  test('accepts string/number by default', () => {
    assert.equal(V.boolean().validate('true').valid, true);
    assert.equal(V.boolean().validate('false').valid, true);
    assert.equal(V.boolean().validate(0).valid, true);
    assert.equal(V.boolean().validate(1).valid, true);
  });
  test('strict rejects strings/numbers', () => {
    assert.equal(V.boolean().strict().validate('true').valid, false);
    assert.equal(V.boolean().strict().validate(1).valid, false);
  });
  test('truthy / falsy', () => {
    assert.equal(V.boolean().truthy(true, 'yes').validate('yes').valid, true);
    assert.equal(V.boolean().falsy(false, 'no').validate('no').valid, true);
    assert.equal(V.boolean().truthy(true).validate(false).valid, false);
  });
});

/* ============================================================
 * Date
 * ============================================================ */
describe('V.date()', () => {
  test('valid date', () => {
    assert.equal(V.date().validate(new Date()).valid, true);
    assert.equal(V.date().validate('2025-01-01').valid, true);
    assert.equal(V.date().validate('not-a-date').valid, false);
  });
  test('min / max', () => {
    assert.equal(V.date().min('2025-01-01').validate('2024-12-31').valid, false);
    assert.equal(V.date().max('2025-12-31').validate('2026-01-01').valid, false);
  });
  test('greater / less', () => {
    assert.equal(V.date().greater('2025-01-01').validate('2025-01-01').valid, false);
    assert.equal(V.date().greater('2025-01-01').validate('2025-01-02').valid, true);
  });
  test('past / future', () => {
    const yesterday = new Date(Date.now() - 86400000);
    const tomorrow = new Date(Date.now() + 86400000);
    assert.equal(V.date().past().validate(yesterday).valid, true);
    assert.equal(V.date().future().validate(tomorrow).valid, true);
    assert.equal(V.date().past().validate(tomorrow).valid, false);
  });
  test('iso', () => {
    assert.equal(V.date().iso().validate('2025-01-01T12:00:00Z').valid, true);
    assert.equal(V.date().iso().validate('2025-01-01').valid, false);
  });
  test('timestamp', () => {
    assert.equal(V.date().timestamp().validate(Date.now()).valid, true);
    assert.equal(V.date().timestamp().validate('2025-01-01').valid, false);
  });
  test('format', () => {
    assert.equal(V.date().format('YYYY-MM-DD').validate('2025-03-15').valid, true);
    assert.equal(V.date().format('YYYY-MM-DD').validate('15/03/2025').valid, false);
  });
});

/* ============================================================
 * Array
 * ============================================================ */
describe('V.array()', () => {
  test('type check', () => {
    assert.equal(V.array().validate([]).valid, true);
    assert.equal(V.array().validate('not array').valid, false);
  });
  test('items', () => {
    const s = V.array().items(V.string().min(2));
    assert.equal(s.validate(['ab', 'cd']).valid, true);
    assert.equal(s.validate(['ab', 'c']).valid, false);
  });
  test('orderedItems', () => {
    const s = V.array().orderedItems([V.string(), V.number()]);
    assert.equal(s.validate(['a', 1]).valid, true);
    assert.equal(s.validate([1, 'a']).valid, false);
  });
  test('min / max / length', () => {
    assert.equal(V.array().min(2).validate([1]).valid, false);
    assert.equal(V.array().max(2).validate([1, 2, 3]).valid, false);
    assert.equal(V.array().length(2).validate([1, 2]).valid, true);
  });
  test('unique', () => {
    assert.equal(V.array().unique().validate([1, 2, 3]).valid, true);
    assert.equal(V.array().unique().validate([1, 1]).valid, false);
    assert.equal(
      V.array().unique().validate([{ a: 1 }, { a: 1 }]).valid,
      false
    );
    assert.equal(
      V.array().unique().validate([{ a: 1 }, { a: 2 }]).valid,
      true
    );
  });
});

/* ============================================================
 * Object
 * ============================================================ */
describe('V.object()', () => {
  const schema = V.object({
    name: V.string().required().label('Name'),
    age: V.number().required().min(18).label('Age'),
  });

  test('valid object', () => {
    assert.equal(schema.validate({ name: 'John', age: 25 }).valid, true);
  });
  test('invalid — first failure (abortEarly default)', () => {
    const r = schema.validate({ name: '', age: 15 });
    assert.equal(r.valid, false);
    assert.equal(r.errors.length, 1);
  });
  test('abortEarly(false) — all errors', () => {
    const r = schema.validate({ name: '', age: 15 }).errors;
    const multi = schema.abortEarly(false).validate({ name: '', age: 15 });
    assert.equal(multi.errors.length, 2);
    assert.ok(multi.errors.some(e => e.startsWith('name:')));
    assert.ok(multi.errors.some(e => e.startsWith('age:')));
  });
  test('nested objects', () => {
    const nested = V.object({
      user: V.object({
        email: V.string().required().email(),
      }),
    });
    const r = nested.validate({ user: { email: 'bad' } });
    assert.equal(r.valid, false);
    assert.match(r.error, /email/);
  });
  test('unknown(true) — extra keys allowed', () => {
    assert.equal(schema.validate({ name: 'John', age: 25, extra: 'ok' }).valid, true);
  });
  test('strict() — extra keys rejected', () => {
    const strict = V.object({ name: V.string() }).strict();
    assert.equal(strict.validate({ name: 'x', extra: 1 }).valid, false);
  });
  test('stripUnknown() — extra keys dropped', () => {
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
  test('rename', () => {
    const s = V.object({ email: V.string().required() }).rename('emailAddress', 'email');
    assert.equal(s.validate({ emailAddress: 'a@b.co' }).valid, true);
  });
  test('transforms run before type check', () => {
    const s = V.object({ name: V.string().trim() });
    const r = s.validate({ name: '  hi  ' });
    assert.equal(r.value.name, 'hi');
  });
});

/* ============================================================
 * Cross-field / refs / when
 * ============================================================ */
describe('refs and conditionals', () => {
  test('password / confirm', () => {
    const s = V.object({
      password: V.string().required().min(8),
      confirm: V.string().required().custom((v, ctx) => v === ctx.parent.password || 'Passwords do not match'),
    });
    assert.equal(s.validate({ password: 'aaaaaaaa', confirm: 'aaaaaaaa' }).valid, true);
    assert.equal(s.validate({ password: 'aaaaaaaa', confirm: 'bbbbbbbb' }).valid, false);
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
  test('when — company requires taxId', () => {
    const s = V.object({
      type: V.string().required().valid('personal', 'company'),
      taxId: V.string().when('type', {
        is: 'company',
        then: (schema) => schema.required().min(5),
        otherwise: (schema) => schema.optional(),
      }),
    });
    assert.equal(s.validate({ type: 'company', taxId: '12345' }).valid, true);
    assert.equal(s.validate({ type: 'company' }).valid, false);
    assert.equal(s.validate({ type: 'personal' }).valid, true);
  });
  test('when — not variant', () => {
    const s = V.object({
      role: V.string().required(),
      code: V.string().when('role', {
        not: 'admin',
        then: (x) => x.required(),
      }),
    });
    assert.equal(s.validate({ role: 'admin' }).valid, true);
    assert.equal(s.validate({ role: 'user' }).valid, false);
  });
});

/* ============================================================
 * Alternatives
 * ============================================================ */
describe('alternatives', () => {
  test('string or number', () => {
    const s = V.alternatives().try(
      V.string().uuid(),
      V.number().integer().positive()
    );
    assert.equal(s.validate('550e8400-e29b-41d4-a716-446655440000').valid, true);
    assert.equal(s.validate(42).valid, true);
    assert.equal(s.validate('nope').valid, false);
  });
});

/* ============================================================
 * Any
 * ============================================================ */
describe('any', () => {
  test('valid / invalid', () => {
    assert.equal(V.any().valid('a', 1, true).validate(1).valid, true);
    assert.equal(V.any().invalid(null, undefined).validate('x').valid, true);
    assert.equal(V.any().valid('a').validate('b').valid, false);
  });
});

/* ============================================================
 * Transforms, defaults, failover
 * ============================================================ */
describe('defaults and failover', () => {
  test('default value', () => {
    assert.equal(V.string().default('x').validate(undefined).value, 'x');
    assert.equal(V.number().default(10).validate(undefined).value, 10);
  });
  test('default function', () => {
    assert.equal(V.string().default(() => 'dyn').validate(undefined).value, 'dyn');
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
describe('async validation', () => {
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
  test('external runs only after pass', async () => {
    let called = false;
    const s = V.string().min(10).external(async () => { called = true; return true; });
    await s.validateAsync('short');
    assert.equal(called, false);
  });
  test('external runs when other rules pass', async () => {
    let called = false;
    const s = V.string().min(2).external(async () => { called = true; return true; });
    await s.validateAsync('ok');
    assert.equal(called, true);
  });
  test('external async failure', async () => {
    const s = V.string().external(async () => false);
    const r = await s.validateAsync('x');
    assert.equal(r.valid, false);
    assert.match(r.error, /external/);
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
describe('rule helpers', () => {
  test('rule returns true|string', () => {
    const s = V.string().required().email();
    const r = rule(s);
    assert.equal(r('test@example.com'), true);
    assert.equal(typeof r('bad'), 'string');
  });
  test('rules returns array', () => {
    const s = V.string().required();
    const rs = rules(s);
    assert.ok(Array.isArray(rs));
    assert.equal(rs[0]('x'), true);
  });
  test('ruleAsync resolves', async () => {
    const s = V.string().custom(async () => true);
    const r = ruleAsync(s);
    assert.equal(await r('x'), true);
  });
  test('rulesAsync returns array', async () => {
    const s = V.string().required();
    const rs = rulesAsync(s);
    assert.ok(Array.isArray(rs));
    assert.equal(await rs[0]('x'), true);
  });
  test('toQuasarRules alias', () => {
    const s = V.string().required();
    const rs = V.toQuasarRules(s);
    assert.ok(Array.isArray(rs));
  });
});

/* ============================================================
 * Assert helpers
 * ============================================================ */
describe('assert helpers', () => {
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
 * errorCode metadata (silent tag)
 * ============================================================ */
describe('errorCode', () => {
  test('does not affect validation', () => {
    assert.equal(V.string().required().errorCode('REQ').validate('x').valid, true);
  });
});
