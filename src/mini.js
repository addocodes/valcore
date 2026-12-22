/**
 * Valcore — functional, tree-shakable mini API.
 * Pure functions. No classes. No chainable methods.
 */

/* ---------- descriptor factories ---------- */
export const string  = () => ({ kind: 'string',  rules: [] });
export const number  = () => ({ kind: 'number',  rules: [] });
export const boolean = () => ({ kind: 'boolean', rules: [] });
export const date    = () => ({ kind: 'date',    rules: [] });
export const array   = (item) => ({ kind: 'array', item, rules: [] });
export const object  = (shape) => ({ kind: 'object', shape, rules: [] });
export const any     = () => ({ kind: 'any',     rules: [] });

/* ---------- composable rule operators ---------- */
const push = (desc, rule) => ({ ...desc, rules: [...desc.rules, rule] });

export const required   = (msg) => (d) => push(d, { type: 'required', msg });
export const min        = (n, msg) => (d) => push(d, { type: 'min', n, msg });
export const max        = (n, msg) => (d) => push(d, { type: 'max', n, msg });
export const length     = (n, msg) => (d) => push(d, { type: 'length', n, msg });
export const pattern    = (re, msg) => (d) => push(d, { type: 'pattern', re, msg });
export const email      = (msg) => (d) => push(d, { type: 'email', msg });
export const url        = (msg) => (d) => push(d, { type: 'url', msg });
export const uuid       = (msg) => (d) => push(d, { type: 'uuid', msg });
export const alphanum   = (msg) => (d) => push(d, { type: 'alphanum', msg });
export const integer    = (msg) => (d) => push(d, { type: 'integer', msg });
export const positive   = (msg) => (d) => push(d, { type: 'positive', msg });
export const negative   = (msg) => (d) => push(d, { type: 'negative', msg });
export const multiple   = (n, msg) => (d) => push(d, { type: 'multiple', n, msg });
export const port       = (msg) => (d) => push(d, { type: 'port', msg });
export const past       = (msg) => (d) => push(d, { type: 'past', msg });
export const future     = (msg) => (d) => push(d, { type: 'future', msg });
export const iso        = (msg) => (d) => push(d, { type: 'iso', msg });
export const oneOf      = (values, msg) => (d) => push(d, { type: 'oneOf', values, msg });
export const notIn      = (values, msg) => (d) => push(d, { type: 'notIn', values, msg });
export const items      = (schema) => (d) => push(d, { type: 'items', schema });
export const unique     = (msg) => (d) => push(d, { type: 'unique', msg });
export const strict     = (d) => push(d, { type: 'strict' });

/* ---------- pipe ---------- */
export const pipe = (base, ...ops) => ops.reduce((d, op) => op(d), base);

/* ---------- validator ---------- */
export function toValidator(desc) {
  return (value) => {
    const errors = [];
    const details = [];
    const typeErr = checkKind(desc.kind, value);
    if (typeErr) { errors.push(typeErr); details.push({ message: typeErr }); return { valid: false, error: typeErr, errors, details, value }; }
    for (const rule of desc.rules) {
      const r = applyRule(rule, value);
      if (r !== true) { errors.push(r); details.push({ code: rule.type, message: r }); return { valid: false, error: r, errors, details, value }; }
    }
    return { valid: true, error: null, errors: [], details: [], value };
  };
}

function checkKind(kind, v) {
  if (kind === 'string'  && typeof v !== 'string') return 'Must be a string';
  if (kind === 'number'  && (typeof v !== 'number' || Number.isNaN(v))) return 'Must be a number';
  if (kind === 'boolean' && typeof v !== 'boolean') return 'Must be a boolean';
  if (kind === 'date'    && isNaN(new Date(v).getTime())) return 'Must be a valid date';
  if (kind === 'array'   && !Array.isArray(v)) return 'Must be an array';
  if (kind === 'object'  && (typeof v !== 'object' || v === null || Array.isArray(v))) return 'Must be an object';
  return null;
}

function applyRule(rule, v) {
  switch (rule.type) {
    case 'required': return (v !== undefined && v !== null && v !== '') ? true : (rule.msg || 'Required');
    case 'min': return (typeof v === 'number' ? v >= rule.n : v.length >= rule.n) ? true : (rule.msg || `Min ${rule.n}`);
    case 'max': return (typeof v === 'number' ? v <= rule.n : v.length <= rule.n) ? true : (rule.msg || `Max ${rule.n}`);
    case 'length': return v.length === rule.n ? true : (rule.msg || `Length ${rule.n}`);
    case 'pattern': return rule.re.test(v) ? true : (rule.msg || 'Invalid format');
    case 'email': return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? true : (rule.msg || 'Invalid email');
    case 'url': return /^(https?:\/\/)[^\s/$.?#].[^\s]*$/i.test(v) ? true : (rule.msg || 'Invalid URL');
    case 'uuid': return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v) ? true : (rule.msg || 'Invalid UUID');
    case 'alphanum': return /^[a-zA-Z0-9]+$/.test(v) ? true : (rule.msg || 'Alphanumeric only');
    case 'integer': return Number.isInteger(v) ? true : (rule.msg || 'Must be an integer');
    case 'positive': return v > 0 ? true : (rule.msg || 'Must be positive');
    case 'negative': return v < 0 ? true : (rule.msg || 'Must be negative');
    case 'multiple': return v % rule.n === 0 ? true : (rule.msg || `Multiple of ${rule.n}`);
    case 'port': return Number.isInteger(v) && v >= 1 && v <= 65535 ? true : (rule.msg || 'Invalid port');
    case 'past': return new Date(v).getTime() < Date.now() ? true : (rule.msg || 'Must be in the past');
    case 'future': return new Date(v).getTime() > Date.now() ? true : (rule.msg || 'Must be in the future');
    case 'iso': return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(String(v)) ? true : (rule.msg || 'ISO 8601');
    case 'oneOf': return rule.values.includes(v) ? true : (rule.msg || `One of: ${rule.values.join(', ')}`);
    case 'notIn': return !rule.values.includes(v) ? true : (rule.msg || `Cannot be: ${rule.values.join(', ')}`);
    case 'items': {
      const validator = toValidator(rule.schema);
      for (let i = 0; i < v.length; i++) {
        const r = validator(v[i]);
        if (!r.valid) return `Item ${i + 1}: ${r.error}`;
      }
      return true;
    }
    case 'unique': {
      const seen = new Set();
      for (const item of v) {
        const k = typeof item === 'object' ? JSON.stringify(item) : item;
        if (seen.has(k)) return rule.msg || 'Unique items only';
        seen.add(k);
      }
      return true;
    }
    case 'strict': return true;
    default: return true;
  }
}
