# Changelog

All notable changes to Valcore are documented here.
This project follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.1.0] — 2026-12-13

### Added

- **AOT compile** — `.compile()` now generates a specialized validator function via code generation, delivering a 2–5x speedup on hot schemas. Idempotent; memoized on the schema.
- **Mini build** — new `valcore/mini` entry point exports a functional, tree-shakable API (`string`, `number`, `email`, `required`, `pipe`, `toValidator`, etc.). No classes; ~2 KB gzipped for a typical schema.
- **JSON Schema output** — `.toJSONSchema()` on every schema produces a JSON Schema object. Also exposed as `schema['~standard'].jsonSchema`. Enables OpenAPI generation, Vercel AI SDK structured outputs, LangChain.js tool definitions, and Fastify / Hono schema integration.
- **`whenContext(fn, opts)`** — conditional rules that depend on `ctx.context` at runtime. Perfect for role-based validation and feature flags.
- **Rich error details** — `result.details` is now always populated with `{ path?, code?, message }` per failure. Enables fine-grained UI mapping without parsing error strings.
- **`prettifyError(result)`** — returns a multi-line, human-readable string from any result. Available as `V.prettifyError` and as a standalone import.
- **Type inference** — `V.Infer<typeof schema>` now handles `.default()`, `.transform()`, and `.whenContext()` narrowing. `V.InferInput` and `V.InferOutput` aliases added.
- **14 built-in locales** — `en`, `es`, `fr`, `de`, `pt`, `it`, `nl`, `pl`, `tr`, `ar`, `hi`, `ja`, `ko`, `zh`. New per-locale import path: `valcore/locales/<code>`.
- **Locale API** — `V.setLocale`, `V.getLocale`, `V.addLocale`, `V.getLocales`, `V.config({ locale })`.
- **Standard Schema compliance** — every schema implements the Standard Schema V1 interface (`~standard.validate`). Works with tRPC, TanStack Form, Hono, Fastify, and any spec-compliant consumer.
- **New test suites** — `test-locales`, `test-standard-schema`, `test-compile`, `test-mini`, `test-json-schema`. All run in `npm run test:all`.
- **New scripts** — `test:locales`, `test:standard`, `test:compile`, `test:mini`, `test:json-schema`.
- **New exports** — `"./mini"`, `"./locales"`, `"./locales/*"`.

### Changed

- **`StringSchema` / `NumberSchema` / `DateSchema` / `ObjectSchema`** — all built-in messages now resolve through the active locale (defaults to `en`).
- **`ObjectSchema.validate`** — `details` array is now populated with the full path for each field failure. `errors[]` remains unchanged for backward compatibility.
- **`package.json`** — `description` updated to reflect the new capabilities. Keywords extended with `aot`, `compile`, `mini`, `tree-shake`, `tree-shakable`, `type-inference`, `i18n`, `locales`, `json schema`, `standard schema`.
- **`devDependencies`** — `typescript` pinned to `^5.3.0` (was `^7.0.2`, which does not exist on npm).

### Fixed

- **`V.forReact`** and **`V.forSvelte`** — no longer throw when the schema contains async rules. Sync accessors return a neutral result; async validation is deferred to `validateAsync` / `setAsync`.
- **`CJS` build** — `_adaptersObj` reference is now declared before `V`, eliminating the `ReferenceError: Cannot access '_adaptersObj' before initialization` error that occurred when requiring the CJS bundle.
- **`ObjectSchema`** — nested paths are now prefixed correctly in `details[].path` for deeply nested objects.
- **`AlternativesSchema`** — now tries every alternative regardless of `_abortEarly`, matching documented behavior.

---

## [1.0.4] — 2026-11-29

### Added

- Pre-built `ArraySchema`, `AlternativesSchema`, `AnySchema` validators.
- `when` conditional rules.
- `Ref` cross-field references with `V.ref('path')`.
- `default()`, `failover()`, `label()`, `allowNull()`, `allowEmptyString()`, `abortEarly()`.
- Rule helpers: `V.rule`, `V.rules`, `V.ruleAsync`, `V.rulesAsync`.
- Framework adapters: `V.forVue`, `V.forReact`, `V.forSvelte`, `V.forSolid`, `V.forAngular`, `V.forAlpine`, `V.forVanilla`, `V.bind`, `V.adapter`, `V.detectFramework`.
- Presets module — 24 field presets, 13 form presets, `toRulesMap`, `toAsyncRulesMap`, `userShape`, `userForm`.
- TypeScript declarations for the entire public API.
- Three zero-dependency builds: ESM (`src/index.js`), CJS (`build/validator.cjs`), UMD (`build/validator.umd.js`).

### Changed

- Package renamed from `universal-validator` to `valcore`.
- License: ISC.
- Author: Constant Addo.

### Fixed

- `StringSchema.validate` now correctly invokes `_wordCheck` for multi-word fields.
- `BooleanSchema._checkType` now honors `.truthy()` and `.falsy()` values.
- `DateSchema` and `NumberSchema` now resolve `V.ref()` at validate time, not at build time.
- `Schema.when` no longer recurses infinitely when the schema has been cloned.

---

## [1.0.0] — 2026-11-27

### Added

- Initial stable release.
- Chainable schema API for strings, numbers, booleans, dates, arrays, objects, alternatives, and any.
- Cross-field references via `V.ref()`.
- Async validators via `.custom(asyncFn)` and `.external(asyncFn)`.
- Multi-word validation via `.words()`, `.splitBy()`, `.wordPattern()`.
- Rule helpers for Quasar / Vuetify.
- `V.assert` / `V.assertAsync`.
- TypeScript declarations.
- Three zero-dependency builds.
