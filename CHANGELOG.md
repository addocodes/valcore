# Changelog

## [1.0.0] — 2026-11-27

### Added
- First stable release of **valcore** by **Addo Constant**.
- Chainable schema API: `V.string()`, `V.number()`, `V.boolean()`, `V.date()`, `V.array()`, `V.object()`, `V.alternatives()`, `V.any()`.
- Full string/number/date/array/object validators.
- Multi-word `.words()` / `.wordPattern()` / `.splitBy()`.
- Cross-field references via `V.ref()`.
- Conditional schemas via `.when()`.
- Async & external validators.
- `default()`, `failover()`, `label()`, `allowNull()`, `allowEmptyString()`, `abortEarly()`.
- Quasar/Vuetify rule helpers: `V.rule()`, `V.rules()`, `V.ruleAsync()`, `V.rulesAsync()`.
- `V.assert()` / `V.assertAsync()`.
- **Framework adapters**:
  - `V.forVue()` / `V.forReact()` / `V.forSvelte()` / `V.forSolid()`
  - `V.forAngular()` / `V.forAlpine()` / `V.forVanilla()`
  - `V.bind()` / `V.adapter()` / `V.detectFramework()`
- **Presets module** (`src/presets.js`) — every preset documented with its underlying schema:
  - Fields: `email`, `password`, `fullName`, `firstName`, `lastName`, `username`, `age`, `role`, `phone`, `url`, `uuid`, `website`, `notes`, `slug`, `token`, `pin`, `otp`, `dob`, `country`, `postalCode`, `addressLine`, `city`, `state`, `terms`
  - Forms: `loginForm`, `registerForm`, `signupForm`, `resetPasswordForm`, `changePasswordForm`, `profileForm`, `addressForm`, `contactForm`, `otpForm`, `twoFactorForm`, `checkoutForm`, `apiKeyForm`, `userForm`
  - Helpers: `presets.toRulesMap()`, `presets.toAsyncRulesMap()`, `presets.userShape()`
  - Accessible via `V.presets` and via `import { presets } from 'valcore'`
- Bundled TypeScript declarations.
- Three zero-dependency builds: ESM (`src/index.js`), CommonJS (`build/validator.cjs`), UMD (`build/validator.umd.js`).
- Licensed under **ISC** (2026, Addo Constant).
