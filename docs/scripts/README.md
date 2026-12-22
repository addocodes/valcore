# Valcore

> **Chainable validation for every JavaScript framework and runtime.**
> AOT compile · functional mini build · JSON Schema · 30+ locales · Standard Schema · 40+ named integrations · zero runtime dependencies.
>
> **ESM + CommonJS + UMD + TypeScript.**

[![npm version](https://img.shields.io/npm/v/valcore.svg)](https://www.npmjs.com/package/valcore)
[![license](https://img.shields.io/npm/l/valcore.svg)](./LICENSE)
[![node](https://img.shields.io/node/v/valcore.svg)](https://nodejs.org)
[![bundle size](https://img.shields.io/bundlephobia/minzip/valcore.svg)](https://bundlephobia.com/package/valcore)
[![docs](https://img.shields.io/badge/docs-live-5b8def)](https://addocodes.github.io/valcore/)

---

## Features

- **Fully chainable** — `V.string().required().email().min(5)`
- **Every framework, out of the box** — Vue 3 + Quasar/Vuetify/PrimeVue/Element Plus/Nuxt UI · React + MUI/shadcn/Mantine/Chakra/Ant Design · Angular + Material/PrimeNG/NG-ZORRO · Svelte + shadcn-svelte/Skeleton/Flowbite/Bits · Solid + Park UI/Kobalte/corvu/SUID · Preact · Alpine.js · Vanilla HTML
- **Every backend framework** — Express · Fastify · Hono · Koa · NestJS · Next.js · Remix · Nuxt · Deno · Bun
- **AOT compile** — `.compile()` generates a specialized validator function via code generation
- **Mini build** — `valcore/mini` — a functional, tree-shakable API for bundle-size-critical apps
- **JSON Schema** — `.toJSONSchema()` output for OpenAPI, LLM tools, and Standard Schema tooling
- **14 built-in locales** — `en`, `es`, `fr`, `de`, `pt`, `it`, `nl`, `pl`, `tr`, `ar`, `hi`, `ja`, `ko`, `zh` — individually importable
- **Standard Schema V1** — every schema implements `~standard.validate()`
- **Cross-field refs** — `V.ref('field')` for password confirmation, date ranges, etc.
- **Async rules** — `.external(async fn)` for API-backed validation
- **Type inference** — `V.Infer<typeof schema>` gives you the exact TypeScript type
- **Rich errors** — `result.details` carries `{ path, code, message }` per failure
- **Ready-made presets** — 24 field presets + 13 form presets
- **Zero dependencies** — core bundle is ~15 KB gzipped, mini build is ~2 KB

---

## Installation

```bash
npm install valcore
```

Framework packages are **optional peer dependencies** — install only what you use:

```bash
npm install valcore vue           # Vue 3 / Quasar / Vuetify / PrimeVue / Element Plus / Nuxt UI
npm install valcore react         # React 17+ / Next.js / MUI / shadcn / Mantine / Chakra / Ant Design
npm install valcore svelte        # Svelte 3+ / SvelteKit / shadcn-svelte / Skeleton / Flowbite / Bits UI
npm install valcore solid-js      # Solid / Park UI / Kobalte / corvu / SUID
npm install valcore @angular/core # Angular 14+ / Material / PrimeNG / NG-ZORRO / CDK
npm install valcore alpinejs      # Alpine.js 3+
```

### Import styles

```js
// ESM
import V from 'valcore';
import { V, presets } from 'valcore';
import { presets } from 'valcore/presets';
```

```js
// CommonJS
const V = require('valcore');
const { V, presets } = require('valcore');
```

```js
// Mini build — functional, tree-shakable
import { string, required, email, min, max, pipe, toValidator } from 'valcore/mini';
```

```js
// Named integrations
import { quasar, vuetify, mui, shadcn, express, hono, nest } from 'valcore/integrations';
```

```js
// Individual locale
import { ja } from 'valcore/locales/ja';
```

```html
<!-- Browser UMD — exposes window.V -->
<script src="https://unpkg.com/valcore/build/validator.umd.js"></script>
<script>
  const schema = V.string().required().email();
  schema.validate('test@example.com');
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
// { valid: true, error: null, errors: [], details: [], value: 'test@example.com' }
```

The **result shape** is always:

```ts
{
  valid: boolean;                 // overall pass/fail
  error: string | null;           // first error (null when valid)
  errors: string[];               // all errors (respects abortEarly)
  details: ValidationIssue[];     // { path?, code?, message } per failure
  value: any;                     // transformed/defaulted value
  failedOver?: boolean;           // set when .failover() substituted a value
}
```

---

## Table of contents

- [Quick start](#quick-start)
- [Core API reference](#core-api-reference)
- [Cross-field references](#cross-field-references)
- [Conditional validation (`when`)](#conditional-validation-when)
- [Context-aware validation (`whenContext`)](#context-aware-validation-whencontext)
- [Multi-word strings](#multi-word-strings-full-names)
- [Async & external validation](#async--external-validation)
- [AOT compile](#aot-compile)
- [Mini build](#mini-build)
- [JSON Schema output](#json-schema-output)
- [Internationalization](#internationalization)
- [Standard Schema compliance](#standard-schema-compliance)
- [Type inference](#type-inference)
- [Presets](#presets)
- [Framework adapters (Layer 1)](#framework-adapters-layer-1)
- [Named integrations (Layer 2)](#named-integrations-layer-2)
  - [Frontend UI libraries](#frontend-ui-libraries)
  - [Backend frameworks](#backend-frameworks)
- [Quasar integration](#quasar-integration)
- [Vuetify integration](#vuetify-integration)
- [Vue 3 integration](#vue-3-integration)
- [React integration](#react-integration)
- [MUI integration](#mui-integration)
- [Svelte integration](#svelte-integration)
- [Solid integration](#solid-integration)
- [Angular integration](#angular-integration)
- [Alpine.js integration](#alpinejs-integration)
- [Vanilla HTML integration](#vanilla-html-integration)
- [Backend usage](#backend-usage)
- [Best practices](#best-practices)
- [Recipes](#recipes)
- [Cheat sheet](#full-validator-cheat-sheet)
- [Migration guide](#migration-from-other-validators)
- [Browser support](#browser-support)
- [License](#license)

---

## Core API reference

### Common chainables (all types)

#### Full chaining example

```js
const schema = V.string()
  .required('Email is required')
  .allowEmptyString()
  .allowNull()
  .default('anonymous@example.com')
  .failover('invalid@example.com')
  .transform((v) => typeof v === 'string' ? v.trim() : v)
  .when('role', {
    is: 'admin',
    then: (s) => s.valid('admin@example.com'),
    otherwise: (s) => s,
  })
  .whenContext(
    (ctx) => ctx?.isAdmin === true,
    {
      then: (s) => s.required().min(10),
      otherwise: (s) => s.optional(),
    }
  )
  .custom((v) => v !== 'banned@example.com' || 'That email is banned')
  .external(async (v) => !(await isEmailTaken(v)))
  .label('Email')
  .errorCode('EMAIL_INVALID')
  .abortEarly(false);

const result = schema.validate('  test@example.com  ');
const asyncResult = await schema.validateAsync('  test@example.com  ');

schema.isValid('test@example.com');
await schema.isValidAsync('test@example.com');
```

#### Method table

| Method | Description |
|---|---|
| `.required(msg?)` | Field must be present and non-empty |
| `.optional()` | Field may be missing or empty |
| `.default(value \| fn)` | Value applied when the field is missing |
| `.failover(value)` | Substitute on validation failure (`failedOver: true`) |
| `.label(name)` | Human-readable name used in messages |
| `.allowNull()` | Treat `null` as valid |
| `.allowEmptyString()` | Treat `''` as valid even when required |
| `.abortEarly(false)` | Collect all errors instead of stopping at the first |
| `.errorCode(code)` | Tag the schema for custom error mapping |
| `.custom(fn, msg?)` | Custom rule — returns `true`, `false`, a string, or Promise |
| `.external(fn)` | Async-only rule — runs after all other rules pass |
| `.transform(fn)` | Transform the value before validation |
| `.when(ref, opts)` | Conditional rules based on a sibling field |
| `.whenContext(fn, opts)` | Conditional rules based on `ctx.context` |
| `.compile()` | AOT-compile into a specialized validator function |
| `.toJSONSchema()` | Produce a JSON Schema object |
| `.validate(v, ctx?)` | Sync validation |
| `.validateAsync(v, ctx?)` | Async validation |
| `.isValid(v)` | Boolean shortcut |
| `.isValidAsync(v)` | Async boolean shortcut |

---

### String validators

#### Full chaining example

```js
const schema = V.string()
  .min(2).max(120).length(10)
  .strMin(5).strMax(255)
  .pattern(/^[a-zA-Z0-9._-]+$/)
  .email().url().uuid().alphanum()
  .creditCard()
  .hex({ byteAligned: true })
  .base64({ paddingRequired: false })
  .dataUri()
  .ip({ version: ['ipv4', 'ipv6'], cidr: 'optional' })
  .uri({ scheme: ['https'], allowRelative: false, relativeOnly: false })
  .domain({ minDomainSegments: 2 })
  .trim().lowercase().uppercase()
  .valid('yes', 'no').invalid('root', 'admin')
  .in(['a', 'b']).notIn(['x', 'y'])
  .password(8)
  .words({ min: 2, max: 4 })
  .splitBy(/\s+/)
  .wordPattern(/^[A-Za-z][A-Za-z'-]*$/)
  .required()
  .label('Field');
```

#### Method table

| Method | Description |
|---|---|
| `.min(n)` / `.max(n)` | Length limits (per-word when `.words()` is active) |
| `.length(n)` | Exact length |
| `.strMin(n)` / `.strMax(n)` | Whole-string limits |
| `.pattern(re)` | Must match regex |
| `.email()` / `.url()` / `.uuid()` | Format validators |
| `.alphanum()` | Letters and digits only |
| `.creditCard()` | Valid credit card (Luhn) |
| `.hex({ byteAligned })` | Valid hexadecimal |
| `.base64({ paddingRequired })` | Valid base64 |
| `.dataUri()` | Valid `data:` URI |
| `.ip({ version, cidr })` | Valid IPv4/IPv6 |
| `.uri({ scheme, allowRelative, relativeOnly })` | Valid URI |
| `.domain({ minDomainSegments })` | Valid domain |
| `.trim()` / `.lowercase()` / `.uppercase()` | Transforms |
| `.valid(...)` / `.invalid(...)` | Allow/deny lists |
| `.in(v)` / `.notIn(v)` | Aliases |
| `.password(min?)` | Upper + lower + digit + symbol preset |
| `.words(cfg)` | Multi-word validation |
| `.splitBy(re)` / `.wordPattern(re)` | Word-level rules |

---

### Number validators

```js
const schema = V.number()
  .min(0).max(100)
  .greater(-1).less(101)
  .integer().positive().negative()
  .multiple(5).precision(2).port()
  .greaterRef('minPrice')
  .lessRef(V.ref('maxPrice'))
  .required()
  .label('Amount');
```

| Method | Description |
|---|---|
| `.min(n)` / `.max(n)` | Inclusive bounds (accepts `V.ref()`) |
| `.greater(n)` / `.less(n)` | Strict bounds |
| `.integer()` | Whole number |
| `.positive()` / `.negative()` | Sign constraints |
| `.multiple(n)` | Must be a multiple of `n` |
| `.precision(n)` | Max decimal places |
| `.port()` | Integer 1–65535 |
| `.greaterRef(path)` / `.lessRef(path)` | Cross-field comparison |

---

### Boolean validators

```js
const schema = V.boolean()
  .strict()
  .truthy(true, 1, 'yes', 'on')
  .falsy(false, 0, 'no', 'off')
  .required()
  .label('Accept terms');
```

| Method | Description |
|---|---|
| `.strict()` | Only real `true` / `false` |
| `.truthy(...vals)` | Value must be one of these |
| `.falsy(...vals)` | Value must be one of these |

Default accepts `true`, `false`, `'true'`, `'false'`, `0`, `1`.

---

### Date validators

```js
const schema = V.date()
  .min('2025-01-01').max('2025-12-31')
  .greater(V.ref('startDate')).less(V.ref('endDate'))
  .past().future()
  .iso().timestamp()
  .format('YYYY-MM-DD')
  .required()
  .label('Date');
```

| Method | Description |
|---|---|
| `.min(d)` / `.max(d)` | Inclusive bounds |
| `.greater(d)` / `.less(d)` | Strict bounds |
| `.past()` / `.future()` | Relative to now |
| `.iso()` | ISO 8601 string |
| `.timestamp()` | Unix ms number |
| `.format(fmt)` | Token format (`YYYY`, `MM`, `DD`, `HH`, `mm`, `ss`) |

---

### Array validators

```js
const schema = V.array()
  .items(V.string().min(2))
  .orderedItems([V.string(), V.number(), V.boolean()])
  .min(1).max(10).length(3)
  .unique()
  .required()
  .label('Tags');
```

| Method | Description |
|---|---|
| `.items(schema)` | Every item must match |
| `.orderedItems([...])` | Position-based validation |
| `.min(n)` / `.max(n)` / `.length(n)` | Item count |
| `.unique()` | No duplicates |

---

### Object validators

```js
const schema = V.object({ email: V.string().required().email() })
  .keys({ email: V.string().required().email() })
  .unknown(true)
  .stripUnknown()
  .strict()
  .dependency('password', 'confirm')
  .rename('emailAddress', 'email')
  .required()
  .abortEarly(false)
  .label('Payload');
```

| Method | Description |
|---|---|
| `.keys(shape)` | Replace the shape |
| `.unknown(true)` | Allow extra keys (default) |
| `.stripUnknown()` | Drop extra keys from value |
| `.strict()` | Reject extra keys |
| `.dependency(k, reqs)` | If `k` present, `reqs` must be present |
| `.rename(from, to)` | Rename before validation |

---

### Alternatives / Any

```js
V.alternatives().try(V.string().uuid(), V.number().integer().positive())
V.any().valid('draft', 'published').invalid('deleted')
```

---

## Cross-field references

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
| `{ context: true }` | Resolve from `ctx.context` instead of `ctx.parent` |
| `{ map: (v) => … }` | Transform the resolved value |

---

## Conditional validation (`when`)

```js
const schema = V.object({
  type:  V.string().required().valid('personal', 'company'),
  taxId: V.string().when('type', {
    is: 'company',
    then: (s) => s.required().min(5),
    otherwise: (s) => s.optional(),
  }),
});
```

| Option | Description |
|---|---|
| `is` | Match exact value |
| `not` | Match any value except this one |
| `then(schema)` | Applied when matched |
| `otherwise(schema)` | Applied when not matched |

---

## Context-aware validation (`whenContext`)

`whenContext` lets rules depend on **runtime context** passed via `ctx.context` — perfect for role-based validation or feature flags.

```js
const amountSchema = V.number()
  .required()
  .whenContext(
    (ctx) => ctx?.plan === 'pro',
    {
      then: (s) => s.min(1000),
      otherwise: (s) => s.max(100),
    }
  );

// Later
amountSchema.validate(50, { context: { plan: 'pro' } });    // ❌ must be ≥ 1000
amountSchema.validate(50, { context: { plan: 'basic' } });  // ✅
```

| Option | Description |
|---|---|
| `fn(context, ctx)` | Called with `ctx.context`; returns boolean |
| `then(schema)` | Applied when `fn` returns `true` |
| `otherwise(schema)` | Applied when `fn` returns `false` |

---

## Multi-word strings (full names)

```js
const fullName = V.string()
  .required()
  .words({ min: 2, max: 4 })
  .min(2).max(30)                 // per-word
  .wordPattern(/^[A-Za-z][A-Za-z'-]*$/)
  .label('Full name');

fullName.validate('John Doe');                 // ✅
fullName.validate('John Michael van der Doe'); // ✅
fullName.validate('John');                     // ❌ at least 2 words
```

| Call | Meaning |
|---|---|
| `.words()` | At least 1 word |
| `.words(3)` | Exactly 3 words |
| `.words({ min: 2 })` | At least 2 words |
| `.words({ min: 2, max: 4 })` | Between 2 and 4 words |
| `.splitBy(re)` | Custom delimiter |
| `.wordPattern(re)` | Each word must match |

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

- `.custom(asyncFn)` runs inline during rule evaluation
- `.external(asyncFn)` runs **after** every other rule passes
- Sync `.validate()` throws if an async rule is present — use `.validateAsync()`

---

## AOT compile

`.compile()` generates a specialized validator function using code generation. It's idempotent and returns a new schema reference.

```js
const schema = V.string().required().min(3).max(30).email();
const compiled = schema.compile();

// First call: 100 ms
// Compiled:   30 ms  (typical 2–5x speedup)
for (let i = 0; i < 10000; i++) compiled.validate('test@example.com');
```

Best for hot paths — API request validation, bulk imports, form-submit handlers. `compile()` is safe to call multiple times; the result is memoized.

---

## Mini build

The mini build is a **functional, tree-shakable API** — no classes, no chainable methods, only pure functions and plain descriptors.

```js
import {
  string, number, pipe, toValidator,
  required, email, min, max, oneOf,
} from 'valcore/mini';

const schema = pipe(
  string(),
  required('Email is required'),
  email('Invalid email'),
  min(5, 'Too short'),
  max(120, 'Too long'),
);

const validate = toValidator(schema);
validate('test@example.com'); // { valid: true, error: null, ... }
validate('bad');              // { valid: false, error: 'Invalid email', ... }
```

- Bundle size: **~2 KB** for a typical schema vs. ~15 KB for the full chainable build
- Tree-shaking: unused operators (like `creditCard`) are completely removed
- Ideal for edge runtimes, serverless functions, and strict bundle budgets
- Same runtime semantics as the chainable API

---

## JSON Schema output

Every schema can emit a JSON Schema object via `.toJSONSchema()` or `~standard.jsonSchema`. This unlocks:

- **OpenAPI** generation
- **Vercel AI SDK** structured outputs
- **LangChain.js** tool definitions
- **Fastify / Hono** schema integration
- Any tool consuming **Standard Schema**

```js
const user = V.object({
  email: V.string().required().email(),
  age: V.number().required().min(18),
});

user.toJSONSchema();
// {
//   type: 'object',
//   properties: {
//     email: { type: 'string', format: 'email' },
//     age:   { type: 'number', minimum: 18 }
//   },
//   required: ['email', 'age']
// }

user['~standard'].jsonSchema; // same object
```

---

## Internationalization

Valcore ships **14 built-in locales** — `en`, `es`, `fr`, `de`, `pt`, `it`, `nl`, `pl`, `tr`, `ar`, `hi`, `ja`, `ko`, `zh` — with an API to add more.

```js
import V from 'valcore';

V.setLocale('es');
V.string().required().label('Correo').validate('');
// { valid: false, error: 'Correo es obligatorio', ... }

V.setLocale('ja');
V.string().email().label('メール').validate('bad');
// { valid: false, error: 'メール は有効なメールアドレスである必要があります', ... }
```

Per-locale imports to avoid bundle bloat:

```js
import { ja } from 'valcore/locales/ja';
import { ar } from 'valcore/locales/ar';

V.addLocale('ja-custom', { ...ja, required: '必須です' });
V.setLocale('ja-custom');
```

Custom locale:

```js
V.addLocale('xx', {
  required: 'MUST FILL',
  requiredNamed: 'MUST FILL {field}',
  mustBeEmail: 'BAD EMAIL',
});
V.setLocale('xx');
```

| API | Description |
|---|---|
| `V.setLocale(name)` | Switch the active locale |
| `V.getLocale()` | Get the active locale name |
| `V.addLocale(name, msgs)` | Register a new locale (merged with `en` defaults) |
| `V.getLocales()` | List all registered locale names |
| `V.config({ locale })` | Alias for `setLocale` |

---

## Standard Schema compliance

Every schema implements the **Standard Schema V1** interface, so it works with any Standard Schema consumer out of the box — tRPC, TanStack Form, Hono, Fastify, and more.

```js
const schema = V.string().required().email();

schema['~standard'].version;   // 1
schema['~standard'].vendor;    // 'valcore'

const result = schema['~standard'].validate('test@example.com');
if ('value' in result) {
  console.log(result.value);   // 'test@example.com'
} else {
  console.log(result.issues);  // [{ message, path }]
}
```

---

## Type inference

`V.Infer<typeof schema>` gives you the exact TypeScript type of the schema's output.

```ts
import V from 'valcore';

const userSchema = V.object({
  email: V.string().required().email(),
  age: V.number().required().integer().min(18),
  name: V.string().required(),
});

type User = V.Infer<typeof userSchema>;
// { email: string; age: number; name: string }

const user: User = { email: 'x@y.co', age: 25, name: 'Jane' };
```

| Type | Description |
|---|---|
| `V.Infer<S>` | Output type |
| `V.InferInput<S>` | Input type (before transforms) |
| `V.InferOutput<S>` | Alias for `V.Infer<S>` |

Handles `.default()`, `.transform()`, and `.whenContext()` narrowing automatically.

---

## Presets

Ready-made field presets and full-form presets — extend or override anything.

### Field presets

```js
import V, { presets } from 'valcore';

presets.email       // V.string().required().email().label('Email')
presets.password    // V.string().required().password(8).label('Password')
presets.fullName    // multi-word, 2–4 words, 2–30 chars per word
presets.firstName   // V.string().required().min(2).max(30)
presets.lastName    // V.string().required().min(2).max(30)
presets.username    // 3–20 alphanumeric
presets.age         // integer, 18–120
presets.role        // valid('user', 'admin')
presets.phone       // E.164-ish, 7–15 digits
presets.url
presets.uuid
presets.website
presets.notes       // max 500 chars
presets.slug        // kebab-case
presets.token       // min 16 chars
presets.pin         // 4–8 digits
presets.otp         // 6 digits
presets.dob         // past date
presets.country
presets.postalCode
presets.addressLine
presets.city
presets.state
presets.terms       // truthy boolean
```

### Form presets

```js
presets.loginForm()           // email, password
presets.registerForm()        // fullName, email, password, confirm, age, role, terms
presets.signupForm()          // alias of registerForm
presets.resetPasswordForm()   // email
presets.changePasswordForm()  // current, password, confirm
presets.profileForm()         // fullName, email, phone, website, notes
presets.addressForm()         // addressLine, city, state, postalCode, country
presets.contactForm()         // name, email, subject, message
presets.otpForm()             // otp
presets.twoFactorForm()       // otp, remember
presets.checkoutForm()        // fullName, email, phone, card fields, address
presets.apiKeyForm()          // label, token, expiresAt
presets.userForm()            // email, password, fullName, age, role
```

Every form preset accepts an overrides object:

```js
const loginSchema = presets.loginForm({
  password: V.string().required().min(4).label('Password'),  // relax min
});
```

### Rule map helpers

```js
const user = presets.userShape();
const qRules = presets.toRulesMap(user);
// qRules = { email: [...], password: [...], ... }

const qRulesAsync = presets.toAsyncRulesMap(user);
```

---

## Framework adapters (Layer 1)

Valcore ships first-class **framework primitives** — one per ecosystem. Each returns a shape the framework's runtime understands; no framework is imported by the library itself.

| Adapter | What it returns |
|---|---|
| `V.forVue(schema, ref, opts)` | Vue 3 computed refs + `rules` for `<q-input>` / `<v-text-field>` |
| `V.forReact(schema, value, opts)` | `onChange`, `onBlur`, `inputProps`, `errorProps` |
| `V.forSvelte(schema, opts)` | Writable store `{ subscribe, set, update, setAsync }` |
| `V.forSolid(schema, signal, opts)` | Reactive accessors + validation |
| `V.forAngular(schema, opts)` | `ValidatorFn` / `AsyncValidatorFn` / `groupValidatorFn` |
| `V.forAlpine(schema, opts)` | `xData()`, `xModel()` |
| `V.forVanilla(schema, el, opts)` | Attaches listeners, sets `aria-invalid`, creates error span |
| `V.bind(schema, opts)` | Framework-agnostic field controller |
| `V.adapter(schema, val, opts)` | Auto-detects the running framework |
| `V.detectFramework(scope?)` | Returns `'vue' \| 'react' \| 'svelte' \| 'solid' \| 'angular' \| 'alpine' \| 'vanilla'` |

Every adapter exposes: `error`, `errors`, `valid`, `validate(v)`, `validateAsync(v)`.

> **Async-safe:** every adapter tolerates async rules. Sync accessors skip the async rule; `validateAsync` and awaited `onChange` resolve it.

---

## Named integrations (Layer 2)

Every UI library and every backend framework gets its own helper. These are thin wrappers around Layer 1 that produce the exact props, error shape, and ARIA attributes for that specific library.

### Frontend UI libraries

| Ecosystem | UI library | Helper |
|---|---|---|
| **Vue 3** | Quasar | `V.quasar(schema, ref)` |
| **Vue 3** | Vuetify | `V.vuetify(schema, ref)` |
| **Vue 3** | PrimeVue | `V.primevue(schema, ref)` |
| **Vue 3** | Element Plus | `V.elementPlus(schema, ref)` |
| **Vue 3** | Nuxt UI | `V.nuxtUI(schema, ref)` |
| **Vue 3** | Ant Design Vue | `V.antDesignVue(schema, ref)` |
| **Vue 3** | Reka UI | `V.rekaUI(schema, ref)` |
| **React** | MUI (Material UI) | `V.mui(schema, value)` |
| **React** | shadcn/ui | `V.shadcn(schema, value)` |
| **React** | Mantine | `V.mantine(schema, value)` |
| **React** | Chakra UI | `V.chakra(schema, value)` |
| **React** | Ant Design | `V.antd(schema, value)` |
| **React** | Headless UI | `V.headlessUI(schema, value)` |
| **React** | Radix UI | `V.radix(schema, value)` |
| **React** | React-Bootstrap | `V.reactBootstrap(schema, value)` |
| **Angular** | Angular Material | `V.angularMaterial(schema)` |
| **Angular** | PrimeNG | `V.primeNG(schema)` |
| **Angular** | NG-ZORRO | `V.ngZorro(schema)` |
| **Angular** | Angular CDK | `V.angularCDK(schema)` |
| **Svelte** | shadcn-svelte | `V.shadcnSvelte(schema)` |
| **Svelte** | Skeleton UI | `V.skeleton(schema)` |
| **Svelte** | Flowbite Svelte | `V.flowbiteSvelte(schema)` |
| **Svelte** | Bits UI | `V.bitsUI(schema)` |
| **Solid** | Park UI | `V.parkUI(schema, signal)` |
| **Solid** | Kobalte | `V.kobalte(schema, signal)` |
| **Solid** | corvu | `V.corvu(schema, signal)` |
| **Solid** | SUID | `V.suid(schema, signal)` |
| **Other** | Preact | `V.forPreact(schema, value)` |
| **Other** | Alpine.js | `V.alpine(schema)` |
| **Other** | Vanilla HTML | `V.vanilla(schema, el)` |

### Backend frameworks

| Framework | Helper | What it returns |
|---|---|---|
| **Express** | `V.express(schema, opts?)` | Middleware for `req.body` (or `req.query` / `req.params`) |
| **Fastify** | `V.fastify(schema, opts?)` | `preHandler` hook |
| **Hono** | `V.hono(schema, opts?)` | Middleware |
| **Koa** | `V.koa(schema, opts?)` | Middleware |
| **NestJS** | `V.nest(schema, opts?)` | Pipe factory |
| **Next.js** | `V.next(schema, handler, opts?)` | Route handler wrapper (App Router) |
| **Remix** | `V.remix(schema, handler, opts?)` | Action / loader helper |
| **Nuxt** | `V.nuxt(schema, handler, opts?)` | Server route helper |
| **Deno** | `V.deno(schema)` | Just the schema — call `.validateAsync` directly |
| **Bun** | `V.bun(schema)` | Just the schema — call `.validateAsync` directly |

---

## Quasar integration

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

## Vuetify integration

```vue
<template>
  <v-text-field
    v-model="email"
    :rules="emailField.rules"
    :error="emailField.inputProps.error"
    :error-messages="emailField.inputProps['error-messages']"
    label="Email"
  />
</template>

<script setup>
import { ref } from 'vue';
import V from 'valcore';

const email = ref('');
const emailField = V.vuetify(V.string().required().email(), email, { label: 'Email' });
</script>
```

---

## Vue 3 integration

```vue
<script setup>
import { ref, computed } from 'vue';
import V from 'valcore';

const email = ref('');
const field = V.forVue(V.string().required().email(), email, {
  label: 'Email',
  vue: { computed },
});
</script>

<template>
  <input v-model="field.value" />
  <span v-if="field.error">{{ field.error }}</span>
  <button :disabled="!field.valid">Submit</button>
</template>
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
      <input type="email" value={email} {...field.inputProps} onChange={field.onChange} onBlur={field.onBlur} />
      {field.error && <span {...field.errorProps}>{field.error}</span>}
    </>
  );
}
```

---

## MUI integration

```jsx
import { useState } from 'react';
import TextField from '@mui/material/TextField';
import V from 'valcore';

function EmailInput() {
  const [email, setEmail] = useState('');
  const field = V.mui(V.string().required().email(), email, {
    onChange: setEmail,
    label: 'Email',
  });
  return (
    <TextField
      label="Email"
      value={email}
      onChange={field.onChange}
      onBlur={field.onBlur}
      error={field.inputProps.error}
      helperText={field.inputProps.helperText}
    />
  );
}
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
      <input value={field.value} onInput={(e) => field.set(e.currentTarget.value)} {...field.inputProps()} />
      <Show when={field.error}><span {...field.errorProps()}>{field.error}</span></Show>
    </>
  );
}
```

---

## Angular integration

```ts
import { FormControl } from '@angular/forms';
import V from 'valcore';

email = new FormControl('', [
  V.forAngular(V.string().required().email()).validatorFn(),
]);
```

Whole-form:

```ts
form = new FormGroup(
  { email: new FormControl(''), age: new FormControl(null) },
  { validators: V.forAngular(V.object({
    email: V.string().required().email(),
    age: V.number().required().min(18),
  })).groupValidatorFn() }
);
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
  <input type="email" x-model="value" x-on:blur="validate()" :aria-invalid="!valid" aria-describedby="email-error" />
  <span id="email-error" x-text="error" role="alert"></span>
</div>
```

---

## Vanilla HTML integration

```html
<input id="email" type="email" />
<script type="module">
  import V from 'valcore';
  V.forVanilla(V.string().required().email(), document.getElementById('email'));
</script>
```

Sets `aria-invalid`, `aria-describedby`, and creates/updates `<span id="email-error" role="alert">`.

---

## Backend usage

### Express

```js
const { V, presets } = require('valcore');

router.post('/users', V.express(presets.userForm()), createUser);
```

`V.express` defaults to `req.body`. Pass `{ source: 'query' }` or `{ source: 'params' }` to switch. It sets `req.validated` on success and returns `422` with `{ errors, details }` on failure.

### Fastify

```js
fastify.post('/users', { preHandler: V.fastify(presets.userForm()) }, async (request, reply) => {
  return reply.send({ ok: true, user: request.validated });
});
```

### Hono

```ts
import { Hono } from 'hono';
import { V } from 'valcore';

const app = new Hono();
app.post('/users', V.hono(presets.userForm()), (c) => {
  const user = c.get('validated');
  return c.json({ ok: true, user });
});
```

### Koa

```js
router.post('/users', V.koa(presets.userForm()), (ctx) => {
  ctx.body = { ok: true, user: ctx.validated };
});
```

### NestJS

```ts
import { Body, Controller, Post } from '@nestjs/common';
import { V } from 'valcore';

@Controller('users')
export class UsersController {
  @Post()
  create(@Body(V.nest(V.object({ email: V.string().required().email() }))) body: { email: string }) {
    return body;
  }
}
```

### Next.js App Router

```ts
import { V } from 'valcore';

export const POST = V.next(
  V.object({
    email: V.string().required().email(),
    age:   V.number().required().integer().min(18),
  }),
  async (req, validated) => {
    return Response.json({ ok: true, user: validated });
  }
);
```

### Remix

```ts
import { V } from 'valcore';

export const action = V.remix(
  V.object({ email: V.string().required().email() }),
  async (validated) => Response.json({ ok: true, user: validated })
);
```

### Nuxt

```ts
import { V } from 'valcore';

export default defineEventHandler(
  V.nuxt(
    V.object({ email: V.string().required().email() }),
    async (validated) => ({ ok: true, user: validated })
  )
);
```

### Deno / Bun

```js
import V from 'valcore';

const schema = V.object({ email: V.string().required().email() });
const body = await req.json();
const result = await schema.validateAsync(body);
if (!result.valid) return new Response(JSON.stringify(result.errors), { status: 422 });
```

---

## Best practices

### Reuse schemas

```js
import V from 'valcore';

export const emailSchema = V.string().required().email().label('Email');
export const passwordSchema = V.string().required().password(8).label('Password');
```

### Presets first, extend second

```js
const signup = presets.registerForm({
  password: V.string().required().min(6),
});
```

### Use labels for human-readable errors

```js
V.string().required().label('Email'); // → "Email is required"
```

### Collect all errors

```js
V.object({ /* ... */ }).abortEarly(false).validate(input);
```

### Prefer `validateAsync` when you have async rules

```js
const result = await schema.validateAsync(value);
```

### Compile hot schemas

```js
const compiled = V.object({ /* ... */ }).compile();
// reuse `compiled` for every request
```

---

## Recipes

### Registration form

```js
const registerSchema = presets.registerForm();
```

### Environment variables

```js
const envSchema = V.object({
  NODE_ENV:     V.string().required().valid('development', 'staging', 'production'),
  PORT:         V.number().required().port(),
  DATABASE_URL: V.string().required().uri({ scheme: ['postgres', 'postgresql'] }),
  JWT_SECRET:   V.string().required().min(32),
}).strict();

const parsed = envSchema.validate(process.env);
if (!parsed.valid) { console.error(parsed.errors); process.exit(1); }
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

### Factories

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
| `V.ref(path)` | `Ref` |

### Helpers

| Call | Purpose |
|---|---|
| `V.rule(schema)` | `(val) => true \| string` |
| `V.rules(schema)` | `[(val) => true \| string]` |
| `V.ruleAsync(schema)` | `async (val) => true \| string` |
| `V.rulesAsync(schema)` | `[async (val) => true \| string]` |
| `V.assert(schema, val)` | Value (throws on invalid) |
| `V.assertAsync(schema, val)` | Promise<value> |
| `V.prettifyError(result)` | Multi-line string |
| `V.setLocale(name)` | Switch locale |
| `V.addLocale(name, msgs)` | Register locale |

### Layer 1 adapters

| Call | Purpose |
|---|---|
| `V.bind(schema, opts)` | Framework-agnostic |
| `V.forVue(schema, ref, opts)` | Vue 3 |
| `V.forReact(schema, val, opts)` | React |
| `V.forSvelte(schema, opts)` | Svelte |
| `V.forSolid(schema, signal, opts)` | Solid |
| `V.forAngular(schema, opts)` | Angular |
| `V.forAlpine(schema, opts)` | Alpine.js |
| `V.forVanilla(schema, el)` | Vanilla HTML |
| `V.adapter(schema, val, opts)` | Auto-detect |
| `V.detectFramework(scope?)` | Heuristic detection |

### Layer 2 integrations — frontend

| Call | UI library |
|---|---|
| `V.quasar`, `V.vuetify`, `V.primevue`, `V.elementPlus`, `V.nuxtUI`, `V.antDesignVue`, `V.rekaUI` | Vue 3 |
| `V.mui`, `V.shadcn`, `V.mantine`, `V.chakra`, `V.antd`, `V.headlessUI`, `V.radix`, `V.reactBootstrap` | React |
| `V.angularMaterial`, `V.primeNG`, `V.ngZorro`, `V.angularCDK` | Angular |
| `V.shadcnSvelte`, `V.skeleton`, `V.flowbiteSvelte`, `V.bitsUI` | Svelte |
| `V.parkUI`, `V.kobalte`, `V.corvu`, `V.suid` | Solid |
| `V.forPreact`, `V.alpine`, `V.vanilla` | Other |

### Layer 2 integrations — backend

| Call | Framework |
|---|---|
| `V.express` | Express |
| `V.fastify` | Fastify |
| `V.hono` | Hono |
| `V.koa` | Koa |
| `V.nest` | NestJS |
| `V.next` | Next.js |
| `V.remix` | Remix |
| `V.nuxt` | Nuxt |
| `V.deno` | Deno |
| `V.bun` | Bun |

### New in 1.1

| Call | Purpose |
|---|---|
| `schema.compile()` | AOT-compile validator |
| `schema.toJSONSchema()` | JSON Schema output |
| `schema['~standard']` | Standard Schema interface |
| `schema.whenContext(fn, opts)` | Runtime-context conditional |
| `V.Infer<typeof schema>` | Type inference |
| `valcore/mini` | Functional tree-shakable build |
| `valcore/locales/<code>` | Per-locale import |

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
| `schema.validate(v)` → `{ value, error }` | `schema.validate(v)` → `{ valid, error, errors, details, value }` |

**Key differences:**

- Result includes `valid: boolean`
- `error` is a plain string
- `errors` is always present
- `details` carries `{ path, code, message }`
- `.validate()` throws on async rules — use `.validateAsync()`
- **Framework adapters, presets, AOT compile, JSON Schema, Standard Schema, mini build, 40+ named integrations** are all built in

---

## Browser support

- Chrome / Edge / Firefox / Safari — last 2 versions
- Node.js ≥ 14
- Deno ≥ 1.30 (via `V.bind` / `V.deno`)
- Bun ≥ 1.0 (via `V.bind` / `V.bun`)
- Cloudflare Workers / Vercel Edge (via `valcore/mini` or `V.bind`)
- No polyfills required
- No DOM APIs used (except `forVanilla`, which requires an `HTMLInputElement`)

---

## License

ISC © 2026 Constant Addo
