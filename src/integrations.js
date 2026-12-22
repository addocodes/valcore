/**
 * Valcore — Layer 2 integrations.
 * Named helpers for every major UI library and backend framework.
 */

import * as A from './adapters.js';

/* ============================================================
 * Frontend — Vue 3 ecosystem
 * ============================================================ */

export function quasar(schema, valueRef, opts = {}) { return A.forVue(schema, valueRef, { ...opts, ui: 'quasar' }); }
export function vuetify(schema, valueRef, opts = {}) { return A.forVue(schema, valueRef, { ...opts, ui: 'vuetify' }); }
export function primevue(schema, valueRef, opts = {}) { return A.forVue(schema, valueRef, { ...opts, ui: 'primevue' }); }
export function elementPlus(schema, valueRef, opts = {}) { return A.forVue(schema, valueRef, { ...opts, ui: 'element-plus' }); }
export function nuxtUI(schema, valueRef, opts = {}) { return A.forVue(schema, valueRef, { ...opts, ui: 'nuxt-ui' }); }
export function antDesignVue(schema, valueRef, opts = {}) { return A.forVue(schema, valueRef, { ...opts, ui: 'ant-design-vue' }); }
export function rekaUI(schema, valueRef, opts = {}) { return A.forVue(schema, valueRef, { ...opts, ui: 'reka-ui' }); }

/* ============================================================
 * Frontend — React ecosystem
 * ============================================================ */

export function mui(schema, value, opts = {}) { return A.forReact(schema, value, { ...opts, ui: 'mui' }); }
export function shadcn(schema, value, opts = {}) { return A.forReact(schema, value, { ...opts, ui: 'shadcn' }); }
export function mantine(schema, value, opts = {}) { return A.forReact(schema, value, { ...opts, ui: 'mantine' }); }
export function chakra(schema, value, opts = {}) { return A.forReact(schema, value, { ...opts, ui: 'chakra' }); }
export function antd(schema, value, opts = {}) { return A.forReact(schema, value, { ...opts, ui: 'antd' }); }
export function headlessUI(schema, value, opts = {}) { return A.forReact(schema, value, { ...opts, ui: 'headless-ui' }); }
export function radix(schema, value, opts = {}) { return A.forReact(schema, value, { ...opts, ui: 'radix' }); }
export function reactBootstrap(schema, value, opts = {}) { return A.forReact(schema, value, { ...opts, ui: 'react-bootstrap' }); }

/* ============================================================
 * Frontend — Angular
 * ============================================================ */

export function angularMaterial(schema, opts = {}) { return A.forAngular(schema, { ...opts, ui: 'angular-material' }); }
export function primeNG(schema, opts = {}) { return A.forAngular(schema, { ...opts, ui: 'primeng' }); }
export function ngZorro(schema, opts = {}) { return A.forAngular(schema, { ...opts, ui: 'ng-zorro' }); }
export function angularCDK(schema, opts = {}) { return A.forAngular(schema, { ...opts, ui: 'angular-cdk' }); }

/* ============================================================
 * Frontend — Svelte
 * ============================================================ */

export function shadcnSvelte(schema, opts = {}) { return A.forSvelte(schema, { ...opts, ui: 'shadcn-svelte' }); }
export function skeleton(schema, opts = {}) { return A.forSvelte(schema, { ...opts, ui: 'skeleton' }); }
export function flowbiteSvelte(schema, opts = {}) { return A.forSvelte(schema, { ...opts, ui: 'flowbite-svelte' }); }
export function bitsUI(schema, opts = {}) { return A.forSvelte(schema, { ...opts, ui: 'bits-ui' }); }

/* ============================================================
 * Frontend — Solid
 * ============================================================ */

export function parkUI(schema, valueSignal, opts = {}) { return A.forSolid(schema, valueSignal, { ...opts, ui: 'park-ui' }); }
export function kobalte(schema, valueSignal, opts = {}) { return A.forSolid(schema, valueSignal, { ...opts, ui: 'kobalte' }); }
export function corvu(schema, valueSignal, opts = {}) { return A.forSolid(schema, valueSignal, { ...opts, ui: 'corvu' }); }
export function suid(schema, valueSignal, opts = {}) { return A.forSolid(schema, valueSignal, { ...opts, ui: 'suid' }); }

/* ============================================================
 * Frontend — other runtimes
 * ============================================================ */

export function forPreact(schema, value, opts = {}) { return A.forReact(schema, value, { ...opts, ui: 'preact' }); }
export function alpine(schema, opts = {}) { return A.forAlpine(schema, { ...opts, ui: 'alpine' }); }
export function vanilla(schema, inputEl, opts = {}) { return A.forVanilla(schema, inputEl, { ...opts, ui: 'vanilla' }); }

/* ============================================================
 * Backend — Node.js frameworks
 * ============================================================ */

export function express(schema, opts = {}) {
  const source = opts.source || 'body';
  const status = opts.status || 422;
  return async (req, res, next) => {
    const value = source === 'query' ? req.query : source === 'params' ? req.params : req.body;
    const result = await schema.validateAsync(value, { context: { req, res } });
    if (!result.valid) return res.status(status).json({ errors: result.errors, details: result.details });
    req.validated = result.value;
    next();
  };
}

export function fastify(schema, opts = {}) {
  const status = opts.status || 422;
  return async (request, reply) => {
    const result = await schema.validateAsync(request.body, { context: { request, reply } });
    if (!result.valid) { reply.code(status).send({ errors: result.errors, details: result.details }); return reply; }
    request.validated = result.value;
  };
}

export function hono(schema, opts = {}) {
  const status = opts.status || 422;
  return async (c, next) => {
    const body = await c.req.json().catch(() => ({}));
    const result = await schema.validateAsync(body, { context: { c } });
    if (!result.valid) return c.json({ errors: result.errors, details: result.details }, status);
    c.set('validated', result.value);
    await next();
  };
}

export function koa(schema, opts = {}) {
  const status = opts.status || 422;
  return async (ctx, next) => {
    const result = await schema.validateAsync(ctx.request.body, { context: { ctx } });
    if (!result.valid) { ctx.status = status; ctx.body = { errors: result.errors, details: result.details }; return; }
    ctx.validated = result.value;
    await next();
  };
}

export function nest(schema, opts = {}) {
  const status = opts.status || 400;
  return async (value) => {
    const result = await schema.validateAsync(value, { context: { opts } });
    if (!result.valid) {
      const err = new Error('Validation failed');
      err.errors = result.errors;
      err.details = result.details;
      err.status = status;
      throw err;
    }
    return result.value;
  };
}

export function next(schema, handler, opts = {}) {
  const status = opts.status || 422;
  return async (req, ctx) => {
    const body = await req.json().catch(() => ({}));
    const result = await schema.validateAsync(body, { context: { req, ctx } });
    if (!result.valid) {
      return Response.json({ errors: result.errors, details: result.details }, { status });
    }
    return handler(req, result.value, ctx);
  };
}

export function remix(schema, handler, opts = {}) {
  const status = opts.status || 422;
  return async (args) => {
    const formData = await args.request.formData();
    const body = Object.fromEntries(formData);
    const result = await schema.validateAsync(body, { context: { args } });
    if (!result.valid) {
      return Response.json({ errors: result.errors, details: result.details }, { status });
    }
    return handler(result.value, args);
  };
}

export function nuxt(schema, handler, opts = {}) {
  const status = opts.status || 422;
  return async (event) => {
    const body = await readBody(event).catch(() => ({}));
    const result = await schema.validateAsync(body, { context: { event } });
    if (!result.valid) {
      throw createError({ statusCode: status, data: { errors: result.errors, details: result.details } });
    }
    return handler(result.value, event);
  };
}

export function deno(schema, _opts = {}) { return schema; }
export function bun(schema, _opts = {}) { return schema; }
