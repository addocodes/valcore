/**
 * Valcore — ESM core test suite.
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
  prettifyError,
  config,
  setLocale,
  getLocale,
  addLocale,
  getLocales,
  locales,
  presets,
} from '../src/index.js';

/* ============================================================
 * Module exports
 * ============================================================ */
describe('module exports (ESM)', () => {
  test('default export is V', () => {
    assert.equal(typeof V, 'object');
    assert.equal(typeof V.string, 'function');
  });
  test('named V equals default', () => {
    assert.equal(namedV, V);
  });
  test('all classes exported', () => {
    for (const C of [
      StringSchema, NumberSchema, BooleanSchema, DateSchema,
      ArraySchema, ObjectSchema, AlternativesSchema, AnySchema, Ref,
    ]) {
      assert.equal(typeof C, 'function');
    }
  });
  test('helpers exported', () => {
    assert.equal(typeof rule, 'function');
    assert.equal(typeof rules, 'function');
    assert.equal(typeof ruleAsync, 'function');
    assert.equal(typeof rulesAsync, 'function');
    assert.equal(typeof ref, 'function');
    assert.equal(typeof prettifyError, 'function');
  });
  test('locale helpers exported', () => {
    assert.equal(typeof config, 'function');
    assert.equal(typeof setLocale, 'function');
    assert.equal(typeof getLocale, 'function');
    assert.equal(typeof addLocale, 'function');
    assert.equal(typeof getLocales, 'function');
    assert.equal(typeof locales, 'object');
  });
});

/* ============================================================
 * Result shape
 * ============================================================ */
describe('result shape', () => {
  test('valid result has full shape', () => {
    const r = V.string().validate('hi');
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
    assert.equal(r.errors[0], r.error);
    assert.equal(r.details[0].message, r.error);
    assert.equal(r.value, 'hi');
  });
});

/* ============================================================
 * V.string()
 * ============================================================ */
describe('V.string()', () => {
  test('required — empty / null / undefined fail', () => {
    assert.equal(V.string().required().validate('').valid, false);
    assert.equal(V.string().required().validate(null).valid, false);
    assert.equal(V.string().required().validate(undefined).valid, false);
  });
  test('required — custom message', () => {
    assert.equal(V.string().required('Name is required').validate('').error, 'Name is required');
  });
  test('optional accepts empty', () => {
    assert.equal(V.string().validate('').valid, true);
    assert.equal(V.string().validate(undefined).valid, true);
  });
  test('min / max', () => {
    assert.equal(V.string().min(3).validate('ab').valid, false);
    assert.equal(V.string().min(3).validate('abc').valid, true);
    assert.equal(V.string().max(2).validate('abc').valid, false);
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
  });
  test('url', () => {
    assert.equal(V.string().url().validate('https://example.com').valid, true);
    assert.equal(V.string().url().validate('not a url').valid, false);
  });
  test('uuid', () => {
    assert.equal(V.string().uuid().validate('550e8400-e29b-41d4-a716-446655440000').valid, true);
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
    assert.equal(V.string().dataUri().validate('data:image/png;base64,iVBORw0KGgo=').valid, true);
    assert.equal(V.string().dataUri().validate('not-data-uri').valid, false);
  });
  test('ip — ipv4', () => {
    assert.equal(V.string().ip({ version: ['ipv4'] }).validate('192.168.0.1').valid, true);
    assert.equal(V.string().ip({ version: ['ipv4'] }).validate('999.0.0.1').valid, false);
  });
  test('ip — cidr required', () => {
    assert.equal(V.string().ip({ version: ['ipv4'], cidr: 'required' }).validate('192.168.0.0/24').valid, true);
    assert.equal(V.string().ip({ version: ['ipv4'], cidr: 'required' }).validate('192.168.0.1').valid, false);
  });
  test('uri — scheme allow-list', () => {
    assert.equal(V.string().uri({ scheme: ['https'] }).validate('https://x.co').valid, true);
    assert.equal(V.string().uri({ scheme: ['https'] }).validate('ftp://x.co').valid, false);
  });
  test('uri — relative allowed', () => {
    assert.equal(V.string().uri({ allowRelative: true }).validate('/path/to/x').valid, true);
    assert.equal(V.string().uri().validate('/path/to/x').valid, false);
  });
  test('domain', () => {
    assert.equal(V.string().domain().validate('example.com').valid, true);
    assert.equal(V.string().domain({ minDomainSegments: 3 }).validate('a.co').valid, false);
  });
  test('valid / invalid / in / notIn', () => {
    assert.equal(V.string().valid('a', 'b').validate('a').valid, true);
    assert.equal(V.string().valid('a', 'b').validate('c').valid, false);
    assert.equal(V.string().invalid('root', 'admin').validate('user').valid, true);
    assert.equal(V.string().invalid('root', 'admin').validate('root').valid, false);
    assert.equal(V.string().in(['a', 'b']).validate('a').valid, true);
    assert.equal(V.string().notIn(['a']).validate('b').valid, true);
  });
  test('password preset', () => {
    const s = V.string().password(8);
    assert.equal(s.validate('Aa1!aaaa').valid, true);
    assert.equal(s.validate('aaaa').valid, false);
    assert.equal(s.validate('AAAAAAAA1!').valid, false);
    assert.equal(s.validate('Aaaaaaaa!').valid, false);
  });
  test('transforms', () => {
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
 * V.string().words()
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
    assert.equal(s.validate('a,b').valid, false);
  });
});

/* ============================================================
 * V.number()
 * ============================================================ */
describe('V.number()', () => {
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
  test('greater / less', () => {
    assert.equal(V.number().greater(0).validate(0).valid, false);
    assert.equal(V.number().greater(0).validate(1).valid, true);
    assert.equal(V.number().less(10).validate(10).valid, false);
  });
  test('integer / positive / negative', () => {
    assert.equal(V.number().integer().validate(5).valid, true);
    assert.equal(V.number().integer().validate(5.5).valid, false);
    assert.equal(V.number().positive().validate(1).valid, true);
    assert.equal(V.number().positive().validate(0).valid, false);
    assert.equal(V.number().negative().validate(-1).valid, true);
  });
  test('multiple / precision / port', () => {
    assert.equal(V.number().multiple(5).validate(10).valid, true);
    assert.equal(V.number().multiple(5).validate(7).valid, false);
    assert.equal(V.number().precision(2).validate(1.23).valid, true);
    assert.equal(V.number().precision(2).validate(1.234).valid, false);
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
 * V.boolean()
 * ============================================================ */
describe('V.boolean()', () => {
  test('accepts boolean / string / number by default', () => {
    assert.equal(V.boolean().validate(true).valid, true);
    assert.equal(V.boolean().validate(false).valid, true);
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
 * V.date()
 * ============================================================ */
describe('V.date()', () => {
  test('valid date', () => {
    assert.equal(V.date().validate(new Date()).valid, true);
    assert.equal(V.date().validate('2025-01-01').valid, true);
    assert.equal(V.date().validate('not-a-date').valid, false);
  });
  test('min / max / greater / less', () => {
    assert.equal(V.date().min('2025-01-01').validate('2024-12-31').valid, false);
    assert.equal(V.date().max('2025-12-31').validate('2026-01-01').valid, false);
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
  test('iso / timestamp / format', () => {
    assert.equal(V.date().iso().validate('2025-01-01T12:00:00Z').valid, true);
    assert.equal(V.date().iso().validate('2025-01-01').valid, false);
    assert.equal(V.date().timestamp().validate(Date.now()).valid, true);
    assert.equal(V.date().format('YYYY-MM-DD').validate('2025-03-15').valid, true);
    assert.equal(V.date().format('YYYY-MM-DD').validate('15/03/2025').valid, false);
  });
});

/* ============================================================
 * V.array()
 * ============================================================ */
describe('V.array()', () => {
  test('type check', () => {
    assert.equal(V.array().validate([]).valid, true);
    assert.equal(V.array().validate('not array').valid, false);
  });
  test('items / orderedItems', () => {
    assert.equal(V.array().items(V.string().min(2)).validate(['ab', 'cd']).valid, true);
    assert.equal(V.array().items(V.string().min(2)).validate(['ab', 'c']).valid, false);
    assert.equal(V.array().orderedItems([V.string(), V.number()]).validate(['a', 1]).valid, true);
    assert.equal(V.array().orderedItems([V.string(), V.number()]).validate([1, 'a']).valid, false);
  });
  test('min / max / length / unique', () => {
    assert.equal(V.array().min(2).validate([1]).valid, false);
    assert.equal(V.array().max(2).validate([1, 2, 3]).valid, false);
    assert.equal(V.array().length(2).validate([1, 2]).valid, true);
    assert.equal(V.array().unique().validate([1, 2, 3]).valid, true);
    assert.equal(V.array().unique().validate([1, 1]).valid, false);
  });
});

/* ============================================================
 * V.object()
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
    const multi = schema.abortEarly(false).validate({ name: '', age: 15 });
    assert.equal(multi.errors.length, 2);
  });
  test('nested objects', () => {
    const nested = V.object({
      user: V.object({
        email: V.string().required().email(),
      }),
    });
    const r = nested.validate({ user: { email: 'bad' } });
    assert.equal(r.valid, false);
    assert.ok(r.details.some((d) => d.path && d.path.includes('email')));
  });
  test('unknown / strict / stripUnknown', () => {
    assert.equal(schema.validate({ name: 'x', age: 25, extra: 1 }).valid, true);
    assert.equal(V.object({ name: V.string() }).strict().validate({ name: 'x', extra: 1 }).valid, false);
    const r = V.object({ name: V.string() }).stripUnknown().validate({ name: 'x', extra: 1 });
    assert.equal('extra' in r.value, false);
  });
  test('dependency / rename', () => {
    const s = V.object({ password: V.string(), confirm: V.string() }).dependency('password', 'confirm');
    assert.equal(s.validate({ password: 'a', confirm: 'a' }).valid, true);
    assert.equal(s.validate({ password: 'a' }).valid, false);

    const r = V.object({ email: V.string().required() }).rename('emailAddress', 'email');
    assert.equal(r.validate({ emailAddress: 'a@b.co' }).valid, true);
  });
  test('transforms run before type check', () => {
    const s = V.object({ name: V.string().trim() });
    assert.equal(s.validate({ name: '  hi  ' }).value.name, 'hi');
  });
});

/* ============================================================
 * Refs & conditionals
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
    assert.equal(s.validate({ startDate: '2025-01-01', endDate: '2025-02-01' }).valid, true);
    assert.equal(s.validate({ startDate: '2025-02-01', endDate: '2025-01-01' }).valid, false);
  });
  test('when — company requires taxId', () => {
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
  test('whenContext — role-based', () => {
    const s = V.object({
      amount: V.number().required().whenContext(
        (ctx) => ctx?.isAdmin === true,
        {
          then: (x) => x.min(1),
          otherwise: (x) => x.max(1000),
        }
      ),
    });
    assert.equal(s.validate({ amount: 500 }, { context: { isAdmin: false } }).valid, true);
    assert.equal(s.validate({ amount: 5000 }, { context: { isAdmin: false } }).valid, false);
    assert.equal(s.validate({ amount: 5000 }, { context: { isAdmin: true } }).valid, true);
  });
});

/* ============================================================
 * Alternatives & Any
 * ============================================================ */
describe('alternatives & any', () => {
  test('alternatives — string or number', () => {
    const s = V.alternatives().try(V.string().uuid(), V.number().integer().positive());
    assert.equal(s.validate('550e8400-e29b-41d4-a716-446655440000').valid, true);
    assert.equal(s.validate(42).valid, true);
    assert.equal(s.validate('nope').valid, false);
  });
  test('any — valid / invalid', () => {
    assert.equal(V.any().valid('a', 1, true).validate(1).valid, true);
    assert.equal(V.any().invalid(null, undefined).validate('x').valid, true);
    assert.equal(V.any().valid('a').validate('b').valid, false);
  });
});

/* ============================================================
 * Defaults / failover
 * ============================================================ */
describe('defaults and failover', () => {
  test('default value / function', () => {
    assert.equal(V.string().default('x').validate(undefined).value, 'x');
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
 * Async
 * ============================================================ */
describe('async validation', () => {
  test('custom async success / failure', async () => {
    assert.equal((await V.string().custom(async () => true).validateAsync('x')).valid, true);
    assert.equal((await V.string().custom(async () => 'nope').validateAsync('x')).error, 'nope');
  });
  test('external runs only after other rules pass', async () => {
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
  test('sync validate throws on async rule', () => {
    const s = V.string().custom(async () => true);
    assert.throws(() => s.validate('x'), /Async/);
  });
});

/* ============================================================
 * Rule helpers
 * ============================================================ */
describe('rule helpers', () => {
  test('rule returns true | string', () => {
    const s = V.string().required().email();
    assert.equal(rule(s)('test@example.com'), true);
    assert.equal(typeof rule(s)('bad'), 'string');
  });
  test('rules returns array', () => {
    const s = V.string().required();
    const rs = rules(s);
    assert.ok(Array.isArray(rs));
    assert.equal(rs[0]('x'), true);
  });
  test('ruleAsync resolves', async () => {
    const s = V.string().custom(async () => true);
    assert.equal(await ruleAsync(s)('x'), true);
  });
  test('rulesAsync returns array', async () => {
    const s = V.string().required();
    const rs = rulesAsync(s);
    assert.equal(await rs[0]('x'), true);
  });
  test('toQuasarRules alias', () => {
    assert.ok(Array.isArray(V.toQuasarRules(V.string().required())));
  });
});

/* ============================================================
 * assert helpers
 * ============================================================ */
describe('assert helpers', () => {
  test('assert returns value', () => {
    assert.equal(V.assert(V.string().required(), 'ok'), 'ok');
  });
  test('assert throws on invalid', () => {
    assert.throws(() => V.assert(V.string().required(), ''), /required/);
  });
  test('assertAsync returns value', async () => {
    assert.equal(await V.assertAsync(V.string().required(), 'ok'), 'ok');
  });
  test('assertAsync throws', async () => {
    await assert.rejects(() => V.assertAsync(V.string().required(), ''), /required/);
  });
});

/* ============================================================
 * prettifyError
 * ============================================================ */
describe('prettifyError', () => {
  test('returns empty string on valid', () => {
    assert.equal(prettifyError(V.string().validate('ok')), '');
  });
  test('returns multi-line string on invalid', () => {
    const r = V.object({
      email: V.string().required().email(),
      age: V.number().required().min(18),
    }).abortEarly(false).validate({ email: 'bad', age: 15 });
    const pretty = prettifyError(r);
    assert.equal(typeof pretty, 'string');
    assert.ok(pretty.split('\n').length >= 2);
    assert.ok(pretty.includes('•'));
  });
});

/* ============================================================
 * Type inference compile-time placeholders (verified in test-types.ts)
 * ============================================================ */
describe('i18n sanity', () => {
  test('setLocale / getLocale', () => {
    setLocale('en');
    assert.equal(getLocale(), 'en');
    setLocale('es');
    assert.equal(getLocale(), 'es');
    assert.ok(V.string().required().label('Correo').validate('').error.includes('Correo'));
    setLocale('en');
  });
  test('locales registry has 14 built-in', () => {
    const names = Object.keys(locales);
    for (const code of ['en', 'es', 'fr', 'de', 'pt', 'it', 'nl', 'pl', 'tr', 'ar', 'hi', 'ja', 'ko', 'zh']) {
      assert.ok(names.includes(code), `expected locale ${code}`);
    }
  });
});
