/**
 * Valcore — preset tests.
 * Run: node --test test/test-presets.mjs
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import V, { presets } from '../src/index.js';

describe('presets — field presets', () => {
  test('email validates', () => {
    assert.equal(presets.email.validate('test@example.com').valid, true);
    assert.equal(presets.email.validate('bad').valid, false);
  });
  test('password validates', () => {
    assert.equal(presets.password.validate('Str0ngPass!').valid, true);
    assert.equal(presets.password.validate('weak').valid, false);
  });
  test('fullName requires multiple words', () => {
    assert.equal(presets.fullName.validate('John Doe').valid, true);
    assert.equal(presets.fullName.validate('John').valid, false);
  });
  test('age requires 18+', () => {
    assert.equal(presets.age.validate(25).valid, true);
    assert.equal(presets.age.validate(15).valid, false);
  });
  test('role allows user/admin', () => {
    assert.equal(presets.role.validate('user').valid, true);
    assert.equal(presets.role.validate('admin').valid, true);
    assert.equal(presets.role.validate('root').valid, false);
  });
  test('otp is 6 digits', () => {
    assert.equal(presets.otp.validate('123456').valid, true);
    assert.equal(presets.otp.validate('123').valid, false);
  });
});

describe('presets — user shape', () => {
  test('userShape returns the 5 expected fields', () => {
    const shape = presets.userShape();
    assert.deepEqual(Object.keys(shape).sort(), ['age', 'email', 'fullName', 'password', 'role']);
  });
  test('userForm validates a complete object', () => {
    const schema = presets.userForm();
    const result = schema.validate({
      email: 'jane@example.com',
      password: 'Str0ngPass!',
      fullName: 'Jane Doe',
      age: 25,
      role: 'user',
    });
    assert.equal(result.valid, true);
  });
});

describe('presets — form presets', () => {
  test('loginForm accepts correct payload', () => {
    assert.equal(presets.loginForm().validate({ email: 'a@b.co', password: 'x' }).valid, true);
  });
  test('loginForm rejects missing email', () => {
    assert.equal(presets.loginForm().validate({ password: 'x' }).valid, false);
  });
  test('registerForm enforces password match', () => {
    const r = presets.registerForm().validate({
      fullName: 'John Doe', email: 'a@b.co', password: 'Str0ngPass!',
      confirm: 'different', age: 25, role: 'user', terms: true,
    });
    assert.equal(r.valid, false);
    assert.ok(r.errors.some((e) => e.toLowerCase().includes('password')));
  });
  test('checkoutForm requires valid card', () => {
    const r = presets.checkoutForm().validate({
      fullName: 'John Doe', email: 'a@b.co', phone: '+1234567890',
      cardNumber: '4111111111111111', cardExpiry: '12/25', cardCvc: '123',
      addressLine: '123 Main St', city: 'Springfield',
      postalCode: '12345', country: 'US',
    });
    assert.equal(r.valid, true);
  });
  test('overrides work', () => {
    const schema = presets.loginForm({
      password: V.string().required().min(1).label('Password'),
    });
    assert.equal(schema.validate({ email: 'a@b.co', password: 'x' }).valid, true);
  });
});

describe('presets — rule map helpers', () => {
  test('toRulesMap produces per-field rule arrays', () => {
    const map = presets.toRulesMap(presets.userShape());
    for (const key of ['email', 'password', 'fullName', 'age', 'role']) {
      assert.ok(Array.isArray(map[key]));
      assert.equal(typeof map[key][0], 'function');
    }
    assert.equal(map.email[0]('test@example.com'), true);
    assert.equal(typeof map.email[0]('bad'), 'string');
  });
  test('toAsyncRulesMap produces async rule arrays', async () => {
    const map = presets.toAsyncRulesMap(presets.userShape());
    assert.equal(await map.email[0]('test@example.com'), true);
  });
});
