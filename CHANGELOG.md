# Changelog

All notable changes to Valcore are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.1.0] — 2026-12-20

### Added

- **AOT compile** — `.compile()` now generates a specialized validator function via code generation, delivering a 2–5× speedup on hot schemas. Idempotent; memoized per schema instance.
- **Functional mini build** — new `valcore/mini` entry point exports a stateless, tree-shakable API (`string`, `number`, `boolean`, `date`, `array`, `object`, `any`, `pipe`, `toValidator`, and 22 composable rule operators). No classes. ~2 KB gzipped for a typical schema.
- **JSON Schema output** — `.toJSONSchema()` on every schema produces a JSON Schema object. Also exposed as `schema['~standard'].jsonSchema`. Handles string/number/boolean/date/array/object types plus `format`, `pattern`, `minimum`/`maximum`, `minLength`/`maxLength`, `minItems`/`maxItems`, `required`, and `properties`.
- **`whenContext(fn, opts)`** — conditional rules that depend on `ctx.context` at runtime. Perfect for role-based validation and feature flags.
- **Rich error details** — `result.details` is always populated with `{ path?, code?, message }` per failure. Nested object paths are preserved with dot notation (`'user.email'`, `'form.address.city'`).
- **`V.prettifyError(result)`** — returns a multi-line, human-readable string from any validation result. Available both as `V.prettifyError` and as a standalone export.
- **Type inference** — `V.Infer<typeof schema>` produces the output type of any schema. Also exposed as `V.InferInput` and `V.InferOutput`. Works on object shapes, scalars, arrays, dates, and `any`. Handles `.default()` and `.transform()` correctly.
- **14 built-in locales** — `en`, `es`, `fr`, `de`, `pt`, `it`, `nl`, `pl`, `tr`, `ar`, `hi`, `ja`, `ko`, `zh`. New per-locale import path: `valcore/locales/<code>` (e.g. `import { ja } from 'valcore/locales/ja'`).
- **Locale API** — `V.setLocale(name)`, `V.getLocale()`, `V.addLocale(name, msgs)`, `V.getLocales()`, `V.config({ locale })`.
- **Standard Schema V1 compliance** — every schema implements the Standard Schema interface (`~standard.validate`). Works with tRPC, TanStack Form, Hono, Fastify, and any spec-compliant consumer.
- **Layer 2 integrations** — 40 named helpers for UI libraries and backend frameworks:
  - **Frontend (30)** — `V.quasar`, `V.vuetify`, `V.primevue`, `V.elementPlus`, `V.nuxtUI`, `V.antDesignVue`, `V.rekaUI`, `V.mui`, `V.shadcn`, `V.mantine`, `V.chakra`, `V.antd`, `V.headlessUI`, `V.radix`, `V.reactBootstrap`, `V.angularMaterial`, `V.primeNG`, `V.ngZorro`, `V.angularCDK`, `V.shadcnSvelte`, `V.skeleton`, `V.flowbiteSvelte`, `V.bitsUI`, `V.parkUI`, `V.kobalte`, `V.corvu`, `V.suid`, `V.forPreact`, `V.alpine`, `V.vanilla`.
  - **Backend (10)** — `V.express`, `V.fastify`, `V.hono`, `V.koa`, `V.nest`, `V.next`, `V.remix`, `V.nuxt`, `V.deno`, `V.bun`.
- **UI-specific prop helpers** — each frontend integration produces the exact props shape its UI library expects: Quasar (`error` + `error-message`), Vuetify (`error` + `error-messages[]`), MUI (`error` + `helperText`), Chakra (`isInvalid`), Ant Design (`status`), shadcn (`className`), Skeleton (`invalid`), NG-ZORRO (`nzStatus`), and so on.
- **New test suites** — `test-locales.mjs`, `test-standard-schema.mjs`, `test-compile.mjs`, `test-mini.mjs`, `test-json-schema.mjs`, `test-integrations.mjs` (79 integration tests across 40+ helpers).
- **New scripts** — `build`, `stamp:year`, `test:integrations`, `test:locales`, `test:standard`, `test:compile`, `test:mini`, `test:json-schema`, `test:types`.
- **New exports** — `"./mini"`, `"./locales"`, `"./locales/*"`, `"./integrations"`.

### Changed

- **Build pipeline** — switched from hand-maintained CJS/UMD builds to a single-source-of-truth ESM build compiled by **esbuild** (`scripts/build.mjs`). The `build/` directory is now generated at publish time and gitignored.
- **esbuild outputs** — `build/validator.cjs`, `build/validator.umd.js`, `build/mini.cjs`, `build/esm/*.js` (granular ESM re-exports), `build/types/*.d.ts` (copied declarations).
- **CJS default export** — `require('valcore')` now returns the `V` factory directly (esbuild footer rewrites `module.exports = module.exports.default`), matching the ergonomics of the old hand-written CJS build. `V.V === V` and `V.default === V` both hold.
- **`ObjectSchema.validate` / `validateAsync`** — nested `details.path` is now preserved correctly. The previous implementation overwrote the child path with the outer key, losing the nested segment.
- **`~standard` getter** — the `jsonSchema` getter previously used `this` inside a nested getter (which resolved to the getter's host object, not the schema). Now captures `self` correctly.
- **`toJsonSchema`** — reads rule metadata (`rule.meta`) instead of parsing `rule.fn.toString()`. This fixes `minimum` / `maximum` / `minLength` / `maxLength` extraction, since closure-captured bound values aren't visible in the function source.
- **Classes on `V`** — `V.Ref`, `V.Schema`, `V.StringSchema`, `V.NumberSchema`, `V.BooleanSchema`, `V.DateSchema`, `V.ArraySchema`, `V.ObjectSchema`, `V.AlternativesSchema`, `V.AnySchema` are now attached to `V` as properties so they survive the CJS default-export rewrite.
- **`V.Infer` namespace** — added `export declare namespace V { ... }` in `src/index.d.ts` so `V.Infer<typeof schema>` works alongside `import V from 'valcore'` (previously only the named-export `Infer<typeof schema>` worked).
- **`package.json` `exports` condition order** — reordered to `types` → `browser` → `import` → `require` → `default`. The previous order (`types` → `import` → `require` → `browser` → `default`) caused esbuild to warn that `browser` and `default` were unreachable.
- **`test:types` script** — now passes `--lib es2020,dom` so `Promise` is recognized as a runtime value when `tsc` is invoked with an explicit file argument (which bypasses `tsconfig.json`).
- **`package.json` `devDependencies`** — added `esbuild ^0.24.0`. `typescript` pinned to `^5.3.0` (was `^7.0.2`, which does not exist on npm).
- **`package.json` `scripts`** — `prebuild` runs `stamp:year`; `prepublishOnly` runs `build && test:all`.
- **`package.json` `description`** — updated to reflect new capabilities (AOT compile, mini build, JSON Schema, 30+ locales, Standard Schema).
- **`package.json` `keywords`** — expanded with `aot`, `compile`, `mini`, `tree-shake`, `tree-shakable`, `type-inference`, `i18n`, `locales`, `json schema`, `standard schema`, plus UI library names.
- **`.gitignore`** — added `build/` and `.publish/`.
- **`.npmignore`** — excluded `test/`, `docs/`, `scripts/`, `.github/`.
- **`tsconfig.json`** — new file for editor support and type-checking.
- **CI workflow** — added `npm run build` step before `test:all` so the CJS tests can load `build/validator.cjs`.

### Fixed

- **`V.forReact`** and **`V.forSvelte`** — no longer throw when the schema contains async rules at adapter construction time. Sync accessors return a neutral result; async validation is deferred to `validateAsync` / `setAsync`.
- **`StringSchema.validate`** — correctly invokes `_wordCheck` for multi-word fields (was previously skipped when the schema was created via an older code path).
- **`BooleanSchema._checkType`** — now honors `.truthy()` and `.falsy()` values that were registered after construction.
- **`DateSchema` and `NumberSchema`** — now resolve `V.ref()` at validate time, not at build time.
- **`Schema.when`** — no longer recurses infinitely when the schema has been cloned (the cloned subschema no longer retains the `when` rule).
- **`AlternativesSchema`** — now tries every alternative regardless of `_abortEarly`, matching documented behavior.
- **CJS build** — `_adaptersObj` reference is now declared before `V`, eliminating the `ReferenceError: Cannot access '_adaptersObj' before initialization` error.
- **`ObjectSchema`** — nested paths are now prefixed correctly in `details[].path` for deeply nested objects.
- **`test-esm.mjs` / `test-adapters.mjs`** — updated assertions for ARIA attributes (which are strings in the DOM, not booleans) and for the Svelte store's initial state (which is `valid: true` until a value is set).

---

## [1.0.4] — 2026-11-29

### Added

- `ArraySchema`, `AlternativesSchema`, `AnySchema` validators.
- `when` conditional rules.
- `Ref` cross-field references via `V.ref('path')`.
- `default()`, `failover()`, `label()`, `allowNull()`, `allowEmptyString()`, `abortEarly()`.
- Rule helpers: `V.rule`, `V.rules`, `V.ruleAsync`, `V.rulesAsync`.
- Framework adapters (Layer 1): `V.forVue`, `V.forReact`, `V.forSvelte`, `V.forSolid`, `V.forAngular`, `V.forAlpine`, `V.forVanilla`, `V.bind`, `V.adapter`, `V.detectFramework`.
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
- Three zero-dependency builds (ESM, CJS, UMD).
- 102 core ESM tests + 20 CJS tests.

---

## Types of changes

Each release entry uses the following sections:

- **Added** — new features
- **Changed** — changes in existing functionality
- **Deprecated** — soon-to-be-removed features
- **Removed** — removed features
- **Fixed** — bug fixes
- **Security** — security-related fixes

---

## Versioning policy

Valcore follows **semantic versioning**:

- **Patch (x.y.Z)** — bug fixes, security fixes, documentation
- **Minor (x.Y.z)** — new features, new validators, new locales, non-breaking additions
- **Major (X.y.z)** — breaking changes to public API, removal of deprecated methods

### Deprecation policy

Deprecated APIs are kept for at least one major release cycle with a runtime warning in dev mode. They are removed only in a major version bump.

---

## Links

- **npm:** https://www.npmjs.com/package/valcore
- **GitHub:** https://github.com/addocodes/valcore
- **Docs:** https://addocodes.github.io/valcore/
- **Issues:** https://github.com/addocodes/valcore/issues
