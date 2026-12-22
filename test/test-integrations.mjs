/**
 * Valcore — Layer 2 integration tests.
 * Run: node --test test/test-integrations.mjs
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import V from '../src/index.js';

const fakeRef = (v) => ({ value: v });

/* ============================================================
 * Vue 3 ecosystem
 * ============================================================ */
describe('Vue 3 UI libraries', () => {
  test('V.quasar exposes error + error-message', () => {
    const f = V.quasar(V.string().required().email(), fakeRef('bad'), { label: 'Email' });
    assert.equal(f.valid, false);
    assert.equal(f.inputProps.error, true);
    assert.equal(typeof f.inputProps['error-message'], 'string');
  });
  test('V.vuetify exposes error + error-messages[]', () => {
    const f = V.vuetify(V.string().required().email(), fakeRef('bad'), { label: 'Email' });
    assert.equal(f.inputProps.error, true);
    assert.ok(Array.isArray(f.inputProps['error-messages']));
  });
  test('V.primevue exposes invalid', () => {
    const f = V.primevue(V.string().required(), fakeRef(''));
    assert.equal(f.inputProps.invalid, true);
  });
  test('V.elementPlus exposes validate-event', () => {
    const f = V.elementPlus(V.string().required(), fakeRef(''));
    assert.equal(f.inputProps['validate-event'], false);
  });
  test('V.nuxtUI exposes color + error', () => {
    const f = V.nuxtUI(V.string().required().email(), fakeRef('bad'));
    assert.equal(f.inputProps.color, 'red');
    assert.equal(typeof f.inputProps.error, 'string');
  });
  test('V.antDesignVue exposes status', () => {
    const f = V.antDesignVue(V.string().required(), fakeRef(''));
    assert.equal(f.inputProps.status, 'error');
  });
  test('V.rekaUI returns base aria props', () => {
    const f = V.rekaUI(V.string().required(), fakeRef(''));
    assert.equal(f.inputProps['aria-invalid'], 'true');
  });
});

/* ============================================================
 * React ecosystem
 * ============================================================ */
describe('React UI libraries', () => {
  test('V.mui exposes error + helperText', () => {
    const f = V.mui(V.string().required().email(), 'bad', { label: 'Email' });
    assert.equal(f.inputProps.error, true);
    assert.equal(f.inputProps.helperText, f.error);
  });
  test('V.shadcn exposes className on invalid', () => {
    const f = V.shadcn(V.string().required(), '');
    assert.equal(f.inputProps.className, 'border-red-500');
  });
  test('V.mantine exposes error string', () => {
    const f = V.mantine(V.string().required(), '');
    assert.equal(typeof f.inputProps.error, 'string');
  });
  test('V.chakra exposes isInvalid', () => {
    const f = V.chakra(V.string().required(), '');
    assert.equal(f.inputProps.isInvalid, true);
  });
  test('V.antd exposes status', () => {
    const f = V.antd(V.string().required(), '');
    assert.equal(f.inputProps.status, 'error');
  });
  test('V.headlessUI / V.radix return base aria props', () => {
    assert.equal(V.headlessUI(V.string().required(), '').inputProps['aria-invalid'], 'true');
    assert.equal(V.radix(V.string().required(), '').inputProps['aria-invalid'], 'true');
  });
  test('V.reactBootstrap exposes isInvalid', () => {
    const f = V.reactBootstrap(V.string().required(), '');
    assert.equal(f.inputProps.isInvalid, true);
  });
});

/* ============================================================
 * Angular
 * ============================================================ */
describe('Angular UI libraries', () => {
  test('V.angularMaterial / V.primeNG / V.ngZorro / V.angularCDK return validators', () => {
    for (const fn of [V.angularMaterial, V.primeNG, V.ngZorro, V.angularCDK]) {
      const a = fn(V.string().required().email());
      assert.equal(a.validatorFn()({ value: 'x@y.co' }), null);
      assert.ok(a.validatorFn()({ value: 'bad' }));
    }
  });
});

/* ============================================================
 * Svelte / Solid
 * ============================================================ */
describe('Svelte UI libraries', () => {
  test('V.shadcnSvelte / V.skeleton / V.flowbiteSvelte / V.bitsUI return stores', () => {
    for (const fn of [V.shadcnSvelte, V.skeleton, V.flowbiteSvelte, V.bitsUI]) {
      const s = fn(V.string().required());
      assert.equal(typeof s.subscribe, 'function');
      assert.equal(typeof s.set, 'function');
    }
  });
  test('V.skeleton exposes invalid prop', () => {
    const s = V.skeleton(V.string().required());
    s.set(''); // trigger validation with an empty value
    assert.equal(s.inputProps.invalid, true);
  });
});

describe('Solid UI libraries', () => {
  test('V.parkUI / V.kobalte / V.corvu / V.suid accept signal pair', () => {
    const signal = [() => '', (v) => {}];
    for (const fn of [V.parkUI, V.kobalte, V.corvu, V.suid]) {
      const a = fn(V.string().required(), signal);
      assert.equal(typeof a.validate, 'function');
    }
  });
});

/* ============================================================
 * Other frontend runtimes
 * ============================================================ */
describe('Other frontend runtimes', () => {
  test('V.forPreact exposes React handlers', () => {
    const f = V.forPreact(V.string().required(), '');
    assert.equal(typeof f.onChange, 'function');
    assert.equal(typeof f.onBlur, 'function');
  });
  test('V.alpine exposes xData', () => {
    const a = V.alpine(V.string().required());
    const data = a.xData('');
    data.init();
    assert.equal(data.valid, false);
  });
  test('V.vanilla attaches to an element', () => {
    const el = {
      value: '',
      id: '',
      setAttribute: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      insertAdjacentElement: () => {},
      ownerDocument: {
        getElementById: () => null,
        createElement: () => ({ id: '', className: '', textContent: '', style: {}, setAttribute: () => {} }),
      },
    };
    const ctrl = V.vanilla(V.string().required().email(), el);
    assert.equal(typeof ctrl.validate, 'function');
    ctrl.destroy();
  });
});

/* ============================================================
 * Backend
 * ============================================================ */
describe('Express', () => {
  test('validates body and sets req.validated', async () => {
    const mw = V.express(V.object({ email: V.string().required().email() }));
    const req = { body: { email: 'x@y.co' } };
    const res = { status: () => ({ json: () => {} }) };
    let called = false;
    await mw(req, res, () => { called = true; });
    assert.equal(called, true);
    assert.deepEqual(req.validated, { email: 'x@y.co' });
  });
  test('returns 422 on invalid', async () => {
    const mw = V.express(V.object({ email: V.string().required().email() }));
    const req = { body: { email: 'bad' } };
    let sent;
    const res = { status(code) { return { json(body) { sent = { code, body }; } }; } };
    await mw(req, res, () => {});
    assert.equal(sent.code, 422);
    assert.ok(Array.isArray(sent.body.errors));
    assert.ok(Array.isArray(sent.body.details));
  });
  test('honors source: query', async () => {
    const mw = V.express(V.object({ page: V.number().integer().min(1) }), { source: 'query' });
    const req = { query: { page: 2 } };
    const res = { status: () => ({ json: () => {} }) };
    let called = false;
    await mw(req, res, () => { called = true; });
    assert.equal(called, true);
  });
});

describe('Fastify', () => {
  test('validates and sets request.validated', async () => {
    const hook = V.fastify(V.object({ email: V.string().required().email() }));
    const request = { body: { email: 'x@y.co' } };
    const reply = { code: () => ({ send: () => {} }) };
    await hook(request, reply);
    assert.deepEqual(request.validated, { email: 'x@y.co' });
  });
  test('sends 422 on invalid', async () => {
    const hook = V.fastify(V.object({ email: V.string().required().email() }));
    const request = { body: { email: 'bad' } };
    let sent;
    const reply = { code(code) { return { send(body) { sent = { code, body }; } }; } };
    await hook(request, reply);
    assert.equal(sent.code, 422);
  });
});

describe('Hono', () => {
  test('validates and stores in context', async () => {
    const mw = V.hono(V.object({ email: V.string().required().email() }));
    const stored = {};
    const c = {
      req: { json: async () => ({ email: 'x@y.co' }) },
      set(k, v) { stored[k] = v; },
      json(body, status) { return { body, status }; },
    };
    let called = false;
    await mw(c, async () => { called = true; });
    assert.equal(called, true);
    assert.deepEqual(stored.validated, { email: 'x@y.co' });
  });
  test('returns JSON 422 on invalid', async () => {
    const mw = V.hono(V.object({ email: V.string().required().email() }));
    const c = {
      req: { json: async () => ({ email: 'bad' }) },
      set() {},
      json(body, status) { return { body, status }; },
    };
    const out = await mw(c, async () => {});
    assert.equal(out.status, 422);
  });
});

describe('Koa', () => {
  test('validates and sets ctx.validated', async () => {
    const mw = V.koa(V.object({ email: V.string().required().email() }));
    const ctx = { request: { body: { email: 'x@y.co' } } };
    let called = false;
    await mw(ctx, async () => { called = true; });
    assert.equal(called, true);
    assert.deepEqual(ctx.validated, { email: 'x@y.co' });
  });
  test('sets ctx.status on invalid', async () => {
    const mw = V.koa(V.object({ email: V.string().required().email() }));
    const ctx = { request: { body: { email: 'bad' } } };
    await mw(ctx, async () => {});
    assert.equal(ctx.status, 422);
  });
});

describe('NestJS', () => {
  test('pipe returns validated value', async () => {
    const pipe = V.nest(V.object({ email: V.string().required().email() }));
    assert.deepEqual(await pipe({ email: 'x@y.co' }), { email: 'x@y.co' });
  });
  test('pipe throws with status + errors on invalid', async () => {
    const pipe = V.nest(V.object({ email: V.string().required().email() }));
    await assert.rejects(
      () => pipe({ email: 'bad' }),
      (err) => err.status === 400 && Array.isArray(err.errors) && Array.isArray(err.details)
    );
  });
});

describe('Next.js', () => {
  test('handler receives validated value', async () => {
    const req = { json: async () => ({ email: 'x@y.co' }) };
    const handler = async (r, validated) => ({ ok: true, validated });
    const wrapped = V.next(V.object({ email: V.string().required().email() }), handler);
    const out = await wrapped(req, {});
    assert.equal(out.ok, true);
    assert.deepEqual(out.validated, { email: 'x@y.co' });
  });
  test('returns Response 422 on invalid', async () => {
    const req = { json: async () => ({ email: 'bad' }) };
    const wrapped = V.next(V.object({ email: V.string().required().email() }), async () => ({ ok: true }));
    const origResponse = globalThis.Response;
    let captured;
    globalThis.Response = {
      json: (body, init) => { captured = { body, init }; return captured; },
    };
    try {
      const out = await wrapped(req, {});
      assert.equal(out.init.status, 422);
    } finally {
      globalThis.Response = origResponse;
    }
  });
});

describe('Remix', () => {
  test('action parses formData and calls handler', async () => {
    const formData = new FormData();
    formData.append('email', 'x@y.co');
    const args = { request: { formData: async () => formData } };
    const handler = async (validated) => ({ ok: true, validated });
    const wrapped = V.remix(V.object({ email: V.string().required().email() }), handler);
    const out = await wrapped(args);
    assert.equal(out.ok, true);
    assert.deepEqual(out.validated, { email: 'x@y.co' });
  });
});

describe('Nuxt', () => {
  test('handler receives validated value', async () => {
    globalThis.readBody = async () => ({ email: 'x@y.co' });
    globalThis.createError = (e) => Object.assign(new Error('Bad Request'), e);
    const handler = async (validated) => ({ ok: true, validated });
    const wrapped = V.nuxt(V.object({ email: V.string().required().email() }), handler);
    const out = await wrapped({});
    assert.equal(out.ok, true);
  });
  test('throws createError on invalid', async () => {
    globalThis.readBody = async () => ({ email: 'bad' });
    globalThis.createError = (e) => Object.assign(new Error('Bad Request'), e);
    const wrapped = V.nuxt(V.object({ email: V.string().required().email() }), async () => ({ ok: true }));
    await assert.rejects(
      () => wrapped({}),
      (err) => err.statusCode === 422 && err.data && Array.isArray(err.data.errors)
    );
  });
});

describe('Deno / Bun', () => {
  test('V.deno returns the schema', () => {
    const s = V.string().required();
    assert.equal(V.deno(s), s);
  });
  test('V.bun returns the schema', () => {
    const s = V.string().required();
    assert.equal(V.bun(s), s);
  });
});

/* ============================================================
 * Every integration attached to V
 * ============================================================ */
describe('All integrations are attached to V', () => {
  const names = [
    'quasar', 'vuetify', 'primevue', 'elementPlus', 'nuxtUI', 'antDesignVue', 'rekaUI',
    'mui', 'shadcn', 'mantine', 'chakra', 'antd', 'headlessUI', 'radix', 'reactBootstrap',
    'angularMaterial', 'primeNG', 'ngZorro', 'angularCDK',
    'shadcnSvelte', 'skeleton', 'flowbiteSvelte', 'bitsUI',
    'parkUI', 'kobalte', 'corvu', 'suid',
    'forPreact', 'alpine', 'vanilla',
    'express', 'fastify', 'hono', 'koa', 'nest', 'next', 'remix', 'nuxt', 'deno', 'bun',
  ];
  for (const name of names) {
    test(`V.${name} is a function`, () => {
      assert.equal(typeof V[name], 'function', `V.${name}`);
    });
  }
});
