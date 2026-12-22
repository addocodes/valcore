# Valcore Roadmap

This roadmap describes the direction Valcore is heading. Items are grouped by
release theme and prioritised by user impact.

**Status legend:**

- **Shipped** — released and documented in [CHANGELOG.md](./CHANGELOG.md)
- **In progress** — actively being developed
- **Planned** — agreed for a target release, awaiting implementation
- **Exploring** — idea discussed but not committed
- **Out of scope** — deliberately not part of the library

---

## v1.1 — Feature Foundation (Shipped 2026-12-20)

- Shipped — AOT compile via `.compile()` — 2–5× faster on hot paths
- Shipped — Functional tree-shakable mini build (`valcore/mini`, ~2 KB gzipped)
- Shipped — JSON Schema output (`.toJSONSchema()`, `~standard.jsonSchema`)
- Shipped — `whenContext(fn, opts)` for runtime-context validation
- Shipped — Rich `details[]` errors with `{ path, code, message }`
- Shipped — `V.prettifyError()` helper
- Shipped — 14 built-in locales + `valcore/locales/<code>` import path
- Shipped — Standard Schema V1 compliance
- Shipped — `V.Infer<typeof schema>` handles defaults, transforms, whenContext
- Shipped — Layer 2 integrations — 30 frontend UI libraries + 10 backend frameworks
- Shipped — esbuild build pipeline (single ESM source of truth → CJS / UMD / mini / granular ESM)
- Shipped — Nested `details.path` preservation
- Shipped — CJS default export ergonomics (`require('valcore') === V`)

---

## v1.2 — Performance and Edge Runtime (Q1 2027)

### AOT compile improvements

- Planned — Full codegen for `ObjectSchema` (currently codegens leaf schemas only)
- Planned — Codegen for `ArraySchema.items` and `AlternativesSchema.try`
- Planned — Publish benchmark results vs. Zod, Yup, ArkType, Valibot
- Planned — `schema.compileSync()` vs. `schema.compileAsync()` split
- Planned — Detect codegen safety — fall back to interpreted validation if the schema contains rules that cannot be safely serialized
- Planned — Memoization key based on schema contents so identical schemas share compiled functions

### Edge runtime support

- Planned — Verify compatibility with Cloudflare Workers, Deno Deploy, Vercel Edge, Bun
- Planned — Add CI matrix running all tests on each edge runtime
- Planned — Document any runtime-specific limitations (e.g. `new Function` restrictions in some CSP sandboxes)
- Planned — Provide a CSP-safe mode for `.compile()` that skips codegen and uses the interpreted path

### Bundle size

- Planned — Reduce chainable build from ~15 KB to ≤12 KB gzipped
- Planned — Reduce mini build from ~2 KB to ≤1.5 KB gzipped
- Planned — Publish per-schema bundle-size table
- Planned — Add a "minimal entry" subpath with only the core validators (no presets, no locales, no adapters) — for consumers who want maximum control

### Testing

- Planned — Add benchmark suite (`bench/`) with `benchmark.js` or `tinybench`
- Planned — Add fuzz tests for regex-based validators (email, url, uuid, credit card)
- Planned — Add property-based tests via `fast-check`
- Planned — Add a "conformance suite" that verifies every validator against a curated corpus of valid/invalid values
- Planned — Add differential tests comparing Valcore's output with Joi, Yup, Zod for the same inputs

---

## v1.3 — Interop and Ecosystem (Q2 2027)

### JSON Schema

- Planned — Bidirectional: `V.fromJSONSchema(obj)` constructor
- Planned — Support `$ref` and `definitions` / `$defs` in output
- Planned — Draft 2020-12 and Draft-07 output modes
- Planned — Round-trip tests (schema → JSON Schema → schema → JSON Schema)
- Planned — Zod-style `z.toJSONSchema()` compatibility mode

### OpenAPI / Fastify / Hono

- Planned — `valcore/openapi` helper that emits OpenAPI 3.1 components
- Planned — Example integration for `fastify-type-provider-valcore`
- Planned — Example integration for `hono-valcore-validator`
- Planned — Swagger / Scalar UI preview support

### LLM tooling

- Planned — `valcore/ai` helper that produces Vercel AI SDK `jsonSchema` objects
- Planned — LangChain.js `StructuredTool` integration example
- Planned — Support for Anthropic tool-use schema shapes
- Planned — OpenAI function-calling schema output

### Standard Schema

- Planned — Publish a conformance test suite reference
- Planned — Track Standard Schema V2 (if/when announced)
- Planned — Auto-detect Standard Schema consumers and adjust output shape

---

## v1.4 — Framework Depth (Q3 2027)

### Vue 3 / Nuxt

- Planned — `useValcore` composable for Nuxt auto-imports
- Planned — Quasar plugin that registers `V` globally
- Planned — Vuetify-specific input props helper
- Planned — PrimeVue Form component integration

### React / Next.js

- Planned — `useValcoreField` hook
- Planned — Server Actions integration example
- Planned — React Hook Form resolver: `valcoreResolver(schema)`
- Planned — TanStack Form adapter
- Planned — React 19 `useActionState` example

### Svelte / Solid

- Planned — `valcore/sveltekit` helpers for `form` action validation
- Planned — Solid Start integration example
- Planned — Svelte 5 runes compatibility

### Angular

- Planned — Standalone directive `[valcoreSchema]`
- Planned — Angular 17+ signals compatibility
- Planned — Signal Forms integration

### Alpine

- Planned — `x-valcore` directive plugin
- Planned — CSP-friendly build without `new Function`

---

## v1.5 — Advanced Validation (Q4 2027)

### Schema composition

- Exploring — `.merge(schema)` for combining object schemas
- Exploring — `.pick(keys)` / `.omit(keys)` / `.partial()` / `.required()`
- Exploring — `.extend(shape)` for extending object schemas
- Exploring — `.and(other)` / `.or(other)` combinators
- Exploring — `.refine(fn, message)` — Zod-style refinement with type inference
- Exploring — `.superRefine(fn)` — multiple issues from a single refinement

### Transforms

- Exploring — `.coerce()` for type coercion (string → number, string → date)
- Exploring — `.preprocess(fn)` — transform before type check
- Exploring — `.pipe(targetSchema)` for chaining into another validator
- Exploring — `.brand<T>()` — branded type support

### Advanced numeric

- Exploring — `.finite()` / `.safeInteger()`
- Exploring — `.step(n)` alias for `.multiple(n)`
- Exploring — Currency-aware validators (ISO 4217)
- Exploring — Percentage helpers

### Advanced dates

- Exploring — Full `dayjs` token support for `.format()`
- Exploring — Timezone-aware comparison
- Exploring — `.businessDay()` validator
- Exploring — `.range({ start, end })` helper
- Exploring — `.duration()` for duration strings (ISO 8601)

### Advanced strings

- Exploring — Unicode-aware length (grapheme clusters)
- Exploring — `phone()` preset with per-country regexes
- Exploring — `currencyCode()` (ISO 4217)
- Exploring — `locale()` (BCP 47)
- Exploring — `mimeType()` (IANA)
- Exploring — `timezone()` (IANA)
- Exploring — `semver()` (SemVer 2.0)
- Exploring — `gitBranch()` / `gitSha()`

### Advanced objects

- Exploring — `.catchall(schema)` — validate unknown keys against a schema
- Exploring — `.and(schema)` — intersection with another object schema
- Exploring — `V.record(keySchema, valueSchema)` — dynamic-keyed object

### Advanced arrays

- Exploring — `.sparse()` — allow sparse arrays
- Exploring — `.contains(value)` / `.contains(schema)`
- Exploring — `.lengthRange({ min, max })`

---

## v1.6 — Developer Experience (Q1 2028)

### Error messages

- Exploring — Per-rule message templates with placeholders (`{value}`, `{expected}`, `{received}`)
- Exploring — Contextual message resolution based on `ctx.context`
- Exploring — Built-in message presets for different UX styles (concise, verbose, code)

### Debugging

- Exploring — `V.debug(schema, value)` — returns a tree of rule pass/fail with timings
- Exploring — `schema.explain(value)` — human-readable validation trace
- Exploring — Dev-mode warning when rules are misconfigured (e.g. `min(5)` on a number schema with no `integer()`)

### Tooling

- Exploring — VS Code extension for schema inspection (hover any `V.object({...})` to see the inferred type)
- Exploring — JSON Schema preview in the extension
- Exploring — Online playground at `play.valcore.dev`

### Documentation

- Exploring — Interactive docs with live validation playground
- Exploring — Video tutorials for each framework integration
- Exploring — Migration guides from Joi, Yup, Zod, Valibot, ArkType

---

## v2.0 — Architectural Evolution (2028)

### Breaking changes to consider

- Exploring — Module structure: split `valcore` into `valcore/core`, `valcore/string`, `valcore/number`, `valcore/date`, etc. for granular imports
- Exploring — Deprecate `V.rule` / `V.rules` in favour of framework-native adapter patterns
- Exploring — Move from class-based to prototype-based for smaller `instanceof` footprint
- Exploring — Unify `validate` and `validateAsync` — make the async path the default with a sync fast path
- Exploring — Rename `details` to `issues` for Standard Schema alignment (or provide both)

### Async-first

- Exploring — Make `validateAsync` the default and `validate` an opt-in fast path
- Exploring — Support `AbortSignal` for cancellable async validation
- Exploring — Timeout support for external validators
- Exploring — Retry policy for transient external validator failures

### Reactive integration

- Exploring — First-class signals support (Solid signals, Vue refs, Angular signals)
- Exploring — Computed validators that auto-recompute when inputs change
- Exploring — Integration with signals-based state libraries

---

## Non-goals

These are deliberately **out of scope** to keep Valcore focused:

- Out of scope — Runtime type reflection / decorators — use `class-validator` if you need that
- Out of scope — ORM integration — use your ORM's native validators
- Out of scope — Type coercion for CLI argument parsing — use `zod-cli` or `clipanion`
- Out of scope — A dependency-free replacement for every Zod feature — we aim for **the best chainable validator**, not a Zod clone
- Out of scope — GUI form builder / drag-and-drop editor
- Out of scope — Server-side rendering helpers (use your framework's native SSR)
- Out of scope — A bundler plugin — Valcore is designed to work with all bundlers without custom plugins

---

## How to influence the roadmap

1. **Open an issue** at https://github.com/addocodes/valcore/issues with a feature request
2. **Vote** on existing issues with a thumbs-up reaction
3. **Submit a PR** — we welcome contributions, especially for test coverage and framework integrations
4. **Discuss** large changes in Discussions before opening a PR
5. **Star the repo** to show support — it helps prioritise

Every release is announced on the GitHub Releases page with a link to the changelog entry.

---

## Versioning policy

Valcore follows **semantic versioning**:

- **Patch (x.y.Z)** — bug fixes, security fixes, documentation
- **Minor (x.Y.z)** — new features, new validators, new locales, non-breaking additions
- **Major (X.y.z)** — breaking changes to public API, removal of deprecated methods

### Deprecation policy

Deprecated APIs are kept for at least **one major release cycle** with a runtime warning in dev mode. They are removed only in a major version bump.

### Support policy

- **Latest minor** — full support (bugs + features)
- **Previous minor** — bug fixes only (no new features) for 6 months after the next minor ships
- **Older minors** — community support only

---

## How items move through the roadmap

1. **Exploring** — idea discussed but not committed
2. **Planned** — agreed for a target release, awaiting implementation
3. **In progress** — actively being developed (tracked in the current milestone)
4. **Shipped** — released and documented in [CHANGELOG.md](./CHANGELOG.md)

Items can move backwards if blockers are discovered. Items can move forwards if a contributor wants to work on them sooner.

---

## Contributors welcome

These roadmap items are **open for community contributions** — if any interest you, please open an issue to claim it before starting:

- Benchmark suite (`bench/`)
- Fuzz tests (`test/fuzz/`)
- Property-based tests (`test/property/`)
- Framework examples (`examples/*`)
- Documentation improvements
- Locale contributions (new languages, corrections to existing ones)

Contributors get credited in the release notes and in `CONTRIBUTORS.md`.

---

## Links

- **npm:** https://www.npmjs.com/package/valcore
- **GitHub:** https://github.com/addocodes/valcore
- **Docs:** https://addocodes.github.io/valcore/
- **Issues:** https://github.com/addocodes/valcore/issues
- **Discussions:** https://github.com/addocodes/valcore/discussions
- **Changelog:** [CHANGELOG.md](./CHANGELOG.md)
