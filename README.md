# Valcore

> Chainable validation for **every JavaScript framework and runtime** — Node.js, browsers, Vue, Quasar, Vuetify, React, Next.js, Svelte, SvelteKit, Solid, Angular, Alpine.js, vanilla HTML, Express, NestJS.
>
> One codebase. **ESM + CommonJS + UMD + TypeScript**. **Zero runtime dependencies**. **Ready-made presets** for common forms.

[![npm version](https://img.shields.io/npm/v/valcore.svg)](https://www.npmjs.com/package/valcore)
[![license](https://img.shields.io/npm/l/valcore.svg)](./LICENSE)
[![node](https://img.shields.io/node/v/valcore.svg)](https://nodejs.org)
[![bundle size](https://img.shields.io/bundlephobia/minzip/valcore.svg)](https://bundlephobia.com/package/valcore)

---

## Features

- **Fully chainable** — `V.string().required().email().min(5)`
- **Cross-field references** — compare passwords, date ranges, conditional fields
- **Every framework out of the box** — Vue, Quasar, Vuetify, React, Next.js, Svelte, SvelteKit, Solid, Angular, Alpine.js, vanilla HTML, and plain JS
- **Ready-made presets** — `email`, `password`, `fullName`, `age`, `role`, `loginForm()`, `registerForm()`, `checkoutForm()`, and more
- **ESM + CommonJS + UMD** — `import`, `require()`, or `<script>` tag
- **Multi-word validation** — perfect for full names (`first middle last`)
- **45+ validators** — email, URL, UUID, credit card, IP, URI, hex, base64, data-URI, domain, dates, and more
- **Alternatives** — accept any of several schemas (`string|number`)
- **Async rules** — external API checks (email uniqueness, etc.)
- **Custom messages** — human-friendly, per-field labels
- **TypeScript** — full type definitions included
- **Zero runtime deps** — ~15KB gzipped

---

## Installation

```bash
npm install valcore
```

Framework packages are **optional peer dependencies** — you only install what you use:

```bash
npm install valcore vue           # Vue 3 / Quasar / Vuetify
npm install valcore react         # React 17+ / Next.js
npm install valcore svelte        # Svelte 3+ / SvelteKit
npm install valcore solid-js      # Solid
npm install valcore @angular/core # Angular 14+
npm install valcore alpinejs      # Alpine.js 3+
```

### Import styles

```js
// ESM
import V from 'valcore';
// or named:
import { V, presets } from 'valcore';
// or presets only:
import { presets } from 'valcore/presets';
```

```js
// CommonJS
const V = require('valcore');
const { V, presets } = require('valcore');
```

```html
<!-- Browser UMD via <script> — exposes window.V -->
<script src="https://unpkg.com/valcore/build/validator.umd.js"></script>
<script>
  const schema = V.string().required().email();
  schema.validate('test@example.com'); // { valid: true, error: null, ... }
</script>
```

```html
<!-- Browser ESM -->
<script type="module">
  import V from 'https://unpkg.com/valcore/src/index.js';
</script>
```

---

## Quick start

```js
import V from 'valcore';

const emailSchema = V.string()
  .required('Email is required')
  .email('Please enter a valid email')
  .label('Email');

const result = emailSchema.validate('test@example.com');
// { valid: true, error: null, errors: [], value: 'test@example.com' }
```

The **result shape** is always:

```ts
{
  valid: boolean;        // overall pass/fail
  error: string | null;  // first error (null when valid)
  errors: string[];      // all errors (respects abortEarly)
  value: any;            // transformed/defaulted value
  failedOver?: boolean;  // set when a .failover() value was substituted
}
```

---

## Table of contents

- [Quick start](#quick-start)
- [Core API reference](#core-api-reference)
- [Cross-field references](#cross-field-references)
- [Conditional validation (`when`)](#conditional-validation-when)
- [Multi-word strings (full names)](#multi-word-strings-full-names)
- [Async & external validation](#async--external-validation)
- [Presets](#presets)
- [Framework adapters](#framework-adapters)
- [Quasar integration](#quasar-integration)
- [Vue 3 integration](#vue-3-integration)
- [React integration](#react-integration)
- [Svelte integration](#svelte-integration)
- [Solid integration](#solid-integration)
- [Angular integration](#angular-integration)
- [Alpine.js integration](#alpinejs-integration)
- [Vanilla HTML integration](#vanilla-html-integration)
- [Backend usage (Express / NestJS)](#backend-usage-express--nestjs)
- [TypeScript](#typescript)
- [Best practices](#best-practices)
- [Recipes](#recipes)
- [Full validator cheat sheet](#full-validator-cheat-sheet)
- [Migration from other validators](#migration-from-other-validators)
- [Browser support](#browser-support)
- [License](#license)

---

## Core API reference

### Common chainables (all types)

Every schema inherits these methods.

#### Full chaining example

```js
const schema = V.string()
  // required-ness
  .required('Email is required')
  .allowEmptyString()
  .allowNull()
  // default & fallback
  .default('anonymous@example.com')
  .failover('invalid@example.com')
  // transform
  .transform((v) => typeof v === 'string' ? v.trim() : v)
  // conditional rules
  .when('role', {
    is: 'admin',
    then: (s) => s.valid('admin@example.com'),
    otherwise: (s) => s,
  })
  // custom + async rules
  .custom((v) => v !== 'banned@example.com' || 'That email is banned')
  .external(async (v) => !(await isEmailTaken(v)))
  // metadata
  .label('Email')
  .errorCode('EMAIL_INVALID')
  // error collection
  .abortEarly(false);

// Sync
const result = schema.validate('  test@example.com  ');
// { valid: true, error: null, errors: [], value: 'test@example.com' }

// Async (needed because .external is present)
const resultAsync = await schema.validateAsync('  test@example.com  ');

// Shorthand
schema.isValid('test@example.com');            // true
await schema.isValidAsync('test@example.com'); // true
```

#### Method table

| Method | Description |
|---|---|
| `.required(message?)` | Field must be present and non-empty. Optional custom message. |
| `.optional()` | Field may be `undefined`, `null`, or empty (default for most fields). |
| `.default(value \| fn)` | Value applied when the field is missing. Accepts a function for dynamic defaults. |
| `.failover(value)` | When validation fails, substitute this value and return `valid: true` with `failedOver: true`. |
| `.label(name)` | Human-readable name used in automatic error messages. |
| `.allowNull()` | Treat `null` as a valid value (normally rejected). |
| `.allowEmptyString()` | Treat `''` as valid even when `.required()` is set. |
| `.abortEarly(false)` | Collect **all** errors instead of stopping at the first one. |
| `.errorCode(code)` | Tag the schema with a code string — useful for mapping to your own error catalogue. |
| `.custom(fn, message?)` | Add a custom rule. `fn` receives `(value, ctx)` and returns `true`, `false`, an error string, or a Promise of any of those. |
| `.external(fn)` | Async-only rule. Runs only after every other rule passes. Ideal for expensive API calls. |
| `.transform(fn)` | Transform the value before validation. Useful for trimming, casting, etc. |
| `.when(ref, opts)` | Apply different rules depending on another field's value. See [Conditional validation](#conditional-validation-when). |
| `.validate(value, ctx?)` | Run validation synchronously. Returns `{ valid, error, errors, value }`. |
| `.validateAsync(value, ctx?)` | Run validation asynchronously. Returns a Promise of the same result shape. |
| `.isValid(value)` | Boolean shortcut — `true` when the value is valid. |
| `.isValidAsync(value)` | Async version of `.isValid()`. |

---

### String validators

```js
V.string()
```

#### Full chaining example

```js
const schema = V.string()
  // ── length ─────────────────────────────────────
  .min(2, 'At least 2 characters')
  .max(120, 'At most 120 characters')
  .length(10)                 // exact — overrides above if used alone
  .strMin(5).strMax(255)      // whole-string, safe with .words()
  // ── shape ──────────────────────────────────────
  .pattern(/^[a-zA-Z0-9._-]+$/, 'Invalid characters')
  .alphanum()
  // ── well-known formats ─────────────────────────
  .email()
  .url()
  .uuid()
  .creditCard()
  .hex({ byteAligned: true })
  .base64({ paddingRequired: false })
  .dataUri()
  .ip({ version: ['ipv4', 'ipv6'], cidr: 'optional' })
  .uri({ scheme: ['https'], allowRelative: false, relativeOnly: false })
  .domain({ minDomainSegments: 2 })
  // ── transforms ─────────────────────────────────
  .trim()
  .lowercase()
  .uppercase()
  // ── allow / deny lists ─────────────────────────
  .valid('yes', 'no')
  .invalid('root', 'admin')
  .in(['a', 'b'])
  .notIn(['x', 'y'])
  // ── preset ─────────────────────────────────────
  .password(8)
  // ── multi-word (full names) ────────────────────
  .words({ min: 2, max: 4 })
  .splitBy(/\s+/)
  .wordPattern(/^[A-Za-z][A-Za-z'-]*$/, 'Invalid characters')
  // ── from the base schema ───────────────────────
  .required('Field is required')
  .label('Field');
```

#### Realistic example

```js
const username = V.string()
  .trim()
  .lowercase()
  .required('Username is required')
  .min(3).max(20)
  .alphanum()
  .invalid('root', 'admin', 'test')
  .label('Username');
```

#### Method table

| Method | Description |
|---|---|
| `.min(n, msg?)` | Minimum string length (or **per-word** minimum when `.words()` is active). |
| `.max(n, msg?)` | Maximum string length (or per-word maximum when `.words()` is active). |
| `.length(n, msg?)` | Exact string length. |
| `.strMin(n, msg?)` | Minimum **whole-string** length. Useful when `.words()` is active. |
| `.strMax(n, msg?)` | Maximum **whole-string** length. |
| `.pattern(regex, msg?)` | Must match the given regular expression. |
| `.email(msg?)` | Must be a valid email address. |
| `.url(msg?)` | Must be a valid `http://` or `https://` URL. |
| `.uuid(msg?)` | Must be a valid UUID (v1–v5). |
| `.alphanum(msg?)` | Only letters and digits. |
| `.creditCard(msg?)` | Valid credit-card number (Luhn algorithm). |
| `.hex({ byteAligned? }, msg?)` | Valid hex string. `byteAligned: true` requires even length. |
| `.base64({ paddingRequired? }, msg?)` | Valid base64 string. |
| `.dataUri(msg?)` | Valid `data:` URI. |
| `.ip({ version, cidr }, msg?)` | Valid IP. `version` = `['ipv4']`, `['ipv6']`, or both. `cidr` = `'required'`, `'forbidden'`, `'optional'`. |
| `.uri({ scheme, allowRelative, relativeOnly }, msg?)` | Valid URI. Restrict schemes or allow relative paths. |
| `.domain({ minDomainSegments }, msg?)` | Valid domain name. |
| `.trim()` | Transform: strip leading/trailing whitespace. |
| `.lowercase()` | Transform: lowercase the value. |
| `.uppercase()` | Transform: uppercase the value. |
| `.valid(...values)` | Value must be one of these. |
| `.invalid(...values)` | Value must **not** be one of these. |
| `.in(values, msg?)` | Alias of `.valid()`. |
| `.notIn(values, msg?)` | Alias of `.invalid()`. |
| `.password(minLength?, msg?)` | Preset: uppercase + lowercase + digit + symbol + minimum length. |
| `.words(config?, msg?)` | Enable multi-word validation. See [Multi-word strings](#multi-word-strings-full-names). |
| `.word(config?)` | Alias of `.words()`. |
| `.splitBy(regex)` | Custom word delimiter (default `/\s+/`). |
| `.wordPattern(regex, msg?)` | Each word must match this regex. |

---

### Number validators

```js
V.number()
```

#### Full chaining example

```js
const schema = V.number()
  // ── range ──────────────────────────────────────
  .min(0, 'Must be ≥ 0')
  .max(100, 'Must be ≤ 100')
  .greater(-1)               // strictly > -1
  .less(101)                 // strictly < 101
  // ── shape ──────────────────────────────────────
  .integer()
  .positive()
  .negative()
  .multiple(5)
  .precision(2)
  .port()
  // ── cross-field ────────────────────────────────
  .greaterRef('minPrice')
  .lessRef(V.ref('maxPrice'))
  // ── from the base schema ───────────────────────
  .required('Amount is required')
  .label('Amount');
```

#### Realistic example

```js
const price = V.number()
  .required('Price is required')
  .positive()
  .precision(2)
  .max(1000000)
  .label('Price');

const qty = V.number()
  .required()
  .integer()
  .min(1)
  .max(999)
  .label('Quantity');
```

#### Method table

| Method | Description |
|---|---|
| `.min(n, msg?)` | Value must be ≥ `n`. Accepts `V.ref(...)` for cross-field comparison. |
| `.max(n, msg?)` | Value must be ≤ `n`. Accepts `V.ref(...)`. |
| `.greater(n, msg?)` | Strictly greater than `n`. Accepts `V.ref(...)`. |
| `.less(n, msg?)` | Strictly less than `n`. Accepts `V.ref(...)`. |
| `.integer(msg?)` | Must be a whole number. |
| `.positive(msg?)` | Must be > 0. |
| `.negative(msg?)` | Must be < 0. |
| `.multiple(n, msg?)` | Must be a multiple of `n`. |
| `.precision(n, msg?)` | At most `n` decimal places. |
| `.port(msg?)` | Integer between 1 and 65535 (valid port). |
| `.greaterRef(path, msg?)` | Must be greater than another field. |
| `.lessRef(path, msg?)` | Must be less than another field. |

---

### Boolean validators

```js
V.boolean()
```

#### Full chaining example

```js
const schema = V.boolean()
  // ── strictness ─────────────────────────────────
  .strict()                         // only real true/false
  // ── custom truthy / falsy ──────────────────────
  .truthy(true, 1, 'yes', 'on')
  .falsy(false, 0, 'no', 'off')
  // ── from the base schema ───────────────────────
  .required('You must accept')
  .label('Accept terms');
```

#### Realistic example

```js
const terms = V.boolean()
  .truthy(true, 'true', 1)
  .required('You must accept the terms')
  .label('Terms');
```

#### Method table

| Method | Description |
|---|---|
| `.strict()` | Only accept real `true` / `false` (reject `'true'`, `1`, etc.). |
| `.truthy(...values)` | Value must be one of these truthy values. Extends the accepted type. |
| `.falsy(...values)` | Value must be one of these falsy values. |

By default `V.boolean()` accepts `true`, `false`, `'true'`, `'false'`, `0`, and `1`.

---

### Date validators

```js
V.date()
```

#### Full chaining example

```js
const schema = V.date()
  // ── bounds (absolute) ──────────────────────────
  .min('2025-01-01')
  .max('2025-12-31')
  // ── bounds (relative to another field) ─────────
  .greater(V.ref('startDate'))
  .less(V.ref('endDate'))
  // ── relative to now ────────────────────────────
  .past()
  .future()
  // ── shape ──────────────────────────────────────
  .iso()
  .timestamp()
  .format('YYYY-MM-DD')
  // ── from the base schema ───────────────────────
  .required('Date is required')
  .label('Date');
```

#### Realistic example

```js
const startDate = V.date()
  .required('Start date is required')
  .greater(new Date())
  .label('Start date');

const endDate = V.date()
  .required('End date is required')
  .greater(V.ref('startDate'))
  .label('End date');
```

#### Method table

| Method | Description |
|---|---|
| `.min(date, msg?)` | Must be on or after `date`. Accepts `Date`, ISO string, or `V.ref(...)`. |
| `.max(date, msg?)` | Must be on or before `date`. |
| `.greater(date, msg?)` | Must be strictly after `date`. |
| `.less(date, msg?)` | Must be strictly before `date`. |
| `.past(msg?)` | Must be in the past. |
| `.future(msg?)` | Must be in the future. |
| `.iso(msg?)` | Must be an ISO 8601 string (e.g. `2025-01-01T12:00:00Z`). |
| `.timestamp(msg?)` | Must be a numeric Unix timestamp (ms). |
| `.format(fmt, msg?)` | Must match the given token format. Supported tokens: `YYYY`, `MM`, `DD`, `HH`, `mm`, `ss`. |

---

### Array validators

```js
V.array()
```

#### Full chaining example

```js
const schema = V.array()
  // ── item shape ─────────────────────────────────
  .items(V.string().min(2))
  .orderedItems([V.string(), V.number(), V.boolean()])
  // ── count ──────────────────────────────────────
  .min(1, 'At least one item')
  .max(10, 'At most 10 items')
  .length(3)                  // exact
  // ── uniqueness ─────────────────────────────────
  .unique()
  // ── from the base schema ───────────────────────
  .required('List is required')
  .label('Tags');
```

#### Realistic example

```js
const tags = V.array()
  .items(V.string().trim().min(1).max(30))
  .unique('Tags must be unique')
  .max(10)
  .label('Tags');
```

#### Method table

| Method | Description |
|---|---|
| `.items(schema)` | Every item must match `schema`. |
| `.orderedItems([s1, s2, …])` | Position-based validation — item 0 matches `s1`, item 1 matches `s2`, etc. |
| `.min(n, msg?)` | Minimum number of items. |
| `.max(n, msg?)` | Maximum number of items. |
| `.length(n, msg?)` | Exact number of items. |
| `.unique(msg?)` | No duplicate items (objects compared by JSON). |

---

### Object validators

```js
V.object({ /* shape */ })
```

#### Full chaining example

```js
const schema = V.object({
  email: V.string().required().email(),
})
  // ── shape ──────────────────────────────────────
  .keys({ email: V.string().required().email() })
  // ── unknown-key handling (pick one) ────────────
  .unknown(true)          // allow extras (default)
  .stripUnknown()         // drop extras silently
  .strict()               // reject extras
  // ── cross-field / structural rules ─────────────
  .dependency('password', 'confirm')
  .rename('emailAddress', 'email')
  // ── from the base schema ───────────────────────
  .required('Payload is required')
  .abortEarly(false)
  .label('Payload');
```

#### Realistic example

```js
const userSchema = V.object({
  email:    V.string().required().email().label('Email'),
  password: V.string().required().password(8).label('Password'),
  confirm:  V.string().required()
    .custom((v, ctx) => v === ctx.parent.password || 'Passwords do not match')
    .label('Confirm password'),
})
  .abortEarly(false)
  .strict();
```

#### Method table

| Method | Description |
|---|---|
| `.keys(shape)` | Replace the object shape after construction. |
| `.unknown(true)` | Allow extra keys (default). |
| `.stripUnknown()` | Silently drop extra keys from `result.value`. |
| `.strict()` | Reject extra keys with an error. |
| `.dependency(key, requires, msg?)` | If `key` is present, then `requires` (string or array) must also be present. |
| `.rename(from, to)` | Rename a key before validation. |

---

### Alternatives

```js
V.alternatives().try(schema1, schema2, …)
```

#### Full chaining example

```js
const schema = V.alternatives()
  .try(
    V.string().uuid(),
    V.number().integer().positive(),
    V.object({ id: V.string().required() })
  )
  .required('ID is required')
  .label('ID');
```

#### Realistic example

```js
const userId = V.alternatives()
  .try(
    V.string().uuid(),
    V.number().integer().positive()
  )
  .required('User ID is required')
  .label('User ID');
```

#### Method table

| Method | Description |
|---|---|
| `.try(...schemas)` | Value must match **at least one** of the given schemas. |

---

### Any

```js
V.any()
```

#### Full chaining example

```js
const schema = V.any()
  // ── allow / deny lists ─────────────────────────
  .valid('draft', 'published', 'archived')
  .invalid('deleted')
  // ── from the base schema ───────────────────────
  .required('Status is required')
  .label('Status');
```

#### Realistic example

```js
const status = V.any()
  .valid('draft', 'published', 'archived')
  .invalid('deleted')
  .label('Status');
```

#### Method table

| Method | Description |
|---|---|
| `.valid(...values)` | Value must be one of these. |
| `.invalid(...values)` | Value must not be one of these. |

---

### Result helpers

```js
// Full chaining example
const schema = V.string().required().email().label('Email');

schema.validate('test@example.com');         // { valid, error, errors, value }
await schema.validateAsync('test@example.com'); // Promise of the same
schema.isValid('test@example.com');          // true
await schema.isValidAsync('test@example.com');  // true

V.rule(schema);         // (val) => true | string
V.rules(schema);        // [(val) => true | string]
V.ruleAsync(schema);    // async (val) => true | string
V.rulesAsync(schema);   // [async (val) => true | string]

V.assert(schema, 'test@example.com');           // value
await V.assertAsync(schema, 'test@example.com'); // value
```

| Call | Returns |
|---|---|
| `schema.validate(val)` | `{ valid, error, errors, value }` |
| `schema.validateAsync(val)` | `Promise<{ valid, error, errors, value }>` |
| `schema.isValid(val)` | `boolean` |
| `schema.isValidAsync(val)` | `Promise<boolean>` |
| `V.rule(schema)` | `(val) => true \| string` |
| `V.rules(schema)` | `[(val) => true \| string]` |
| `V.ruleAsync(schema)` | `async (val) => true \| string` |
| `V.rulesAsync(schema)` | `[async (val) => true \| string]` |
| `V.assert(schema, val)` | `value` (throws on invalid) |
| `V.assertAsync(schema, val)` | `Promise<value>` (throws on invalid) |

---

## Cross-field references

Use `V.ref('path')` to compare fields inside the same object.

```js
const schema = V.object({
  password: V.string().required().min(8),
  confirm:  V.string().required()
    .custom((v, ctx) => v === ctx.parent.password || 'Passwords do not match'),
  startDate: V.date().required(),
  endDate:   V.date().required().greater(V.ref('startDate')),
});
```

`V.ref` options:

| Option | Description |
|---|---|
| `{ context: true }` | Resolve from `ctx.context` instead of `ctx.parent`. |
| `{ map: (v) => … }` | Transform the resolved value. |

---

## Conditional validation (`when`)

Apply different rules depending on another field's value.

```js
const schema = V.object({
  type:  V.string().required().valid('personal', 'company'),
  taxId: V.string().when('type', {
    is: 'company',
    then:   (s) => s.required().min(5),
    otherwise: (s) => s.optional(),
  }),
});
```

`when` options:

| Option | Description |
|---|---|
| `is` | Match this exact value. |
| `not` | Match any value **except** this one. |
| `then(schema)` | Function returning the schema to apply when matched. |
| `otherwise(schema)` | Function returning the schema to apply when **not** matched. |

---

## Multi-word strings (full names)

```js
const fullName = V.string()
  .required('Full name is required')
  .words({ min: 2, max: 4 })
  .min(2)                                // PER-WORD minimum
  .max(30)                               // PER-WORD maximum
  .wordPattern(/^[A-Za-z][A-Za-z'-]*$/, 'Names may only contain letters, hyphens, apostrophes')
  .label('Full name');

fullName.validate('John Doe');                    // ✅
fullName.validate('John Michael van der Doe');    // ✅
fullName.validate('John');                        // ❌ at least 2 words
fullName.validate('J Doe');                       // ❌ first word too short
fullName.validate('John 123');                    // ❌ invalid characters
```

When `.words()` is active, `.min()` / `.max()` apply **per word**. Use `.strMin()` / `.strMax()` for whole-string limits.

Word-config options:

| Call | Meaning |
|---|---|
| `.words()` | At least 1 word. |
| `.words(3)` | Exactly 3 words. |
| `.words({ min: 2 })` | At least 2 words. |
| `.words({ min: 2, max: 4 })` | Between 2 and 4 words. |
| `.splitBy(regex)` | Custom delimiter. |
| `.wordPattern(regex, msg?)` | Each word must match the regex. |

---

## Async & external validation

```js
const emailSchema = V.string()
  .required()
  .email()
  .external(async (value) => {
    const exists = await checkEmailExists(value);
    return !exists;
  });

await emailSchema.validateAsync('taken@example.com');
// { valid: false, error: 'This field failed external validation', ... }
```

- `.custom(asyncFn)` runs inline (during normal rule evaluation).
- `.external(asyncFn)` runs **after** every other rule passes — perfect for expensive API checks.
- Sync `.validate()` throws if an async rule is present. Use `.validateAsync()` when in doubt.

---

## Presets

Valcore ships with **ready-to-use field presets and full-form presets**, each documented with its underlying schema. Import them from the main entry or from `valcore/presets`.

```js
import V, { presets } from 'valcore';
// or
import { presets } from 'valcore/presets';
```

### Field presets

Every preset is a fully-built schema you can use directly, extend, or override.

#### Chaining example

```js
import V, { presets } from 'valcore';

const customFullName = presets.fullName
  .min(3, 'Each name part must be at least 3 characters')
  .max(40, 'Each name part must be at most 40 characters')
  .required('Please enter your full name')
  .label('Your full name');

const checkEmail = presets.email
  .external(async (v) => !(await isEmailTaken(v)))
  .label('Email');
```

#### Preset list with schemas

```js
// V.string().required().email().label('Email')
presets.email

// V.string().required().password(8).label('Password')
presets.password

// V.string()
//   .required('Full name is required')
//   .words({ min: 2, max: 4 })
//   .min(2).max(30)
//   .wordPattern(/^[A-Za-z][A-Za-z'-]*$/, 'Names may only contain letters, hyphens, and apostrophes')
//   .label('Full name')
presets.fullName

// V.string().required('First name is required').min(2).max(30).label('First name')
presets.firstName

// V.string().required('Last name is required').min(2).max(30).label('Last name')
presets.lastName

// V.string().required('Username is required').min(3).max(20).alphanum().label('Username')
presets.username

// V.number().required('Age is required').integer().min(18, 'You must be at least 18 years old').max(120).label('Age')
presets.age

// V.string().required('Role is required').valid('user', 'admin').label('Role')
presets.role

// V.string().required('Phone is required').pattern(/^\+?\d{7,15}$/, 'Please enter a valid phone number').label('Phone')
presets.phone

// V.string().url('Please enter a valid URL').label('Website')
presets.url

// V.string().required().uuid('Please enter a valid UUID').label('ID')
presets.uuid

// V.string().url('Please enter a valid URL').label('Website')
presets.website

// V.string().max(500, 'Notes must be at most 500 characters').label('Notes')
presets.notes

// V.string().required().min(2).max(80).pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase words separated by hyphens').label('Slug')
presets.slug

// V.string().required().min(16, 'Token is too short').label('Token')
presets.token

// V.string().required().pattern(/^\d{4,8}$/, 'PIN must be 4–8 digits').label('PIN')
presets.pin

// V.string().required().pattern(/^\d{6}$/, 'Code must be 6 digits').label('Verification code')
presets.otp

// V.date().required('Date of birth is required').past('Date of birth must be in the past').label('Date of birth')
presets.dob

// V.string().required().min(2).label('Country')
presets.country

// V.string().required().min(3).max(10).alphanum().label('Postal code')
presets.postalCode

// V.string().required().min(5).max(120).label('Address')
presets.addressLine

// V.string().required().min(2).max(60).wordPattern(/^[A-Za-z .'-]+$/, 'Invalid city name').label('City')
presets.city

// V.string().min(2).max(60).label('State / Province')
presets.state

// V.boolean().truthy(true, 'true').required('You must accept the terms').label('Terms')
presets.terms
```

### Form presets

Each returns a fully configured `V.object({...})` (already `.strict()` where appropriate). Every form preset accepts an `overrides` object so you can relax or tighten individual fields.

#### Chaining example

```js
import V, { presets } from 'valcore';

const signup = presets.registerForm({
  password: V.string().required().min(6).label('Password'),  // relax min
});

const profiled = presets.profileForm()
  .keys({
    ...presets.userShape(),
    invitationCode: V.string().required().min(6).label('Invitation code'),
  })
  .abortEarly(false)
  .strict();
```

#### Preset list with schemas

```js
// V.object({
//   email:    V.string().required('Email is required').email('Please enter a valid email').label('Email'),
//   password: V.string().required('Password is required').min(1, 'Password is required').label('Password'),
// }).strict()
presets.loginForm()

// V.object({
//   fullName: V.string().required('Full name is required').words({ min: 2, max: 4 }).min(2).max(30).wordPattern(/^[A-Za-z][A-Za-z'-]*$/, 'Names may only contain letters, hyphens, and apostrophes').label('Full name'),
//   email:    V.string().required('Email is required').email('Please enter a valid email').label('Email'),
//   password: V.string().required('Password is required').password(8).label('Password'),
//   confirm:  V.string().required('Please confirm your password').custom((v, ctx) => v === ctx.parent.password || 'Passwords do not match').label('Confirm password'),
//   age:      V.number().required('Age is required').integer().min(18, 'You must be at least 18 years old').max(120).label('Age'),
//   role:     V.string().required('Role is required').valid('user', 'admin').label('Role'),
//   terms:    V.boolean().truthy(true, 'true').required('You must accept the terms').label('Terms'),
// }).abortEarly(false).strict()
presets.registerForm()

// Alias of registerForm()
presets.signupForm()

// V.object({
//   email: V.string().required('Email is required').email('Please enter a valid email').label('Email'),
// }).strict()
presets.resetPasswordForm()

// V.object({
//   current:  V.string().required('Current password is required').label('Current password'),
//   password: V.string().required('Password is required').password(8).label('Password'),
//   confirm:  V.string().required('Please confirm your password').custom((v, ctx) => v === ctx.parent.password || 'Passwords do not match').label('Confirm password'),
// }).abortEarly(false).strict()
presets.changePasswordForm()

// V.object({
//   fullName: V.string().required('Full name is required').words({ min: 2, max: 4 }).min(2).max(30).wordPattern(/^[A-Za-z][A-Za-z'-]*$/, 'Names may only contain letters, hyphens, and apostrophes').label('Full name'),
//   email:    V.string().required('Email is required').email('Please enter a valid email').label('Email'),
//   phone:    V.string().required('Phone is required').pattern(/^\+?\d{7,15}$/, 'Please enter a valid phone number').label('Phone'),
//   website:  V.string().url('Please enter a valid URL').label('Website'),
//   notes:    V.string().max(500, 'Notes must be at most 500 characters').label('Notes'),
// }).strict()
presets.profileForm()

// V.object({
//   addressLine: V.string().required().min(5).max(120).label('Address'),
//   city:        V.string().required().min(2).max(60).wordPattern(/^[A-Za-z .'-]+$/, 'Invalid city name').label('City'),
//   state:       V.string().min(2).max(60).label('State / Province'),
//   postalCode:  V.string().required().min(3).max(10).alphanum().label('Postal code'),
//   country:     V.string().required().min(2).label('Country'),
// }).abortEarly(false).strict()
presets.addressForm()

// V.object({
//   name:    V.string().required('Full name is required').words({ min: 2, max: 4 }).min(2).max(30).wordPattern(/^[A-Za-z][A-Za-z'-]*$/, 'Names may only contain letters, hyphens, and apostrophes').label('Full name'),
//   email:   V.string().required('Email is required').email('Please enter a valid email').label('Email'),
//   subject: V.string().required().min(2).max(120).label('Subject'),
//   message: V.string().required().min(10, 'Message must be at least 10 characters').max(2000).label('Message'),
// }).abortEarly(false).strict()
presets.contactForm()

// V.object({
//   otp: V.string().required().pattern(/^\d{6}$/, 'Code must be 6 digits').label('Verification code'),
// }).strict()
presets.otpForm()

// V.object({
//   otp:      V.string().required().pattern(/^\d{6}$/, 'Code must be 6 digits').label('Verification code'),
//   remember: V.boolean().optional().label('Remember this device'),
// }).strict()
presets.twoFactorForm()

// V.object({
//   fullName:   V.string().required('Full name is required').words({ min: 2, max: 4 }).min(2).max(30).label('Full name'),
//   email:      V.string().required('Email is required').email().label('Email'),
//   phone:      V.string().required().pattern(/^\+?\d{7,15}$/).label('Phone'),
//   cardNumber: V.string().required('Card number is required').creditCard('Invalid card number').label('Card number'),
//   cardExpiry: V.string().required('Expiry is required').pattern(/^(0[1-9]|1[0-2])\/\d{2}$/, 'Use MM/YY').label('Expiry'),
//   cardCvc:    V.string().required('CVC is required').pattern(/^\d{3,4}$/, 'CVC must be 3–4 digits').label('CVC'),
//   addressLine:V.string().required().min(5).max(120).label('Address'),
//   city:       V.string().required().min(2).max(60).label('City'),
//   postalCode: V.string().required().min(3).max(10).alphanum().label('Postal code'),
//   country:    V.string().required().min(2).label('Country'),
// }).abortEarly(false).strict()
presets.checkoutForm()

// V.object({
//   label:     V.string().required().min(2).max(40).label('Label'),
//   token:     V.string().required().min(16, 'Token is too short').label('Token'),
//   expiresAt: V.date().optional().future('Expiry must be in the future').label('Expires at'),
// }).strict()
presets.apiKeyForm()

// V.object({
//   email:    V.string().required().email().label('Email'),
//   password: V.string().required().password(8).label('Password'),
//   fullName: V.string().required().words({ min: 2, max: 4 }).min(2).max(30).label('Full name'),
//   age:      V.number().required().integer().min(18).max(120).label('Age'),
//   role:     V.string().required().valid('user', 'admin').label('Role'),
// }).strict()
presets.userForm()

// Plain shape object for the user preset — handy for toRulesMap / custom construction
// { email, password, fullName, age, role }
presets.userShape()
```

### Overrides

Every form preset accepts an overrides object merged on top of the defaults:

```js
const loginSchema = presets.loginForm({
  password: V.string().required().min(4).label('Password'),   // relax min
});
```

### Rule map helpers

Convert a shape or schema into per-field rule arrays — perfect for Quasar, Vuetify, or anywhere that accepts an array of `(value) => true | string` functions.

```js
const user  = presets.userShape();
const qRules = presets.toRulesMap(user);
// qRules = {
//   email:    [() => true | string],
//   password: [() => true | string],
//   fullName: [() => true | string],
//   age:      [() => true | string],
//   role:     [() => true | string],
// }

const qAsyncRules = presets.toAsyncRulesMap(user);
// same shape, but each function returns a Promise
```

---

## Framework adapters

Valcore ships **first-class adapters** for every major JS framework. They are built on the same tiny core — **no framework is imported by the library itself**. Each adapter returns a plain object or function your framework already understands.

### Why adapters?

Different frameworks expect different shapes:

| Framework | What it expects | What `V.forX()` returns |
|---|---|---|
| **Quasar / Vuetify** | An array of `(val) => true \| string` | `rules` array ready for `:rules` |
| **Vue 3** | Reactive refs (`.value` objects) | Computed refs for `error` / `errors` / `valid` |
| **React** | Event handlers + input props | `onChange`, `onBlur`, `inputProps`, `errorProps` |
| **Svelte** | A store with `.subscribe` / `.set` / `.update` | A fully compatible writable store |
| **Solid** | A signal `[getter, setter]` pair | Reactive accessors + validation |
| **Angular** | `ValidatorFn` / `AsyncValidatorFn` | Ready-to-pass validators |
| **Alpine.js** | `x-data` object | `xData()` returning the right shape |
| **Vanilla HTML** | Listeners + ARIA attributes | Attaches listeners, sets `aria-invalid`, creates an error element |

### Direct helpers

```js
V.forVue(schema, ref, opts)         // Vue 3
V.forReact(schema, value, opts)     // React 17+ / Next.js
V.forSvelte(schema, opts)           // Svelte 3+ / SvelteKit
V.forSolid(schema, signal, opts)    // Solid
V.forAngular(schema, opts)          // Angular 14+
V.forAlpine(schema, opts)           // Alpine.js
V.forVanilla(schema, inputEl, opts) // Plain HTML input
V.bind(schema, opts)                // Framework-agnostic
```

### Chaining example

```js
import V, { presets } from 'valcore';

// One preset-driven schema, then feed it into every adapter
const emailSchema = presets.email
  .required('Email is required')
  .email('Invalid email')
  .external(async (v) => !(await isEmailTaken(v)))
  .label('Email');

// Vue
const vueField = V.forVue(emailSchema, emailRef, { vue: { computed } });

// React
const reactField = V.forReact(emailSchema, emailValue, { onChange: setEmail });

// Svelte
const svelteStore = V.forSvelte(emailSchema);

// Solid
const solidField = V.forSolid(emailSchema, signal);

// Angular
const angularValidator = V.forAngular(emailSchema).validatorFn();

// Alpine
const alpineData = V.forAlpine(emailSchema).xData('');

// Vanilla
const vanillaCtrl = V.forVanilla(emailSchema, inputElement);

// Framework-agnostic
const bound = V.bind(emailSchema, { value: '' });

// Auto-detect
const auto = V.adapter(emailSchema, emailRef);
```

### The autodetector

```js
const field = V.adapter(schema, valueOrRefOrSignal);
```

`V.adapter()` inspects `globalThis` for Vue / React / Svelte / Solid / Angular / Alpine and returns the right shape. Force a specific framework with `{ framework: 'react' }`. You can also check `V.detectFramework()` directly.

Every adapter exposes:

| Property / method | Description |
|---|---|
| `error` | First error string, or `null` when valid. |
| `errors` | Full errors array. |
| `valid` | Boolean. |
| `validate(value)` | One-shot sync re-validation. |
| `validateAsync(value)` | One-shot async re-validation. |

Plus framework-specific sugar (`onChange`, `onBlur`, `inputProps`, `subscribe`, `validatorFn`, `xData`, etc.) — see each integration section below.

> **Async-safe by design**: every adapter tolerates schemas that contain async rules. Sync accessors skip the async rule; `validateAsync` and `onChange` (when awaited) resolve it correctly.

---

## Quasar integration

### Option A — `V.rules(schema)` directly

```vue
<template>
  <q-input v-model="form.email" :rules="V.rules(emailSchema)" lazy-rules />
</template>

<script setup>
import { reactive } from 'vue';
import V from 'valcore';

const form = reactive({ email: '' });
const emailSchema = V.string().required().email().label('Email');
</script>
```

### Option B — `V.forVue` + computed errors

```vue
<template>
  <q-input
    v-model="email"
    :rules="emailField.rules"
    :error="!emailField.valid"
    :error-message="emailField.error"
    lazy-rules
  />
</template>

<script setup>
import { ref, computed } from 'vue';
import V from 'valcore';

const email = ref('');
const emailField = V.forVue(V.string().required().email(), email, {
  label: 'Email',
  vue: { computed },
});
</script>
```

### Option C — Preset-driven form

```vue
<template>
  <q-form @submit="submit">
    <q-input v-model="form.email"      :rules="qRules.email"    label="Email" lazy-rules />
    <q-input v-model="form.password"   :rules="qRules.password" label="Password" type="password" lazy-rules />
    <q-input v-model="form.fullName"   :rules="qRules.fullName" label="Full name" lazy-rules />
    <q-input v-model.number="form.age" :rules="qRules.age"      label="Age" type="number" lazy-rules />
    <q-select v-model="form.role"      :rules="qRules.role"     :options="['user','admin']" label="Role" lazy-rules />
    <q-btn type="submit" label="Create" />
  </q-form>
</template>

<script setup>
import { reactive } from 'vue';
import V, { presets } from 'valcore';

const form = reactive({ email: '', password: '', fullName: '', age: null, role: 'user' });

const userSchema = presets.userForm();
const qRules = presets.toRulesMap(userSchema);

async function submit() {
  const result = await userSchema.validateAsync(form);
  if (!result.valid) return console.warn(result.errors);
  // POST result.value
}
</script>
```

---

## Vue 3 integration

```vue
<template>
  <input v-model="email" />
  <span v-if="result.error" class="error">{{ result.error }}</span>
</template>

<script setup>
import { ref, computed } from 'vue';
import V from 'valcore';

const email = ref('');
const emailSchema = V.string().required().email();
const result = computed(() => emailSchema.validate(email.value));
</script>
```

Or with the reactive adapter:

```vue
<script setup>
import { ref, computed } from 'vue';
import V from 'valcore';

const email = ref('');
const field = V.forVue(V.string().required().email(), email, {
  label: 'Email',
  vue: { computed },
});

// In template:
// <input v-model="field.value" />
// <span v-if="field.error">{{ field.error }}</span>
// <button :disabled="!field.valid">Submit</button>
</script>
```

---

## React integration

```jsx
import { useState } from 'react';
import V from 'valcore';

function EmailInput() {
  const [email, setEmail] = useState('');
  const field = V.forReact(V.string().required().email(), email, {
    onChange: setEmail,
    label: 'Email',
  });

  return (
    <>
      <input
        type="email"
        value={email}
        {...field.inputProps}
        onChange={field.onChange}
        onBlur={field.onBlur}
      />
      {field.error && <span {...field.errorProps}>{field.error}</span>}
    </>
  );
}
```

For async schemas, pair `.onChange` with `.validateAsync` in an effect, or rely on `field.validateAsync(value)` directly:

```jsx
useEffect(() => {
  field.validateAsync(email).then((r) => setAsyncError(r.error));
}, [email]);
```

---

## Svelte integration

```svelte
<script>
  import V from 'valcore';
  const email = V.forSvelte(V.string().required().email(), { value: '' });
</script>

<input
  type="email"
  on:input={(e) => email.set(e.target.value)}
  aria-invalid={!$email.valid}
  aria-describedby="email-error"
/>
{#if $email.error}
  <span id="email-error" role="alert">{$email.error}</span>
{/if}
```

Async schemas use `.setAsync`:

```js
await email.setAsync(value);
```

---

## Solid integration

```jsx
import { createSignal } from 'solid-js';
import V from 'valcore';

function EmailInput() {
  const signal = createSignal('');
  const field = V.forSolid(V.string().required().email(), signal);
  return (
    <>
      <input
        value={field.value}
        onInput={(e) => field.set(e.currentTarget.value)}
        {...field.inputProps()}
      />
      <Show when={field.error}>
        <span {...field.errorProps()}>{field.error}</span>
      </Show>
    </>
  );
}
```

---

## Angular integration

```ts
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import V from 'valcore';

@Component({
  template: `
    <form [formGroup]="form">
      <input formControlName="email" />
      <span *ngIf="form.get('email').errors?.valcore">
        {{ form.get('email').errors.valcore.error }}
      </span>
    </form>
  `,
  imports: [ReactiveFormsModule],
})
export class EmailComponent {
  email = new FormControl('', [V.forAngular(V.string().required().email()).validatorFn()]);
  form = new FormGroup({ email: this.email });
}
```

Whole-form validation:

```ts
form = new FormGroup({
  email: new FormControl(''),
  age: new FormControl(null),
}, {
  validators: V.forAngular(V.object({
    email: V.string().required().email(),
    age: V.number().required().min(18),
  })).groupValidatorFn(),
});
```

Async:

```ts
email = new FormControl('', [], [V.forAngular(V.string().required().email()).validateAsync()]);
```

---

## Alpine.js integration

```html
<script src="https://unpkg.com/alpinejs" defer></script>
<script type="module">
  import V from 'valcore';
  window.valcore = V;
  window.emailSchema = V.string().required().email();
</script>

<div x-data="{ ...valcore.forAlpine(emailSchema).xData('') }" x-init="init()">
  <input
    type="email"
    x-model="value"
    x-on:blur="validate()"
    :aria-invalid="!valid"
    aria-describedby="email-error"
  />
  <span id="email-error" x-text="error" role="alert"></span>
</div>
```

---

## Vanilla HTML integration

```html
<input id="email" type="email" />
<script type="module">
  import V from 'valcore';
  const input = document.getElementById('email');
  V.forVanilla(V.string().required().email(), input);
</script>
```

The adapter:

- Sets `aria-invalid`
- Sets `aria-describedby`
- Creates/updates an error `<span id="email-error" role="alert">` immediately after the input

Cleanup:

```js
const ctrl = V.forVanilla(schema, input);
// later
ctrl.destroy();
```

---

## Backend usage (Express / NestJS)

### Express middleware

```js
const { V } = require('valcore');

function validateBody(schema) {
  return async (req, res, next) => {
    const result = await schema.validateAsync(req.body, { context: { req } });
    if (!result.valid) return res.status(422).json({ errors: result.errors });
    req.validated = result.value;
    next();
  };
}

const createUserSchema = V.object({
  email:    V.string().required().email().label('Email'),
  password: V.string().required().password(8).label('Password'),
  fullName: V.string().required().words({ min: 2, max: 4 }).min(2).max(30).label('Full name'),
  age:      V.number().required().integer().min(18).label('Age'),
}).strict();

router.post('/users', validateBody(createUserSchema), createUser);
```

Or with presets:

```js
const { presets } = require('valcore');
const createUserSchema = presets.userForm();
router.post('/users', validateBody(createUserSchema), createUser);
```

### NestJS pipe

```ts
import { PipeTransform, Injectable, BadRequestException } from '@nestjs/common';
import { V } from 'valcore';

@Injectable()
export class SchemaValidationPipe implements PipeTransform {
  constructor(private readonly schema: any) {}
  async transform(value: any) {
    const result = await this.schema.validateAsync(value);
    if (!result.valid) throw new BadRequestException({ errors: result.errors });
    return result.value;
  }
}
```

---

## TypeScript

Full types included. Everything works out of the box:

```ts
import V, { presets, ValidationResult } from 'valcore';

const schema = V.object({ email: V.string().required().email() });
const result: ValidationResult = schema.validate({ email: 'test@example.com' });

const loginSchema = presets.loginForm();
const loginResult = await loginSchema.validateAsync({ email: 'x', password: 'y' });
```

---

## Best practices

### Reuse schemas

```js
import V from 'valcore';

export const emailSchema = V.string().required().email().label('Email');
export const passwordSchema = V.string().required().password(8).label('Password');

export const createUserSchema = V.object({
  email: emailSchema,
  password: passwordSchema,
});
```

### Presets first, extend if needed

```js
import { presets } from 'valcore';

const signup = presets.registerForm({
  password: V.string().required().min(6).label('Password'),  // relax min
  terms:    V.boolean().truthy(true).label('Terms'),          // custom message
});
```

### Use `.label()` for human-friendly messages

```js
V.string().required().label('Email'); // → "Email is required"
```

### Collect all errors

```js
V.object({ /* ... */ }).abortEarly(false).validate(input);
```

---

## Recipes

### Login form (from preset)

```js
const loginSchema = presets.loginForm();
```

### Registration form (from preset)

```js
const registerSchema = presets.registerForm();
```

### Registration form (manual)

```js
const registerSchema = V.object({
  fullName: V.string().required().words({ min: 2, max: 4 }).min(2).max(30).label('Full name'),
  email:    V.string().required().email().label('Email'),
  password: V.string().required().password(8).label('Password'),
  confirm:  V.string().required()
    .custom((v, ctx) => v === ctx.parent.password || 'Passwords do not match')
    .label('Confirm password'),
  age:      V.number().required().integer().min(18).label('Age'),
  terms:    V.boolean().truthy(true, 'true').label('Terms'),
}).abortEarly(false);
```

### Environment variables

```js
const envSchema = V.object({
  NODE_ENV:     V.string().required().valid('development', 'staging', 'production'),
  PORT:         V.number().required().port(),
  DATABASE_URL: V.string().required().uri({ scheme: ['postgres', 'postgresql'] }),
  JWT_SECRET:   V.string().required().min(32),
}).strict();
```

### Pagination

```js
const paginationSchema = V.object({
  page:  V.number().integer().min(1).default(1),
  limit: V.number().integer().min(1).max(100).default(20),
  sort:  V.string().valid('asc', 'desc').default('asc'),
});
```

---

## Full validator cheat sheet

### Schema factories

| Call | Type |
|---|---|
| `V.string()` | `StringSchema` |
| `V.number()` | `NumberSchema` |
| `V.boolean()` | `BooleanSchema` |
| `V.date()` | `DateSchema` |
| `V.array()` | `ArraySchema` |
| `V.object({...})` | `ObjectSchema` |
| `V.alternatives()` | `AlternativesSchema` |
| `V.any()` | `AnySchema` |
| `V.ref('path')` | `Ref` |

### Adapters

| Call | Purpose |
|---|---|
| `V.bind(schema, opts)` | Framework-agnostic bind |
| `V.forVue(schema, ref, opts)` | Vue 3 |
| `V.forReact(schema, value, opts)` | React |
| `V.forSvelte(schema, opts)` | Svelte |
| `V.forSolid(schema, signal, opts)` | Solid |
| `V.forAngular(schema, opts)` | Angular |
| `V.forAlpine(schema, opts)` | Alpine.js |
| `V.forVanilla(schema, el)` | Vanilla HTML |
| `V.adapter(schema, valOrRef, opts)` | Auto-detect |
| `V.detectFramework(scope?)` | Heuristic detection |

### Presets

| Call | Purpose |
|---|---|
| `presets.email` … `presets.terms` | Field presets |
| `presets.loginForm()` … `presets.checkoutForm()` | Form presets |
| `presets.userShape()` | `{ email, password, fullName, age, role }` |
| `presets.userForm()` | `V.object(userShape()).strict()` |
| `presets.toRulesMap(shapeOrSchema)` | Sync rule map |
| `presets.toAsyncRulesMap(shapeOrSchema)` | Async rule map |

---

## Migration from other validators

Most chainable validators map 1:1:

| Common pattern | Valcore |
|---|---|
| `string().required()` | `V.string().required()` |
| `number().min(0)` | `V.number().min(0)` |
| `date().min('2025-01-01')` | `V.date().min('2025-01-01')` |
| `object({...})` | `V.object({...})` |
| `any().valid(...)` | `V.any().valid(...)` |
| `any().invalid(...)` | `V.any().invalid(...)` |
| `alternatives().try(...)` | `V.alternatives().try(...)` |
| `ref('field')` | `V.ref('field')` |
| `schema.validate(val)` → `{ value, error }` | `schema.validate(val)` → `{ valid, error, errors, value }` |

**Key differences:**

- Result includes `valid: boolean` (many validators return only `{ value, error }`)
- `error` is a plain string (some return an `Error` object)
- `errors` is always present
- Sync `.validate()` throws on async rules — use `.validateAsync()` in that case
- **Framework adapters** are built in — most libraries have none
- **Presets** are built in — most libraries have none

---

## Browser support

- Chrome / Edge / Firefox / Safari — last 2 versions
- Node.js ≥ 14
- No polyfills required
- No DOM APIs used (except in `forVanilla`, which requires an `HTMLInputElement`)

---

## License

ISC © 2026 Addo Constant
