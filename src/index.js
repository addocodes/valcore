/**
 * Valcore — Chainable validation for every JavaScript framework and runtime.
 * ESM build. Zero dependencies.
 */

import * as _adapters from './adapters.js';
import * as _integrations from './integrations.js';
import { createPresets } from './presets.js';
import { locales as _builtInLocales } from './locales.js';

/* ============================================================
 * Global configuration
 * ============================================================ */

const _locales = { ..._builtInLocales };
let _currentLocale = 'en';
let _currentMessages = _locales.en;

/* ============================================================
 * Helpers
 * ============================================================ */

const isNil = (v) => v === null || v === undefined;
const isEmptyString = (v) => typeof v === 'string' && v.trim() === '';
const isEmptyArray = (v) => Array.isArray(v) && v.length === 0;
const isEmptyObject = (v) =>
  typeof v === 'object' && v !== null && !Array.isArray(v) && Object.keys(v).length === 0;
const typeOf = (v) => {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  if (v instanceof Date) return 'date';
  return typeof v;
};
const isPromise = (v) => v && typeof v.then === 'function';

const fmt = (template, vars) =>
  String(template).replace(/\{(\w+)\}/g, (_, k) =>
    vars && Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : `{${k}}`
  );

const msg = (key, vars, label) => {
  const tpl = _currentMessages[key] || _locales.en[key] || key;
  return fmt(tpl, { field: label || 'Field', ...(vars || {}) });
};

/* ============================================================
 * Ref
 * ============================================================ */

export class Ref {
  constructor(path, options = {}) { this.path = path; this.options = options; }
  resolve(ctx) {
    const base = this.options.context ? ctx.context : ctx.parent;
    if (!base) return undefined;
    let cur = base;
    for (const part of String(this.path).split('.')) {
      if (cur == null) return undefined;
      cur = cur[part];
    }
    return this.options.map ? this.options.map(cur) : cur;
  }
}
export const ref = (path, options) => new Ref(path, options);

/* ============================================================
 * Luhn
 * ============================================================ */
function luhnCheck(num) {
  const s = String(num).replace(/\D/g, '');
  if (s.length < 12) return false;
  let sum = 0, alt = false;
  for (let i = s.length - 1; i >= 0; i--) {
    let n = parseInt(s[i], 10);
    if (alt) { n *= 2; if (n > 9) n -= 9; }
    sum += n; alt = !alt;
  }
  return sum % 10 === 0;
}

/* ============================================================
 * AOT codegen
 * ============================================================ */

function generateValidator(schema) {
  const body = [];
  const errorsVar = 'errors';
  const detailsVar = 'details';
  body.push(`const ${errorsVar} = [];`);
  body.push(`const ${detailsVar} = [];`);

  for (const rule of schema._rules) {
    const r = rule.name;
    if (r === 'email') {
      body.push(`if (typeof value === 'string' && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(value)) {`);
      body.push(`  ${errorsVar}.push('Invalid email');`);
      body.push(`  ${detailsVar}.push({ code: 'email', message: 'Invalid email' });`);
      body.push(`}`);
    } else if (r === 'url') {
      body.push(`if (typeof value === 'string' && !/^https?:\\/\\//i.test(value)) {`);
      body.push(`  ${errorsVar}.push('Invalid URL');`);
      body.push(`  ${detailsVar}.push({ code: 'url', message: 'Invalid URL' });`);
      body.push(`}`);
    } else {
      const fnCode = `schema._rules.find(r => r.name === ${JSON.stringify(rule.name)}).fn(value, {})`;
      body.push(`if (${errorsVar}.length === 0) { const r = ${fnCode}; if (r !== true && r !== undefined) ${errorsVar}.push(typeof r === 'string' ? r : 'Invalid'); }`);
    }
  }

  body.push(`return { valid: ${errorsVar}.length === 0, error: ${errorsVar}[0] || null, errors: ${errorsVar}, details: ${detailsVar}, value };`);

  const src = `'use strict';\nreturn function (value) {\n${body.join('\n')}\n};`;
  try {
    return new Function('schema', src)(schema);
  } catch {
    return (value) => schema.validate(value);
  }
}

/* ============================================================
 * JSON Schema conversion
 * ============================================================ */

function toJsonType(schema) {
  if (schema instanceof StringSchema) return 'string';
  if (schema instanceof NumberSchema) return 'number';
  if (schema instanceof BooleanSchema) return 'boolean';
  if (schema instanceof DateSchema) return 'string';
  if (schema instanceof ArraySchema) return 'array';
  if (schema instanceof ObjectSchema) return 'object';
  return undefined;
}

function toJsonSchema(schema) {
  const out = {};
  const t = toJsonType(schema);
  if (t) out.type = t;

  for (const rule of schema._rules) {
    const n = rule.meta && 'n' in rule.meta ? rule.meta.n : undefined;

    switch (rule.name) {
      case 'min':
        if (t === 'string') out.minLength = n;
        else if (t === 'number') out.minimum = n;
        else if (t === 'array') out.minItems = n;
        break;
      case 'max':
        if (t === 'string') out.maxLength = n;
        else if (t === 'number') out.maximum = n;
        else if (t === 'array') out.maxItems = n;
        break;
      case 'length':
        if (t === 'string') { out.minLength = n; out.maxLength = n; }
        else if (t === 'array') { out.minItems = n; out.maxItems = n; }
        break;
      case 'pattern': {
        const m = rule.fn.toString().match(/\/(.+)\//);
        if (m) out.pattern = m[1];
        break;
      }
      case 'email': out.format = 'email'; break;
      case 'url': out.format = 'uri'; break;
      case 'uuid': out.format = 'uuid'; break;
      case 'integer': out.type = 'integer'; break;
      case 'positive': out.exclusiveMinimum = 0; break;
      case 'negative': out.exclusiveMaximum = 0; break;
    }
  }

  if (schema instanceof ArraySchema && schema._itemsSchema) {
    out.items = toJsonSchema(schema._itemsSchema);
  }
  if (schema instanceof ObjectSchema) {
    out.properties = {};
    for (const [k, v] of Object.entries(schema._shape)) {
      out.properties[k] = toJsonSchema(v);
    }
    out.required = Object.entries(schema._shape)
      .filter(([_, v]) => v._required)
      .map(([k]) => k);
  }

  return out;
}

/* ============================================================
 * Base Schema
 * ============================================================ */

export class Schema {
  constructor(type) {
    this._type = type;
    this._rules = [];
    this._required = false;
    this._requiredMessage = null;
    this._default = undefined;
    this._hasDefault = false;
    this._label = null;
    this._allowNull = false;
    this._allowEmptyString = false;
    this._customValidators = [];
    this._transforms = [];
    this._whenRules = [];
    this._contextRules = [];
    this._abortEarly = true;
    this._failoverValue = undefined;
    this._hasFailover = false;
    this._externalRules = [];
    this._errorCode = null;
    this._compiled = null;
    this._compiledFn = null;
  }

  required(message) { this._required = true; if (message) this._requiredMessage = message; return this; }
  optional()       { this._required = false; return this; }
  default(v)       { this._hasDefault = true; this._default = v; return this; }
  failover(v)      { this._hasFailover = true; this._failoverValue = v; return this; }
  label(n)         { this._label = n; return this; }
  allowNull()      { this._allowNull = true; return this; }
  allowEmptyString() { this._allowEmptyString = true; return this; }
  abortEarly(b = true) { this._abortEarly = b; return this; }
  errorCode(code)  { this._errorCode = code; return this; }

  custom(fn, message) { this._customValidators.push({ fn, message }); return this; }
  external(fn)        { this._externalRules.push({ fn }); return this; }
  transform(fn)       { this._transforms.push(fn); return this; }
  when(refVal, options) { this._whenRules.push({ ref: refVal, options }); return this; }
  whenContext(fn, options) { this._contextRules.push({ fn, options }); return this; }

  compile() {
    if (this._compiled) return this._compiled;
    const base = this._cloneShallow();
    base._compiledFn = generateValidator(this);
    base._compiled = base;
    this._compiled = base;
    return base;
  }

  toJSONSchema() { return toJsonSchema(this); }

  _addRule(name, fn, message, meta) {
    this._rules.push({ name, fn, message: message || null, meta: meta || null });
    return this;
  }
  _applyTransforms(value) { return this._transforms.reduce((v, fn) => fn(v), value); }
  _resolveDefaults(value, ctx = {}) {
    if (isNil(value) && this._hasDefault) {
      return typeof this._default === 'function' ? this._default(ctx.parent, ctx) : this._default;
    }
    return value;
  }

  _buildResult(value, errors, details) {
    if (errors.length && this._hasFailover) {
      const fv = typeof this._failoverValue === 'function' ? this._failoverValue() : this._failoverValue;
      return { valid: true, error: null, errors: [], details: [], value: fv, failedOver: true };
    }
    return {
      valid: errors.length === 0,
      error: errors[0] || null,
      errors,
      details: details || errors.map((message) => ({ message })),
      value,
    };
  }

  _cloneShallow() {
    const c = Object.create(Object.getPrototypeOf(this));
    Object.assign(c, this);
    c._rules = [...this._rules];
    c._customValidators = [...this._customValidators];
    c._externalRules = [...this._externalRules];
    c._transforms = [...this._transforms];
    c._whenRules = [...this._whenRules];
    c._contextRules = [...this._contextRules];
    return c;
  }

  _runBase(value, ctx) {
    value = this._resolveDefaults(value, ctx);
    value = this._applyTransforms(value);

    if (this._required) {
      const empty = isNil(value) ||
        (isEmptyString(value) && !this._allowEmptyString) ||
        isEmptyArray(value) || isEmptyObject(value);
      if (empty) {
        const message = this._requiredMessage
          || (this._label ? msg('requiredNamed', {}, this._label) : msg('required'));
        return { value, errors: [message], details: [{ message }] };
      }
    }
    if (isNil(value)) {
      if (value === null && !this._allowNull) {
        const message = msg('cannotBeNull', {}, this._label);
        return { value, errors: [message], details: [{ message }] };
      }
      return { value, errors: [] };
    }
    if (isEmptyString(value) && !this._required) return { value, errors: [] };
    const typeErr = this._checkType(value, ctx);
    if (typeErr) return { value, errors: [typeErr], details: [{ message: typeErr }] };
    return { value, errors: [] };
  }

  validate(value, ctx = {}) {
    if (this._compiledFn) {
      const r = this._compiledFn(value);
      if (!r.valid) return r;
    }
    const base = this._runBase(value, ctx);
    if (base.errors.length) return this._buildResult(base.value, base.errors, base.details);

    const errors = [];
    const details = [];

    for (const rule of this._rules) {
      const res = rule.fn(base.value, ctx);
      if (isPromise(res)) throw new Error('Async rule detected. Use validateAsync().');
      if (res !== true && res !== undefined) {
        const m = typeof res === 'string'
          ? res
          : (rule.message || `${this._label || 'Field'} is invalid`);
        errors.push(m);
        details.push({ path: ctx.path, code: rule.name, message: m });
        if (this._abortEarly) break;
      }
    }

    if (!errors.length || !this._abortEarly) {
      for (const wr of this._whenRules) {
        const sibling = ctx.parent
          ? (wr.ref instanceof Ref ? wr.ref.resolve(ctx) : ctx.parent[wr.ref]) : undefined;
        const opts = wr.options || {};
        let match = true;
        if ('is' in opts) match = sibling === opts.is;
        else if ('not' in opts) match = sibling !== opts.not;
        else if (typeof opts.is === 'function') match = opts.is(sibling);

        let chosen;
        if (match && opts.then) chosen = opts.then(this._cloneShallow());
        else if (!match && opts.otherwise) chosen = opts.otherwise(this._cloneShallow());
        if (chosen) {
          chosen._whenRules = [];
          const subRes = chosen.validate(base.value, ctx);
          if (subRes.error) {
            errors.push(subRes.error);
            details.push({ path: ctx.path, code: 'when', message: subRes.error });
          }
        }
        if (errors.length && this._abortEarly) break;
      }
    }

    if (!errors.length || !this._abortEarly) {
      for (const cr of this._contextRules) {
        let match;
        try { match = cr.fn(ctx.context, ctx); }
        catch { match = false; }
        const opts = cr.options || {};
        let chosen;
        if (match && opts.then) chosen = opts.then(this._cloneShallow());
        else if (!match && opts.otherwise) chosen = opts.otherwise(this._cloneShallow());
        if (chosen) {
          chosen._whenRules = [];
          chosen._contextRules = [];
          const subRes = chosen.validate(base.value, ctx);
          if (subRes.error) {
            errors.push(subRes.error);
            details.push({ path: ctx.path, code: 'whenContext', message: subRes.error });
          }
        }
        if (errors.length && this._abortEarly) break;
      }
    }

    if (!errors.length || !this._abortEarly) {
      for (const cv of this._customValidators) {
        const res = cv.fn(base.value, ctx);
        if (isPromise(res)) throw new Error('Async custom validator detected. Use validateAsync().');
        if (typeof res === 'string' && res) {
          errors.push(res);
          details.push({ path: ctx.path, code: 'custom', message: res });
        } else if (res === false) {
          const m = cv.message || `${this._label || 'Field'} is invalid`;
          errors.push(m);
          details.push({ path: ctx.path, code: 'custom', message: m });
        }
        if (errors.length && this._abortEarly) break;
      }
    }

    return this._buildResult(base.value, errors, details);
  }

  async validateAsync(value, ctx = {}) {
    const base = this._runBase(value, ctx);
    if (base.errors.length) return this._buildResult(base.value, base.errors, base.details);

    const errors = [];
    const details = [];

    for (const rule of this._rules) {
      const res = await rule.fn(base.value, ctx);
      if (res !== true && res !== undefined) {
        const m = typeof res === 'string'
          ? res
          : (rule.message || `${this._label || 'Field'} is invalid`);
        errors.push(m);
        details.push({ path: ctx.path, code: rule.name, message: m });
        if (this._abortEarly) break;
      }
    }

    if (!errors.length || !this._abortEarly) {
      for (const wr of this._whenRules) {
        const sibling = ctx.parent
          ? (wr.ref instanceof Ref ? wr.ref.resolve(ctx) : ctx.parent[wr.ref]) : undefined;
        const opts = wr.options || {};
        let match = true;
        if ('is' in opts) match = sibling === opts.is;
        else if ('not' in opts) match = sibling !== opts.not;
        else if (typeof opts.is === 'function') match = opts.is(sibling);

        let chosen;
        if (match && opts.then) chosen = opts.then(this._cloneShallow());
        else if (!match && opts.otherwise) chosen = opts.otherwise(this._cloneShallow());
        if (chosen) {
          chosen._whenRules = [];
          const subRes = await chosen.validateAsync(base.value, ctx);
          if (subRes.error) {
            errors.push(subRes.error);
            details.push({ path: ctx.path, code: 'when', message: subRes.error });
          }
        }
        if (errors.length && this._abortEarly) break;
      }
    }

    if (!errors.length || !this._abortEarly) {
      for (const cr of this._contextRules) {
        let match;
        try { match = cr.fn(ctx.context, ctx); }
        catch { match = false; }
        const opts = cr.options || {};
        let chosen;
        if (match && opts.then) chosen = opts.then(this._cloneShallow());
        else if (!match && opts.otherwise) chosen = opts.otherwise(this._cloneShallow());
        if (chosen) {
          chosen._whenRules = [];
          chosen._contextRules = [];
          const subRes = await chosen.validateAsync(base.value, ctx);
          if (subRes.error) {
            errors.push(subRes.error);
            details.push({ path: ctx.path, code: 'whenContext', message: subRes.error });
          }
        }
        if (errors.length && this._abortEarly) break;
      }
    }

    if (!errors.length || !this._abortEarly) {
      for (const cv of this._customValidators) {
        const res = await cv.fn(base.value, ctx);
        if (typeof res === 'string' && res) {
          errors.push(res);
          details.push({ path: ctx.path, code: 'custom', message: res });
        } else if (res === false) {
          const m = cv.message || `${this._label || 'Field'} is invalid`;
          errors.push(m);
          details.push({ path: ctx.path, code: 'custom', message: m });
        }
        if (errors.length && this._abortEarly) break;
      }
    }

    if (!errors.length) {
      for (const ex of this._externalRules) {
        try {
          const res = await ex.fn(base.value, ctx);
          if (typeof res === 'string' && res) {
            errors.push(res);
            details.push({ path: ctx.path, code: 'external', message: res });
          } else if (res === false) {
            const m = msg('failedExternal', {}, this._label);
            errors.push(m);
            details.push({ path: ctx.path, code: 'external', message: m });
          }
        } catch (e) {
          const m = e.message || msg('failedExternal', {}, this._label);
          errors.push(m);
          details.push({ path: ctx.path, code: 'external', message: m });
        }
      }
    }

    return this._buildResult(base.value, errors, details);
  }

  _checkType(_value, _ctx) { return null; }
  isValid(v, ctx) { return this.validate(v, ctx).valid; }
  async isValidAsync(v, ctx) { return (await this.validateAsync(v, ctx)).valid; }

  get '~standard'() {
    const self = this;
    return {
      version: 1,
      vendor: 'valcore',
      validate: (value) => {
        const r = self.validate(value);
        if (r.valid) return { value: r.value };
        return {
          issues: r.details.map((d) => ({
            message: d.message,
            path: d.path ? String(d.path).split('.') : [],
          })),
        };
      },
      get jsonSchema() { return toJsonSchema(self); },
    };
  }
}

/* ============================================================
 * String
 * ============================================================ */

export class StringSchema extends Schema {
  constructor() {
    super('string');
    this._words = null;
    this._perWordMin = null;
    this._perWordMax = null;
    this._perWordMessage = null;
    this._wordPattern = null;
    this._wordPatternMessage = null;
    this._splitBy = /\s+/;
  }
  _checkType(value) { return typeof value === 'string' ? null : msg('mustBeString', {}, this._label); }
  words(config = true, message) {
    if (config === true) this._words = { min: 1 };
    else if (typeof config === 'number') this._words = { min: config, max: config };
    else this._words = { min: 1, ...config };
    if (message) this._words.message = message;
    return this;
  }
  word(config) { return this.words(config); }
  splitBy(regex) { this._splitBy = regex; return this; }
  wordPattern(re, message) { this._wordPattern = re; this._wordPatternMessage = message; return this; }
  _getWords(v) { return String(v).trim().split(this._splitBy).filter(Boolean); }
  _wordCheck(value) {
    if (!this._words) return true;
    const words = this._getWords(value);
    const { min = 1, max = Infinity, message } = this._words;
    if (words.length < min) return message || msg('mustHaveWordsAtLeast', { min }, this._label);
    if (words.length > max) return message || msg('mustHaveWordsAtMost', { max }, this._label);
    if (this._perWordMin != null) for (const w of words) if (w.length < this._perWordMin) return this._perWordMessage || msg('eachWordAtLeast', { min: this._perWordMin });
    if (this._perWordMax != null) for (const w of words) if (w.length > this._perWordMax) return this._perWordMessage || msg('eachWordAtMost', { max: this._perWordMax });
    if (this._wordPattern) for (const w of words) if (!this._wordPattern.test(w)) return this._wordPatternMessage || msg('invalidWord', { word: w });
    return true;
  }
  trim()      { this._transforms.push(v => typeof v === 'string' ? v.trim() : v); return this; }
  lowercase() { this._transforms.push(v => typeof v === 'string' ? v.toLowerCase() : v); return this; }
  uppercase() { this._transforms.push(v => typeof v === 'string' ? v.toUpperCase() : v); return this; }
  min(n, m) {
    if (this._words) { this._perWordMin = n; this._perWordMessage = m; return this; }
    return this._addRule('min', v => v.length >= n ? true : m || msg('mustBeAtLeast', { n }, this._label), null, { n });
  }
  max(n, m) {
    if (this._words) { this._perWordMax = n; this._perWordMessage = m; return this; }
    return this._addRule('max', v => v.length <= n ? true : m || msg('mustBeAtMost', { n }, this._label), null, { n });
  }
  length(n, m) { return this._addRule('length', v => v.length === n ? true : m || msg('mustBeExactly', { n }, this._label), null, { n }); }
  strMin(n, m) { return this._addRule('strMin', v => v.length >= n ? true : m || msg('mustBeAtLeast', { n }, this._label), null, { n }); }
  strMax(n, m) { return this._addRule('strMax', v => v.length <= n ? true : m || msg('mustBeAtMost', { n }, this._label), null, { n }); }
  pattern(re, m) { return this._addRule('pattern', v => re.test(v) ? true : m || msg('mustMatchPattern', {}, this._label)); }
  email(m) { const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/; return this._addRule('email', v => re.test(v) ? true : m || msg('mustBeEmail', {}, this._label)); }
  url(m) { const re = /^(https?:\/\/)[^\s/$.?#].[^\s]*$/i; return this._addRule('url', v => re.test(v) ? true : m || msg('mustBeUrl', {}, this._label)); }
  uuid(m) { const re = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i; return this._addRule('uuid', v => re.test(v) ? true : m || msg('mustBeUuid', {}, this._label)); }
  alphanum(m) { const re = /^[a-zA-Z0-9]+$/; return this._addRule('alphanum', v => re.test(v) ? true : m || msg('mustBeAlphanum', {}, this._label)); }
  creditCard(m) { return this._addRule('creditCard', v => luhnCheck(v) ? true : m || msg('mustBeCreditCard', {}, this._label)); }
  hex(options = {}, m) { const re = options.byteAligned ? /^([0-9a-fA-F]{2})+$/ : /^[0-9a-fA-F]+$/; return this._addRule('hex', v => re.test(v) ? true : m || msg('mustBeHex', {}, this._label)); }
  base64(options = {}, m) { const pad = options.paddingRequired !== false; const re = pad ? /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/ : /^[A-Za-z0-9+/]*={0,2}$/; return this._addRule('base64', v => re.test(v) ? true : m || msg('mustBeBase64', {}, this._label)); }
  dataUri(m) { const re = /^data:([\w/+.-]+);base64,([A-Za-z0-9+/=]+)$/; return this._addRule('dataUri', v => re.test(v) ? true : m || msg('mustBeDataUri', {}, this._label)); }
  ip(options = {}, m) {
    const versions = options.version || ['ipv4', 'ipv6'];
    const cidr = options.cidr || 'optional';
    const v4 = /^(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)$/;
    const v6 = /^(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$/;
    const v4c = /^(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\/(?:3[0-2]|[12]?\d)$/;
    const v6c = /^(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}\/(?:12[0-8]|1[01]\d|\d?\d)$/;
    return this._addRule('ip', (v) => {
      const ok4 = versions.includes('ipv4') && v4.test(v);
      const ok6 = versions.includes('ipv6') && v6.test(v);
      const ok4c = versions.includes('ipv4') && v4c.test(v);
      const ok6c = versions.includes('ipv6') && v6c.test(v);
      if (cidr === 'required') return (ok4c || ok6c) ? true : m || msg('mustBeIp', {}, this._label);
      if (cidr === 'forbidden') return (ok4 || ok6) ? true : m || msg('mustBeIp', {}, this._label);
      return (ok4 || ok6 || ok4c || ok6c) ? true : m || msg('mustBeIp', {}, this._label);
    });
  }
  uri(options = {}, m) {
    const schemes = options.scheme ? (Array.isArray(options.scheme) ? options.scheme : [options.scheme]) : null;
    const allowRelative = options.allowRelative === true;
    const relativeOnly = options.relativeOnly === true;
    return this._addRule('uri', (v) => {
      if (relativeOnly) { try { new URL(v, 'http://x'); return v.startsWith('/') ? true : (m || msg('mustBeUri', {}, this._label)); } catch { return m || msg('mustBeUri', {}, this._label); } }
      try { const u = new URL(v); if (schemes && !schemes.includes(u.protocol.replace(':', ''))) return m || msg('mustBeUri', {}, this._label); return true; }
      catch { if (allowRelative) { try { new URL(v, 'http://x'); return true; } catch { /* ignore */ } } return m || msg('mustBeUri', {}, this._label); }
    });
  }
  domain(options = {}, m) {
    const minSeg = options.minDomainSegments ?? 2;
    const re = /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;
    return this._addRule('domain', (v) => { if (!re.test(v)) return m || msg('mustBeDomain', {}, this._label); if (v.split('.').filter(Boolean).length < minSeg) return m || msg('mustBeDomain', {}, this._label); return true; });
  }
  valid(...values) { const flat = values.flat(); return this._addRule('valid', v => flat.includes(v) ? true : msg('mustBeOneOf', { values: flat.join(', ') }, this._label)); }
  invalid(...values) { const flat = values.flat(); return this._addRule('invalid', v => !flat.includes(v) ? true : msg('mustNotBeOneOf', { values: flat.join(', ') }, this._label)); }
  in(values)  { return this.valid(...(Array.isArray(values) ? values : [values])); }
  notIn(values) { return this.invalid(...(Array.isArray(values) ? values : [values])); }
  password(minLength = 8, message) {
    return this.min(minLength, message)
      .pattern(/[A-Z]/, msg('passwordUpper'))
      .pattern(/[a-z]/, msg('passwordLower'))
      .pattern(/[0-9]/, msg('passwordDigit'))
      .pattern(/[^A-Za-z0-9]/, msg('passwordSymbol'));
  }
  validate(value, ctx = {}) {
    const base = this._runBase(value, ctx);
    if (base.errors.length) return this._buildResult(base.value, base.errors, base.details);
    const wc = this._wordCheck(base.value);
    if (wc !== true) return this._buildResult(base.value, [wc], [{ path: ctx.path, code: 'words', message: wc }]);
    return super.validate(value, ctx);
  }
  async validateAsync(value, ctx = {}) {
    const base = this._runBase(value, ctx);
    if (base.errors.length) return this._buildResult(base.value, base.errors, base.details);
    const wc = this._wordCheck(base.value);
    if (wc !== true) return this._buildResult(base.value, [wc], [{ path: ctx.path, code: 'words', message: wc }]);
    return super.validateAsync(value, ctx);
  }
}

/* ============================================================
 * Number
 * ============================================================ */

export class NumberSchema extends Schema {
  constructor() { super('number'); }
  _checkType(v) { if (typeof v !== 'number' || Number.isNaN(v)) return msg('mustBeNumber', {}, this._label); return null; }
  _resolveNumArg(n, ctx) { return n instanceof Ref ? n.resolve(ctx) : n; }
  min(n, m) { return this._addRule('min', (v, ctx) => v >= this._resolveNumArg(n, ctx) ? true : m || msg('mustBeAtLeast', { n }, this._label), null, { n }); }
  max(n, m) { return this._addRule('max', (v, ctx) => v <= this._resolveNumArg(n, ctx) ? true : m || msg('mustBeAtMost', { n }, this._label), null, { n }); }
  greater(n, m) { return this._addRule('greater', (v, ctx) => v > this._resolveNumArg(n, ctx) ? true : m || msg('mustBeGreater', { n }, this._label), null, { n }); }
  less(n, m) { return this._addRule('less', (v, ctx) => v < this._resolveNumArg(n, ctx) ? true : m || msg('mustBeLess', { n }, this._label), null, { n }); }
  integer(m) { return this._addRule('integer', v => Number.isInteger(v) ? true : m || msg('mustBeInteger', {}, this._label)); }
  positive(m) { return this._addRule('positive', v => v > 0 ? true : m || msg('mustBePositive', {}, this._label)); }
  negative(m) { return this._addRule('negative', v => v < 0 ? true : m || msg('mustBeNegative', {}, this._label)); }
  multiple(n, m) { return this._addRule('multiple', v => v % n === 0 ? true : m || msg('mustBeMultiple', { n }, this._label), null, { n }); }
  precision(n, m) { return this._addRule('precision', (v) => { const d = (String(v).split('.')[1] || '').length; return d <= n ? true : m || `${this._label || 'Field'} must have at most ${n} decimal places`; }, null, { n }); }
  port(m) { return this.integer(m).min(1, m).max(65535, m); }
  greaterRef(refPath, m) { return this._addRule('greaterRef', (v, ctx) => { const target = refPath instanceof Ref ? refPath.resolve(ctx) : ctx.parent?.[refPath]; return v > target ? true : m || msg('mustBeGreaterThanRef', {}, this._label); }); }
  lessRef(refPath, m) { return this._addRule('lessRef', (v, ctx) => { const target = refPath instanceof Ref ? refPath.resolve(ctx) : ctx.parent?.[refPath]; return v < target ? true : m || msg('mustBeLessThanRef', {}, this._label); }); }
}

/* ============================================================
 * Boolean
 * ============================================================ */

export class BooleanSchema extends Schema {
  constructor() { super('boolean'); this._strictMode = false; this._truthyVals = null; this._falsyVals = null; }
  _checkType(v) {
    if (typeof v === 'boolean') return null;
    if (this._strictMode) return msg('mustBeBoolean', {}, this._label);
    if (v === 'true' || v === 'false' || v === 0 || v === 1) return null;
    if (this._truthyVals && this._truthyVals.includes(v)) return null;
    if (this._falsyVals && this._falsyVals.includes(v)) return null;
    return msg('mustBeBoolean', {}, this._label);
  }
  strict() { this._strictMode = true; return this; }
  truthy(...vals) { this._truthyVals = vals; return this._addRule('truthy', v => vals.includes(v) ? true : msg('mustBeOneOf', { values: vals.join(', ') }, this._label)); }
  falsy(...vals) { this._falsyVals = vals; return this._addRule('falsy', v => vals.includes(v) ? true : msg('mustBeOneOf', { values: vals.join(', ') }, this._label)); }
}

/* ============================================================
 * Date
 * ============================================================ */

export class DateSchema extends Schema {
  constructor() { super('date'); }
  _checkType(v) { const d = v instanceof Date ? v : new Date(v); if (isNaN(d.getTime())) return msg('mustBeDate', {}, this._label); return null; }
  _resolveDateArg(date, ctx) { if (date instanceof Ref) { const v = date.resolve(ctx); return v instanceof Date ? v.getTime() : new Date(v).getTime(); } return date instanceof Date ? date.getTime() : new Date(date).getTime(); }
  min(date, m) { return this._addRule('min', (v, ctx) => new Date(v).getTime() >= this._resolveDateArg(date, ctx) ? true : m || msg('mustBeAtLeast', { n: date }, this._label), null, { date }); }
  max(date, m) { return this._addRule('max', (v, ctx) => new Date(v).getTime() <= this._resolveDateArg(date, ctx) ? true : m || msg('mustBeAtMost', { n: date }, this._label), null, { date }); }
  greater(date, m) { return this._addRule('greater', (v, ctx) => new Date(v).getTime() > this._resolveDateArg(date, ctx) ? true : m || msg('mustBeAfterRef', {}, this._label), null, { date }); }
  less(date, m) { return this._addRule('less', (v, ctx) => new Date(v).getTime() < this._resolveDateArg(date, ctx) ? true : m || msg('mustBeBeforeRef', {}, this._label), null, { date }); }
  past(m) { return this._addRule('past', v => new Date(v).getTime() < Date.now() ? true : m || msg('mustBeInPast', {}, this._label)); }
  future(m) { return this._addRule('future', v => new Date(v).getTime() > Date.now() ? true : m || msg('mustBeInFuture', {}, this._label)); }
  iso(m) { return this._addRule('iso', v => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(String(v)) ? true : m || msg('mustBeIso', {}, this._label)); }
  timestamp(m) { return this._addRule('timestamp', v => typeof v === 'number' && !isNaN(new Date(v).getTime()) ? true : m || msg('mustBeTimestamp', {}, this._label)); }
  format(fmtStr, m) {
    return this._addRule('format', (v) => {
      const d = v instanceof Date ? v : new Date(v);
      if (isNaN(d.getTime())) return m || msg('mustMatchFormat', { format: fmtStr }, this._label);
      const pad = (n, len = 2) => String(n).padStart(len, '0');
      const tokens = { YYYY: d.getFullYear(), MM: pad(d.getMonth() + 1), DD: pad(d.getDate()), HH: pad(d.getHours()), mm: pad(d.getMinutes()), ss: pad(d.getSeconds()) };
      let serialized = fmtStr;
      for (const [tok, val] of Object.entries(tokens)) serialized = serialized.split(tok).join(String(val));
      return String(v).trim() === serialized ? true : (m || msg('mustMatchFormat', { format: fmtStr }, this._label));
    });
  }
}

/* ============================================================
 * Array
 * ============================================================ */

export class ArraySchema extends Schema {
  constructor() { super('array'); this._itemsSchema = null; }
  _checkType(v) { return Array.isArray(v) ? null : msg('mustBeArray', {}, this._label); }
  items(schema) { this._itemsSchema = schema; return this._addRule('items', (v, ctx) => { for (let i = 0; i < v.length; i++) { const res = schema.validate(v[i], { ...ctx, path: `${ctx.path || ''}[${i}]` }); if (!res.valid) return `Item ${i + 1}: ${res.error}`; } return true; }); }
  orderedItems(schemas) { return this._addRule('orderedItems', (v, ctx) => { for (let i = 0; i < Math.min(schemas.length, v.length); i++) { const res = schemas[i].validate(v[i], { ...ctx }); if (!res.valid) return `Item ${i + 1}: ${res.error}`; } return true; }); }
  min(n, m) { return this._addRule('min', v => v.length >= n ? true : m || msg('mustHaveAtLeast', { n }, this._label), null, { n }); }
  max(n, m) { return this._addRule('max', v => v.length <= n ? true : m || msg('mustHaveAtMost', { n }, this._label), null, { n }); }
  length(n, m) { return this._addRule('length', v => v.length === n ? true : m || msg('mustBeExactlyItems', { n }, this._label), null, { n }); }
  unique(m) { return this._addRule('unique', (v) => { const seen = new Set(); for (const item of v) { const k = typeof item === 'object' ? JSON.stringify(item) : item; if (seen.has(k)) return m || msg('mustBeUnique', {}, this._label); seen.add(k); } return true; }); }
}

/* ============================================================
 * Object
 * ============================================================ */

export class ObjectSchema extends Schema {
  constructor(shape = {}) { super('object'); this._shape = shape; this._unknown = true; this._strictUnknown = false; this._stripUnknown = false; this._dependencies = []; this._renames = []; }
  _checkType(v) { return typeOf(v) === 'object' ? null : msg('mustBeObject', {}, this._label); }
  keys(shape) { this._shape = shape; return this; }
  unknown(a = true) { this._unknown = a; return this; }
  stripUnknown() { this._stripUnknown = true; return this; }
  strict() { this._unknown = false; this._strictUnknown = true; return this; }
  dependency(key, requires, message) { this._dependencies.push({ key, requires: Array.isArray(requires) ? requires : [requires], message }); return this; }
  rename(from, to) { this._renames.push({ from, to }); return this; }
  _applyRenames(source) { if (!this._renames.length) return source; const out = { ...source }; for (const { from, to } of this._renames) if (from in out) { out[to] = out[from]; delete out[from]; } return out; }
  validate(value, ctx = {}) {
    const base = super.validate(value, ctx);
    if (!base.valid) return base;
    const source = this._applyRenames(value || {});
    const errors = [], details = [], out = {};
    for (const key of Object.keys(this._shape)) {
      const schema = this._shape[key];
      const res = schema.validate(source[key], { ...ctx, parent: source, path: ctx.path ? `${ctx.path}.${key}` : key });
      out[key] = res.value;
      if (!res.valid) {
        errors.push(`${key}: ${res.error}`);
        for (const d of (res.details || [])) {
          const fullPath = d.path
            ? (ctx.path ? `${ctx.path}.${d.path}` : d.path)
            : (ctx.path ? `${ctx.path}.${key}` : key);
          details.push({ ...d, path: fullPath });
        }
        if (this._abortEarly) break;
      }
    }
    if (!errors.length || !this._abortEarly) {
      for (const dep of this._dependencies) {
        if (!isNil(source[dep.key])) {
          for (const req of dep.requires) {
            if (isNil(source[req])) { const m = dep.message || msg('requiredWhen', { req, key: dep.key }); errors.push(m); details.push({ path: req, code: 'dependency', message: m }); if (this._abortEarly) break; }
          }
        }
        if (errors.length && this._abortEarly) break;
      }
    }
    if (!errors.length || !this._abortEarly) {
      for (const key of Object.keys(source)) {
        if (!(key in this._shape)) {
          if (this._strictUnknown) { const m = msg('notAllowed', { key }); errors.push(m); details.push({ path: key, code: 'strict', message: m }); if (this._abortEarly) break; }
          else if (this._stripUnknown) { /* omit */ }
          else if (this._unknown) { out[key] = source[key]; }
        }
      }
    }
    if (errors.length) return this._buildResult(value, errors, details);
    return this._buildResult(out, [], []);
  }
  async validateAsync(value, ctx = {}) {
    const base = await super.validateAsync(value, ctx);
    if (!base.valid) return base;
    const source = this._applyRenames(value || {});
    const errors = [], details = [], out = {};
    for (const key of Object.keys(this._shape)) {
      const schema = this._shape[key];
      const res = await schema.validateAsync(source[key], { ...ctx, parent: source, path: ctx.path ? `${ctx.path}.${key}` : key });
      out[key] = res.value;
      if (!res.valid) {
        errors.push(`${key}: ${res.error}`);
        for (const d of (res.details || [])) {
          const fullPath = d.path
            ? (ctx.path ? `${ctx.path}.${d.path}` : d.path)
            : (ctx.path ? `${ctx.path}.${key}` : key);
          details.push({ ...d, path: fullPath });
        }
        if (this._abortEarly) break;
      }
    }
    if (!errors.length || !this._abortEarly) {
      for (const dep of this._dependencies) {
        if (!isNil(source[dep.key])) {
          for (const req of dep.requires) {
            if (isNil(source[req])) { const m = dep.message || msg('requiredWhen', { req, key: dep.key }); errors.push(m); details.push({ path: req, code: 'dependency', message: m }); if (this._abortEarly) break; }
          }
        }
        if (errors.length && this._abortEarly) break;
      }
    }
    if (!errors.length || !this._abortEarly) {
      for (const key of Object.keys(source)) {
        if (!(key in this._shape)) {
          if (this._strictUnknown) { const m = msg('notAllowed', { key }); errors.push(m); details.push({ path: key, code: 'strict', message: m }); if (this._abortEarly) break; }
          else if (this._stripUnknown) { /* omit */ }
          else if (this._unknown) { out[key] = source[key]; }
        }
      }
    }
    if (errors.length) return this._buildResult(value, errors, details);
    return this._buildResult(out, [], []);
  }
}

/* ============================================================
 * Alternatives
 * ============================================================ */

export class AlternativesSchema extends Schema {
  constructor() { super('alternatives'); this._alternatives = []; }
  _checkType() { return null; }
  try(...schemas) { this._alternatives = schemas.flat(); return this; }
  _resolveCond(alt, ctx) { if (!alt._conditional) return alt; const sibling = ctx.parent ? (alt.ref instanceof Ref ? alt.ref.resolve(ctx) : ctx.parent[alt.ref]) : undefined; const opts = alt.options || {}; let match = true; if ('is' in opts) match = sibling === opts.is; else if ('not' in opts) match = sibling !== opts.not; return match ? (opts.then || null) : (opts.otherwise || null); }
  validate(value, ctx = {}) { if (!this._alternatives.length) return this._buildResult(value, []); const errors = []; for (const alt of this._alternatives) { const chosen = this._resolveCond(alt, ctx); if (!chosen) continue; const res = chosen.validate(value, ctx); if (res.valid) return res; errors.push(res.error); } const m = msg('noAlternative', { detail: errors.join(' | ') }); return this._buildResult(value, [m], [{ path: ctx.path, code: 'alternatives', message: m }]); }
  async validateAsync(value, ctx = {}) { if (!this._alternatives.length) return this._buildResult(value, []); const errors = []; for (const alt of this._alternatives) { const chosen = this._resolveCond(alt, ctx); if (!chosen) continue; const res = await chosen.validateAsync(value, ctx); if (res.valid) return res; errors.push(res.error); } const m = msg('noAlternative', { detail: errors.join(' | ') }); return this._buildResult(value, [m], [{ path: ctx.path, code: 'alternatives', message: m }]); }
}

/* ============================================================
 * Any
 * ============================================================ */

export class AnySchema extends Schema {
  constructor() { super('any'); }
  valid(...values) { const flat = values.flat(); return this._addRule('valid', v => flat.includes(v) ? true : msg('mustBeOneOf', { values: flat.join(', ') }, this._label)); }
  invalid(...values) { const flat = values.flat(); return this._addRule('invalid', v => !flat.includes(v) ? true : msg('mustNotBeOneOf', { values: flat.join(', ') }, this._label)); }
}

/* ============================================================
 * Rule helpers / prettify / locales
 * ============================================================ */

export function rule(schema) { return (val) => { const r = schema.validate(val); return r.valid || r.error; }; }
export function ruleAsync(schema) { return async (val) => { const r = await schema.validateAsync(val); return r.valid || r.error; }; }
export function rules(schema) { return [rule(schema)]; }
export function rulesAsync(schema) { return [ruleAsync(schema)]; }

export function prettifyError(result) {
  if (!result || result.valid) return '';
  const details = result.details && result.details.length ? result.details : (result.errors || []).map((message) => ({ message }));
  return details.map((d) => { const path = d.path ? ` (${d.path})` : ''; return `• ${d.message}${path}`; }).join('\n');
}

export function config(opts = {}) {
  if (opts.locale) {
    if (!_locales[opts.locale]) throw new Error(`Unknown locale: "${opts.locale}". Available: ${Object.keys(_locales).join(', ')}`);
    _currentLocale = opts.locale;
    _currentMessages = _locales[opts.locale];
  }
}
export function setLocale(name) { config({ locale: name }); }
export function getLocale() { return _currentLocale; }
export function addLocale(name, messages) { _locales[name] = { ...(_locales.en || {}), ...messages }; return _locales[name]; }
export function getLocales() { return Object.keys(_locales); }

/* ============================================================
 * Mini re-export
 * ============================================================ */

export * from './mini.js';

/* ============================================================
 * V factory
 * ============================================================ */

export const V = {
  string: () => new StringSchema(),
  number: () => new NumberSchema(),
  boolean: () => new BooleanSchema(),
  date: () => new DateSchema(),
  array: () => new ArraySchema(),
  object: (shape = {}) => new ObjectSchema(shape),
  alternatives: () => new AlternativesSchema(),
  any: () => new AnySchema(),
  ref,
  rule, rules, ruleAsync, rulesAsync,
  toQuasarRules: rules,

  validate: _adapters.validate,
  validateAsync: _adapters.validateAsync,
  bind: _adapters.bind,
  forVue:     _adapters.forVue,
  forReact:   _adapters.forReact,
  forSvelte:  _adapters.forSvelte,
  forSolid:   _adapters.forSolid,
  forAngular: _adapters.forAngular,
  forAlpine:  _adapters.forAlpine,
  forVanilla: _adapters.forVanilla,
  adapter:       _adapters.adapter,
  detectFramework: _adapters.detectFramework,
  adapters:      _adapters.adapters,

  ..._integrations,

  config, setLocale, getLocale, addLocale, getLocales,

  prettifyError,

  assert(schema, value) { const r = schema.validate(value); if (!r.valid) throw new Error(r.error); return r.value; },
  async assertAsync(schema, value) { const r = await schema.validateAsync(value); if (!r.valid) throw new Error(r.error); return r.value; },
};

export const presets = createPresets(V);
V.presets = presets;

/* Expose classes on V so they survive `module.exports = V` in the CJS build. */
V.Ref = Ref;
V.Schema = Schema;
V.StringSchema = StringSchema;
V.NumberSchema = NumberSchema;
V.BooleanSchema = BooleanSchema;
V.DateSchema = DateSchema;
V.ArraySchema = ArraySchema;
V.ObjectSchema = ObjectSchema;
V.AlternativesSchema = AlternativesSchema;
V.AnySchema = AnySchema;

export const {
  validate, validateAsync, bind,
  forVue, forReact, forSvelte, forSolid, forAngular, forAlpine, forVanilla,
  adapter, detectFramework, adapters,
} = _adapters;

export { _builtInLocales as locales };

export * from './integrations.js';

export default V;
