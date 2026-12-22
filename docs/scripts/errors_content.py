# Errors + i18n + quick-start step 2. exec()'d by build-docs.py
P['errors'] = S_('Errors', 'Everything about the result object: every property, every error code and when to use each.', r'''
Valcore never throws when data is invalid. Every call to `schema.validate(value)` or `schema.validateAsync(value)` returns the **same object shape**, so the code that reads the outcome is identical for a single input, a nested form, a sync rule or an async lookup. This page is the complete reference for that object, followed by the error codes, the full output of many situations and practical scenarios.

## The result shape
```ts
interface ValidationResult<T = any> {
  valid: boolean;
  error: string | null;
  errors: string[];
  details: ValidationIssue[];
  value: T;
  failedOver?: boolean;
}

interface ValidationIssue {
  path?: string;
  code?: string;
  message: string;
}
```
Every property is always present except `failedOver`, which only appears when `.failover()` substituted a value. That means you never need defensive checks such as `if ('error' in result)`. Each property serves a different consumer, as the table below shows, and the sections after it explain each one with examples.

| Property | Type | Best used for |
|---|---|---|
| `valid` | `boolean` | Pass/fail decisions |
| `error` | `string \| null` | One message under an input |
| `errors` | `string[]` | Toast lists, summary banners, API responses |
| `details` | `ValidationIssue[]` | Mapping errors to fields, error catalogues, analytics |
| `value` | `any` | The cleaned data you should actually store or use |
| `failedOver` | `boolean \| undefined` | Detecting silent substitutions |

## `valid`
`valid` is always present. It is `true` when the value passes every rule and `false` otherwise.
```js
V.string().required().validate('hello').valid;    // true
V.string().required().validate('').valid;         // false
```
Use it when you only need a yes/no decision, for example to guard a branch. Store the result in a variable rather than validating twice:
```js
const result = schema.validate(input);
if (!result.valid) {
  return res.status(422).json({ errors: result.errors });
}
```
Calling `schema.validate(input)` once and reusing `result` avoids running every rule a second time, which matters for expensive custom rules.

## `error`
`error` is the **first** error message, or `null` when `valid` is `true`. It is what most input fields need: one short sentence under the field.
```js
V.string().required().validate('').error;      // "This field is required"
V.string().required().validate('hello').error; // null
```
When `abortEarly(false)` is set, `error` is still the first entry of `errors`, so the two never disagree:
```js
const schema = V.object({
  a: V.string().required(),
  b: V.string().required(),
}).abortEarly(false);

const r = schema.validate({});
r.error;   // 'a: This field is required'
r.errors;  // ['a: This field is required', 'b: This field is required']
```
Notice that for objects each message is prefixed with the field name (`a: ...`). Use `error` for single-message UIs, for example a Quasar input:
```vue
<q-input v-model="email" :rules="V.rules(emailSchema)" :error="!r.valid" :error-message="r.error" />
```

## `errors`
`errors` is an array of every error message. By default `abortEarly` is `true`, so the array holds at most one entry because validation stops at the first failure. With `abortEarly(false)` it holds one entry per failure.
```js
V.string().min(2).max(5).validate('a').errors;
// ['Field must be at least 2 characters']

V.object({
  a: V.string().required(),
  b: V.string().required(),
}).abortEarly(false).validate({}).errors;
// ['a: This field is required', 'b: This field is required']
```
Use `errors` for toast lists, summary banners and server-side `422` responses, anywhere you want to show everything that is wrong at once:
```js
if (!result.valid) {
  return res.status(422).json({ errors: result.errors });
}
```

## `details`
`details` has been **always present since v1.1.0**. It is a structured array with one entry per failure, which is what you use when messages alone are not enough.
| Field | Type | Description |
|---|---|---|
| `message` | `string` | Human-readable error message |
| `path` | `string \| undefined` | Dotted path to the failing field, such as `'user.email'` or `'items[0].name'` |
| `code` | `string \| undefined` | Machine-readable rule name, see [Error codes](#error-codes) |

```js
const schema = V.object({
  user: V.object({
    email: V.string().required().email(),
    age:   V.number().required().min(18),
  }),
}).abortEarly(false);

schema.validate({ user: { email: 'bad', age: 15 } }).details;
// [
//   { path: 'user.email', code: 'email', message: 'Email must be a valid email' },
//   { path: 'user.age',   code: 'min',   message: 'Age must be at least 18' }
// ]
```
**Mapping errors to form fields.** The `path` tells you exactly which field failed, so you can build a lookup object for your form library. If you pass a base path option when validating, it is prepended to every `path`:
```js
const result = schema.validate(input, { path: 'form' });
if (!result.valid) {
  const fieldErrors = {};
  for (const d of result.details) {
    fieldErrors[d.path] = d.message;
  }
  // { 'form.user.email': '...', 'form.user.age': '...' }
  form.setErrors(fieldErrors);
}
```
**Custom error catalogues.** The `code` is stable even when the message text changes (for example after switching locale), so use it to look up your own copy:
```js
const MESSAGES = {
  email: 'Please enter a valid email address',
  min: 'This value is too small',
  required: 'This field is required',
};

const userMessage = MESSAGES[result.details[0]?.code] ?? result.error;
```
The `?? result.error` fallback means any code you did not translate still shows Valcore's own message.

## `value`
`value` is the **transformed** value if you used `.transform()` and the **defaulted** value if you used `.default()`. When the data is valid, this is what you should use, not the raw input.
```js
const schema = V.string().trim().lowercase();
schema.validate('  HELLO  ').value; // 'hello'
```
For objects, `value` is a **new object** with defaults applied, unknown keys stripped (with `stripUnknown()`), renames applied and nested values transformed:
```js
const schema = V.object({
  email: V.string().trim().lowercase(),
  age:   V.number().default(18),
}).stripUnknown();

schema.validate({ email: '  TEST@X.CO  ', extra: 'ignored' }).value;
// { email: 'test@x.co', age: 18 }   <- 'extra' was stripped
```
**When the data is invalid**, `value` is the original input after transforms and defaults but before the failure. That makes it ideal for showing users what they typed:
```js
V.string().trim().min(5).validate('  ab  ').value; // 'ab', trimmed but invalid
```

## `failedOver`
`failedOver` is set to `true` only when a schema has `.failover(fallback)` and validation failed. The result is rewritten to be valid with `value: fallback`, so without this flag the substitution would be invisible.
```js
const schema = V.number().min(100).failover(0);

schema.validate(50);
// { valid: true, error: null, errors: [], details: [], value: 0, failedOver: true }

schema.validate(200);
// { valid: true, error: null, errors: [], details: [], value: 200 }   (no failedOver key)
```
Use it to log or alert when input had to be replaced:
```js
const r = schema.validate(input);
if (r.failedOver) {
  console.warn('Value was invalid and replaced with a default');
}
```

## Error codes
Each entry in `details` carries a `code` naming the rule that failed. Codes let you react to the **kind** of failure without parsing text.
| Code | Raised when | Typical fix |
|---|---|---|
| `required` | A required value is missing or empty | Ask the user to fill the field |
| `email` | The value is not a valid email address | Show an email-format hint |
| `min` | A value is below a minimum (length, number or date) | Show the limit |
| `custom` | A `.custom()` rule returned `false` or a message | Show the rule's own message |
| `whenContext` | A rule added through `whenContext()` failed | Check the runtime context you passed |
| `external` | An `.external()` async rule rejected the value | Explain the server-side reason (for example "already taken") |
| `strict` | `strict()` found an unknown key | Remove the extra field |
| `dependency` | A cross-field dependency rule failed | Fix the related field |

The codes above are the ones the reference lists; other built-in rules (for example `max`) use their rule name in the same way. A rule that has no code leaves `code` as `undefined`, so always handle that case with a fallback. Combine codes with `.errorCode('YOUR_CODE')` when you want your own identifier on a schema.

## Complete outputs for common situations
These are the exact shapes you will receive, so you can write code against them with confidence.

### A valid result
```js
V.string().required().email().validate('test@example.com');
```
```js
{
  valid: true,
  error: null,
  errors: [],
  details: [],
  value: 'test@example.com',
}
```
A valid result has `error: null` and empty `errors` and `details`, so `error` is a safe truthiness check.

### An invalid result with one error
```js
V.string().required().email().validate('bad');
```
```js
{
  valid: false,
  error: 'Email must be a valid email',
  errors: ['Email must be a valid email'],
  details: [{ path: 'email', code: 'email', message: 'Email must be a valid email' }],
  value: 'bad',
}
```
The message mentions "Email" because a label was applied; `value` keeps the original input.

### A nested object with `abortEarly(false)`
```js
const schema = V.object({
  user: V.object({
    email: V.string().required().email(),
    age:   V.number().required().min(18),
  }),
}).abortEarly(false);

schema.validate({ user: { email: 'bad', age: 15 } });
```
```js
{
  valid: false,
  error: 'user: user.email: Email must be a valid email',
  errors: [
    'user: user.email: Email must be a valid email',
    'user: user.age: Age must be at least 18',
  ],
  details: [
    { path: 'user.email', code: 'email', message: 'Email must be a valid email' },
    { path: 'user.age',   code: 'min',   message: 'Age must be at least 18' },
  ],
  value: { user: { email: 'bad', age: 15 } },
}
```
The `errors` strings include the full path prefix, while `details` separates `path` from `message`, which is why `details` is the better source for field mapping.

### With `transform` and `default`
```js
const schema = V.string().trim().lowercase().default('anonymous');
schema.validate('  HELLO  ');
```
```js
{ valid: true, error: null, errors: [], details: [], value: 'hello' }
```
The transforms ran before the value was returned, so store `result.value`, not the input.

### With `failover`
```js
V.number().min(100).failover(0).validate(50);
```
```js
{ valid: true, error: null, errors: [], details: [], value: 0, failedOver: true }
```

### `V.assert` (throws)
`V.assert` returns the validated value directly and throws an `Error` whose message is the first error:
```js
const v = V.assert(V.string().required().email(), 'test@example.com');
// v === 'test@example.com'

V.assert(V.string().required().email(), 'bad');
// throws Error: "Email must be a valid email"
```
Use it in scripts, tests and startup code where invalid input should stop execution. `V.assertAsync` is the async counterpart.

### `validateAsync`
The same shape, wrapped in a Promise:
```js
const r = await V.string().required().external(async (v) => true).validateAsync('hello');
// { valid: true, error: null, errors: [], details: [], value: 'hello' }
```

### Standard Schema (`~standard.validate`)
Standard Schema consumers such as tRPC and TanStack Form receive a different shape, `{ value }` on success and `{ issues }` on failure:
```js
V.string().required().email()['~standard'].validate('bad');
// { issues: [{ message: 'Email must be a valid email', path: [] }] }

V.string().required().email()['~standard'].validate('test@example.com');
// { value: 'test@example.com' }
```
You normally never call this yourself; libraries that support Standard Schema do. See [Interop](interop.html#standard-schema).

## Which property should I use?
| Situation | Use |
|---|---|
| Pass/fail decision | `valid` |
| Show one error on a field | `error` |
| Show a list of errors (toast, banner) | `errors` |
| Map errors to specific form fields | `details[].path` |
| Look up a custom error message by rule | `details[].code` |
| Use the normalised value (trimmed, cast, defaulted) | `value` |
| Detect that `.failover()` ran | `failedOver` |
| Let an exception bubble on invalid | `V.assert(schema, val)` |
| Standard Schema consumer (tRPC, TanStack Form) | `schema['~standard'].validate(val)` |

## Scenarios

### Inline errors under every form field
A form needs the error for each field. Build a lookup from `details` once, then read from it when rendering.
```js
const result = signUp.validate(form);
const byField = Object.fromEntries(result.details.map((d) => [d.path, d.message]));

// Rendering:
byField.email;     // 'Email must be a valid email'  (or undefined if fine)
byField.username;  // ...
```
Because `path` is the field name, this works for nested forms too (`'user.email'`). Remember `abortEarly(false)`, otherwise only the first failing field appears.

### A consistent API error response
Return the same JSON from every endpoint so clients can rely on it.
```js
if (!result.valid) {
  return res.status(422).json({
    message: 'Validation failed',
    errors: result.details.map(({ path, code, message }) => ({ path, code, message })),
  });
}
```
Clients can show `message` next to `path`, and branch on `code` for special handling such as focusing the field.

### Translating messages on the client
Servers should send codes, clients should decide the wording. Map codes to your own translation keys:
```js
const t = (code, fallback) => i18n.t(`validation.${code}`, { defaultValue: fallback });
const text = result.details.map((d) => t(d.code, d.message));
```
This keeps messages in sync with your app's translation system, while Valcore's [built-in locales](i18n.html) remain a fallback.

### Handling a failed async check
`.external()` failures carry the `external` code, so you can treat a server-side rejection differently from a format error.
```js
const r = await username.validateAsync(name);
const taken = r.details.some((d) => d.code === 'external');
if (taken) showSuggestions(name);
```
Here a failed availability check triggers suggestions, whereas `min` or `required` would only show a hint.

### Auditing silent fixes
In data imports, failing rows are often replaced with defaults. Track them so they are not forgotten:
```js
const cleaned = [];
let replaced = 0;
for (const row of rows) {
  const r = rowSchema.validate(row);
  if (r.failedOver) replaced++;
  cleaned.push(r.value);
}
console.info(`${replaced} rows were replaced with defaults`);
```

### Asserting in scripts and tests
Use `V.assert` when invalid input should abort immediately:
```js
const config = V.assert(configSchema, loadConfig()); // throws with the first error message
```
In tests, prefer inspecting `result.details` so assertions do not depend on exact wording:
```js
expect(schema.validate({ email: 'x' }).details[0].code).toBe('email');
```

## Customising messages
You can change messages in four ways, from narrowest to broadest:
- Pass a message to a rule: `.required('Email is required')`
- Give a field a friendly name with `.label('Email')`, which flows into default messages
- Tag a schema with `.errorCode('EMAIL_INVALID')` for your own catalogue
- Switch language with [locales](i18n.html)
''')
P['prettify-errors'] = S_('Prettifying errors', 'Turn any result into a readable, multi-line string.', '''
`V.prettifyError(result)` returns a multi-line, human-readable string for any validation result. It is available as `V.prettifyError` and as a standalone import, so it works with chainable and mini results alike.
```js
const result = schema.validate(input);
if (!result.valid) console.error(V.prettifyError(result));
```
**When to use it.** It is designed for places where a person reads plain text rather than a UI: logs, CLI tools, startup checks and test output. For user interfaces, use `error`, `errors` or `details`, which give you structured data.

**Startup check example.** Fail fast with a readable report when configuration is wrong:
```js
const parsed = envSchema.validate(process.env);
if (!parsed.valid) {
  console.error(V.prettifyError(parsed));
  process.exit(1);
}
```
**Test failure example.** Include the report in an assertion message so a failing test explains itself:
```js
const r = schema.validate(sample);
if (!r.valid) throw new Error('Sample is invalid:\\n' + V.prettifyError(r));
```
''')
P['error-messages'] = S_('Message resolution', 'Where built-in messages come from and which one wins.', '''
Built-in messages of string, number, date and object schemas resolve through the **active locale** (default `en`). When several sources could provide a message, the most specific wins:
1. A message you pass to the rule, such as `.min(3, 'Too short')`
2. The active locale's default message, filled with the field's `label()`
Switch language with `V.setLocale('fr')` or `V.config({ locale: 'fr' })`. See [Internationalization](i18n.html) for everything about locales.
''')
P['i18n'] = S_('Internationalization', 'Localise every built-in message, import only the languages you need and add your own.', r'''
Valcore ships **14 built-in locales**: `en`, `es`, `fr`, `de`, `pt`, `it`, `nl`, `pl`, `tr`, `ar`, `hi`, `ja`, `ko`, `zh`. Built-in messages for strings, numbers, dates and objects resolve through the **active locale**, which defaults to `en`. You can switch locale, import single locales to keep bundles small and register your own translations.

## Switching language
`V.setLocale(name)` changes the active locale. Combine it with `label()` so the field name is in the same language as the message.
```js
import V from 'valcore';

V.setLocale('es');
V.string().required().label('Correo').validate('');
// { valid: false, error: 'Correo es obligatorio', ... }

V.setLocale('ja');
V.string().email().label('メール').validate('bad');
// { valid: false, error: 'メール は有効なメールアドレスである必要があります', ... }
```
After `setLocale('es')`, the required-message template is Spanish and `label('Correo')` fills the field name. The result object is identical in structure; only the message text changes. Error `code` values do not change, so code-based logic keeps working in every language.

## The locale API
| API | Description |
|---|---|
| `V.setLocale(name)` | Switch the active locale |
| `V.getLocale()` | Get the active locale name |
| `V.addLocale(name, msgs)` | Register a new locale (merged with `en` defaults) |
| `V.getLocales()` | List all registered locale names |
| `V.config({ locale })` | Alias for `setLocale` |

## Importing one locale
Importing a single locale avoids shipping all fourteen. Import it from `valcore/locales/<code>`, register it and activate it:
```js
import { ja } from 'valcore/locales/ja';

V.addLocale('ja', ja);
V.setLocale('ja');
```
This is the recommended approach for apps that only need a few languages, because each locale is a separate module that bundlers can include or drop.

## Tweaking a built-in locale
Spread a built-in locale into a new one and override only what you want to change:
```js
import { ja } from 'valcore/locales/ja';

V.addLocale('ja-custom', { ...ja, required: '必須です' });
V.setLocale('ja-custom');
```
Here `ja-custom` is Japanese for everything except the required message. Because `addLocale` merges with the `en` defaults, any message you omit falls back to English instead of being missing.

## Creating a custom locale
A locale is a plain object of message templates. `{field}` is replaced by the field's label.
```js
V.addLocale('xx', {
  required: 'MUST FILL',
  requiredNamed: 'MUST FILL {field}',
  mustBeEmail: 'BAD EMAIL',
});
V.setLocale('xx');
```
Use this for a language Valcore does not include, or for brand voice (a friendlier or more formal tone) in an existing language. Keys you leave out fall back to `en`.

## Scenarios

### A language switcher in the UI
Keep the chosen language in your app state and call `setLocale` when it changes. Re-validate afterwards so visible errors update:
```js
function changeLanguage(code) {
  V.setLocale(code);
  validateForm();   // re-run so displayed messages use the new language
}
```

### Choosing the initial locale
Detect the language once at startup and fall back to English:
```js
const supported = V.getLocales();
const lang = navigator.language.split('-')[0];
V.setLocale(supported.includes(lang) ? lang : 'en');
```

### Servers and per-request languages
`V.setLocale` switches the **active** locale for the whole process, so set it once at startup rather than changing it per request on a busy server. If different users need different languages, send error `code` values (and `path`) from the API and let each client translate them, as shown in [Errors](errors.html#translating-messages-on-the-client).

### Checking translations
Use `V.getLocales()` in a test to confirm every language your product promises is registered, and validate a known-bad value in each to make sure messages render:
```js
for (const code of ['en', 'es', 'fr']) {
  V.setLocale(code);
  expect(V.string().required().validate('').error).toBeTruthy();
}
```
''' + note('info', 'Remember to import and register a locale with <code>addLocale</code> before activating it with <code>setLocale</code> when you use per-locale imports.'))
