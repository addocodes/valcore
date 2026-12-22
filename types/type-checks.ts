/**
 * Valcore — type-level tests.
 *
 * Checked by `tsc --noEmit -p tsconfig.json` (via `npm run test:types`).
 * Contains no runtime assertions — only type declarations.
 *
 * Its name does NOT start with `test-`, so `node --test` (Node 24) does
 * not discover and try to execute it as a test file.
 */

import V, {
  V as namedV,
  ref,
  Ref,
  StringSchema,
  NumberSchema,
  BooleanSchema,
  DateSchema,
  ArraySchema,
  ObjectSchema,
  AlternativesSchema,
  AnySchema,
  rule,
  rules,
  ruleAsync,
  rulesAsync,
  prettifyError,
  config,
  setLocale,
  getLocale,
  addLocale,
  getLocales,
  locales,
  presets,
} from '../src/index.js';

import type {
  LocaleMessages,
  StandardSchemaV1,
  StandardSchemaIssue,
  ValidationResult,
  ValidationIssue,
} from '../src/index.js';

/* ============================================================
 * 1. V.Infer — object shape → object type
 * ============================================================ */

const userSchema = V.object({
  email: V.string().required().email(),
  age:   V.number().required().integer().min(18),
  name:  V.string().required(),
});

type User = V.Infer<typeof userSchema>;
type _assertUser = User extends { email: string; age: number; name: string }
  ? true
  : never;
const _userIsTyped: _assertUser = true;
void _userIsTyped;

/* ============================================================
 * 2. V.InferInput / V.InferOutput — transform changes the type
 * ============================================================ */

const ageFromString = V.string().transform((s) => Number(s));

type AgeIn  = V.InferInput<typeof ageFromString>;
type AgeOut = V.InferOutput<typeof ageFromString>;

type _assertAgeIn  = AgeIn  extends string ? true : never;
type _assertAgeOut = AgeOut extends number ? true : never;

const _ageInIsString:   _assertAgeIn  = true;
const _ageOutIsNumber:  _assertAgeOut = true;
void _ageInIsString; void _ageOutIsNumber;

/* ============================================================
 * 3. Defaults — default() removes `undefined` from the type
 * ============================================================ */

const withDefaults = V.object({
  host: V.string().default('localhost'),
  port: V.number().default(3000),
});
type Config = V.Infer<typeof withDefaults>;

type _assertHost = Config['host'] extends string ? true : never;
type _assertPort = Config['port'] extends number ? true : never;

const _hostIsString: _assertHost = true;
const _portIsNumber: _assertPort = true;
void _hostIsString; void _portIsNumber;

/* ============================================================
 * 4. Optional fields — optional() adds `undefined`
 * ============================================================ */

const search = V.object({
  q:    V.string().optional(),
  page: V.number().default(1),
});
type Search = V.Infer<typeof search>;

type _assertQ = Search['q'] extends string | undefined ? true : never;
const _qIsOptional: _assertQ = true;
void _qIsOptional;

/* ============================================================
 * 5. Array items
 * ============================================================ */

const tags = V.array().items(V.string().min(1));
type Tags = V.Infer<typeof tags>;

type _assertTags = Tags extends string[] ? true : never;
const _tagsAreStrings: _assertTags = true;
void _tagsAreStrings;

/* ============================================================
 * 6. Nested objects
 * ============================================================ */

const nested = V.object({
  user: V.object({
    email: V.string().required().email(),
    role:  V.string().required().valid('user', 'admin'),
  }),
});
type Nested = V.Infer<typeof nested>;

type _assertNested = Nested extends { user: { email: string; role: string } }
  ? true
  : never;
const _nestedIsTyped: _assertNested = true;
void _nestedIsTyped;

/* ============================================================
 * 7. Alternatives — chained `.try()` calls
 * ============================================================ */

const id = V.alternatives()
  .try(V.string().uuid())
  .try(V.number().integer().positive());
type Id = V.Infer<typeof id>;

type _assertId = Id extends string | number ? true : never;
const _idIsUnion: _assertId = true;
void _idIsUnion;

/* Also exercise the variadic form */
const alt = V.alternatives().try(
  V.string(),
  V.number(),
  V.boolean(),
);
type Alt = V.Infer<typeof alt>;
type _assertAlt = Alt extends string | number | boolean ? true : never;
const _altIsUnion: _assertAlt = true;
void _altIsUnion;

/* ============================================================
 * 8. ~standard — Standard Schema V1 compliance
 * ============================================================ */

const emailSchema = V.string().required().email();

// ~standard is assignable to StandardSchemaV1<string, string>
const _standardCheck: StandardSchemaV1<string, string> = emailSchema;
void _standardCheck;

// ~standard.jsonSchema accessor
const _jsonSchema: Record<string, unknown> = emailSchema['~standard'].jsonSchema;
void _jsonSchema;

// ~standard.validate returns a union of { value } | { issues } | Promise<…>.
// For a sync schema it returns the sync shape; for an async schema it
// returns a Promise. The `await` collapses the union so narrowing works.
async function _checkStandardSchema(): Promise<void> {
  const standardResult = await emailSchema['~standard'].validate('a@b.co');

  if ('value' in standardResult) {
    const v: string = standardResult.value;
    void v;
  } else {
    const issues: ReadonlyArray<StandardSchemaIssue> = standardResult.issues;
    void issues;
  }
}
void _checkStandardSchema;

/* ============================================================
 * 9. ValidationResult shape
 * ============================================================ */

const result: ValidationResult = emailSchema.validate('a@b.co');

const _valid:   boolean             = result.valid;
const _error:   string | null       = result.error;
const _errors:  string[]            = result.errors;
const _details: ValidationIssue[]   = result.details;
const _value:   unknown             = result.value;

void _valid; void _error; void _errors; void _details; void _value;

/* ============================================================
 * 10. Schema classes exported
 * ============================================================ */

const _isString:  StringSchema        = V.string()       as StringSchema;
const _isNumber:  NumberSchema        = V.number()       as NumberSchema;
const _isBoolean: BooleanSchema       = V.boolean()      as BooleanSchema;
const _isDate:    DateSchema          = V.date()         as DateSchema;
const _isArray:   ArraySchema         = V.array()        as ArraySchema;
const _isObject:  ObjectSchema        = V.object({})     as ObjectSchema;
const _isAlt:     AlternativesSchema  = V.alternatives() as AlternativesSchema;
const _isAny:     AnySchema           = V.any()          as AnySchema;
const _isRef:     Ref                 = V.ref('x')       as Ref;

void _isString; void _isNumber; void _isBoolean; void _isDate;
void _isArray; void _isObject; void _isAlt; void _isAny; void _isRef;

/* ============================================================
 * 11. Helper function types
 * ============================================================ */

const _rule:   (val: unknown) => true | string                  = rule(emailSchema);
const _rules:  Array<(val: unknown) => true | string>           = rules(emailSchema);
const _ruleA:  (val: unknown) => Promise<true | string>         = ruleAsync(emailSchema);
const _rulesA: Array<(val: unknown) => Promise<true | string>>  = rulesAsync(emailSchema);

void _rule; void _rules; void _ruleA; void _rulesA;

/* ============================================================
 * 12. Locale API
 * ============================================================ */

const _msgs: LocaleMessages = locales.en;
void _msgs;

const _localeName:  string   = getLocale();
const _allLocales:  string[] = getLocales();
void _localeName; void _allLocales;

setLocale('en');
config({ locale: 'en' });
addLocale('custom', { required: 'REQUIRED' });

/* ============================================================
 * 13. prettifyError
 * ============================================================ */

const _pretty: string = prettifyError(result);
void _pretty;

/* ============================================================
 * 14. presets — form presets carry their exact shape
 * ============================================================ */

const loginSchema = presets.loginForm();
type Login = V.Infer<typeof loginSchema>;

type _assertLogin = Login extends { email: string; password: string }
  ? true
  : never;
const _loginIsTyped: _assertLogin = true;
void _loginIsTyped;

const registerSchema = presets.registerForm();
type Register = V.Infer<typeof registerSchema>;
type _assertRegister = Register extends {
  fullName: string;
  email: string;
  password: string;
  confirm: string;
  age: number;
  role: string;
  terms: boolean;
}
  ? true
  : never;
const _registerIsTyped: _assertRegister = true;
void _registerIsTyped;

const userFormSchema = presets.userForm();
type UserForm = V.Infer<typeof userFormSchema>;
type _assertUserForm = UserForm extends {
  email: string;
  password: string;
  fullName: string;
  age: number;
  role: string;
}
  ? true
  : never;
const _userFormIsTyped: _assertUserForm = true;
void _userFormIsTyped;

const _rulesMap = presets.toRulesMap(userFormSchema);

type _assertRulesMap = typeof _rulesMap extends Record<
  string,
  Array<(val: unknown) => true | string>
>
  ? true
  : never;
const _rulesMapIsTyped: _assertRulesMap = true;
void _rulesMapIsTyped;

/* ============================================================
 * 15. Named V export equals default
 * ============================================================ */

type _assertSameV = typeof namedV extends typeof V ? true : never;
const _vIsSame: _assertSameV = true;
void _vIsSame;

/* ============================================================
 * 16. ref()
 * ============================================================ */

const _ref1: Ref = ref('a');
const _ref2: Ref = ref('a', { context: true });
const _ref3: Ref = ref('a', { map: (x) => x });
void _ref1; void _ref2; void _ref3;

/* ============================================================
 * Module marker — no runtime code in this file
 * ============================================================ */

export {};
