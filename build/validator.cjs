/**
 * Valcore — CommonJS build.
 * Zero dependencies. No build step required.
 */
'use strict';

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

/* ---------------- Ref ---------------- */
class Ref {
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
const ref = (path, options) => new Ref(path, options);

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

/* ============================================================
 * Base Schema
 * ============================================================ */
class Schema {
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

/* ============================================================
 * String
 * ============================================================ */
class StringSchema extends Schema {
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

/* ============================================================
 * Number
 * ============================================================ */
class NumberSchema extends Schema {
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

/* ============================================================
 * Boolean
 * ============================================================ */
class BooleanSchema extends Schema {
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

/* ============================================================
 * Date
 * ============================================================ */
class DateSchema extends Schema {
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

/* ============================================================
 * Array
 * ============================================================ */
class ArraySchema extends Schema {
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

/* ============================================================
 * Object
 * ============================================================ */
class ObjectSchema extends Schema {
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

/* ============================================================
 * Alternatives
 * ============================================================ */
class AlternativesSchema extends Schema {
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

/* ============================================================
 * Any
 * ============================================================ */
class AnySchema extends Schema {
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

/* ============================================================
 * Rule helpers
 * ============================================================ */
function rule(schema) {
  return (val) => {
    const r = schema.validate(val);
    return r.valid || r.error;
  };
}
function ruleAsync(schema) {
  return async (val) => {
    const r = await schema.validateAsync(val);
    return r.valid || r.error;
  };
}
function rules(schema) { return [rule(schema)]; }
function rulesAsync(schema) { return [ruleAsync(schema)]; }

/* ============================================================
 * Framework adapters — declared BEFORE V so V can reference them
 * ============================================================ */
function _validate(schema, value, ctx) { return schema.validate(value, ctx); }
async function _validateAsync(schema, value, ctx) { return schema.validateAsync(value, ctx); }
function _bind(schema, options = {}) {
  const { value, id = 'field', abortEarly = true, label, transform } = options;
  const s = abortEarly === true ? schema : schema.abortEarly(false);
  const state = { value, error: null, errors: [], valid: true, touched: false };
  const evaluate = (v) => {
    const input = transform ? transform(v) : v;
    const r = s.validate(input);
    Object.assign(state, { value: input, valid: r.valid, error: r.error, errors: r.errors });
    return r;
  };
  if (value !== undefined) {
    try { evaluate(value); } catch { /* async rules — defer */ }
  }
  return {
    validate: (v) => evaluate(v),
    validateAsync: async (v) => { const r = await s.validateAsync(v); Object.assign(state, { value: r.value, valid: r.valid, error: r.error, errors: r.errors }); return r; },
    rule: (v) => { const r = evaluate(v); return r.valid || r.error; },
    rules: [(v) => { const r = evaluate(v); return r.valid || r.error; }],
    get state() { return { ...state }; },
    inputProps: { id, 'aria-invalid': state.valid ? 'false' : 'true', 'aria-describedby': state.error ? `${id}-error` : undefined, name: label || id },
    errorProps: { id: `${id}-error`, role: 'alert', 'aria-live': 'polite' },
    get error() { return state.error; },
    get errors() { return [...state.errors]; },
    get valid() { return state.valid; },
  };
}
function _forVue(schema, valueRef, opts = {}) {
  if (!valueRef || typeof valueRef !== 'object' || !('value' in valueRef)) {
    throw new Error('V.forVue(schema, valueRef) requires a Vue `ref()` as the second argument');
  }
  const s = opts.abortEarly === false ? schema.abortEarly(false) : schema;
  const safe = (v) => {
    try { return s.validate(v); }
    catch { return { valid: true, error: null, errors: [], value: v }; }
  };
  const out = {
    get error() { return safe(valueRef.value).error; },
    get errors() { return safe(valueRef.value).errors; },
    get valid() { return safe(valueRef.value).valid; },
    get value() { return valueRef.value; },
    set value(v) { valueRef.value = v; },
    rules: [() => { const r = safe(valueRef.value); return r.valid || r.error; }],
    inputProps: { 'aria-invalid': !safe(valueRef.value).valid, 'aria-describedby': safe(valueRef.value).error ? `${opts.label || 'field'}-error` : undefined },
    errorProps: { id: `${opts.label || 'field'}-error`, role: 'alert' },
    check: (v) => safe(v),
  };
  if (opts.vue && typeof opts.vue.computed === 'function') {
    const { computed } = opts.vue;
    out.error  = computed(() => safe(valueRef.value).error);
    out.errors = computed(() => safe(valueRef.value).errors);
    out.valid  = computed(() => safe(valueRef.value).valid);
  }
  return out;
}
function _forReact(schema, value, opts = {}) {
  const s = opts.abortEarly === false ? schema.abortEarly(false) : schema;
  const state = { value, error: null, errors: [], valid: true };
  const syncValidate = (v) => {
    try {
      const r = s.validate(v);
      Object.assign(state, { value: v, error: r.error, errors: r.errors, valid: r.valid });
      return r;
    } catch {
      state.value = v;
      return { valid: true, error: null, errors: [], value: v };
    }
  };
  if (value !== undefined) syncValidate(value);
  return {
    state,
    validate: syncValidate,
    validateAsync: async (v) => {
      const res = await s.validateAsync(v);
      Object.assign(state, { value: res.value, error: res.error, errors: res.errors, valid: res.valid });
      return res;
    },
    get error() { return state.error; },
    get errors() { return state.errors; },
    get valid() { return state.valid; },
    onChange: (e) => { const v = e && e.target ? e.target.value : e; if (opts.onChange) opts.onChange(v); syncValidate(v); },
    onBlur: (e) => { const v = e && e.target ? e.target.value : e; syncValidate(v); },
    inputProps: { 'aria-invalid': !state.valid, 'aria-describedby': state.error ? `${opts.label || 'field'}-error` : undefined, name: opts.label },
    errorProps: { id: `${opts.label || 'field'}-error`, role: 'alert', 'aria-live': 'polite' },
  };
}
function _forSvelte(schema, opts = {}) {
  const s = opts.abortEarly === false ? schema.abortEarly(false) : schema;
  let value = opts.value ?? undefined;
  const trySync = (v) => {
    try { return s.validate(v); }
    catch { return { valid: true, error: null, errors: [], value: v }; }
  };
  let result = { valid: true, error: null, errors: [], value };
  if (value !== undefined) result = trySync(value);
  const subs = new Set();
  const notify = () => { for (const fn of subs) fn({ value, ...result }); };
  return {
    subscribe(fn) { subs.add(fn); fn({ value, ...result }); return () => subs.delete(fn); },
    set(v) { value = v; result = trySync(v); notify(); },
    update(fn) { value = fn(value); result = trySync(value); notify(); return value; },
    async setAsync(v) { value = v; result = await s.validateAsync(v); notify(); },
    get value() { return value; },
    get error() { return result.error; },
    get errors() { return result.errors; },
    get valid() { return result.valid; },
  };
}
function _forSolid(schema, valueSignal, opts = {}) {
  const s = opts.abortEarly === false ? schema.abortEarly(false) : schema;
  const [getValue, setValue] = valueSignal;
  const safe = (v) => {
    try { return s.validate(v); }
    catch { return { valid: true, error: null, errors: [], value: v }; }
  };
  const current = () => safe(getValue());
  return {
    get value() { return getValue(); },
    set value(v) { setValue(v); },
    get error() { return current().error; },
    get errors() { return current().errors; },
    get valid() { return current().valid; },
    validate: (v) => s.validate(v),
    validateAsync: (v) => s.validateAsync(v),
    set: (v) => setValue(v),
    inputProps: () => ({ 'aria-invalid': !current().valid, 'aria-describedby': current().error ? `${opts.label || 'field'}-error` : undefined }),
    errorProps: () => ({ id: `${opts.label || 'field'}-error`, role: 'alert' }),
  };
}
function _forAngular(schema, opts = {}) {
  const s = opts.abortEarly === false ? schema.abortEarly(false) : schema;
  const safeFn = (v) => {
    try {
      const r = s.validate(v);
      return r.valid ? null : { valcore: { error: r.error, errors: r.errors } };
    } catch { return null; }
  };
  return {
    validate: (control) => (control && 'value' in control) ? safeFn(control.value) : null,
    validatorFn: () => (control) => safeFn(control.value),
    validateAsync: () => async (control) => {
      const r = await s.validateAsync(control.value);
      return r.valid ? null : { valcore: { error: r.error, errors: r.errors } };
    },
    groupValidatorFn: () => (control) => {
      const value = {};
      if (control && control.controls) for (const key of Object.keys(control.controls)) value[key] = control.controls[key].value;
      return safeFn(value);
    },
  };
}
function _forAlpine(schema, opts = {}) {
  const s = opts.abortEarly === false ? schema.abortEarly(false) : schema;
  return {
    validate: (v) => { try { const r = s.validate(v); return r.valid ? true : r.error; } catch { return true; } },
    xData: (initialValue = '') => ({
      value: initialValue, error: null, errors: [], valid: true,
      validate() {
        try { const r = s.validate(this.value); this.error = r.error; this.errors = r.errors; this.valid = r.valid; return r.valid; }
        catch { return true; }
      },
      async validateAsync() { const r = await s.validateAsync(this.value); this.error = r.error; this.errors = r.errors; this.valid = r.valid; return r.valid; },
      init() { this.validate(); },
    }),
    xModel: () => ({ 'x-model': 'value', 'x-on:blur': 'validate()' }),
  };
}
function _forVanilla(schema, inputEl, opts = {}) {
  if (!inputEl || typeof inputEl.addEventListener !== 'function') throw new Error('V.forVanilla(schema, inputEl) requires an HTML input element');
  const s = opts.abortEarly === false ? schema.abortEarly(false) : schema;
  const id = inputEl.id || `valcore-${Math.random().toString(36).slice(2, 8)}`;
  inputEl.id = id;
  const doc = inputEl.ownerDocument || (typeof document !== 'undefined' ? document : null);
  if (!doc) throw new Error('V.forVanilla requires a document context');
  let errorEl = doc.getElementById(`${id}-error`);
  if (!errorEl) {
    errorEl = doc.createElement('span');
    errorEl.id = `${id}-error`;
    errorEl.className = 'valcore-error';
    errorEl.setAttribute('role', 'alert');
    errorEl.setAttribute('aria-live', 'polite');
    inputEl.insertAdjacentElement('afterend', errorEl);
  }
  const show = (r) => {
    inputEl.setAttribute('aria-invalid', String(!r.valid));
    inputEl.setAttribute('aria-describedby', r.error ? `${id}-error` : '');
    errorEl.textContent = r.error || '';
    errorEl.style.display = r.error ? '' : 'none';
  };
  const safeSync = () => {
    try { return s.validate(inputEl.value); }
    catch { return { valid: true, error: null, errors: [], value: inputEl.value }; }
  };
  const onInput = () => show(safeSync());
  inputEl.addEventListener('input', onInput);
  inputEl.addEventListener('blur', onInput);
  show(safeSync());
  return {
    validate: () => show(safeSync()),
    validateAsync: async () => show(await s.validateAsync(inputEl.value)),
    destroy: () => { inputEl.removeEventListener('input', onInput); inputEl.removeEventListener('blur', onInput); },
  };
}
function _detectFramework(scope) {
  scope = scope || (typeof globalThis !== 'undefined' ? globalThis : undefined);
  if (!scope) return 'vanilla';
  if (scope.__VUE__ || scope.__VUE_DEVTOOLS_GLOBAL_HOOK__) return 'vue';
  if (scope.__REACT_DEVTOOLS_GLOBAL_HOOK__) return 'react';
  if (scope.__SVELTE__) return 'svelte';
  if (scope.__SOLID__) return 'solid';
  if (scope.ng) return 'angular';
  if (scope.Alpine) return 'alpine';
  return 'vanilla';
}
function _adapter(schema, valueOrRef, opts = {}) {
  const fw = opts.framework || _detectFramework();
  switch (fw) {
    case 'vue':     return _forVue(schema, valueOrRef, opts);
    case 'react':   return _forReact(schema, valueOrRef, opts);
    case 'svelte':  return _forSvelte(schema, { ...opts, value: valueOrRef });
    case 'solid':   return _forSolid(schema, valueOrRef, opts);
    case 'angular': return _forAngular(schema, opts);
    case 'alpine':  return _forAlpine(schema, opts);
    case 'vanilla': return _forVanilla(schema, valueOrRef, opts);
    default:        return _bind(schema, { ...opts, value: valueOrRef });
  }
}
const _adaptersObj = {
  validate: _validate, validateAsync: _validateAsync, bind: _bind,
  forVue: _forVue, forReact: _forReact, forSvelte: _forSvelte,
  forSolid: _forSolid, forAngular: _forAngular, forAlpine: _forAlpine, forVanilla: _forVanilla,
  adapter: _adapter, detectFramework: _detectFramework,
};

/* ============================================================
 * V factory (adapter references resolved via _adaptersObj above)
 * ============================================================ */
const V = {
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

  validate: _validate,
  validateAsync: _validateAsync,
  bind: _bind,

  forVue: _forVue,
  forReact: _forReact,
  forSvelte: _forSvelte,
  forSolid: _forSolid,
  forAngular: _forAngular,
  forAlpine: _forAlpine,
  forVanilla: _forVanilla,

  adapter: _adapter,
  detectFramework: _detectFramework,
  adapters: _adaptersObj,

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

/* ============================================================
 * Presets
 * ============================================================ */
function createPresets(V) {
  const email = V.string().required('Email is required').email('Please enter a valid email').label('Email');
  const password = V.string().required('Password is required').password(8).label('Password');
  const fullName = V.string()
    .required('Full name is required')
    .words({ min: 2, max: 4 }).min(2).max(30)
    .wordPattern(/^[A-Za-z][A-Za-z'-]*$/, 'Names may only contain letters, hyphens, and apostrophes')
    .label('Full name');
  const firstName = V.string().required('First name is required').min(2).max(30).label('First name');
  const lastName  = V.string().required('Last name is required').min(2).max(30).label('Last name');
  const username  = V.string().required('Username is required').min(3).max(20).alphanum().label('Username');
  const age       = V.number().required('Age is required').integer().min(18, 'You must be at least 18 years old').max(120).label('Age');
  const role      = V.string().required('Role is required').valid('user', 'admin').label('Role');
  const phone     = V.string().required('Phone is required').pattern(/^\+?\d{7,15}$/, 'Please enter a valid phone number').label('Phone');
  const url       = V.string().url('Please enter a valid URL').label('Website');
  const uuid      = V.string().required().uuid('Please enter a valid UUID').label('ID');
  const website   = V.string().url('Please enter a valid URL').label('Website');
  const notes     = V.string().max(500, 'Notes must be at most 500 characters').label('Notes');
  const slug      = V.string().required().min(2).max(80).pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase words separated by hyphens').label('Slug');
  const token     = V.string().required().min(16, 'Token is too short').label('Token');
  const pin       = V.string().required().pattern(/^\d{4,8}$/, 'PIN must be 4–8 digits').label('PIN');
  const otp       = V.string().required().pattern(/^\d{6}$/, 'Code must be 6 digits').label('Verification code');
  const dob       = V.date().required('Date of birth is required').past('Date of birth must be in the past').label('Date of birth');
  const country   = V.string().required().min(2).label('Country');
  const postalCode = V.string().required().min(3).max(10).alphanum().label('Postal code');
  const addressLine = V.string().required().min(5).max(120).label('Address');
  const city      = V.string().required().min(2).max(60).wordPattern(/^[A-Za-z .'-]+$/, 'Invalid city name').label('City');
  const state     = V.string().min(2).max(60).label('State / Province');
  const terms     = V.boolean().truthy(true, 'true').required('You must accept the terms').label('Terms');

  const fields = {
    email, password, fullName, firstName, lastName,
    username, age, role, phone, url, uuid, website, notes,
    slug, token, pin, otp, dob, country, postalCode,
    addressLine, city, state, terms,
  };

  const loginForm = (o = {}) => V.object({
    email: fields.email,
    password: V.string().required('Password is required').min(1, 'Password is required').label('Password'),
    ...o,
  }).strict();
  const registerForm = (o = {}) => V.object({
    fullName: fields.fullName, email: fields.email, password: fields.password,
    confirm: V.string().required('Please confirm your password').custom((v, ctx) => v === ctx.parent.password || 'Passwords do not match').label('Confirm password'),
    age: fields.age, role: fields.role, terms: fields.terms, ...o,
  }).abortEarly(false).strict();
  const signupForm = (o = {}) => registerForm(o);
  const resetPasswordForm = (o = {}) => V.object({ email: fields.email, ...o }).strict();
  const changePasswordForm = (o = {}) => V.object({
    current: V.string().required('Current password is required').label('Current password'),
    password: fields.password,
    confirm: V.string().required('Please confirm your password').custom((v, ctx) => v === ctx.parent.password || 'Passwords do not match').label('Confirm password'),
    ...o,
  }).abortEarly(false).strict();
  const profileForm = (o = {}) => V.object({ fullName: fields.fullName, email: fields.email, phone: fields.phone, website: fields.website, notes: fields.notes, ...o }).strict();
  const addressForm = (o = {}) => V.object({ addressLine: fields.addressLine, city: fields.city, state: fields.state, postalCode: fields.postalCode, country: fields.country, ...o }).abortEarly(false).strict();
  const contactForm = (o = {}) => V.object({
    name: fields.fullName, email: fields.email,
    subject: V.string().required().min(2).max(120).label('Subject'),
    message: V.string().required().min(10, 'Message must be at least 10 characters').max(2000).label('Message'),
    ...o,
  }).abortEarly(false).strict();
  const otpForm = (o = {}) => V.object({ otp: fields.otp, ...o }).strict();
  const twoFactorForm = (o = {}) => V.object({ otp: fields.otp, remember: V.boolean().optional().label('Remember this device'), ...o }).strict();
  const checkoutForm = (o = {}) => V.object({
    fullName: fields.fullName, email: fields.email, phone: fields.phone,
    cardNumber: V.string().required('Card number is required').creditCard('Invalid card number').label('Card number'),
    cardExpiry: V.string().required('Expiry is required').pattern(/^(0[1-9]|1[0-2])\/\d{2}$/, 'Use MM/YY').label('Expiry'),
    cardCvc: V.string().required('CVC is required').pattern(/^\d{3,4}$/, 'CVC must be 3–4 digits').label('CVC'),
    addressLine: fields.addressLine, city: fields.city, postalCode: fields.postalCode, country: fields.country,
    ...o,
  }).abortEarly(false).strict();
  const apiKeyForm = (o = {}) => V.object({
    label: V.string().required().min(2).max(40).label('Label'),
    token: fields.token,
    expiresAt: V.date().optional().future('Expiry must be in the future').label('Expires at'),
    ...o,
  }).strict();
  const toRulesMap = (shapeOrSchema) => {
    const map = {};
    const shape = shapeOrSchema && shapeOrSchema._shape ? shapeOrSchema._shape : shapeOrSchema;
    for (const key of Object.keys(shape)) map[key] = V.rules(shape[key]);
    return map;
  };
  const toAsyncRulesMap = (shapeOrSchema) => {
    const map = {};
    const shape = shapeOrSchema && shapeOrSchema._shape ? shapeOrSchema._shape : shapeOrSchema;
    for (const key of Object.keys(shape)) map[key] = V.rulesAsync(shape[key]);
    return map;
  };
  const userShape = () => ({
    email: fields.email, password: fields.password, fullName: fields.fullName,
    age: fields.age, role: fields.role,
  });
  const userForm = (o = {}) => V.object({ ...userShape(), ...o }).strict();
  return {
    ...fields,
    loginForm, registerForm, signupForm, resetPasswordForm,
    changePasswordForm, profileForm, addressForm, contactForm,
    otpForm, twoFactorForm, checkoutForm, apiKeyForm,
    userShape, userForm, toRulesMap, toAsyncRulesMap,
  };
}

const _presets = createPresets(V);
V.presets = _presets;

/* ============================================================
 * Exports
 * ============================================================ */
module.exports = V;
module.exports.V = V;
module.exports.default = V;
module.exports.Ref = Ref;
module.exports.Schema = Schema;
module.exports.StringSchema = StringSchema;
module.exports.NumberSchema = NumberSchema;
module.exports.BooleanSchema = BooleanSchema;
module.exports.DateSchema = DateSchema;
module.exports.ArraySchema = ArraySchema;
module.exports.ObjectSchema = ObjectSchema;
module.exports.AlternativesSchema = AlternativesSchema;
module.exports.AnySchema = AnySchema;
module.exports.rule = rule;
module.exports.rules = rules;
module.exports.ruleAsync = ruleAsync;
module.exports.rulesAsync = rulesAsync;
module.exports.ref = ref;
module.exports.presets = _presets;
module.exports.createPresets = createPresets;
Object.assign(module.exports, _adaptersObj);
