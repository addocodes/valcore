/**
 * Valcore — framework adapters.
 * Zero dependencies. Pure functions the framework's runtime understands.
 *
 * UI-specific behavior is enabled by passing `{ ui: 'quasar' }`, `{ ui: 'vuetify' }`,
 * `{ ui: 'mui' }`, etc. The Layer 2 helpers in `integrations.js` set this automatically.
 */

/* ============================================================
 * Framework-agnostic core adapters
 * ============================================================ */

export function validate(schema, value, ctx) {
  return schema.validate(value, ctx);
}

export async function validateAsync(schema, value, ctx) {
  return schema.validateAsync(value, ctx);
}

export function rule(schema) {
  return (val) => {
    const r = schema.validate(val);
    return r.valid || r.error;
  };
}
export function rules(schema) { return [rule(schema)]; }

export function ruleAsync(schema) {
  return async (val) => {
    const r = await schema.validateAsync(val);
    return r.valid || r.error;
  };
}
export function rulesAsync(schema) { return [ruleAsync(schema)]; }

/* ============================================================
 * UI-library shape hints
 * ============================================================ */

function uiProps(ui, state, label) {
  const id = `${label || 'field'}-error`;
  const base = {
    'aria-invalid': state.valid ? 'false' : 'true',
    'aria-describedby': state.error ? id : undefined,
  };

  switch (ui) {
    // Vue 3 ecosystem
    case 'quasar':
      return { ...base, error: !state.valid, 'error-message': state.error };
    case 'vuetify':
      return { ...base, error: !state.valid, 'error-messages': state.error ? [state.error] : [] };
    case 'primevue':
      return { ...base, invalid: !state.valid };
    case 'element-plus':
      return { ...base, 'validate-event': false };
    case 'nuxt-ui':
      return { ...base, color: state.valid ? undefined : 'red', error: state.error };
    case 'ant-design-vue':
      return { ...base, status: state.valid ? undefined : 'error' };
    case 'reka-ui':
      return base;

    // React ecosystem
    case 'mui':
      return { ...base, error: !state.valid, helperText: state.error };
    case 'shadcn':
      return { ...base, className: state.valid ? undefined : 'border-red-500' };
    case 'mantine':
      return { ...base, error: state.error };
    case 'chakra':
      return { ...base, isInvalid: !state.valid };
    case 'antd':
      return { ...base, status: state.valid ? undefined : 'error' };
    case 'headless-ui':
    case 'radix':
    case 'preact':
      return base;
    case 'react-bootstrap':
      return { ...base, isInvalid: !state.valid };

    // Svelte / Solid / Angular / Alpine
    case 'shadcn-svelte':
    case 'flowbite-svelte':
    case 'bits-ui':
    case 'park-ui':
    case 'kobalte':
    case 'corvu':
    case 'suid':
    case 'angular-material':
    case 'primeng':
    case 'angular-cdk':
    case 'alpine':
    case 'vanilla':
      return base;
    case 'skeleton':
      return { ...base, invalid: !state.valid };
    case 'ng-zorro':
      return { ...base, nzStatus: state.valid ? undefined : 'error' };

    default:
      return base;
  }
}

/* ============================================================
 * bind — framework-agnostic
 * ============================================================ */

export function bind(schema, options = {}) {
  const { value, id = 'field', abortEarly = true, label, transform } = options;
  const s = abortEarly === true ? schema : schema.abortEarly(false);
  const state = { value, error: null, errors: [], valid: true, touched: false };

  const evaluate = (v) => {
    const input = transform ? transform(v) : v;
    const r = s.validate(input);
    state.value = input;
    state.valid = r.valid;
    state.error = r.error;
    state.errors = r.errors;
    return r;
  };

  if (value !== undefined) {
    try { evaluate(value); } catch { /* async rules — defer to validateAsync */ }
  }

  return {
    validate: (v) => evaluate(v),
    validateAsync: async (v) => {
      const r = await s.validateAsync(v);
      state.value = r.value;
      state.valid = r.valid;
      state.error = r.error;
      state.errors = r.errors;
      return r;
    },
    rule: (v) => { const r = evaluate(v); return r.valid || r.error; },
    rules: [(v) => { const r = evaluate(v); return r.valid || r.error; }],
    get state() { return { ...state }; },
    inputProps: {
      id,
      'aria-invalid': state.valid ? 'false' : 'true',
      'aria-describedby': state.error ? `${id}-error` : undefined,
      name: label || id,
    },
    errorProps: {
      id: `${id}-error`,
      role: 'alert',
      'aria-live': 'polite',
      children: state.error,
    },
    get error() { return state.error; },
    get errors() { return [...state.errors]; },
    get valid() { return state.valid; },
  };
}

/* ============================================================
 * Vue 3
 * ============================================================ */

export function forVue(schema, valueRef, opts = {}) {
  if (!valueRef || typeof valueRef !== 'object' || !('value' in valueRef)) {
    throw new Error('V.forVue(schema, valueRef) requires a Vue `ref()` as the second argument');
  }
  const s = opts.abortEarly === false ? schema.abortEarly(false) : schema;
  const ui = opts.ui || 'vue';
  const safe = (v) => {
    try { return s.validate(v); }
    catch { return { valid: true, error: null, errors: [], details: [], value: v }; }
  };
  const out = {
    get error() { return safe(valueRef.value).error; },
    get errors() { return safe(valueRef.value).errors; },
    get valid() { return safe(valueRef.value).valid; },
    get value() { return valueRef.value; },
    set value(v) { valueRef.value = v; },
    rules: [() => { const r = safe(valueRef.value); return r.valid || r.error; }],
    inputProps: uiProps(ui, safe(valueRef.value), opts.label),
    errorProps: { id: `${opts.label || 'field'}-error`, role: 'alert' },
    check: (v) => safe(v),
  };
  if (opts.vue && typeof opts.vue.computed === 'function') {
    const { computed } = opts.vue;
    out.error  = computed(() => safe(valueRef.value).error);
    out.errors = computed(() => safe(valueRef.value).errors);
    out.valid  = computed(() => safe(valueRef.value).valid);
    out.inputProps = computed(() => uiProps(ui, safe(valueRef.value), opts.label));
  }
  return out;
}

/* ============================================================
 * React
 * ============================================================ */

export function forReact(schema, value, opts = {}) {
  const s = opts.abortEarly === false ? schema.abortEarly(false) : schema;
  const ui = opts.ui || 'react';
  const state = { value, error: null, errors: [], valid: true };

  const syncValidate = (v) => {
    try {
      const r = s.validate(v);
      state.value = v;
      state.error = r.error;
      state.errors = r.errors;
      state.valid = r.valid;
      return r;
    } catch {
      state.value = v;
      return { valid: true, error: null, errors: [], details: [], value: v };
    }
  };

  if (value !== undefined) syncValidate(value);

  return {
    state,
    validate: syncValidate,
    validateAsync: async (v) => {
      const res = await s.validateAsync(v);
      state.value = res.value;
      state.error = res.error;
      state.errors = res.errors;
      state.valid = res.valid;
      return res;
    },
    get error() { return state.error; },
    get errors() { return state.errors; },
    get valid() { return state.valid; },
    onChange: (e) => {
      const v = e && e.target ? e.target.value : e;
      if (opts.onChange) opts.onChange(v);
      syncValidate(v);
    },
    onBlur: (e) => {
      const v = e && e.target ? e.target.value : e;
      syncValidate(v);
    },
    inputProps: uiProps(ui, state, opts.label),
    errorProps: { id: `${opts.label || 'field'}-error`, role: 'alert', 'aria-live': 'polite' },
  };
}

/* ============================================================
 * Svelte
 * ============================================================ */

export function forSvelte(schema, opts = {}) {
  const s = opts.abortEarly === false ? schema.abortEarly(false) : schema;
  const ui = opts.ui || 'svelte';
  let value = opts.value ?? undefined;
  let result = { valid: true, error: null, errors: [], details: [], value };

  const trySync = (v) => {
    try { return s.validate(v); }
    catch { return { valid: true, error: null, errors: [], details: [], value: v }; }
  };

  if (value !== undefined) result = trySync(value);

  const subscribers = new Set();
  const notify = () => { for (const fn of subscribers) fn({ value, ...result }); };

  return {
    subscribe(fn) {
      subscribers.add(fn);
      fn({ value, ...result });
      return () => subscribers.delete(fn);
    },
    set(v) { value = v; result = trySync(v); notify(); },
    update(fn) { value = fn(value); result = trySync(value); notify(); return value; },
    async setAsync(v) { value = v; result = await s.validateAsync(v); notify(); },
    get value() { return value; },
    get error() { return result.error; },
    get errors() { return result.errors; },
    get valid() { return result.valid; },
    get inputProps() { return uiProps(ui, result, opts.label); },
  };
}

/* ============================================================
 * Solid
 * ============================================================ */

export function forSolid(schema, valueSignal, opts = {}) {
  const s = opts.abortEarly === false ? schema.abortEarly(false) : schema;
  const ui = opts.ui || 'solid';
  const [getValue, setValue] = valueSignal;
  const safe = (v) => {
    try { return s.validate(v); }
    catch { return { valid: true, error: null, errors: [], details: [], value: v }; }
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
    inputProps: () => uiProps(ui, current(), opts.label),
    errorProps: () => ({ id: `${opts.label || 'field'}-error`, role: 'alert' }),
  };
}

/* ============================================================
 * Angular
 * ============================================================ */

export function forAngular(schema, opts = {}) {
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
      if (control && control.controls) {
        for (const key of Object.keys(control.controls)) value[key] = control.controls[key].value;
      }
      return safeFn(value);
    },
  };
}

/* ============================================================
 * Alpine.js
 * ============================================================ */

export function forAlpine(schema, opts = {}) {
  const s = opts.abortEarly === false ? schema.abortEarly(false) : schema;
  return {
    validate: (v) => {
      try { const r = s.validate(v); return r.valid ? true : r.error; }
      catch { return true; }
    },
    xData: (initialValue = '') => ({
      value: initialValue, error: null, errors: [], valid: true,
      validate() {
        try {
          const r = s.validate(this.value);
          this.error = r.error; this.errors = r.errors; this.valid = r.valid;
          return r.valid;
        } catch { return true; }
      },
      async validateAsync() {
        const r = await s.validateAsync(this.value);
        this.error = r.error; this.errors = r.errors; this.valid = r.valid;
        return r.valid;
      },
      init() { this.validate(); },
    }),
    xModel: () => ({ 'x-model': 'value', 'x-on:blur': 'validate()' }),
  };
}

/* ============================================================
 * Vanilla HTML
 * ============================================================ */

export function forVanilla(schema, inputEl, opts = {}) {
  if (!inputEl || typeof inputEl.addEventListener !== 'function') {
    throw new Error('V.forVanilla(schema, inputEl) requires an HTML input element');
  }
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
    catch { return { valid: true, error: null, errors: [], details: [], value: inputEl.value }; }
  };
  const onInput = () => show(safeSync());
  inputEl.addEventListener('input', onInput);
  inputEl.addEventListener('blur', onInput);
  show(safeSync());
  return {
    validate: () => show(safeSync()),
    validateAsync: async () => show(await s.validateAsync(inputEl.value)),
    destroy: () => {
      inputEl.removeEventListener('input', onInput);
      inputEl.removeEventListener('blur', onInput);
    },
  };
}

/* ============================================================
 * Autodetect
 * ============================================================ */

export function detectFramework(scope = typeof globalThis !== 'undefined' ? globalThis : undefined) {
  if (!scope) return 'vanilla';
  if (scope.__VUE__ || scope.__VUE_DEVTOOLS_GLOBAL_HOOK__) return 'vue';
  if (scope.__REACT_DEVTOOLS_GLOBAL_HOOK__) return 'react';
  if (scope.__SVELTE__) return 'svelte';
  if (scope.__SOLID__) return 'solid';
  if (scope.ng) return 'angular';
  if (scope.Alpine) return 'alpine';
  if (typeof scope.Deno !== 'undefined') return 'vanilla';
  if (typeof scope.Bun !== 'undefined') return 'vanilla';
  return 'vanilla';
}

export function adapter(schema, valueOrRef, opts = {}) {
  const framework = opts.framework || detectFramework();
  switch (framework) {
    case 'vue':     return forVue(schema, valueOrRef, opts);
    case 'react':   return forReact(schema, valueOrRef, opts);
    case 'svelte':  return forSvelte(schema, { ...opts, value: valueOrRef });
    case 'solid':   return forSolid(schema, valueOrRef, opts);
    case 'angular': return forAngular(schema, opts);
    case 'alpine':  return forAlpine(schema, opts);
    case 'vanilla': return forVanilla(schema, valueOrRef, opts);
    default:        return bind(schema, { ...opts, value: valueOrRef });
  }
}

export const adapters = {
  bind, validate, validateAsync, rule, rules, ruleAsync, rulesAsync,
  forVue, forReact, forSvelte, forSolid, forAngular, forAlpine, forVanilla,
  detectFramework, adapter,
};
