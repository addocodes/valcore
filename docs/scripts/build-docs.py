#!/usr/bin/env python3
"""Builds every docs page from README/CHANGELOG + hand-written pages.
Run from the docs root:  python3 scripts/build-docs.py   (needs: pip install markdown)"""
import re, json, html, pathlib, markdown
ROOT = pathlib.Path(__file__).resolve().parent.parent
S = ROOT / 'scripts'
rd = lambda n: (S / n).read_text(encoding='utf-8').replace('\r', '')
README, CHANGELOG = rd('README.md'), rd('CHANGELOG.md')
NAV = json.loads(re.search(r'=\s*(\[.*\]);', (S/'nav-legacy.js').read_text(), re.S).group(1))

# ---------- README section access (fence-aware) ----------
L = README.split('\n'); heads = []; fence = False
for i, l in enumerate(L):
    if l.startswith('```'): fence = not fence
    m = None if fence else re.match(r'(#{2,4}) (.+)', l)
    if m: heads.append((len(m[1]), m[2].strip(), i))
def sec(h2, h3=None, children=True):
    for k, (lv, t, i) in enumerate(heads):
        if lv == 2 and t.startswith(h2):
            if h3:
                for kk in range(k + 1, len(heads)):
                    if heads[kk][0] == 2: break
                    if heads[kk][0] == 3 and heads[kk][1].startswith(h3):
                        end = next((x[2] for x in heads[kk+1:] if x[0] <= 3), len(L))
                        return '\n'.join(L[heads[kk][2]+1:end]).strip(), 2
            end = next((x[2] for x in heads[k+1:] if x[0] <= 2), len(L))
            return '\n'.join(L[i+1:end]).strip(), 1
    raise KeyError(h2)
def body(h2, h3=None):
    t, drop = sec(h2, h3); return shift(t, drop)
def shift(md, n):
    out, f = [], False
    for l in md.split('\n'):
        if l.startswith('```'): f = not f
        m = None if f else re.match(r'(#{3,6}) ', l)
        out.append(('#' * max(2, len(m[1]) - n) + l[len(m[1]):]) if m else l)
    return '\n'.join(out)
note = lambda kind, t: f'<div class="callout callout-{kind}"><strong>{"Tip" if kind=="success" else "Note" if kind=="info" else "Heads up"}</strong> {t}</div>\n'

# ---------- hand-written pages ----------
HW = {}
HW['concepts'] = ('Core concepts', 'The mental model behind every Valcore schema.', '''
## Schemas are chains
Every validator starts from a factory `V.string()`, `V.number()`, `V.object({...})`) and is refined by chaining rules. Each call adds a rule or an option, so a schema reads like a sentence describing the data it accepts.
```js
const username = V.string().required().min(3).max(20).alphanum().label('Username');
```
## One result shape, everywhere
`.validate()` never throws on bad data. It always returns the same object, so UI code, API handlers and tests all consume one structure.
```ts
{
  valid: boolean;
  error: string | null;        // first error
  errors: string[];            // all errors (respects abortEarly)
  details: ValidationIssue[];  // { path?, code?, message } per failure
  value: any;                  // transformed / defaulted value
  failedOver?: boolean;        // true when .failover() substituted a value
}
```
## Sync first, async when needed
`validate()` is synchronous. Schemas with `.external(async fn)` or async `.custom()` rules must be run through `validateAsync()`. See [Async validation](async.html).
## Two integration layers
**Layer 1 adapters** `V.forVue`, `V.forReact`, `V.forSvelte`, `V.forSolid`, `V.forAngular`, `V.forAlpine`, `V.forVanilla`) wrap a schema for a framework's reactivity model. **Layer 2 named integrations** `valcore/integrations`) add library-specific helpers such as `quasar`, `vuetify`, `mui`, `shadcn`, `express`, `hono` and `nest`. See [Frontend overview](frameworks.html).
## Three builds, zero dependencies
| Build | Entry | Use it when |
|---|---|---|
| Chainable (ESM / CJS / UMD) | `valcore` | You want the full fluent API (~15 KB gzipped). |
| Mini | `valcore/mini` | Bundle size matters most (~2 KB gzipped). See [Mini build](mini.html). |
| AOT compiled | `schema.compile()` | A schema is validated in a hot path. See [AOT compile](compile.html). |
''' + note('info', 'Everything on this site is written for <strong>Valcore 1.1.0</strong>.'))
HW['custom-validators'] = ('Custom validators', 'Add your own rules when the built-ins are not enough.', '''
## `.custom(fn, msg?)`
A custom rule receives the value and may return `true` (pass), `false` (fail with `msg`), a **string** (fail with that string as the message), or a **Promise** of any of those.
```js
const email = V.string()
  .required()
  .email()
  .custom((v) => v !== 'banned@example.com' || 'That email is banned');
```
## `.external(fn)`
`.external()` is for async-only checks such as database or API lookups. It runs **after** every other rule passes, so cheap synchronous checks reject bad input before any network call is made.
```js
const free = V.string().email().external(async (v) => !(await isEmailTaken(v)));
await free.validateAsync('test@example.com');
```
## Rule helpers
`V.rule`, `V.rules`, `V.ruleAsync` and `V.rulesAsync` turn a schema into the rule-function format used by form libraries such as Quasar and Vuetify. See [Field presets](presets.html) for `toRulesMap`.
''' + note('warn', 'A schema that contains async rules must be run with <code>validateAsync()</code>. The Vue/React/Svelte sync accessors return a neutral result instead of throwing (fixed in 1.1.0).'))
HW['defaults-transforms'] = ('Defaults and failover', 'Fill in missing values, normalise input and recover from invalid data.', '''
## `.default(value | fn)`
Applied when the field is missing. A function is called each time, which is useful for dates or ids.
## `.transform(fn)`
Transforms the value **before** validation, e.g. trimming whitespace. The transformed value is returned as `result.value`.
## `.failover(value)`
Substitutes a value when validation fails and sets `failedOver: true` on the result.
```js
const schema = V.string()
  .default('anonymous@example.com')
  .failover('invalid@example.com')
  .transform((v) => (typeof v === 'string' ? v.trim() : v))
  .email();

schema.validate('  test@example.com  ').value; // 'test@example.com'
```
## `.allowNull()` and `.allowEmptyString()`
Treat `null` or `''` as valid even when the field is required.
''')
HW['errors'] = ('Errors and messages', 'Understand, customise and map validation failures.', '''
## The result object
Every call to `validate()` returns `valid`, `error`, `errors`, `details` and `value`. `error` is the first message; `errors` holds all of them (see `abortEarly`).
## Rich `details`
Since 1.1.0, `result.details` is **always** populated with `{ path?, code?, message }` per failure, so you can map errors to UI fields without parsing strings. For objects, `path` is the full path of the failing field, including deeply nested ones.
```js
const r = V.object({ email: V.string().required().email() }).validate({ email: 'nope' });
r.details; // [{ path: 'email', code: ..., message: ... }]
```
## Custom messages, labels and codes
Pass a message to most rules `.required('Email is required')`), set a friendly name with `.label('Email')`, and tag a schema with `.errorCode('EMAIL_INVALID')`.
## Collecting every error
`.abortEarly(false)` collects all errors instead of stopping at the first.
''')
HW['prettify-errors'] = ('Prettifying errors', 'Turn any result into a readable, multi-line string.', '''
`V.prettifyError(result)` returns a multi-line, human-readable string for any validation result. It is available as `V.prettifyError` and as a standalone import, which makes it handy for logs, CLIs and test output.
```js
const result = schema.validate(input);
if (!result.valid) console.error(V.prettifyError(result));
```
''')
HW['error-messages'] = ('Error messages', 'Where built-in messages come from.', '''
Built-in messages of `StringSchema`, `NumberSchema`, `DateSchema` and `ObjectSchema` resolve through the **active locale** (default `en`). Change the language with `V.setLocale('fr')` or `V.config({ locale: 'fr' })`, or override a single message by passing it to the rule. See [Internationalization](i18n.html).
''')
HW['i18n-builtin'] = ('Built-in locales', 'Fourteen locales ship with Valcore.', '''
`en`, `es`, `fr`, `de`, `pt`, `it`, `nl`, `pl`, `tr`, `ar`, `hi`, `ja`, `ko`, `zh`.
```js
import V from 'valcore';
import { ja } from 'valcore/locales/ja';   // individual import keeps bundles small

V.addLocale('ja', ja);
V.setLocale('ja');
```
''')
HW['i18n-custom'] = ('Custom locales', 'Register your own translations.', '''
The locale API is `V.setLocale`, `V.getLocale`, `V.addLocale`, `V.getLocales` and `V.config({ locale })`. Use `V.addLocale(code, messages)` to register a locale, then activate it with `V.setLocale(code)`. Start from a built-in locale such as `en` and translate each message.
''')
HW['typescript'] = ('TypeScript', 'Full declarations ship with the package.', '''
Valcore includes TypeScript declarations for its entire public API. Use `V.Infer<typeof schema>` to derive the exact type, `V.InferInput` for what goes in and `V.InferOutput` for what comes out. See [Type inference](type-inference.html).
''')
HW['testing'] = ('Testing', 'Run the Valcore test suites.', '''
```bash
npm run test:all        # everything
npm run test:locales
npm run test:standard
npm run test:compile
npm run test:mini
npm run test:json-schema
```
Because `validate()` returns plain objects, testing your own schemas is just `expect(schema.validate(x).valid).toBe(true)`.
''')
HW['faq'] = ('FAQ', 'Common questions.', '''
## Does Valcore have dependencies?
No. All three builds (ESM, CJS, UMD) are zero-dependency.
## Is it a Zod clone?
No. The goal is the best chainable validator. It is not meant to replicate every Zod feature.
## Can I validate asynchronously?
Yes, with `.external()` or async `.custom()` and `validateAsync()`.
''')
HW['troubleshooting'] = ('Troubleshooting', 'Fixes for known issues.', '''
## `ReferenceError: Cannot access '_adaptersObj' before initialization`
Fixed in 1.1.0 for the CJS build. Upgrade with `npm install valcore@latest`.
## Async rules throw in `V.forReact` / `V.forSvelte`
Fixed in 1.1.0. Sync accessors return a neutral result; use `validateAsync` / `setAsync`.
## Sync `validate()` throws when an async rule is present
Use `validateAsync()` (or `isValidAsync()`) for any schema containing `.external()` or async `.custom()` rules.
''')
HW['backend-patterns'] = ('Backend patterns', 'Shared patterns for server-side validation.', '''
Define each schema once, validate request bodies with `validate()` (or `validateAsync()` for async rules), and return `result.details` so clients can map errors to fields. Use `.compile()` for schemas on hot request paths. Framework-specific guides are in the sidebar.
''' + note('success', 'Schemas also produce JSON Schema via <code>.toJSONSchema()</code>, which Fastify and Hono can consume.'))
HW['preact'] = ('Preact', 'Use Valcore in Preact.', '''
Preact is API-compatible with React, so the [React integration](react.html) `V.forReact`) applies unchanged.
''')

# ---------- page table: href -> (title, subtitle, markdown) ----------
def S_(t, sub, md): return (t, sub, md)
P = dict(HW)
P['installation'] = S_('Installation', 'Install Valcore and choose an import style.', body('Installation'))
P['quick-start'] = S_('Quick start', 'Validate your first value in a minute.', body('Quick start'))
for h, t, x in [('strings','Strings','String validators'),('numbers','Numbers','Number validators'),('booleans','Booleans','Boolean validators'),('dates','Dates','Date validators'),('arrays','Arrays','Array validators'),('objects','Objects','Object validators'),('alternatives-and-any','Alternatives and any','Alternatives / Any')]:
    P[h] = S_(t, f'Reference for {t.lower()} schemas.', body('Core API', x))
P['strings'] = S_('Strings', 'Reference for string schemas.', body('Core API','String validators') + '\n## Multi-word strings\n' + body('Multi-word'))
P['references'] = S_('References', 'Cross-field validation with V.ref().', body('Cross-field references'))
P['conditional'] = S_('Conditional validation', 'Rules that depend on a sibling field.', body('Conditional validation'))
P['when-context'] = S_('Context-aware validation', 'Rules that depend on runtime context.', body('Context-aware'))
P['async'] = S_('Async validation', 'API-backed and Promise-based rules.', body('Async &'))
P['compile'] = S_('AOT compile', 'Generate a specialised validator function.', body('AOT compile'))
P['mini'] = S_('Mini build', 'Functional, tree-shakable API (~2 KB).', body('Mini build'))
P['json-schema'] = S_('JSON Schema output', 'Emit JSON Schema from any schema.', body('JSON Schema output'))
P['standard-schema'] = S_('Standard Schema', 'Interoperate with tRPC, TanStack Form and more.', body('Standard Schema'))
P['type-inference'] = S_('Type inference', 'Derive TypeScript types from schemas.', body('Type inference'))
P['presets'] = S_('Field presets', 'Ready-made schemas for common fields.', body('Presets', 'Field presets'))
P['form-presets'] = S_('Form presets', 'Ready-made schemas for whole forms.', body('Presets', 'Form presets') + '\n## Rule map helpers\n' + body('Presets', 'Rule map helpers'))
P['i18n'] = S_('Internationalization', 'Localise error messages.', body('Internationalization'))
P['api'] = S_('API reference', 'Every chainable and validator.', body('Core API reference'))
P['cheatsheet'] = S_('Cheatsheet', 'The whole API on one page.', body('Full validator cheat sheet'))
P['recipes'] = S_('Recipes', 'Real-world patterns.', body('Recipes') + '\n## Best practices\n' + body('Best practices'))
P['migration'] = S_('Migration', 'Coming from another validator.', body('Migration'))
P['frameworks'] = S_('Frontend overview', 'Adapters and named integrations.', body('Framework adapters') + '\n## Named integrations\n' + body('Named integrations', 'Frontend UI libraries'))
for h, t, x in [('vue','Vue 3','Vue 3 integration'),('react','React','React integration'),('svelte','Svelte','Svelte integration'),('solid','Solid','Solid integration'),('angular','Angular','Angular integration'),('alpine','Alpine.js','Alpine.js integration'),('vanilla','Vanilla JavaScript','Vanilla HTML integration'),('vue-quasar','Quasar','Quasar integration'),('vue-vuetify','Vuetify','Vuetify integration'),('react-mui','MUI (Material UI)','MUI integration')]:
    P[h] = S_(t, f'Use Valcore with {t}.', body(x))
P['alpine'] = S_('Alpine.js','Use Valcore with Alpine.js.', body('Alpine.js integration'))
for h, x in [('express','Express'),('fastify','Fastify'),('hono','Hono'),('koa','Koa'),('nestjs','NestJS'),('nextjs','Next.js App Router'),('remix','Remix'),('nuxt','Nuxt'),('deno','Deno / Bun'),('bun','Deno / Bun')]:
    t = {'nestjs':'NestJS','nextjs':'Next.js','deno':'Deno','bun':'Bun'}.get(h, x)
    P[h] = S_(t, f'Validate requests with Valcore in {t}.', body('Backend usage', x))
P['changelog'] = S_('Changelog', 'Release history.', re.sub(r'^# .*\n', '', CHANGELOG).replace('\n## ', '\n## '))
UI_GENERIC = {}
for sec_ in NAV:
    for it in sec_['items']:
        for c in it.get('children', []):
            if c['href'][:-5] not in P:
                par = it
                P[c['href'][:-5]] = S_(c['label'], f'Use Valcore with {c["label"]}.',
                    f'{c["label"]} works through the same adapter as [{par["label"]}]({par["href"]}). Follow that guide to wire a Valcore schema into your form state, then bind the resulting `error` / `details` values to {c["label"]}\'s input components.\n\n'
                    + note('info', f'A library-specific helper may be available from <code>valcore/integrations</code>; see the <a href="frameworks.html">Frontend overview</a> for the list of named integrations.'))


UC = lambda title, why, code, tail='': f'<div class="use-case" markdown="1">\n\n### {title}\n\n{why}\n\n```js\n{code}\n```\n\n{tail}\n\n</div>\n'
USE = {}
USE['quick-start'] = UC('Validating a sign-up payload end to end',
 'The most common first task: accept untrusted input, get a clear pass/fail, and produce field-level errors a UI can render. Define the schema once at module scope, reuse it for every request, and collect every error (not just the first) so the user can fix everything in one pass.',
 """import V from 'valcore';

const signUp = V.object({
  email:    V.string().required().email().label('Email'),
  username: V.string().required().min(3).max(20).alphanum().label('Username'),
  password: V.string().required().min(8).label('Password'),
}).abortEarly(false);

const result = signUp.validate({ email: 'nope', username: 'a!', password: '123' });

if (!result.valid) {
  // details => [{ path: 'email', message: '...' }, ...]
  const fieldErrors = Object.fromEntries(result.details.map((d) => [d.path, d.message]));
  console.log(fieldErrors);
}""",
 'Why this works: `details[].path` identifies the field, so you never parse message strings. `label()` makes messages read "Email" instead of an internal key.') + UC('Failing fast in scripts and CLIs',
 'When any failure should stop the process (config loading, CLI flags), use the boolean shortcut for branching and `V.prettifyError` for a readable report.',
 """const port = V.number().required().integer().min(1).max(65535).label('PORT');
const r = port.validate(Number(process.env.PORT));
if (!r.valid) {
  console.error(V.prettifyError(r));
  process.exit(1);
}""")
USE['strings'] = UC('Normalising and validating user-entered identifiers',
 'Users paste values with stray whitespace and mixed case. `transform()` runs before the rules, so you validate the cleaned value and get it back as `result.value`, ready to store.',
 """const handle = V.string()
  .transform((v) => (typeof v === 'string' ? v.trim().toLowerCase() : v))
  .required()
  .min(3).max(24)
  .pattern(/^[a-z0-9_]+$/)
  .label('Handle');

handle.validate('  Ada_Lovelace ').value; // 'ada_lovelace'""") + UC('Accepting several formats for one field',
 'An ID field may be a UUID or a legacy alphanumeric code. Combine schemas with alternatives instead of writing a custom regex union (see the Alternatives page).',
 """const id = V.alternatives().try(V.string().uuid(), V.string().alphanum().length(8));
id.validate('3f2b8c1e-9d0a-4a51-8d3e-6f1a2b3c4d5e').valid; // true""")
USE['numbers'] = UC('Validating money-like and bounded quantities',
 'Quantities need a range, a type (integer or decimal) and often a step. Combine `integer()`, `minmax` and `multiple` so impossible values are rejected before they reach your database.',
 """const quantity = V.number().required().integer().min(1).max(100).label('Quantity');
const price    = V.number().required().positive().precision(2).label('Price');
const pack     = V.number().multiple(5).min(5).label('Pack size');""") + UC('Range inputs that depend on each other',
 'A maximum price must not be below the minimum. Use the reference helpers rather than comparing values by hand in a submit handler.',
 """const range = V.object({
  minPrice: V.number().required().min(0),
  maxPrice: V.number().required().greaterRef('minPrice'),
});""")
USE['objects'] = UC('A reusable address schema nested in an order',
 'Compose small schemas into bigger ones. Failing fields report their full path (for example `shipping.postcode`), which maps directly to nested form state.',
 """const address = V.object({
  line1:    V.string().required(),
  city:     V.string().required(),
  postcode: V.string().required().min(3).max(10),
});

const order = V.object({
  email:    V.string().required().email(),
  shipping: address,
  billing:  address,
}).abortEarly(false);

order.validate(payload).details; // [{ path: 'shipping.postcode', message: ... }]""")
USE['references'] = UC('Password confirmation and date ranges',
 'Two of the most common cross-field rules. The confirmation uses the parent object through `ctx.parent`; the date range uses `V.ref` so the comparison is resolved at validation time, not at build time.',
 """const booking = V.object({
  password:  V.string().required().min(8),
  confirm:   V.string().required()
    .custom((v, ctx) => v === ctx.parent.password || 'Passwords do not match'),
  checkIn:   V.date().required(),
  checkOut:  V.date().required().greater(V.ref('checkIn')),
});""",
 'Use `V.ref(\'flag\', { context: true })` to read from `ctx.context` (for example the current user) instead of the sibling fields.')
USE['conditional'] = UC('Role-specific requirements on one form',
 'An admin must supply a work email while normal users may use anything valid. `when` inspects a sibling field and swaps rules for you.',
 """const schema = V.object({
  role:  V.string().required().valid('admin', 'user'),
  email: V.string().required().email().when('role', {
    is: 'admin',
    then: (s) => s.min(10),
    otherwise: (s) => s,
  }),
});""")
USE['when-context'] = UC('Feature flags and permissions without changing the schema',
 'Context is data that is not part of the payload: the signed-in user, a feature flag, the tenant. Pass it as the second argument to `validate()` and branch with `whenContext`.',
 """const note = V.string().whenContext(
  (ctx) => ctx?.isAdmin === true,
  { then: (s) => s.required().min(10), otherwise: (s) => s.optional() }
);

note.validate('', { context: { isAdmin: true } }).valid;  // false
note.validate('', { context: { isAdmin: false } }).valid; // true""")
USE['async'] = UC('Checking username availability without hammering the API',
 'Put cheap synchronous rules first. `.external()` only runs once everything else passes, so malformed input never triggers a network request.',
 """const username = V.string().required().min(3).alphanum()
  .external(async (v) => !(await api.usernameTaken(v)));

const r = await username.validateAsync('ada');
if (!r.valid) showError(r.error);""",
 'Remember: calling sync `validate()` on a schema with async rules throws, so always pair these schemas with `validateAsync()`. Debounce calls from keystroke handlers.')
USE['compile'] = UC('A hot API endpoint',
 'Compile once at startup, validate on every request. The compiled schema is a drop-in replacement with the same result shape.',
 """const createUser = V.object({
  email: V.string().required().email(),
  age:   V.number().required().integer().min(0),
}).compile();

app.post('/users', (req, res) => {
  const r = createUser.validate(req.body);
  if (!r.valid) return res.status(422).json({ errors: r.details });
  res.status(201).end();
});""")
USE['json-schema'] = UC('Publishing the same schema as API documentation',
 'One definition can validate requests and describe them to OpenAPI tooling, Fastify, Hono or LLM tool definitions, so docs never drift from behaviour.',
 """const body = V.object({
  email: V.string().required().email(),
  age:   V.number().integer().min(0),
});

console.log(JSON.stringify(body.toJSONSchema(), null, 2));""")
USE['express'] = UC('Reusable validation middleware',
 'Wrap any schema in a tiny middleware so routes stay declarative and error responses stay consistent.',
 """const validateBody = (schema) => (req, res, next) => {
  const r = schema.validate(req.body);
  if (!r.valid) return res.status(422).json({ errors: r.details });
  req.body = r.value; // transformed + defaulted
  next();
};

app.post('/users', validateBody(createUser), handler);""")
for h, md in USE.items():
    t, sub, m = P[h]; P[h] = (t, sub, m + '\n## Use cases\n\n' + md)


exec(open(S/'adapters.py', encoding='utf-8').read())
exec(open(S/'content.py', encoding='utf-8').read())
exec(open(S/'errors_content.py', encoding='utf-8').read())
# ---------- consolidate into fewer pages ----------
from markdown.extensions.toc import slugify as _slug
P['api'] = S_('API reference', 'Every chainable, plus the full cheatsheet.', body('Core API', 'Common chainables') + '\n' + P['cheatsheet'][2].replace('\n## ', '\n## ', 1))
P['deno'] = S_('Deno and Bun', 'Validate requests in Deno and Bun.', body('Backend usage', 'Deno / Bun'))
def demote(md):
    out, f = [], False
    for l in md.split('\n'):
        if l.startswith('```'): f = not f
        out.append('#' + l if (not f and re.match(r'#{2,5} ', l)) else l)
    return '\n'.join(out)
G = [  # file, title, subtitle, keys, first-key-is-intro
 ('installation','Installation','Add Valcore to a project and choose how to import it.',['installation'],True),
 ('quick-start','Quick start','Validate your first value, read the result and validate a whole form.',['quick-start'],True),
 ('schema-types','Schema types','Strings, numbers, booleans, dates, arrays, objects and alternatives, with real-world use cases.',['strings','numbers','booleans','dates','arrays','objects','alternatives-and-any'],False),
 ('advanced-validation','Advanced validation','References, conditional rules, context, custom validators, async checks, defaults and failover.',['references','conditional','when-context','custom-validators','async','defaults-transforms'],False),
 ('errors','Errors','The result object, error codes, outputs and real-world error handling.',['errors','prettify-errors','error-messages'],True),
 ('i18n','Internationalization','Localise built-in messages, import single locales and add your own.',['i18n'],True),
 ('performance','Performance','AOT compile and the functional mini build.',['compile','mini'],False),
 ('interop','Interop & types','JSON Schema, Standard Schema and TypeScript inference.',['json-schema','standard-schema','type-inference','typescript'],False),
 ('presets','Presets','Field presets and form presets.',['presets','form-presets'],False),
 ('vue','Vue 3','Vue 3 and its UI libraries: Quasar, Vuetify, PrimeVue, Element Plus, Nuxt UI, Ant Design Vue and Reka UI.',['vue','vue-quasar','vue-vuetify','vue-primevue','vue-elementplus','vue-nuxtui','vue-antdesign','vue-reka'],True),
 ('react','React','React and its UI libraries: MUI, shadcn/ui, Mantine, Chakra UI, Ant Design, Headless UI, Radix UI and React-Bootstrap.',['react','react-mui','react-shadcn','react-mantine','react-chakra','react-antd','react-headlessui','react-radix','react-bootstrap'],True),
 ('angular','Angular','Angular with Material, PrimeNG, NG-ZORRO and CDK.',['angular','angular-material','angular-primeng','angular-ngzorro','angular-cdk'],True),
 ('svelte','Svelte','Svelte with shadcn-svelte, Skeleton UI, Flowbite Svelte and Bits UI.',['svelte','svelte-shadcn','svelte-skeleton','svelte-flowbite','svelte-bitsui'],True),
 ('solid','Solid','Solid with Park UI, Kobalte, corvu and SUID.',['solid','solid-parkui','solid-kobalte','solid-corvu','solid-suid'],True),
 ('preact','Preact','Use Valcore in Preact projects.',['preact'],True),
 ('alpine','Alpine.js','Use Valcore with Alpine.js.',['alpine'],True),
 ('vanilla','Vanilla JavaScript','Use Valcore with no framework.',['vanilla'],True),
 ('backend','Backend frameworks','Express, Fastify, Hono, Koa, NestJS, Next.js, Remix, Nuxt, Deno and Bun.',['backend-patterns','express','fastify','hono','koa','nestjs','nextjs','remix','nuxt','deno'],True),
 ('api','API reference & cheatsheet','Every chainable and the complete validator cheatsheet.',['api'],True),
 ('recipes','Recipes & best practices','Real-world patterns and habits worth adopting.',['recipes'],True),
 ('help','Help & troubleshooting','Testing, migration, FAQ and known issues.',['testing','migration','faq','troubleshooting'],False),
]
REMAP = {'bun': 'backend.html#deno-and-bun'}
NEWP = {}
for f, t, sub, keys, intro in G:
    parts = []
    for i, k in enumerate(keys):
        kt, ks, km = P[k]
        if i == 0 and intro: parts.append(km)
        else: parts.append(f'## {kt}\n\n' + demote(km))
        REMAP[k] = f + ('.html' if (i == 0 and intro) else '.html#' + _slug(kt, '-'))
    NEWP[f] = (t, sub, '\n\n'.join(parts))
P.update(NEWP)
NEWNAV = [
 {'title':'Getting Started','items':[{'href':'index.html','label':'Overview'},{'href':'installation.html','label':'Installation'},{'href':'quick-start.html','label':'Quick start'},{'href':'concepts.html','label':'Core concepts'}]},
 {'title':'Validation','items':[{'href':'schema-types.html','label':'Schema types'},{'href':'advanced-validation.html','label':'Advanced validation'},{'href':'errors.html','label':'Errors'},{'href':'i18n.html','label':'Internationalization'},{'href':'presets.html','label':'Presets'}]},
 {'title':'Performance & Interop','items':[{'href':'performance.html','label':'Performance'},{'href':'interop.html','label':'Interop & types'}]},
 {'title':'Frontend','items':[{'href':'frameworks.html','label':'Overview'},{'href':'vue.html','label':'Vue 3'},{'href':'react.html','label':'React'},{'href':'angular.html','label':'Angular'},{'href':'svelte.html','label':'Svelte'},{'href':'solid.html','label':'Solid'},{'href':'preact.html','label':'Preact'},{'href':'alpine.html','label':'Alpine.js'},{'href':'vanilla.html','label':'Vanilla JavaScript'}]},
 {'title':'Backend','items':[{'href':'backend.html','label':'Backend frameworks'}]},
 {'title':'Reference','items':[{'href':'api.html','label':'API & cheatsheet'}]},
 {'title':'Help','items':[{'href':'recipes.html','label':'Recipes'},{'href':'help.html','label':'Help & troubleshooting'},{'href':'changelog.html','label':'Changelog'}]},
]
NAV = NEWNAV
(ROOT/'assets/nav.js').write_text('window.VALCORE_NAV = ' + json.dumps(NEWNAV, indent=2) + ';\n', encoding='utf-8')
for old in ROOT.glob('*.html'): old.unlink()
def remap(htm):
    return re.sub(r'href="([a-z0-9-]+)\.html(#[^"]*)?"', lambda m: f'href="{REMAP[m[1]]}"' if m[1] in REMAP and not m[2] else m[0], htm)

# ---------- render ----------
def fix_md(md):
    out, f, prev = [], False, ''
    for l in md.split('\n'):
        if l.startswith('```'): f = not f
        if not f and l.strip():
            tbl = l.startswith('|') and not prev.startswith('|')
            lst = re.match(r'(?:[-*] |\d+\. )', l) and prev.strip() and not re.match(r'\s*(?:[-*] |\d+\. )|\s{2,}|\|', prev)
            if (tbl or lst) and prev.strip() and not prev.startswith('<'): out.append('')
        out.append(l); prev = l
    return '\n'.join(out)
def link_fix(md): return re.sub(r'\[([^\]]+)\]\(#[^)]*\)', r'\1', md)
def flat():
    out = []
    for s in NAV:
        for it in s['items']:
            out.append((s['title'], it))
            for c in it.get('children', []): out.append((s['title'], c))
    return out
HEAD = '''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} · Valcore</title>
<meta name="description" content="{desc}">
<link rel="icon" href="favicon.ico">
<link rel="icon" type="image/png" sizes="32x32" href="assets/favicon-32x32.png">
<link rel="icon" type="image/png" sizes="16x16" href="assets/favicon-16x16.png">
<link rel="apple-touch-icon" href="assets/apple-touch-icon.png">
<script>(function(){try{var t=localStorage.getItem("valcore-theme-v2")||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");document.documentElement.setAttribute("data-theme",t)}catch(e){}})()</script>
<link rel="stylesheet" href="assets/style.css">
<link rel="stylesheet" href="assets/highlight-theme.css">
<link rel="stylesheet" href="assets/theme.css">
</head>
<body>
<header class="header">
  <button class="menu-toggle" aria-label="Menu">&#9776;</button>
  <a href="index.html" class="header-brand"><img class="logo-img" src="assets/favicon-32x32.png" alt="" width="28" height="28"> Valcore</a>
  <button class="search-trigger" aria-label="Search docs"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><span>Search docs</span><kbd>Ctrl K</kbd></button>
  <nav class="header-nav">
    <a href="installation.html">Guide</a>
    <a href="api.html">API</a>
    <a href="performance.html">Performance</a>
    <a href="interop.html">Interop</a>
    <a href="presets.html">Presets</a>
    <a href="frameworks.html">Frontend</a>
    <a href="backend.html">Backend</a>
    <a href="changelog.html" class="version-badge">v1.1.0</a>
    <a class="gh-link" href="https://github.com/addocodes/valcore" target="_blank" rel="noopener" aria-label="GitHub"><svg width="20" height="20" viewBox="0 0 16 16" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg></a>
    <button class="theme-switch" role="switch" aria-checked="false" aria-label="Dark mode" title="Toggle dark mode"><span class="ts-knob"><svg class="ts-sun" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg><svg class="ts-moon" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg></span></button>
  </nav>
</header>
<main class="main"><div class="main-inner">
'''
TAIL = '''
</div></main>
<footer class="footer"></footer>
<script src="assets/version.js"></script>
<script src="assets/nav.js"></script>
<script src="assets/search-index.js"></script>
<script src="assets/highlight.js"></script>
<script src="assets/script.js"></script>
<script src="assets/theme-switch.js"></script>
</body>
</html>
'''
md_ = markdown.Markdown(extensions=['fenced_code', 'tables', 'sane_lists', 'toc', 'md_in_html'], extension_configs={'toc': {'permalink': False}})
def page(h, title, sub, md):
    md_.reset()
    htm = md_.convert(link_fix(fix_md(md)))
    return remap(HEAD.replace('{title}', html.escape(title)).replace('{desc}', html.escape(sub)) + f'<h1>{html.escape(title)}</h1>\n<p class="subtitle">{html.escape(sub)}</p>\n' + htm + TAIL)

index_md = '''
## Why Valcore
''' + '\n'.join(l for l in sec('Features')[0].split('\n') if l.startswith('- **')) + '''

<div class="cards">
<a class="card" href="installation.html"><strong>Installation</strong><p>Install and pick an import style.</p></a>
<a class="card" href="quick-start.html"><strong>Quick start</strong><p>Validate your first value.</p></a>
<a class="card" href="concepts.html"><strong>Core concepts</strong><p>Schemas, results and builds.</p></a>
<a class="card" href="api.html"><strong>API reference</strong><p>Every chainable method.</p></a>
<a class="card" href="frameworks.html"><strong>Frameworks</strong><p>Vue, React, Angular, Svelte, Solid and more.</p></a>
<a class="card" href="changelog.html"><strong>Changelog</strong><p>What is new in 1.1.0.</p></a>
</div>

## Install
```bash
npm install valcore
```
```js
import V from 'valcore';
const result = V.string().required().email().validate('test@example.com');
```
'''
(ROOT/'index.html').write_text(page('index', 'Valcore', 'Chainable validation for every JavaScript framework and runtime.', index_md), encoding='utf-8')
index = []
for _, it in flat():
    h = it['href'][:-5]
    if h == 'index': continue
    t, sub, md = P[h]
    (ROOT / it['href']).write_text(page(h, t, sub, md), encoding='utf-8')
for f in sorted(ROOT.glob('*.html')):
    txt = f.read_text(encoding='utf-8'); ttl = re.search(r'<h1>(.*?)</h1>', txt)[1]
    for m in re.finditer(r'<h([23]) id="([^"]+)">(.*?)</h\1>(.*?)(?=<h[23] |</div></main>)', txt, re.S):
        ex = html.unescape(re.sub(r'<[^>]+>', ' ', m[4])); ex = re.sub(r'\s+', ' ', ex).strip()[:140]
        index.append({'u': f'{f.name}#{m[2]}', 'p': ttl, 'h': html.unescape(re.sub(r'<[^>]+>', '', m[3])), 'e': ex})
(ROOT/'assets/search-index.js').write_text('/** Auto-generated by scripts/build-docs.py. Do not edit by hand. */\nwindow.VALCORE_SEARCH = ' + json.dumps(index, ensure_ascii=False) + ';\n', encoding='utf-8')
print(len(list(ROOT.glob('*.html'))), 'pages,', len(index), 'search entries')
