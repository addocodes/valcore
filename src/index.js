/**
 * Valcore — Chainable, Joi-inspired validation library.
 * ESM build. Zero dependencies.
 */

import * as _adapters from './adapters.js';
import { createPresets } from './presets.js';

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

/* ---------------- Ref ---------------- */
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

/* ---------------- Luhn ---------------- */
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

/* ---------------- Base Schema ---------------- */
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
    this._abortEarly = true;
    this._failoverValue = undefined;
    this._hasFailover = false;
    this._externalRules = [];
    this._errorCode = null;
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

  _addRule(name, fn, message) {
    this._rules.push({ name, fn, message: message || null });
    return this;
  }
  _applyTransforms(value) { return this._transforms.reduce((v, fn) => fn(v), value); }
  _resolveDefaults(value, ctx = {}) {
    if (isNil(value) && this._hasDefault) {
      return typeof this._default === 'function' ? this._default(ctx.parent, ctx) : this._default;
    }
    return value;
  }
  _buildResult(value, errors) {
    if (errors.length && this._hasFailover) {
      const fv = typeof this._failoverValue === 'function' ? this._failoverValue() : this._failoverValue;
      return { valid: true, error: null, errors: [], value: fv, failedOver: true };
    }
    return { valid: errors.length === 0, error: errors[0] || null, errors, value };
  }
  _cloneShallow() {
    const c = Object.create(Object.getPrototypeOf(this));
    Object.assign(c, this);
    c._rules = [...this._rules];
    c._customValidators = [...this._customValidators];
    c._externalRules = [...this._externalRules];
    c._transforms = [...this._transforms];
    c._whenRules = [...this._whenRules];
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
        return {
          value,
          errors: [this._requiredMessage
            || (this._label ? `${this._label} is required` : 'This field is required')],
        };
      }
    }
    if (isNil(value)) {
      if (value === null && !this._allowNull) {
        return { value, errors: [`${this._label || 'Field'} cannot be null`] };
      }
      return { value, errors: [] };
    }
    if (isEmptyString(value) && !this._required) return { value, errors: [] };
    const typeErr = this._checkType(value, ctx);
    if (typeErr) return { value, errors: [typeErr] };
    return { value, errors: [] };
  }
  validate(value, ctx = {}) {
    const base = this._runBase(value, ctx);
    if (base.errors.length) return this._buildResult(base.value, base.errors);

    const errors = [];
    for (const rule of this._rules) {
      const res = rule.fn(base.value, ctx);
      if (isPromise(res)) throw new Error('Async rule detected. Use validateAsync().');
      if (res !== true && res !== undefined) {
        errors.push(typeof res === 'string' ? res : (rule.message || `${this._label || 'Field'} is invalid`));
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

        if (match && opts.then) {
          const sub = opts.then(this._cloneShallow());
          sub._whenRules = [];
          const subRes = sub.validate(base.value, ctx);
          if (subRes.error) errors.push(subRes.error);
        } else if (!match && opts.otherwise) {
          const sub = opts.otherwise(this._cloneShallow());
          sub._whenRules = [];
          const subRes = sub.validate(base.value, ctx);
          if (subRes.error) errors.push(subRes.error);
        }
        if (errors.length && this._abortEarly) break;
      }
    }

    if (!errors.length || !this._abortEarly) {
      for (const cv of this._customValidators) {
        const res = cv.fn(base.value, ctx);
        if (isPromise(res)) throw new Error('Async custom validator detected. Use validateAsync().');
        if (typeof res === 'string' && res) errors.push(res);
        else if (res === false) errors.push(cv.message || `${this._label || 'Field'} is invalid`);
        if (errors.length && this._abortEarly) break;
      }
    }

    return this._buildResult(base.value, errors);
  }

  async validateAsync(value, ctx = {}) {
    const base = this._runBase(value, ctx);
    if (base.errors.length) return this._buildResult(base.value, base.errors);

    const errors = [];
    for (const rule of this._rules) {
      const res = await rule.fn(base.value, ctx);
      if (res !== true && res !== undefined) {
        errors.push(typeof res === 'string' ? res : (rule.message || `${this._label || 'Field'} is invalid`));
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

        if (match && opts.then) {
          const sub = opts.then(this._cloneShallow());
          sub._whenRules = [];
          const subRes = await sub.validateAsync(base.value, ctx);
          if (subRes.error) errors.push(subRes.error);
        } else if (!match && opts.otherwise) {
          const sub = opts.otherwise(this._cloneShallow());
          sub._whenRules = [];
          const subRes = await sub.validateAsync(base.value, ctx);
          if (subRes.error) errors.push(subRes.error);
        }
        if (errors.length && this._abortEarly) break;
      }
    }

    if (!errors.length || !this._abortEarly) {
      for (const cv of this._customValidators) {
        const res = await cv.fn(base.value, ctx);
        if (typeof res === 'string' && res) errors.push(res);
        else if (res === false) errors.push(cv.message || `${this._label || 'Field'} is invalid`);
        if (errors.length && this._abortEarly) break;
      }
    }

    if (!errors.length) {
      for (const ex of this._externalRules) {
        try {
          const res = await ex.fn(base.value, ctx);
          if (typeof res === 'string' && res) errors.push(res);
          else if (res === false) errors.push(`${this._label || 'Field'} failed external validation`);
        } catch (e) {
          errors.push(e.message || `${this._label || 'Field'} failed external validation`);
        }
      }
    }

    return this._buildResult(base.value, errors);
  }

  _checkType(_value, _ctx) { return null; }
  isValid(v, ctx) { return this.validate(v, ctx).valid; }
  async isValidAsync(v, ctx) { return (await this.validateAsync(v, ctx)).valid; }
}

/* ---------------- String ---------------- */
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
  _checkType(value) {
    return typeof value === 'string' ? null : `${this._label || 'Field'} must be a string`;
  }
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
    if (words.length < min) return message || `${this._label || 'Field'} must contain at least ${min} word(s)`;
    if (words.length > max) return message || `${this._label || 'Field'} must contain at most ${max} word(s)`;
    if (this._perWordMin != null) for (const w of words) if (w.length < this._perWordMin)
      return this._perWordMessage || `Each word must be at least ${this._perWordMin} characters`;
    if (this._perWordMax != null) for (const w of words) if (w.length > this._perWordMax)
      return this._perWordMessage || `Each word must be at most ${this._perWordMax} characters`;
    if (this._wordPattern) for (const w of words) if (!this._wordPattern.test(w))
      return this._wordPatternMessage || `Invalid word: "${w}"`;
    return true;
  }
  trim()      { this._transforms.push(v => typeof v === 'string' ? v.trim() : v); return this; }
  lowercase() { this._transforms.push(v => typeof v === 'string' ? v.toLowerCase() : v); return this; }
  uppercase() { this._transforms.push(v => typeof v === 'string' ? v.toUpperCase() : v); return this; }
  min(n, m) {
    if (this._words) { this._perWordMin = n; this._perWordMessage = m; return this; }
    return this._addRule('min', v => v.length >= n ? true : m || `${this._label || 'Field'} must be at least ${n} characters`);
  }
  max(n, m) {
    if (this._words) { this._perWordMax = n; this._perWordMessage = m; return this; }
    return this._addRule('max', v => v.length <= n ? true : m || `${this._label || 'Field'} must be at most ${n} characters`);
  }
  length(n, m) { return this._addRule('length', v => v.length === n ? true : m || `${this._label || 'Field'} must be exactly ${n} characters`); }
  strMin(n, m) { return this._addRule('strMin', v => v.length >= n ? true : m || `${this._label || 'Field'} must be at least ${n} characters total`); }
  strMax(n, m) { return this._addRule('strMax', v => v.length <= n ? true : m || `${this._label || 'Field'} must be at most ${n} characters total`); }
  pattern(re, m) { return this._addRule('pattern', v => re.test(v) ? true : m || `${this._label || 'Field'} has an invalid format`); }
  email(m) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return this._addRule('email', v => re.test(v) ? true : m || `${this._label || 'Field'} must be a valid email`);
  }
  url(m) {
    const re = /^(https?:\/\/)[^\s/$.?#].[^\s]*$/i;
    return this._addRule('url', v => re.test(v) ? true : m || `${this._label || 'Field'} must be a valid URL`);
  }
  uuid(m) {
    const re = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return this._addRule('uuid', v => re.test(v) ? true : m || `${this._label || 'Field'} must be a valid UUID`);
  }
  alphanum(m) {
    const re = /^[a-zA-Z0-9]+$/;
    return this._addRule('alphanum', v => re.test(v) ? true : m || `${this._label || 'Field'} must contain only letters and numbers`);
  }
  creditCard(m) { return this._addRule('creditCard', v => luhnCheck(v) ? true : m || `${this._label || 'Field'} must be a valid credit card number`); }
  hex(options = {}, m) {
    const re = options.byteAligned ? /^([0-9a-fA-F]{2})+$/ : /^[0-9a-fA-F]+$/;
    return this._addRule('hex', v => re.test(v) ? true : m || `${this._label || 'Field'} must be a valid hex string`);
  }
  base64(options = {}, m) {
    const pad = options.paddingRequired !== false;
    const re = pad
      ? /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/
      : /^[A-Za-z0-9+/]*={0,2}$/;
    return this._addRule('base64', v => re.test(v) ? true : m || `${this._label || 'Field'} must be a valid base64 string`);
  }
  dataUri(m) {
    const re = /^data:([\w/+.-]+);base64,([A-Za-z0-9+/=]+)$/;
    return this._addRule('dataUri', v => re.test(v) ? true : m || `${this._label || 'Field'} must be a valid data URI`);
  }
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
      if (cidr === 'required') return (ok4c || ok6c) ? true : m || `${this._label || 'Field'} must be an IP with CIDR`;
      if (cidr === 'forbidden') return (ok4 || ok6) ? true : m || `${this._label || 'Field'} must be an IP without CIDR`;
      return (ok4 || ok6 || ok4c || ok6c) ? true : m || `${this._label || 'Field'} must be a valid IP`;
    });
  }
  uri(options = {}, m) {
    const schemes = options.scheme ? (Array.isArray(options.scheme) ? options.scheme : [options.scheme]) : null;
    const allowRelative = options.allowRelative === true;
    const relativeOnly = options.relativeOnly === true;
    return this._addRule('uri', (v) => {
      if (relativeOnly) {
        try { new URL(v, 'http://x'); return v.startsWith('/') ? true : (m || `${this._label || 'Field'} must be a relative URI`); }
        catch { return m || `${this._label || 'Field'} must be a relative URI`; }
      }
      try {
        const u = new URL(v);
        if (schemes && !schemes.includes(u.protocol.replace(':', ''))) {
          return m || `${this._label || 'Field'} has a disallowed scheme`;
        }
        return true;
      } catch {
        if (allowRelative) { try { new URL(v, 'http://x'); return true; } catch { /* ignore */ } }
        return m || `${this._label || 'Field'} must be a valid URI`;
      }
    });
  }
  domain(options = {}, m) {
    const minSeg = options.minDomainSegments ?? 2;
    const re = /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;
    return this._addRule('domain', (v) => {
      if (!re.test(v)) return m || `${this._label || 'Field'} must be a valid domain`;
      if (v.split('.').filter(Boolean).length < minSeg) return m || `${this._label || 'Field'} needs at least ${minSeg} segments`;
      return true;
    });
  }
  valid(...values) {
    const flat = values.flat();
    return this._addRule('valid', v => flat.includes(v) ? true : `${this._label || 'Field'} must be one of: ${flat.join(', ')}`);
  }
  invalid(...values) {
    const flat = values.flat();
    return this._addRule('invalid', v => !flat.includes(v) ? true : `${this._label || 'Field'} cannot be one of: ${flat.join(', ')}`);
  }
  in(values)  { return this.valid(...(Array.isArray(values) ? values : [values])); }
  notIn(values) { return this.invalid(...(Array.isArray(values) ? values : [values])); }
  password(minLength = 8, message) {
    return this.min(minLength, message)
      .pattern(/[A-Z]/, 'Password must contain an uppercase letter')
      .pattern(/[a-z]/, 'Password must contain a lowercase letter')
      .pattern(/[0-9]/, 'Password must contain a number')
      .pattern(/[^A-Za-z0-9]/, 'Password must contain a special character');
  }
  validate(value, ctx = {}) {
    const base = this._runBase(value, ctx);
    if (base.errors.length) return this._buildResult(base.value, base.errors);
    const wc = this._wordCheck(base.value);
    if (wc !== true) return this._buildResult(base.value, [wc]);
    return super.validate(value, ctx);
  }
  async validateAsync(value, ctx = {}) {
    const base = this._runBase(value, ctx);
    if (base.errors.length) return this._buildResult(base.value, base.errors);
    const wc = this._wordCheck(base.value);
    if (wc !== true) return this._buildResult(base.value, [wc]);
    return super.validateAsync(value, ctx);
  }
}

/* ---------------- Number ---------------- */
export class NumberSchema extends Schema {
  constructor() { super('number'); }
  _checkType(v) {
    if (typeof v !== 'number' || Number.isNaN(v)) return `${this._label || 'Field'} must be a number`;
    return null;
  }
  _resolveNumArg(n, ctx) { return n instanceof Ref ? n.resolve(ctx) : n; }
  min(n, m) {
    return this._addRule('min', (v, ctx) =>
      v >= this._resolveNumArg(n, ctx) ? true : m || `${this._label || 'Field'} must be at least ${n instanceof Ref ? 'the referenced value' : n}`);
  }
  max(n, m) {
    return this._addRule('max', (v, ctx) =>
      v <= this._resolveNumArg(n, ctx) ? true : m || `${this._label || 'Field'} must be at most ${n instanceof Ref ? 'the referenced value' : n}`);
  }
  greater(n, m) {
    return this._addRule('greater', (v, ctx) =>
      v > this._resolveNumArg(n, ctx) ? true : m || `${this._label || 'Field'} must be greater than ${n instanceof Ref ? 'the referenced value' : n}`);
  }
  less(n, m) {
    return this._addRule('less', (v, ctx) =>
      v < this._resolveNumArg(n, ctx) ? true : m || `${this._label || 'Field'} must be less than ${n instanceof Ref ? 'the referenced value' : n}`);
  }
  integer(m) { return this._addRule('integer', v => Number.isInteger(v) ? true : m || `${this._label || 'Field'} must be an integer`); }
  positive(m) { return this._addRule('positive', v => v > 0 ? true : m || `${this._label || 'Field'} must be positive`); }
  negative(m) { return this._addRule('negative', v => v < 0 ? true : m || `${this._label || 'Field'} must be negative`); }
  multiple(n, m) { return this._addRule('multiple', v => v % n === 0 ? true : m || `${this._label || 'Field'} must be a multiple of ${n}`); }
  precision(n, m) {
    return this._addRule('precision', (v) => {
      const d = (String(v).split('.')[1] || '').length;
      return d <= n ? true : m || `${this._label || 'Field'} must have at most ${n} decimal places`;
    });
  }
  port(m) { return this.integer(m).min(1, m).max(65535, m); }
  greaterRef(refPath, m) {
    return this._addRule('greaterRef', (v, ctx) => {
      const target = refPath instanceof Ref ? refPath.resolve(ctx) : ctx.parent?.[refPath];
      return v > target ? true : m || `${this._label || 'Field'} must be greater than ${target}`;
    });
  }
  lessRef(refPath, m) {
    return this._addRule('lessRef', (v, ctx) => {
      const target = refPath instanceof Ref ? refPath.resolve(ctx) : ctx.parent?.[refPath];
      return v < target ? true : m || `${this._label || 'Field'} must be less than ${target}`;
    });
  }
}

/* ---------------- Boolean ---------------- */
export class BooleanSchema extends Schema {
  constructor() {
    super('boolean');
    this._strictMode = false;
    this._truthyVals = null;
    this._falsyVals = null;
  }
  _checkType(v) {
    if (typeof v === 'boolean') return null;
    if (this._strictMode) return `${this._label || 'Field'} must be a boolean`;
    if (v === 'true' || v === 'false' || v === 0 || v === 1) return null;
    if (this._truthyVals && this._truthyVals.includes(v)) return null;
    if (this._falsyVals && this._falsyVals.includes(v)) return null;
    return `${this._label || 'Field'} must be a boolean`;
  }
  strict() { this._strictMode = true; return this; }
  truthy(...vals) {
    this._truthyVals = vals;
    return this._addRule('truthy', v =>
      vals.includes(v) ? true : `${this._label || 'Field'} must be one of: ${vals.join(', ')}`);
  }
  falsy(...vals) {
    this._falsyVals = vals;
    return this._addRule('falsy', v =>
      vals.includes(v) ? true : `${this._label || 'Field'} must be one of: ${vals.join(', ')}`);
  }
}

/* ---------------- Date ---------------- */
export class DateSchema extends Schema {
  constructor() { super('date'); }
  _checkType(v) {
    const d = v instanceof Date ? v : new Date(v);
    if (isNaN(d.getTime())) return `${this._label || 'Field'} must be a valid date`;
    return null;
  }
  _resolveDateArg(date, ctx) {
    if (date instanceof Ref) {
      const v = date.resolve(ctx);
      return v instanceof Date ? v.getTime() : new Date(v).getTime();
    }
    return date instanceof Date ? date.getTime() : new Date(date).getTime();
  }
  min(date, m) {
    return this._addRule('min', (v, ctx) =>
      new Date(v).getTime() >= this._resolveDateArg(date, ctx)
        ? true : m || `${this._label || 'Field'} must be on or after the minimum date`);
  }
  max(date, m) {
    return this._addRule('max', (v, ctx) =>
      new Date(v).getTime() <= this._resolveDateArg(date, ctx)
        ? true : m || `${this._label || 'Field'} must be on or before the maximum date`);
  }
  greater(date, m) {
    return this._addRule('greater', (v, ctx) =>
      new Date(v).getTime() > this._resolveDateArg(date, ctx)
        ? true : m || `${this._label || 'Field'} must be after the referenced date`);
  }
  less(date, m) {
    return this._addRule('less', (v, ctx) =>
      new Date(v).getTime() < this._resolveDateArg(date, ctx)
        ? true : m || `${this._label || 'Field'} must be before the referenced date`);
  }
  past(m) { return this._addRule('past', v => new Date(v).getTime() < Date.now() ? true : m || `${this._label || 'Field'} must be in the past`); }
  future(m) { return this._addRule('future', v => new Date(v).getTime() > Date.now() ? true : m || `${this._label || 'Field'} must be in the future`); }
  iso(m) {
    return this._addRule('iso', v =>
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(String(v))
        ? true : m || `${this._label || 'Field'} must be ISO 8601`);
  }
  timestamp(m) {
    return this._addRule('timestamp', v =>
      typeof v === 'number' && !isNaN(new Date(v).getTime())
        ? true : m || `${this._label || 'Field'} must be a timestamp`);
  }
  format(fmt, m) {
    return this._addRule('format', (v) => {
      const d = v instanceof Date ? v : new Date(v);
      if (isNaN(d.getTime())) return m || `${this._label || 'Field'} must match format ${fmt}`;
      const pad = (n, len = 2) => String(n).padStart(len, '0');
      const tokens = {
        YYYY: d.getFullYear(), MM: pad(d.getMonth() + 1), DD: pad(d.getDate()),
        HH: pad(d.getHours()), mm: pad(d.getMinutes()), ss: pad(d.getSeconds()),
      };
      let serialized = fmt;
      for (const [tok, val] of Object.entries(tokens)) serialized = serialized.split(tok).join(String(val));
      return String(v).trim() === serialized
        ? true
        : (m || `${this._label || 'Field'} must be in ${fmt} format`);
    });
  }
}

/* ---------------- Array ---------------- */
export class ArraySchema extends Schema {
  constructor() { super('array'); }
  _checkType(v) { return Array.isArray(v) ? null : `${this._label || 'Field'} must be an array`; }
  items(schema) {
    return this._addRule('items', (v, ctx) => {
      for (let i = 0; i < v.length; i++) {
        const res = schema.validate(v[i], { ...ctx, path: `${ctx.path || ''}[${i}]` });
        if (!res.valid) return `Item ${i + 1}: ${res.error}`;
      }
      return true;
    });
  }
  orderedItems(schemas) {
    return this._addRule('orderedItems', (v, ctx) => {
      for (let i = 0; i < Math.min(schemas.length, v.length); i++) {
        const res = schemas[i].validate(v[i], { ...ctx });
        if (!res.valid) return `Item ${i + 1}: ${res.error}`;
      }
      return true;
    });
  }
  min(n, m) { return this._addRule('min', v => v.length >= n ? true : m || `${this._label || 'Field'} must have at least ${n} items`); }
  max(n, m) { return this._addRule('max', v => v.length <= n ? true : m || `${this._label || 'Field'} must have at most ${n} items`); }
  length(n, m) { return this._addRule('length', v => v.length === n ? true : m || `${this._label || 'Field'} must have exactly ${n} items`); }
  unique(m) {
    return this._addRule('unique', (v) => {
      const seen = new Set();
      for (const item of v) {
        const k = typeof item === 'object' ? JSON.stringify(item) : item;
        if (seen.has(k)) return m || `${this._label || 'Field'} must contain unique items`;
        seen.add(k);
      }
      return true;
    });
  }
}

/* ---------------- Object ---------------- */
export class ObjectSchema extends Schema {
  constructor(shape = {}) {
    super('object');
    this._shape = shape;
    this._unknown = true;
    this._strictUnknown = false;
    this._stripUnknown = false;
    this._dependencies = [];
    this._renames = [];
  }
  _checkType(v) { return typeOf(v) === 'object' ? null : `${this._label || 'Field'} must be an object`; }
  keys(shape) { this._shape = shape; return this; }
  unknown(a = true) { this._unknown = a; return this; }
  stripUnknown() { this._stripUnknown = true; return this; }
  strict() { this._unknown = false; this._strictUnknown = true; return this; }
  dependency(key, requires, message) {
    this._dependencies.push({ key, requires: Array.isArray(requires) ? requires : [requires], message });
    return this;
  }
  rename(from, to) { this._renames.push({ from, to }); return this; }
  _applyRenames(source) {
    if (!this._renames.length) return source;
    const out = { ...source };
    for (const { from, to } of this._renames) if (from in out) { out[to] = out[from]; delete out[from]; }
    return out;
  }
  validate(value, ctx = {}) {
    const base = super.validate(value, ctx);
    if (!base.valid) return base;
    const source = this._applyRenames(value || {});
    const errors = [];
    const out = {};
    for (const key of Object.keys(this._shape)) {
      const schema = this._shape[key];
      const res = schema.validate(source[key], { parent: source, path: ctx.path ? `${ctx.path}.${key}` : key });
      out[key] = res.value;
      if (!res.valid) { errors.push(`${key}: ${res.error}`); if (this._abortEarly) break; }
    }
    if (!errors.length || !this._abortEarly) {
      for (const dep of this._dependencies) {
        if (!isNil(source[dep.key])) {
          for (const req of dep.requires) {
            if (isNil(source[req])) {
              errors.push(dep.message || `${req} is required when ${dep.key} is present`);
              if (this._abortEarly) break;
            }
          }
        }
        if (errors.length && this._abortEarly) break;
      }
    }
    if (!errors.length || !this._abortEarly) {
      for (const key of Object.keys(source)) {
        if (!(key in this._shape)) {
          if (this._strictUnknown) { errors.push(`${key}: is not allowed`); if (this._abortEarly) break; }
          else if (this._stripUnknown) { /* omit */ }
          else if (this._unknown) { out[key] = source[key]; }
        }
      }
    }
    if (errors.length) return this._buildResult(value, errors);
    return this._buildResult(out, []);
  }
  async validateAsync(value, ctx = {}) {
    const base = await super.validateAsync(value, ctx);
    if (!base.valid) return base;
    const source = this._applyRenames(value || {});
    const errors = [];
    const out = {};
    for (const key of Object.keys(this._shape)) {
      const schema = this._shape[key];
      const res = await schema.validateAsync(source[key], { parent: source, path: ctx.path ? `${ctx.path}.${key}` : key });
      out[key] = res.value;
      if (!res.valid) { errors.push(`${key}: ${res.error}`); if (this._abortEarly) break; }
    }
    if (!errors.length || !this._abortEarly) {
      for (const dep of this._dependencies) {
        if (!isNil(source[dep.key])) {
          for (const req of dep.requires) {
            if (isNil(source[req])) {
              errors.push(dep.message || `${req} is required when ${dep.key} is present`);
              if (this._abortEarly) break;
            }
          }
        }
        if (errors.length && this._abortEarly) break;
      }
    }
    if (!errors.length || !this._abortEarly) {
      for (const key of Object.keys(source)) {
        if (!(key in this._shape)) {
          if (this._strictUnknown) { errors.push(`${key}: is not allowed`); if (this._abortEarly) break; }
          else if (this._stripUnknown) { /* omit */ }
          else if (this._unknown) { out[key] = source[key]; }
        }
      }
    }
    if (errors.length) return this._buildResult(value, errors);
    return this._buildResult(out, []);
  }
}

/* ---------------- Alternatives ---------------- */
export class AlternativesSchema extends Schema {
  constructor() { super('alternatives'); this._alternatives = []; }
  _checkType() { return null; }
  try(...schemas) { this._alternatives = schemas.flat(); return this; }
  _resolveCond(alt, ctx) {
    if (!alt._conditional) return alt;
    const sibling = ctx.parent
      ? (alt.ref instanceof Ref ? alt.ref.resolve(ctx) : ctx.parent[alt.ref]) : undefined;
    const opts = alt.options || {};
    let match = true;
    if ('is' in opts) match = sibling === opts.is;
    else if ('not' in opts) match = sibling !== opts.not;
    return match ? (opts.then || null) : (opts.otherwise || null);
  }
  validate(value, ctx = {}) {
    if (!this._alternatives.length) return this._buildResult(value, []);
    const errors = [];
    for (const alt of this._alternatives) {
      const chosen = this._resolveCond(alt, ctx);
      if (!chosen) continue;
      const res = chosen.validate(value, ctx);
      if (res.valid) return res;
      errors.push(res.error);
    }
    return this._buildResult(value, [`Value did not match any alternative: ${errors.join(' | ')}`]);
  }
  async validateAsync(value, ctx = {}) {
    if (!this._alternatives.length) return this._buildResult(value, []);
    const errors = [];
    for (const alt of this._alternatives) {
      const chosen = this._resolveCond(alt, ctx);
      if (!chosen) continue;
      const res = await chosen.validateAsync(value, ctx);
      if (res.valid) return res;
      errors.push(res.error);
    }
    return this._buildResult(value, [`Value did not match any alternative: ${errors.join(' | ')}`]);
  }
}

/* ---------------- Any ---------------- */
export class AnySchema extends Schema {
  constructor() { super('any'); }
  valid(...values) {
    const flat = values.flat();
    return this._addRule('valid', v => flat.includes(v) ? true : `${this._label || 'Field'} must be one of the allowed values`);
  }
  invalid(...values) {
    const flat = values.flat();
    return this._addRule('invalid', v => !flat.includes(v) ? true : `${this._label || 'Field'} cannot be a disallowed value`);
  }
}

/* ---------------- Rule helpers ---------------- */
export function rule(schema) {
  return (val) => {
    const r = schema.validate(val);
    return r.valid || r.error;
  };
}
export function ruleAsync(schema) {
  return async (val) => {
    const r = await schema.validateAsync(val);
    return r.valid || r.error;
  };
}
export function rules(schema) { return [rule(schema)]; }
export function rulesAsync(schema) { return [ruleAsync(schema)]; }

/* ---------------- V factory ---------------- */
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

  assert(schema, value) {
    const r = schema.validate(value);
    if (!r.valid) throw new Error(r.error);
    return r.value;
  },
  async assertAsync(schema, value) {
    const r = await schema.validateAsync(value);
    if (!r.valid) throw new Error(r.error);
    return r.value;
  },
};

/* ---------------- Presets ---------------- */
export const presets = createPresets(V);
V.presets = presets;

/* ---------------- Named re-exports ---------------- */
export const {
  validate, validateAsync, bind,
  forVue, forReact, forSvelte, forSolid, forAngular, forAlpine, forVanilla,
  adapter, detectFramework, adapters,
} = _adapters;

export default V;
