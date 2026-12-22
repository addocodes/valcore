# Valcore Roadmap

This roadmap describes the direction Valcore is heading. Items are grouped by release theme and prioritised by user impact.

**Legend:** Shipped · In progress · Planned · Exploring

---

## v1.1 — Feature Foundation (Shipped 2026-12-13)

- AOT compile via `.compile()` (2–5x faster on hot paths)
- Functional mini build (`valcore/mini`, ~2 KB gzipped)
- JSON Schema output (`.toJSONSchema()`, `~standard.jsonSchema`)
- `whenContext(fn, opts)` for runtime-context validation
- Rich `details[]` errors with `{ path, code, message }`
- `V.prettifyError()` helper
- 14 built-in locales + `valcore/locales/<code>` import path
- Standard Schema V1 compliance
- `V.Infer<typeof schema>` handles defaults, transforms, whenContext

---

## v1.2 — Performance & Edge Runtime (Q1 2027)

### AOT compile improvements
- Full codegen for `ObjectSchema` (currently codegens leaf schemas only)
- Codegen for `ArraySchema.items` and `AlternativesSchema.try`
- Publish benchmark results vs. Zod, Yup, ArkType, Valibot
- `schema.compileSync()` vs. `schema.compileAsync()` split

### Edge runtime support
- Verify compatibility with Cloudflare Workers, Deno Deploy, Vercel Edge, Bun
- Add CI matrix running all tests on each edge runtime
- Document any runtime-specific limitations

### Bundle size
- Reduce chainable build from ~15 KB to ≤12 KB gzipped
- Reduce mini build from ~2 KB to ≤1.5 KB gzipped
- Publish per-schema bundle-size table

### Testing
- Add benchmark suite (`bench/`) with `benchmark.js` or `tinybench`
- Add fuzz tests for regex-based validators (email, url, uuid)
- Add property-based tests via `fast-check`

---

## v1.3 — Interop & Ecosystem (Q2 2027)

### JSON Schema
- Bidirectional: `V.fromJSONSchema(obj)` constructor
- Support `$ref` and `definitions` / `$defs` in output
- Draft 2020-12 and Draft-07 output modes
- Round-trip tests (schema → JSON Schema → schema)

### OpenAPI / Fastify / Hono
- `valcore/openapi` helper that emits OpenAPI 3.1 components
- Example integration for `fastify-type-provider-valcore`
- Example integration for `hono-valcore-validator`

### LLM tooling
- `valcore/ai` helper that produces Vercel AI SDK `jsonSchema` objects
- LangChain.js `StructuredTool` integration example
- Support for Anthropic tool-use schema shapes

### Standard Schema
- Publish a conformance test suite reference
- Track Standard Schema V2 (if/when announced)

---

## v1.4 — Framework Depth (Q3 2027)

### Vue 3 / Nuxt
- `useValcore` composable for Nuxt auto-imports
- Quasar plugin that registers `V` globally
- Vuetify-specific input props helper

### React / Next.js
- `useValcoreField` hook
- Server Actions integration example
- React Hook Form resolver: `valcoreResolver(schema)`
- TanStack Form adapter

### Svelte / Solid
- `valcore/sveltekit` helpers for `form` action validation
- Solid Start integration example

### Angular
- Standalone directive `[valcoreSchema]`
- Angular 17+ signals compatibility

### Alpine
- `x-valcore` directive plugin
- CSP-friendly build without `new Function`

---

## v1.5 — Advanced Validation (Q4 2027)

### Schema composition
- `.merge(schema)` for combining object schemas
- `.pick(keys)` / `.omit(keys)` / `.partial()` / `.required()`
- `.extend(shape)` for extending object schemas
- `.and(other)` / `.or(other)` combinators

### Transforms
- `.coerce()` for type coercion (string → number, string → date)
- `.preprocess(fn)` — transform before type check
- `.pipe(targetSchema)` for chaining into another validator

### Advanced numeric
- `.finite()` / `.safeInteger()`
- `.step(n)` alias for `.multiple(n)`
- Currency-aware validators

### Advanced dates
- Full `dayjs` token support for `.format()`
- Timezone-aware comparison
- `.businessDay()` validator

### Advanced strings
- Unicode-aware length (grapheme clusters)
- `phone()` preset with per-country regexes
- `currencyCode()` (ISO 4217)
- `locale()` (BCP 47)

---

## v2.0 — Architectural Evolution (2028)

### Breaking changes to consider
- Module structure: split `valcore` into `valcore/core`, `valcore/string`, `valcore/number`, etc. for granular imports
- Deprecate `V.rule` / `V.rules` in favour of framework-native adapter patterns
- Move from class-based to prototype-based for smaller `instanceof` footprint

### Async-first
- Make `validateAsync` the default and `validate` an opt-in fast path
- Support `AbortSignal` for cancellable async validation

### Reactive integration
- First-class signals support (Solid signals, Vue refs, Angular signals)
- Computed validators that auto-recompute when inputs change

---

## Non-goals

These are deliberately **out of scope** to keep Valcore focused:

- ❌ Runtime type reflection / decorators (use `class-validator` if you need that)
- ❌ ORM integration (use your ORM's native validators)
- ❌ Type coercion for CLI argument parsing (use `zod-cli` or `clipanion`)
- ❌ A dependency-free replacement for every Zod feature — we aim for **the best chainable validator**, not a Zod clone
- ❌ GUI form builder / drag-and-drop editor

---

## How to influence the roadmap

1. **Open an issue** at https://github.com/addocodes/valcore/issues with a feature request
2. **Vote** on existing issues with a 👍 reaction
3. **Submit a PR** — we welcome contributions, especially for test coverage and framework integrations
4. **Discuss** large changes in Discussions before opening a PR

Every release will be announced on the GitHub Releases page with a link to the changelog entry.

---

## Versioning policy

Valcore follows **semantic versioning**:

- **Patch (x.y.Z)** — bug fixes, security fixes, documentation
- **Minor (x.Y.z)** — new features, new validators, new locales, non-breaking additions
- **Major (X.y.z)** — breaking changes to public API, removal of deprecated methods

**Deprecation policy:** deprecated APIs are kept for at least one major release cycle with a runtime warning in dev mode. They are removed only in a major version bump.
