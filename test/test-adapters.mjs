/**
 * Valcore — framework adapter tests.
 * Run: node --test test/test-adapters.mjs
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import V from '../src/index.js';

describe('agnostic adapters', () => {
  test('V.validate returns standard result', () => {
    const r = V.validate(V.string().required(), 'hi');
    assert.deepEqual(r, { valid: true, error: null, errors: [], value: 'hi' });
  });
  test('V.validateAsync resolves', async () => {
    const r = await V.validateAsync(V.string().required(), 'hi');
    assert.equal(r.valid, true);
  });
  test('V.bind exposes full interface', () => {
    const b = V.bind(V.string().required().email(), { value: 'test@example.com', label: 'Email' });
    assert.equal(typeof b.validate, 'function');
    assert.equal(typeof b.validateAsync, 'function');
    assert.equal(typeof b.rule, 'function');
    assert.ok(Array.isArray(b.rules));
    assert.equal(b.error, null);
    assert.equal(b.valid, true);
    assert.equal(typeof b.inputProps, 'object');
    assert.equal(typeof b.errorProps, 'object');
  });
  test('V.bind reports errors', () => {
    const b = V.bind(V.string().required().min(5), { value: 'no', label: 'Name' });
    assert.equal(b.valid, false);
    assert.equal(typeof b.error, 'string');
    assert.equal(b.inputProps['aria-invalid'], 'true');
    assert.equal(b.errorProps.role, 'alert');
  });
});

describe('V.forVue', () => {
  const fakeRef = (v) => ({ value: v });
  test('accepts a ref-like object', () => {
    const a = V.forVue(V.string().required().email(), fakeRef('test@example.com'), { label: 'Email' });
    assert.equal(a.value, 'test@example.com');
    assert.equal(a.error, null);
    assert.equal(a.valid, true);
    assert.ok(Array.isArray(a.rules));
  });
  test('detects invalid value', () => {
    const a = V.forVue(V.string().required().email(), fakeRef('not-email'));
    assert.equal(a.valid, false);
    assert.equal(typeof a.error, 'string');
  });
  test('value setter updates the ref', () => {
    const email = fakeRef('a@b.co');
    const a = V.forVue(V.string().required().email(), email);
    a.value = 'bad';
    assert.equal(email.value, 'bad');
    assert.equal(a.valid, false);
  });
  test('throws if not a ref', () => {
    assert.throws(() => V.forVue(V.string(), 'not-a-ref'), /requires a Vue `ref\(\)`/);
  });
  test('check() validates arbitrary values', () => {
    const a = V.forVue(V.string().required().email(), fakeRef('a@b.co'));
    assert.equal(a.check('bad').valid, false);
    assert.equal(a.check('good@example.com').valid, true);
  });
});

describe('V.forReact', () => {
  test('exposes error / errors / valid', () => {
    const a = V.forReact(V.string().required().min(5), 'no');
    assert.equal(a.valid, false);
    assert.equal(typeof a.error, 'string');
  });
  test('onChange validates and calls user callback', () => {
    let received = null;
    const a = V.forReact(V.string().required().email(), '', { onChange: (v) => { received = v; } });
    a.onChange({ target: { value: 'test@example.com' } });
    assert.equal(received, 'test@example.com');
    assert.equal(a.valid, true);
  });
  test('onBlur validates without triggering onChange', () => {
    let received = null;
    const a = V.forReact(V.string().required().email(), '', { onChange: (v) => { received = v; } });
    a.onBlur({ target: { value: 'test@example.com' } });
    assert.equal(received, null);
    assert.equal(a.valid, true);
  });
  test('inputProps has aria attributes', () => {
    const a = V.forReact(V.string().required().email(), 'bad');
    assert.equal(a.inputProps['aria-invalid'], true);
    assert.equal(a.errorProps.role, 'alert');
  });
  test('validateAsync works', async () => {
    const a = V.forReact(V.string().custom(async () => true), 'x');
    const r = await a.validateAsync('x');
    assert.equal(r.valid, true);
  });
});

describe('V.forSvelte', () => {
  test('writable store contract', () => {
    const store = V.forSvelte(V.string().required().email(), { value: 'test@example.com' });
    assert.equal(typeof store.subscribe, 'function');
    assert.equal(typeof store.set, 'function');
    assert.equal(typeof store.update, 'function');

    let snapshot = null;
    const unsub = store.subscribe((s) => { snapshot = s; });
    assert.equal(snapshot.valid, true);

    store.set('bad');
    assert.equal(snapshot.valid, false);
    assert.equal(typeof snapshot.error, 'string');

    unsub();
    store.set('test@example.com');
    assert.equal(snapshot.valid, false); // not updated after unsubscribe
  });
  test('update mutates value via function', () => {
    const store = V.forSvelte(V.string().required().min(5), { value: 'short' });
    store.update((v) => v + 'x');
    assert.equal(store.value, 'shortx');
    assert.equal(store.valid, true);
  });
  test('setAsync awaits async rules', async () => {
    const store = V.forSvelte(V.string().custom(async (v) => v === 'ok'), { value: 'ok' });
    await store.setAsync('ok');
    assert.equal(store.valid, true);
    await store.setAsync('bad');
    assert.equal(store.valid, false);
  });
});

describe('V.forSolid', () => {
  test('accepts a [getter, setter] signal pair', () => {
    let value = 'test@example.com';
    const a = V.forSolid(V.string().required().email(), [() => value, (v) => { value = v; }]);
    assert.equal(a.value, 'test@example.com');
    assert.equal(a.valid, true);
    a.value = 'bad';
    assert.equal(value, 'bad');
    assert.equal(a.valid, false);
  });
  test('inputProps() / errorProps() are functions', () => {
    let value = 'a@b.co';
    const a = V.forSolid(V.string().required().email(), [() => value, (v) => { value = v; }]);
    assert.equal(typeof a.inputProps, 'function');
    assert.equal(typeof a.errorProps, 'function');
  });
});

describe('V.forAngular', () => {
  test('validatorFn returns null when valid', () => {
    const a = V.forAngular(V.string().required().email());
    assert.equal(a.validatorFn()({ value: 'test@example.com' }), null);
  });
  test('validatorFn returns errors when invalid', () => {
    const a = V.forAngular(V.string().required().email());
    const result = a.validatorFn()({ value: 'bad' });
    assert.ok(result && result.valcore);
    assert.equal(typeof result.valcore.error, 'string');
  });
  test('validateAsync returns a promise', async () => {
    const a = V.forAngular(V.string().required().email());
    const result = await a.validateAsync()({ value: 'test@example.com' });
    assert.equal(result, null);
  });
  test('groupValidatorFn validates whole group', () => {
    const a = V.forAngular(V.object({
      email: V.string().required().email(),
      age: V.number().required().min(18),
    }));
    const group = { controls: { email: { value: 'a@b.co' }, age: { value: 25 } } };
    assert.equal(a.groupValidatorFn()(group), null);
  });
  test('groupValidatorFn catches group errors', () => {
    const a = V.forAngular(V.object({
      email: V.string().required().email(),
      age: V.number().required().min(18),
    }));
    const group = { controls: { email: { value: 'bad' }, age: { value: 15 } } };
    const r = a.groupValidatorFn()(group);
    assert.ok(r && r.valcore);
  });
});

describe('V.forAlpine', () => {
  test('xData returns x-data object', () => {
    const a = V.forAlpine(V.string().required().email());
    const data = a.xData('');
    assert.equal(typeof data.validate, 'function');
    assert.equal(typeof data.validateAsync, 'function');
    assert.equal(typeof data.init, 'function');
  });
  test('xData init() validates', () => {
    const a = V.forAlpine(V.string().required().email());
    const data = a.xData('');
    data.init();
    assert.equal(data.valid, false);
    assert.equal(typeof data.error, 'string');
  });
  test('xData accepts valid value', () => {
    const a = V.forAlpine(V.string().required().email());
    const data = a.xData('test@example.com');
    data.init();
    assert.equal(data.valid, true);
    assert.equal(data.error, null);
  });
  test('xModel returns x-model / x-on attributes', () => {
    const model = V.forAlpine(V.string().required()).xModel();
    assert.equal(model['x-model'], 'value');
    assert.equal(model['x-on:blur'], 'validate()');
  });
});

describe('V.forVanilla', () => {
  test('throws without an input element', () => {
    assert.throws(() => V.forVanilla(V.string(), null), /requires an HTML input/);
  });
  test('works with a minimal fake input', () => {
    const listeners = {};
    const el = {
      value: '',
      id: '',
      setAttribute: () => {},
      addEventListener: (ev, fn) => { listeners[ev] = fn; },
      removeEventListener: () => {},
      insertAdjacentElement: () => {},
      ownerDocument: {
        getElementById: () => null,
        createElement: () => ({ id: '', className: '', textContent: '', style: {}, setAttribute: () => {} }),
      },
    };
    const a = V.forVanilla(V.string().required().email(), el);
    assert.equal(typeof a.validate, 'function');
    assert.equal(typeof a.validateAsync, 'function');
    assert.equal(typeof a.destroy, 'function');
    el.value = 'test@example.com';
    a.validate();
    a.destroy();
  });
});

describe('V.detectFramework', () => {
  test('returns vanilla for empty scope', () => { assert.equal(V.detectFramework({}), 'vanilla'); });
  test('detects vue', () => { assert.equal(V.detectFramework({ __VUE__: true }), 'vue'); });
  test('detects react', () => { assert.equal(V.detectFramework({ __REACT_DEVTOOLS_GLOBAL_HOOK__: {} }), 'react'); });
  test('detects svelte', () => { assert.equal(V.detectFramework({ __SVELTE__: {} }), 'svelte'); });
  test('detects solid', () => { assert.equal(V.detectFramework({ __SOLID__: {} }), 'solid'); });
  test('detects angular', () => { assert.equal(V.detectFramework({ ng: {} }), 'angular'); });
  test('detects alpine', () => { assert.equal(V.detectFramework({ Alpine: {} }), 'alpine'); });
});

describe('V.adapter', () => {
  test('explicit framework option wins', () => {
    const a = V.adapter(V.string().required().email(), 'a@b.co', { framework: 'react' });
    assert.equal(typeof a.onChange, 'function');
  });
  test('falls back to bind for unknown', () => {
    const b = V.adapter(V.string().required(), 'ok', { framework: 'unknown' });
    assert.equal(typeof b.validate, 'function');
  });
});

describe('V.adapters', () => {
  test('all helpers exposed', () => {
    for (const k of ['bind','forVue','forReact','forSvelte','forSolid','forAngular','forAlpine','forVanilla','adapter','detectFramework']) {
      assert.equal(typeof V.adapters[k], 'function', `V.adapters.${k}`);
    }
  });
});
