# Hand-written, explanation-first content. exec()'d by build-docs.py (uses P, S_, note, body).
P['installation'] = S_('Installation', 'Add Valcore to a project and choose how to import it.', '''
Valcore is a single npm package with **zero runtime dependencies**. It ships three builds (ESM, CommonJS and UMD) plus TypeScript declarations, so the same install works in Node, bundlers, edge runtimes and plain browser pages.

## Install the package
```bash
npm install valcore
```
This adds the core library. Everything in the guide, from the chainable `V` API to presets and the mini build, comes from this one package. `pnpm add valcore` and `yarn add valcore` work the same way.

## Optional framework packages
Valcore never imports a UI framework itself. The framework adapters receive your framework's primitives (a Vue `ref`, a React state value, a Solid signal), so you only need to install the framework you already use. They are **optional peer dependencies**:
```bash
npm install valcore vue           # Vue 3 / Quasar / Vuetify / PrimeVue / Element Plus / Nuxt UI
npm install valcore react         # React 17+ / Next.js / MUI / shadcn / Mantine / Chakra / Ant Design
npm install valcore svelte        # Svelte 3+ / SvelteKit / shadcn-svelte / Skeleton / Flowbite / Bits UI
npm install valcore solid-js      # Solid / Park UI / Kobalte / corvu / SUID
npm install valcore @angular/core # Angular 14+ / Material / PrimeNG / NG-ZORRO / CDK
npm install valcore alpinejs      # Alpine.js 3+
```
''' + note('info', 'You do not need to install a framework just to read or validate data. Backend usage and the mini build work with no framework installed.') + '''

## Import styles
Pick the import that matches your module system and how much of the library you want to ship.

### ES modules
```js
import V from 'valcore';                     // default export: the chainable V object
import { V, presets } from 'valcore';        // named exports
import { presets } from 'valcore/presets';   // presets on their own
```
Use this in modern bundlers (Vite, webpack, esbuild) and in Node with `"type": "module"`. The default export is the quickest way to start; named exports are handy when you also want presets.

### CommonJS
```js
const V = require('valcore');
const { V, presets } = require('valcore');
```
Use this in older Node projects or scripts that have not moved to ES modules. It loads the dedicated CJS build, so no transpilation is needed.

### Mini build
```js
import { string, required, email, min, max, pipe, toValidator } from 'valcore/mini';
```
The mini entry point exposes small, pure functions instead of a class-based chain. Because each function is imported by name, bundlers drop everything you do not use, which keeps a typical schema around 2 KB gzipped. See [Performance](performance.html#mini-build).

### Named integrations and locales
```js
import { quasar, vuetify, mui, shadcn, express, hono, nest } from 'valcore/integrations';
import { ja } from 'valcore/locales/ja';
```
`valcore/integrations` exposes the per-library helpers as imports. `valcore/locales/<code>` loads a single language so you do not bundle all fourteen. See [Errors & i18n](i18n.html).

## Using Valcore in the browser
For pages without a build step, use the UMD bundle, which creates a global `V`:
```html
<script src="https://unpkg.com/valcore/build/validator.umd.js"></script>
<script>
  const schema = V.string().required().email();
  console.log(schema.validate('test@example.com').valid); // true
</script>
```
Or import the ES module straight from a CDN:
```html
<script type="module">
  import V from 'https://unpkg.com/valcore/src/index.js';
</script>
```
The UMD build suits quick prototypes and CMS pages; the ES module version suits modern pages that already use `type="module"`.

## Verify the install
Create a file `check.mjs` and run `node check.mjs`:
```js
import V from 'valcore';
console.log(V.string().required().email().validate('hello@example.com'));
```
You should see an object with `valid: true`. If you do, continue to the [Quick start](quick-start.html).
''')
P['quick-start'] = S_('Quick start', 'Validate your first value, read the result and validate a whole form.', '''
This page walks through the three things you will do most: validate one value, understand the result object and validate an object with several fields.

## 1. Validate a single value
Every schema starts from a factory such as `V.string()` and gains rules as you chain methods. Rules run in the order you write them.
```js
import V from 'valcore';

const emailSchema = V.string()
  .required('Email is required')
  .email('Please enter a valid email')
  .label('Email');

const result = emailSchema.validate('test@example.com');
// { valid: true, error: null, errors: [], details: [], value: 'test@example.com' }
```
Here `required()` rejects empty input, `email()` checks the format and `label()` gives the field a human name for default messages. Passing a string to a rule overrides that rule's message. The schema is a plain object you can store in a variable and reuse for every value you validate.

## 2. Read the result
`validate()` does not throw when the value is invalid. It always returns an object with the same shape, so you decide what to do by looking at one or two of its properties. The table lists them all, and the scenarios below show when each one is the right tool.

| Property | Meaning |
|---|---|
| `valid` | `true` when every rule passed |
| `error` | The first error message, or `null` |
| `errors` | Every error message (all of them when `abortEarly(false)`) |
| `details` | `{ path?, code?, message }` for each failure, for mapping errors to fields |
| `value` | The value after `transform()` and `default()` have run |
| `failedOver` | Present and `true` when `failover()` replaced an invalid value |

### Scenario A: a quick pass/fail decision
You only need to know whether to continue. Check `valid`:
```js
const result = V.string().required().email().validate(input);
if (!result.valid) return;   // stop here, the value is not usable
```

### Scenario B: one message under an input
A text field shows one short hint. Use `error`, which is the first message or `null`:
```js
const { error } = V.string().required().email().label('Email').validate('');
// error === 'Email is required'
showUnderInput(error);       // show nothing when error is null
```

### Scenario C: a list of everything that is wrong
A banner or toast lists every problem. Turn off early abort and read `errors`:
```js
const r = V.object({
  email: V.string().required().email(),
  name:  V.string().required(),
}).abortEarly(false).validate({});
// r.errors -> two messages, one per field
r.errors.forEach(addToast);
```

### Scenario D: red borders on exactly the right fields
You need to know *which* field failed. Use `details[].path`:
```js
const bad = new Set(r.details.map((d) => d.path));
bad.has('email');  // true  -> mark the email input red
```

### Scenario E: save the cleaned data
Valid data may have been trimmed or filled with defaults. Save `value`, not the raw input:
```js
const clean = V.string().trim().lowercase().validate('  ADA@Example.COM ');
save(clean.value);           // 'ada@example.com'
```

### Scenario F: a fallback was used
With `failover()` the result is valid but the value was replaced. `failedOver` tells you it happened:
```js
const r = V.number().min(100).failover(0).validate(50);
// r.valid === true, r.value === 0, r.failedOver === true
if (r.failedOver) console.warn('input replaced with fallback');
```
The full reference, including every error code and complete output examples, is on the [Errors](errors.html) page.

## 3. Validate an object
Real data has many fields. `V.object()` takes a shape of schemas and validates them together, reporting each failing field's path.
```js
const signUp = V.object({
  email:    V.string().required().email().label('Email'),
  username: V.string().required().min(3).max(20).label('Username'),
  age:      V.number().integer().min(18).label('Age'),
}).abortEarly(false);

const result = signUp.validate({ email: 'nope', username: 'a', age: 12 });
console.log(result.details); // one entry per failing field, each with a path
```
`abortEarly(false)` tells Valcore to keep going after the first failure, so the user sees every problem at once instead of fixing them one at a time. Each entry in `details` carries the field `path`, which maps straight onto your form state.

## 4. Handle async checks
Some rules need a network call. Add them with `.external()` and validate with `validateAsync()`:
```js
const username = V.string().required().min(3)
  .external(async (v) => !(await api.usernameTaken(v)));

const r = await username.validateAsync('ada');
```
`.external()` runs after all other rules pass, so malformed input never reaches your API. Calling sync `validate()` on a schema with async rules throws, so always pair them with `validateAsync()`.

## Where next
Browse every type in [Schema types](schema-types.html), connect a framework from the sidebar, or read [Core concepts](concepts.html) for the mental model behind these examples.
''')
P['recipes'] = S_('Recipes & best practices', 'Habits that keep schemas fast and readable, and patterns you can copy.', '''
This page has two halves. **Best practices** explains habits that make a codebase using Valcore easier to maintain. **Recipes** shows complete patterns for situations that come up in most applications.

## Best practices

### Reuse schemas
Schemas are plain values, so define each one once and import it wherever you need it. A shared module becomes the single source of truth for what a valid email or password is.
```js
import V from 'valcore';

export const emailSchema = V.string().required().email().label('Email');
export const passwordSchema = V.string().required().password(8).label('Password');
```
Reusing schemas keeps rules consistent between the sign-up form, the API and the settings page, and avoids rebuilding the same chain on every render or request. Define them at module scope rather than inside components or handlers.

### Presets first, extend second
Valcore ships presets for common fields and whole forms. Start from one and override only what your product does differently.
```js
const signup = presets.registerForm({
  password: V.string().required().min(6),
});
```
In this example the registration preset supplies the usual fields, and the object you pass replaces just the `password` rule with a shorter minimum. You inherit tested defaults and only maintain the differences. See [Presets](presets.html).

### Use labels for human-readable errors
By default a message refers to a field by its key, such as `email`. A label turns that into text your users recognise.
```js
V.string().required().label('Email'); // → "Email is required"
```
Add a label to every field that appears in a UI. It costs one call and makes default messages read naturally, and it works across all locales.

### Collect all errors
Stopping at the first error forces users to fix and resubmit repeatedly. Turn off early abort for forms so every problem is shown at once.
```js
V.object({ /* ... */ }).abortEarly(false).validate(input);
```
With `abortEarly(false)`, `errors` and `details` contain every failure. Keep the default (stop at the first failure) for cheap guard checks, such as rejecting bad input in a hot code path.

### Prefer `validateAsync` when you have async rules
A schema that contains `.external()` or an async `.custom()` must be run asynchronously. Using the async method everywhere that such a schema might appear avoids a thrown error at runtime.
```js
const result = await schema.validateAsync(value);
```
`validateAsync()` also works for schemas without async rules, so it is a safe default for server code. Keep sync `validate()` for synchronous UI hooks, where the framework adapters skip async rules for you.

### Compile hot schemas
If a schema runs thousands of times, such as per request on an API, compile it once at startup.
```js
const compiled = V.object({ /* ... */ }).compile();
// reuse `compiled` for every request
```
`compile()` generates a specialised validator function and is memoised, so calling it again is cheap. Typical speedups are 2 to 5 times. See [Performance](performance.html#aot-compile).

## Recipes

### Registration form
The fastest way to validate sign-up data is the form preset.
```js
const registerSchema = presets.registerForm();
```
This returns a ready-made object schema for a registration form. Use it directly, or pass overrides as in the best-practices example above when your product needs different rules. Call `registerSchema.validate(formData)` on submit and map `result.details` onto your fields.

### Environment variables
Failing at startup is better than failing in production. Validate `process.env` once, before the app begins.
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
`valid()` restricts `NODE_ENV` to known values, `port()` checks the number range, `uri({ scheme })` makes sure the database URL uses a Postgres scheme, and a minimum length on `JWT_SECRET` prevents weak secrets. `strict()` rejects unknown keys. Printing `errors` and exiting makes misconfiguration impossible to miss during deployment.

### Pagination
Query-string parameters arrive as optional values. Defaults plus bounds give every endpoint safe pagination.
```js
const paginationSchema = V.object({
  page:  V.number().integer().min(1).default(1),
  limit: V.number().integer().min(1).max(100).default(20),
  sort:  V.string().valid('asc', 'desc').default('asc'),
});
```
`default()` fills in missing values, so `result.value` always contains `page`, `limit` and `sort`. The `max(100)` cap protects your database from clients asking for huge pages, and `valid('asc', 'desc')` stops unexpected sort values. Use `result.value`, not the raw input, in your query.
''')
INTRO = {
 'vue': 'Vue 3 uses reactive `ref`s, so `V.forVue(schema, ref, opts)` takes a ref and returns computed values (`value`, `error`, `errors`, `valid`) that update as the ref changes, plus a `rules` array for libraries such as Quasar and Vuetify. Because Valcore does not import Vue, you pass Vue\'s `computed` through `opts.vue`.',
 'react': 'React keeps state in hooks, so `V.forReact(schema, value, opts)` receives the current state value and your setter. It returns `onChange` and `onBlur` handlers, plus `inputProps` and `errorProps` that carry ARIA attributes. Validation runs as the user types or leaves the field, and `field.error` holds the current message.',
 'angular': 'Angular validates through reactive forms. `V.forAngular(schema)` returns a `ValidatorFn` (`validatorFn()`), an `AsyncValidatorFn` and a `groupValidatorFn()` for whole `FormGroup`s, so Valcore rules plug into the same `Validators` mechanism your templates already use.',
 'svelte': 'Svelte is store-based. `V.forSvelte(schema, opts)` returns a writable store with `subscribe`, `set`, `update` and `setAsync`. Reading `$email` in a template gives you the live `valid` and `error` state, and `email.set(value)` runs validation.',
 'solid': 'Solid is signal-based. `V.forSolid(schema, signal, opts)` wraps a `createSignal` pair and returns reactive accessors for the value and error, plus `inputProps()` and `errorProps()` helpers that spread ARIA attributes onto your elements.',
 'alpine': 'Alpine.js keeps state in `x-data`. `V.forAlpine(schema).xData(initial)` returns an object of state and methods (`value`, `error`, `valid`, `validate()`) that you spread into `x-data`, then bind with `x-model` and `x-text`. Loading Valcore as a module and exposing it on `window` makes it available to inline attributes.',
 'vanilla': '`V.forVanilla(schema, element, opts)` needs no framework. It attaches input and blur listeners to the element, toggles `aria-invalid` and `aria-describedby`, and creates or updates an error `<span role="alert">` next to the field for you.',
}
for k, txt in INTRO.items():
    t, sub, m = P[k]; P[k] = (t, sub, txt + '\n\n' + m)

# ================= Backend: explanation-first sections =================
MI = "import { string, required, email as isEmail, pipe, toValidator } from 'valcore/mini';"
MS = "const validateEmail = toValidator(\n  pipe(string(), required('Email is required'), isEmail('Enter a valid email')),\n);"
def be(key, title, sub, intro, chain, lang, steps, mini, mlang, tip):
    steps_md = '\n'.join(f'{i+1}. {s}' for i, s in enumerate(steps))
    P[key] = S_(title, sub, f"{intro}\n\n**Using the `V` helper.**\n\n```{lang}\n{chain}\n```\n\n**What happens, step by step:**\n\n{steps_md}\n\n"
        f"**Without the helper (mini build).** If you want the smallest possible bundle, for example on an edge runtime, skip the helper and call a mini validator yourself. You keep full control of the response, and only the rules you import are bundled. The mini build validates values rather than whole objects, so check each field you care about:\n\n```{mlang}\n{MI}\n\n{MS}\n\n{mini}\n```\n\n"
        + note('info', tip))
CH = lambda k: f"Schema definitions should live in a shared module so the same rules protect every route. "
be('express','Express','Validate request bodies, queries and params in Express.',
 "In Express, validation is middleware that runs before your route handler. `V.express(schema, opts?)` returns a middleware function: if the request is valid your handler runs with a clean value, and if it is invalid the handler is never called.",
 "const { V, presets } = require('valcore');\n\nrouter.post('/users', V.express(presets.userForm()), createUser);\n\n// Validate query string or route params instead of the body:\nrouter.get('/users', V.express(listSchema, { source: 'query' }), listUsers);",
 'js',
 ["`presets.userForm()` supplies a ready-made object schema (you can pass any schema, such as `V.object({...})`).","`V.express(schema)` wraps it as middleware. By default it validates `req.body`; pass `{ source: 'query' }` or `{ source: 'params' }` to validate those instead.","On success the middleware stores the cleaned result (after defaults and transforms) on `req.validated` and calls `next()`, so `createUser` should read `req.validated`, not the raw body.","On failure it responds with HTTP `422` and a JSON body of `{ errors, details }`, where `details` carries a `path` per failing field so clients can highlight the right inputs."],
 "app.use(express.json());\n\napp.post('/users', (req, res) => {\n  const r = validateEmail(req.body?.email);\n  if (!r.valid) return res.status(422).json({ errors: [r.error] });\n  res.status(201).json({ ok: true });\n});",'js',
 'Parse the body first (for example with <code>express.json()</code>) so <code>req.body</code> exists when the middleware runs.')
be('fastify','Fastify','Validate requests with a Fastify preHandler hook.',
 "Fastify runs `preHandler` hooks after parsing the request and before the route handler. `V.fastify(schema, opts?)` returns a hook, so validation is declared next to the route and the handler only ever sees valid data.",
 "fastify.post('/users', { preHandler: V.fastify(presets.userForm()) }, async (request, reply) => {\n  return reply.send({ ok: true, user: request.validated });\n});",
 'js',
 ["`V.fastify(presets.userForm())` creates the hook from any schema.","Registering it under `preHandler` makes Fastify run it for this route only, after the body is parsed.","When validation passes, the cleaned value is available as `request.validated`; use it instead of `request.body` so transforms and defaults apply.","Invalid requests are rejected by the hook before your async handler executes."],
 "fastify.post('/users', async (request, reply) => {\n  const r = validateEmail(request.body?.email);\n  if (!r.valid) return reply.code(422).send({ errors: [r.error] });\n  return reply.code(201).send({ ok: true });\n});",'js',
 'Schemas also produce JSON Schema through <code>.toJSONSchema()</code>, which you can feed to Fastify\'s own schema support for documentation.')
be('hono','Hono','Validate requests in Hono on any runtime.',
 "Hono runs on Cloudflare Workers, Deno, Bun and Node, so Valcore's zero-dependency design fits well. `V.hono(schema, opts?)` returns Hono middleware that validates the request and exposes the result on the context.",
 "import { Hono } from 'hono';\nimport { V } from 'valcore';\n\nconst app = new Hono();\napp.post('/users', V.hono(presets.userForm()), (c) => {\n  const user = c.get('validated');\n  return c.json({ ok: true, user });\n});",
 'ts',
 ["Create the app and register the route as usual.","Place `V.hono(schema)` before the handler so it runs first.","After a successful check, the validated value is stored on the context under the key `validated`; read it with `c.get('validated')`.","Return it, or use it, in the handler. Handlers never run for invalid requests."],
 "app.post('/users', async (c) => {\n  const body = await c.req.json();\n  const r = validateEmail(body.email);\n  if (!r.valid) return c.json({ errors: [r.error] }, 422);\n  return c.json({ ok: true }, 201);\n});",'ts',
 'On edge runtimes the mini build is usually the best fit because bundle size directly affects cold starts.')
be('koa','Koa','Validate requests in Koa middleware.',
 "Koa middleware receives a context object and `next`. `V.koa(schema, opts?)` returns middleware that validates the request and attaches the cleaned value to the context, in the same position as any other Koa middleware.",
 "router.post('/users', V.koa(presets.userForm()), (ctx) => {\n  ctx.body = { ok: true, user: ctx.validated };\n});",
 'js',
 ["Register body parsing first (for example `koa-bodyparser`) so the request body is available.","`V.koa(schema)` validates the request and, on success, sets `ctx.validated` and continues.","The route handler reads `ctx.validated` and sets `ctx.body` as normal.","Invalid requests stop at the middleware and never reach the handler."],
 "router.post('/users', (ctx) => {\n  const r = validateEmail(ctx.request.body?.email);\n  if (!r.valid) {\n    ctx.status = 422;\n    ctx.body = { errors: [r.error] };\n    return;\n  }\n  ctx.status = 201;\n  ctx.body = { ok: true };\n});",'js',
 'Add the body parser before any route that validates the body, otherwise there is nothing to validate.')
be('nestjs','NestJS','Validate controller input with a Nest pipe.',
 "NestJS validates inputs with **pipes**, which transform or reject a value before it reaches your controller method. `V.nest(schema, opts?)` is a pipe factory: pass the result to a parameter decorator such as `@Body()`.",
 "import { Body, Controller, Post } from '@nestjs/common';\nimport { V } from 'valcore';\n\n@Controller('users')\nexport class UsersController {\n  @Post()\n  create(@Body(V.nest(V.object({ email: V.string().required().email() }))) body: { email: string }) {\n    return body;\n  }\n}",
 'ts',
 ["`@Controller('users')` defines the route prefix as usual.","`V.nest(schema)` creates a pipe from a Valcore schema and `@Body(pipe)` applies it to just that parameter.","Nest calls the pipe with the request body. If it passes, the cleaned value is handed to `create`; if it fails, the request is rejected before the method body runs.","The typed parameter (`body: { email: string }`) documents what the method receives. To keep types in sync with the schema, derive it with `V.Infer`."],
 "import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';\n\n@Injectable()\nexport class EmailPipe implements PipeTransform {\n  transform(value: any) {\n    const r = validateEmail(value?.email);\n    if (!r.valid) throw new BadRequestException(r.error);\n    return value;\n  }\n}\n\n// @Body(new EmailPipe()) body",'ts',
 'Because pipes are classes in Nest, a custom pipe is a good place to keep a shared mini validator.')
be('nextjs','Next.js App Router','Validate route handlers in the App Router.',
 "In the App Router, a route file exports a function per HTTP method. `V.next(schema, handler, opts?)` wraps your handler: it parses and validates the request first, then calls your function with the validated value as its second argument.",
 "import { V } from 'valcore';\n\nexport const POST = V.next(\n  V.object({\n    email: V.string().required().email(),\n    age:   V.number().required().integer().min(18),\n  }),\n  async (req, validated) => {\n    return Response.json({ ok: true, user: validated });\n  }\n);",
 'ts',
 ["The schema describes the JSON body: a valid email and an integer age of at least 18.","`V.next(schema, handler)` returns the function Next.js expects for the `POST` export.","Your handler receives the original `req` and the cleaned `validated` object, so you never touch unchecked input.","Return a standard `Response`, as with any route handler."],
 "export async function POST(req: Request) {\n  const body = await req.json();\n  const r = validateEmail(body.email);\n  if (!r.valid) return Response.json({ errors: [r.error] }, { status: 422 });\n  return Response.json({ ok: true }, { status: 201 });\n}",'ts',
 'For Server Actions, validate with <code>schema.validateAsync()</code> at the top of the action and return <code>result.details</code> to the form.')
be('remix','Remix','Validate Remix actions and loaders.',
 "Remix routes export `action` for mutations and `loader` for reads. `V.remix(schema, handler, opts?)` wraps either one so the handler only runs with validated data.",
 "import { V } from 'valcore';\n\nexport const action = V.remix(\n  V.object({ email: V.string().required().email() }),\n  async (validated) => Response.json({ ok: true, user: validated })\n);",
 'ts',
 ["Describe the expected input with a Valcore object schema.","`V.remix(schema, handler)` returns a function you export as `action` (or `loader`).","The handler receives the validated value directly, so the code inside is free of manual checks.","Return a `Response` or any value Remix accepts."],
 "export async function action({ request }: { request: Request }) {\n  const form = await request.formData();\n  const r = validateEmail(form.get('email'));\n  if (!r.valid) return Response.json({ errors: [r.error] }, { status: 422 });\n  return Response.json({ ok: true });\n}",'ts',
 'Return <code>result.details</code> from the action so the route component can show per-field errors.')
be('nuxt','Nuxt','Validate Nuxt server routes.',
 "Nuxt server routes are defined with `defineEventHandler`. `V.nuxt(schema, handler, opts?)` produces the handler function, validating the incoming request before your code runs.",
 "import { V } from 'valcore';\n\nexport default defineEventHandler(\n  V.nuxt(\n    V.object({ email: V.string().required().email() }),\n    async (validated) => ({ ok: true, user: validated })\n  )\n);",
 'ts',
 ["Place the file under `server/api/` (or `server/routes/`) as normal.","`V.nuxt(schema, handler)` returns the function that `defineEventHandler` receives.","The handler is called with the validated value; returning an object sends it as JSON.","Requests that fail validation are rejected before the handler."],
 "export default defineEventHandler(async (event) => {\n  const body = await readBody(event);\n  const r = validateEmail(body.email);\n  if (!r.valid) throw createError({ statusCode: 422, statusMessage: r.error });\n  return { ok: true };\n});",'ts',
 'Use the same schema on the client with the Vue adapters to guarantee identical rules on both sides.')
be('deno','Deno and Bun','Validate requests in Deno and Bun.',
 "Deno and Bun use the standard `Request` and `Response` APIs, so no framework helper is needed. `V.deno(schema)` and `V.bun(schema)` simply return the schema, and you call `validateAsync` yourself.",
 "import V from 'valcore';\n\nconst schema = V.object({ email: V.string().required().email() });\n\nexport default async function handler(req) {\n  const body = await req.json();\n  const result = await schema.validateAsync(body);\n  if (!result.valid) {\n    return new Response(JSON.stringify(result.errors), { status: 422 });\n  }\n  return new Response(JSON.stringify({ ok: true, user: result.value }));\n}",
 'js',
 ["Define the schema once, outside the handler, so it is reused across requests.","Parse the body with the platform's `req.json()`.","`validateAsync` runs all rules, including async ones.","Return `422` with `result.errors` when invalid, otherwise use `result.value`, which contains defaults and transforms."],
 "Deno.serve(async (req) => {\n  const body = await req.json();\n  const r = validateEmail(body.email);\n  if (!r.valid) return Response.json({ errors: [r.error] }, { status: 422 });\n  return Response.json({ ok: true });\n});",'ts',
 'The same code works in Bun by replacing <code>Deno.serve</code> with <code>Bun.serve({ fetch })</code>.')
P['backend-patterns'] = S_('Backend patterns', 'How server-side validation fits together.', '''
Valcore is validation first and framework second. Every backend helper is a thin wrapper around the same operation: run a schema against request data, reject the request if it fails, otherwise hand your handler the cleaned value. Learning the shared pattern once makes every framework below look familiar.

## The helpers at a glance
| Framework | Helper | What it returns |
|---|---|---|
| Express | `V.express(schema, opts?)` | Middleware for `req.body` (or `req.query` / `req.params`) |
| Fastify | `V.fastify(schema, opts?)` | `preHandler` hook |
| Hono | `V.hono(schema, opts?)` | Middleware |
| Koa | `V.koa(schema, opts?)` | Middleware |
| NestJS | `V.nest(schema, opts?)` | Pipe factory |
| Next.js | `V.next(schema, handler, opts?)` | Route handler wrapper (App Router) |
| Remix | `V.remix(schema, handler, opts?)` | Action / loader helper |
| Nuxt | `V.nuxt(schema, handler, opts?)` | Server route helper |
| Deno / Bun | `V.deno(schema)` / `V.bun(schema)` | The schema itself; call `validateAsync` directly |

## The shared pattern
1. **Define schemas in one module.** Import the same schema in your route, your tests and, if you share code, your client form.
2. **Validate at the edge of your app.** Do it in middleware, a pipe or a wrapper, before business logic runs.
3. **Use the cleaned value.** `validated` (or `result.value`) includes defaults and transforms, so prefer it over the raw request.
4. **Return structured errors.** Send `details` (with `path`, `code` and `message`) so clients can map each error to a field.
5. **Compile hot schemas.** Call `.compile()` once at startup for endpoints under heavy load.
```js
// schemas/user.js: shared by routes, tests and the client
import V from 'valcore';
export const createUser = V.object({
  email: V.string().required().email(),
  age:   V.number().required().integer().min(18),
}).compile();
```
The schema is defined once, compiled once at startup, and then imported wherever it is needed. Each framework page below shows the helper for that framework and a version without the helper using the mini build.

## Helper or mini?
Use the **helpers** when you want the framework wiring done for you, including where the validated value is stored and how failures are returned. Use the **mini build** when bundle size matters most, such as on edge runtimes, or when you want a custom error format. Both run the same validation rules.
''')
