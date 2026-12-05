/**
 * TypeScript type-checking test.
 * Run: npx tsc --noEmit --strict test/test-types.ts
 *
 * This file should COMPILE CLEANLY. It verifies the .d.ts matches the runtime.
 * No runtime tests here — just type inference.
 */
import V, {
  V as namedV,
  ValidationResult,
  ValidateContext,
  StringSchema,
  NumberSchema,
  BooleanSchema,
  DateSchema,
  ArraySchema,
  ObjectSchema,
  AlternativesSchema,
  AnySchema,
  Ref,
  rule,
  rules,
  ruleAsync,
  rulesAsync,
} from '../src/index.js';

/* ---------- factory return types ---------- */
const s: StringSchema = V.string();
const n: NumberSchema = V.number();
const b: BooleanSchema = V.boolean();
const d: DateSchema = V.date();
const a: ArraySchema = V.array();
const o: ObjectSchema = V.object({ name: V.string() });
const alt: AlternativesSchema = V.alternatives().try(V.string(), V.number());
const any: AnySchema = V.any();
const ref: Ref = V.ref('someField');

/* ---------- chain preserves subclass ---------- */
const s2: StringSchema = V.string().required().min(2).email().label('Email');
const n2: NumberSchema = V.number().required().integer().min(0).max(100);
const b2: BooleanSchema = V.boolean().strict().truthy(true);
const d2: DateSchema = V.date().required().past();
const a2: ArraySchema = V.array().items(V.string()).min(1).unique();

/* ---------- result types ---------- */
const r1: ValidationResult<string> = s2.validate('test@example.com');
const r2: ValidationResult<number> = n2.validate(42);
const r3: ValidationResult<any> = o.validate({ name: 'x' });

/* ---------- result shape access ---------- */
if (!r1.valid) {
  const first: string | null = r1.error;
  const all: string[] = r1.errors;
  void first;
  void all;
} else {
  const val: string = r1.value;
  void val;
}

/* ---------- async results ---------- */
async function asyncCheck() {
  const s3 = V.string().required().email().external(async () => true);
  const res: ValidationResult<string> = await s3.validateAsync('a@b.co');
  void res;
}

/* ---------- custom validator ctx ---------- */
V.string().required().custom((value, ctx: ValidateContext) => {
  const password = ctx.parent?.password;
  return value === password || 'Passwords must match';
});

V.string().custom(async (value) => {
  const ok = await Promise.resolve(value !== 'taken');
  return ok;
}, 'Already taken');

/* ---------- refs ---------- */
const dateRange = V.object({
  startDate: V.date().required(),
  endDate: V.date().required().greater(V.ref('startDate')),
});

/* ---------- words ---------- */
const fullName: StringSchema = V.string()
  .required('Full name is required')
  .words({ min: 2, max: 4 })
  .min(2)
  .max(30)
  .wordPattern(/^[A-Za-z][A-Za-z'-]*$/, 'Invalid characters')
  .label('Full name');

void fullName;

/* ---------- format validators ---------- */
V.string().creditCard();
V.string().hex({ byteAligned: true });
V.string().base64({ paddingRequired: false });
V.string().dataUri();
V.string().ip({ version: ['ipv4'], cidr: 'forbidden' });
V.string().uri({ scheme: ['https'], allowRelative: false });
V.string().domain({ minDomainSegments: 2 });
V.string().password(8);

/* ---------- number cross-field ---------- */
V.number().greaterRef('min');
V.number().lessRef(V.ref('max'));

/* ---------- date format ---------- */
V.date().format('YYYY-MM-DD');

/* ---------- alternatives ---------- */
V.alternatives().try(
  V.string().uuid(),
  V.number().integer().positive()
);

/* ---------- any ---------- */
V.any().valid('a', 1, true);
V.any().invalid(null, undefined);

/* ---------- abortEarly ---------- */
const collect = V.object({ a: V.string(), b: V.string() }).abortEarly(false);
collect.validate({});

/* ---------- default / failover ---------- */
V.string().default('x');
V.number().min(100).failover(0);

/* ---------- object modifiers ---------- */
V.object({ name: V.string() })
  .unknown(true)
  .stripUnknown()
  .strict()
  .dependency('password', 'confirm', 'Confirm required')
  .rename('emailAddress', 'email');

/* ---------- Quasar rule helpers ---------- */
const syncRule: (value: any) => true | string = V.rule(s2);
const syncRules: ((value: any) => true | string)[] = V.rules(s2);
const asyncRule: (value: any) => Promise<true | string> = V.ruleAsync(s2);
const asyncRules: ((value: any) => Promise<true | string>)[] = V.rulesAsync(s2);
const quasarRules: ((value: any) => true | string)[] = V.toQuasarRules(s2);

void syncRule;
void syncRules;
void asyncRule;
void asyncRules;
void quasarRules;

/* ---------- standalone helper imports ---------- */
const standaloneRule = rule(s2);
const standaloneRules = rules(s2);
const standaloneRuleAsync = ruleAsync(s2);
const standaloneRulesAsync = rulesAsync(s2);

void standaloneRule;
void standaloneRules;
void standaloneRuleAsync;
void standaloneRulesAsync;

/* ---------- named V matches default ---------- */
const sameFactory: typeof V = namedV;
void sameFactory;

/* ---------- class re-exports on V ---------- */
const refClass: typeof Ref = V.Ref;
void refClass;

/* ---------- assert helpers ---------- */
const validatedEmail: string = V.assert<string>(s2, 'a@b.co');
void validatedEmail;

async function assertAsyncCheck() {
  const v: string = await V.assertAsync<string>(s2, 'a@b.co');
  void v;
}

/* ---------- negative type checks (commented — these should NOT compile) ---------- */
// V.string().greater(5);        // ❌ greater() only on NumberSchema
// V.number().email();           // ❌ email() only on StringSchema
// V.string().items(V.string()); // ❌ items() only on ArraySchema
// V.boolean().min(0);           // ❌ min() not on BooleanSchema (base)

/* ---------- ensure no unused locals ---------- */
void s; void n; void b; void d; void a; void o; void alt; void any; void ref;
void s2; void n2; void b2; void d2; void a2;
void r1; void r2; void r3;
void asyncCheck;
void dateRange;
void asyncCheck;
void assertAsyncCheck;
void V.string().required().validate('x');
