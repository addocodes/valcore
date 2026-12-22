/**
 * Valcore — TypeScript declarations.
 *
 * 1.1.0 type fixes:
 *   - `Schema<In, Out>` is generic over input/output; every schema class
 *     is generic over its output so `Infer<S>` can extract it.
 *   - `.transform(fn)` returns `Schema<In, ReturnType<fn>>`.
 *   - `ObjectSchema<Shape>` carries the shape as a type parameter so
 *     `Infer<ObjectSchema<{ email: StringSchema }>>` = `{ email: string }`.
 *   - `ArraySchema<Item>` carries the item schema so `Infer` yields `Infer<Item>[]`.
 *   - `AlternativesSchema<Tries>` carries a readonly tuple of candidates so
 *     `Infer` yields a union of their outputs; `.try(...)` extends the tuple
 *     with a fresh generic (`Schemas extends readonly Schema[]`) so repeated
 *     `.try()` calls work.
 *   - `Presets` declares each form preset to return an `ObjectSchema<Shape>`
 *     with the exact field shape, so `V.Infer<presets.loginForm()>` is
 *     `{ email: string; password: string }`, not `{ [k: string]: any }`.
 *   - `~standard.validate()` correctly returns a union of `{ value }` / `{ issues }`
 *     and (for async schemas) `Promise<…>`; issues use the Standard Schema V1
 *     shape `{ message; path?: PropertyKey[] }` (not `ValidationIssue`).
 */

/* ============================================================
 * Core types
 * ============================================================ */

export interface ValidationIssue {
  path?: string;
  code?: string;
  message: string;
}

export interface ValidationResult<T = any> {
  valid: boolean;
  error: string | null;
  errors: string[];
  details: ValidationIssue[];
  value: T;
  failedOver?: boolean;
}

export interface ValidateContext {
  parent?: any;
  path?: string;
  context?: any;
}

export type CustomValidatorFn = (
  value: any,
  ctx: ValidateContext,
) => boolean | string | Promise<boolean | string>;

export type ExternalValidatorFn = (
  value: any,
  ctx: ValidateContext,
) => boolean | string | Promise<boolean | string>;

export interface RefOptions {
  context?: boolean;
  parent?: boolean;
  map?: (value: any) => any;
}

export declare class Ref {
  constructor(path: string, options?: RefOptions);
  readonly path: string;
  readonly options: RefOptions;
  resolve(ctx: ValidateContext): any;
}

export declare function ref(path: string, options?: RefOptions): Ref;

/* ============================================================
 * Standard Schema V1 — spec-compliant issue shape
 * ============================================================ */

/** Standard Schema V1 issue shape — `path` is an array of keys, no `code`. */
export interface StandardSchemaIssue {
  readonly message: string;
  readonly path?: ReadonlyArray<PropertyKey> | undefined;
}

export interface StandardSchemaV1<Input = any, Output = any> {
  readonly '~standard': {
    readonly version: 1;
    readonly vendor: 'valcore';
    validate(value: unknown):
      | { readonly value: Output }
      | { readonly issues: ReadonlyArray<StandardSchemaIssue> }
      | Promise<
          | { readonly value: Output }
          | { readonly issues: ReadonlyArray<StandardSchemaIssue> }
        >;
    readonly jsonSchema: Record<string, any>;
  };
}

/* ============================================================
 * Base Schema — generic over input and output
 * ============================================================ */

export declare class Schema<In = any, Out = In>
  implements StandardSchemaV1<In, Out>
{
  /** @internal — phantom fields; carry the type parameters for inference. */
  readonly _input?: In;
  readonly _output?: Out;

  required(message?: string): this;
  optional(): Schema<In, Out | undefined>;
  default(value: Out | ((parent: any, ctx: ValidateContext) => Out)): Schema<In, Out>;
  failover(value: Out | (() => Out)): Schema<In, Out>;
  label(name: string): this;
  allowNull(): Schema<In, Out | null>;
  allowEmptyString(): Schema<In, Out | ''>;
  abortEarly(enabled?: boolean): this;
  errorCode(code: string): this;
  custom(fn: CustomValidatorFn, message?: string): this;
  external(fn: ExternalValidatorFn): this;

  /** Transform the value. Returns a schema whose output is `ReturnType<fn>`. */
  transform<Out2>(fn: (value: Out) => Out2): Schema<In, Out2>;

  when(
    ref: string | Ref,
    options: {
      is?: any;
      not?: any;
      then?: (schema: this) => this;
      otherwise?: (schema: this) => this;
    },
  ): this;

  whenContext(
    fn: (context: any, ctx: ValidateContext) => boolean,
    options: {
      then?: (schema: this) => this;
      otherwise?: (schema: this) => this;
    },
  ): this;

  compile(): this;
  toJSONSchema(): Record<string, any>;

  validate(value: unknown, ctx?: ValidateContext): ValidationResult<Out>;
  validateAsync(value: unknown, ctx?: ValidateContext): Promise<ValidationResult<Out>>;
  isValid(value: unknown, ctx?: ValidateContext): boolean;
  isValidAsync(value: unknown, ctx?: ValidateContext): Promise<boolean>;

  readonly '~standard': StandardSchemaV1<In, Out>['~standard'];
}

/* ============================================================
 * StringSchema — input: string, output: Out (default string)
 * ============================================================ */

export interface WordsConfig {
  min?: number;
  max?: number;
  message?: string;
  split?: RegExp;
}
export interface HexOptions {
  byteAligned?: boolean;
}
export interface Base64Options {
  paddingRequired?: boolean;
}
export interface IpOptions {
  version?: ('ipv4' | 'ipv6')[];
  cidr?: 'required' | 'forbidden' | 'optional';
}
export interface UriOptions {
  scheme?: string | string[];
  allowRelative?: boolean;
  relativeOnly?: boolean;
}
export interface DomainOptions {
  minDomainSegments?: number;
}

export declare class StringSchema<Out = string> extends Schema<string, Out> {
  words(config?: true | number | WordsConfig, message?: string): this;
  word(config?: true | number | WordsConfig): this;
  splitBy(regex: RegExp): this;
  wordPattern(regex: RegExp, message?: string): this;
  trim(): this;
  lowercase(): this;
  uppercase(): this;
  min(n: number, message?: string): this;
  max(n: number, message?: string): this;
  length(n: number, message?: string): this;
  strMin(n: number, message?: string): this;
  strMax(n: number, message?: string): this;
  pattern(regex: RegExp, message?: string): this;
  email(message?: string): this;
  url(message?: string): this;
  uuid(message?: string): this;
  alphanum(message?: string): this;
  creditCard(message?: string): this;
  hex(options?: HexOptions, message?: string): this;
  base64(options?: Base64Options, message?: string): this;
  dataUri(message?: string): this;
  ip(options?: IpOptions, message?: string): this;
  uri(options?: UriOptions, message?: string): this;
  domain(options?: DomainOptions, message?: string): this;
  valid(...values: string[]): this;
  invalid(...values: string[]): this;
  in(values: string[], message?: string): this;
  notIn(values: string[]): this;
  password(minLength?: number, message?: string): this;
}

/* ============================================================
 * NumberSchema — input/output: number
 * ============================================================ */

export declare class NumberSchema<Out = number> extends Schema<number, Out> {
  min(n: number | Ref, message?: string): this;
  max(n: number | Ref, message?: string): this;
  greater(n: number | Ref, message?: string): this;
  less(n: number | Ref, message?: string): this;
  integer(message?: string): this;
  positive(message?: string): this;
  negative(message?: string): this;
  multiple(n: number, message?: string): this;
  precision(n: number, message?: string): this;
  port(message?: string): this;
  greaterRef(path: string | Ref, message?: string): this;
  lessRef(path: string | Ref, message?: string): this;
}

/* ============================================================
 * BooleanSchema — input/output: boolean
 * ============================================================ */

export declare class BooleanSchema<Out = boolean> extends Schema<boolean, Out> {
  strict(): this;
  truthy(...values: any[]): this;
  falsy(...values: any[]): this;
}

/* ============================================================
 * DateSchema — input/output: Date
 * ============================================================ */

export declare class DateSchema<Out = Date> extends Schema<Date, Out> {
  min(date: Date | string | Ref, message?: string): this;
  max(date: Date | string | Ref, message?: string): this;
  greater(date: Date | string | Ref, message?: string): this;
  less(date: Date | string | Ref, message?: string): this;
  past(message?: string): this;
  future(message?: string): this;
  iso(message?: string): this;
  timestamp(message?: string): this;
  format(fmt: string, message?: string): this;
}

/* ============================================================
 * ArraySchema — carries the item schema type
 * ============================================================ */

export declare class ArraySchema<Item extends Schema<any, any> = Schema<any, any>>
  extends Schema<Array<Infer<Item>>, Array<Infer<Item>>>
{
  items<S extends Schema<any, any>>(schema: S): ArraySchema<S>;
  orderedItems(schemas: Schema<any, any>[]): this;
  min(n: number, message?: string): this;
  max(n: number, message?: string): this;
  length(n: number, message?: string): this;
  unique(message?: string): this;
}

/* ============================================================
 * ObjectSchema — carries the shape as a type parameter
 * ============================================================ */

export type ObjectShape = Record<string, Schema<any, any>>;

export declare class ObjectSchema<Shape extends ObjectShape = ObjectShape>
  extends Schema<
    { [K in keyof Shape]: Infer<Shape[K]> },
    { [K in keyof Shape]: Infer<Shape[K]> }
  >
{
  constructor(shape?: Shape);
  readonly _shape: Shape;
  keys<NewShape extends ObjectShape>(shape: NewShape): ObjectSchema<NewShape>;
  unknown(allow?: boolean): this;
  stripUnknown(): this;
  strict(): this;
  dependency(key: string, requires: string | string[], message?: string): this;
  rename(from: string, to: string): this;
}

/* ============================================================
 * AlternativesSchema — carries a readonly tuple of candidates
 * ============================================================ */

export declare class AlternativesSchema<
  Tries extends readonly Schema<any, any>[] = readonly [],
> extends Schema<Infer<Tries[number]>, Infer<Tries[number]>> {
  try<Schemas extends readonly Schema<any, any>[]>(
    ...schemas: Schemas
  ): AlternativesSchema<readonly [...Tries, ...Schemas]>;
}

/* ============================================================
 * AnySchema — output: any
 * ============================================================ */

export declare class AnySchema<Out = any> extends Schema<any, Out> {
  valid(...values: any[]): this;
  invalid(...values: any[]): this;
}

/* ============================================================
 * Type inference — reads the phantom `_output`/`_input` fields
 * ============================================================ */

export type Infer<S> =
  S extends Schema<any, infer Out> ? Out :
  never;

export type InferInput<S> =
  S extends Schema<infer In, any> ? In :
  never;

export type InferOutput<S> = Infer<S>;

/* ============================================================
 * Rule helpers / prettify / i18n
 * ============================================================ */

export declare function rule(schema: Schema<any, any>): (value: any) => true | string;
export declare function rules(schema: Schema<any, any>): ((value: any) => true | string)[];
export declare function ruleAsync(schema: Schema<any, any>): (value: any) => Promise<true | string>;
export declare function rulesAsync(schema: Schema<any, any>): ((value: any) => Promise<true | string>)[];

export declare function prettifyError(result: ValidationResult): string;

export interface LocaleMessages {
  [key: string]: string;
}
export declare const locales: Record<string, LocaleMessages>;
export declare function config(opts: { locale?: string }): void;
export declare function setLocale(name: string): void;
export declare function getLocale(): string;
export declare function addLocale(name: string, messages: LocaleMessages): LocaleMessages;
export declare function getLocales(): string[];

/* ============================================================
 * Layer 1 adapters
 * ============================================================ */

export interface BindOptions {
  value?: any;
  id?: string;
  abortEarly?: boolean;
  label?: string;
  transform?: (v: any) => any;
}

export interface BoundField<T = any> {
  validate(value: any): ValidationResult<T>;
  validateAsync(value: any): Promise<ValidationResult<T>>;
  rule(value: any): true | string;
  rules: ((value: any) => true | string)[];
  state: { value: any; error: string | null; errors: string[]; valid: boolean; touched: boolean };
  inputProps: Record<string, any>;
  errorProps: Record<string, any>;
  readonly error: string | null;
  readonly errors: string[];
  readonly valid: boolean;
}

export declare function bind<S extends Schema<any, any>>(
  schema: S,
  options?: BindOptions,
): BoundField<Infer<S>>;

export declare function validate<S extends Schema<any, any>>(
  schema: S,
  value: unknown,
  ctx?: ValidateContext,
): ValidationResult<Infer<S>>;

export declare function validateAsync<S extends Schema<any, any>>(
  schema: S,
  value: unknown,
  ctx?: ValidateContext,
): Promise<ValidationResult<Infer<S>>>;

export interface VueAdapterOptions {
  label?: string;
  abortEarly?: boolean;
  ui?: string;
  vue?: { computed: (fn: () => any) => any };
}
export interface VueAdapter<T = any> extends BoundField<T> {
  value: any;
  check(value: any): ValidationResult<T>;
}
export declare function forVue<S extends Schema<any, any>>(
  schema: S,
  valueRef: { value: any },
  options?: VueAdapterOptions,
): VueAdapter<Infer<S>>;

export interface ReactAdapterOptions {
  label?: string;
  abortEarly?: boolean;
  ui?: string;
  onChange?: (v: any) => void;
}
export interface ReactAdapter<T = any> {
  state: { value: any; error: string | null; errors: string[]; valid: boolean };
  validate(value: any): ValidationResult<T>;
  validateAsync(value: any): Promise<ValidationResult<T>>;
  readonly error: string | null;
  readonly errors: string[];
  readonly valid: boolean;
  onChange(e: any): void;
  onBlur(e: any): void;
  inputProps: Record<string, any>;
  errorProps: Record<string, any>;
}
export declare function forReact<S extends Schema<any, any>>(
  schema: S,
  value: any,
  options?: ReactAdapterOptions,
): ReactAdapter<Infer<S>>;

export interface SvelteStore<T = any> {
  subscribe(
    fn: (state: {
      value: any;
      valid: boolean;
      error: string | null;
      errors: string[];
      details: ValidationIssue[];
      value: T;
    }) => void,
  ): () => void;
  set(value: any): void;
  update(fn: (value: any) => any): any;
  setAsync(value: any): Promise<void>;
  readonly value: any;
  readonly error: string | null;
  readonly errors: string[];
  readonly valid: boolean;
  readonly inputProps: Record<string, any>;
}
export declare function forSvelte<S extends Schema<any, any>>(
  schema: S,
  options?: BindOptions & { ui?: string },
): SvelteStore<Infer<S>>;

export interface SolidAdapter<T = any> {
  value: any;
  readonly error: string | null;
  readonly errors: string[];
  readonly valid: boolean;
  validate(value: any): ValidationResult<T>;
  validateAsync(value: any): Promise<ValidationResult<T>>;
  set(value: any): void;
  inputProps(): Record<string, any>;
  errorProps(): Record<string, any>;
}
export declare function forSolid<S extends Schema<any, any>>(
  schema: S,
  valueSignal: [() => any, (v: any) => void],
  options?: BindOptions & { ui?: string },
): SolidAdapter<Infer<S>>;

export interface AngularError {
  valcore: { error: string | null; errors: string[] };
}
export interface AngularAdapter {
  validate(control: { value: any }): AngularError | null;
  validatorFn(): (control: { value: any }) => AngularError | null;
  validateAsync(): (control: { value: any }) => Promise<AngularError | null>;
  groupValidatorFn(): (
    group: { controls: Record<string, { value: any }> },
  ) => AngularError | null;
}
export declare function forAngular<S extends Schema<any, any>>(
  schema: S,
  options?: BindOptions & { ui?: string },
): AngularAdapter;

export interface AlpineAdapter {
  validate(value: any): true | string;
  xData(initialValue?: any): {
    value: any;
    error: string | null;
    errors: string[];
    valid: boolean;
    validate(): boolean;
    validateAsync(): Promise<boolean>;
    init(): void;
  };
  xModel(): Record<string, string>;
}
export declare function forAlpine<S extends Schema<any, any>>(
  schema: S,
  options?: BindOptions & { ui?: string },
): AlpineAdapter;

export interface VanillaAdapter {
  validate(): void;
  validateAsync(): Promise<void>;
  destroy(): void;
}
export declare function forVanilla<S extends Schema<any, any>>(
  schema: S,
  inputEl: HTMLElement,
  options?: BindOptions & { ui?: string },
): VanillaAdapter;

export type Framework =
  | 'vue'
  | 'react'
  | 'svelte'
  | 'solid'
  | 'angular'
  | 'alpine'
  | 'vanilla';
export declare function detectFramework(scope?: any): Framework;

export interface AdapterOptions extends BindOptions {
  framework?: Framework;
}
export declare function adapter<S extends Schema<any, any>>(
  schema: S,
  valueOrRef: any,
  options?: AdapterOptions,
): any;

export interface Adapters {
  bind: typeof bind;
  validate: typeof validate;
  validateAsync: typeof validateAsync;
  rule: typeof rule;
  rules: typeof rules;
  ruleAsync: typeof ruleAsync;
  rulesAsync: typeof rulesAsync;
  forVue: typeof forVue;
  forReact: typeof forReact;
  forSvelte: typeof forSvelte;
  forSolid: typeof forSolid;
  forAngular: typeof forAngular;
  forAlpine: typeof forAlpine;
  forVanilla: typeof forVanilla;
  detectFramework: typeof detectFramework;
  adapter: typeof adapter;
}

/* ============================================================
 * Layer 2 integrations — Vue 3
 * ============================================================ */

export declare function quasar<S extends Schema<any, any>>(schema: S, valueRef: { value: any }, options?: VueAdapterOptions): VueAdapter<Infer<S>>;
export declare function vuetify<S extends Schema<any, any>>(schema: S, valueRef: { value: any }, options?: VueAdapterOptions): VueAdapter<Infer<S>>;
export declare function primevue<S extends Schema<any, any>>(schema: S, valueRef: { value: any }, options?: VueAdapterOptions): VueAdapter<Infer<S>>;
export declare function elementPlus<S extends Schema<any, any>>(schema: S, valueRef: { value: any }, options?: VueAdapterOptions): VueAdapter<Infer<S>>;
export declare function nuxtUI<S extends Schema<any, any>>(schema: S, valueRef: { value: any }, options?: VueAdapterOptions): VueAdapter<Infer<S>>;
export declare function antDesignVue<S extends Schema<any, any>>(schema: S, valueRef: { value: any }, options?: VueAdapterOptions): VueAdapter<Infer<S>>;
export declare function rekaUI<S extends Schema<any, any>>(schema: S, valueRef: { value: any }, options?: VueAdapterOptions): VueAdapter<Infer<S>>;

/* ============================================================
 * Layer 2 integrations — React
 * ============================================================ */

export declare function mui<S extends Schema<any, any>>(schema: S, value: any, options?: ReactAdapterOptions): ReactAdapter<Infer<S>>;
export declare function shadcn<S extends Schema<any, any>>(schema: S, value: any, options?: ReactAdapterOptions): ReactAdapter<Infer<S>>;
export declare function mantine<S extends Schema<any, any>>(schema: S, value: any, options?: ReactAdapterOptions): ReactAdapter<Infer<S>>;
export declare function chakra<S extends Schema<any, any>>(schema: S, value: any, options?: ReactAdapterOptions): ReactAdapter<Infer<S>>;
export declare function antd<S extends Schema<any, any>>(schema: S, value: any, options?: ReactAdapterOptions): ReactAdapter<Infer<S>>;
export declare function headlessUI<S extends Schema<any, any>>(schema: S, value: any, options?: ReactAdapterOptions): ReactAdapter<Infer<S>>;
export declare function radix<S extends Schema<any, any>>(schema: S, value: any, options?: ReactAdapterOptions): ReactAdapter<Infer<S>>;
export declare function reactBootstrap<S extends Schema<any, any>>(schema: S, value: any, options?: ReactAdapterOptions): ReactAdapter<Infer<S>>;

/* ============================================================
 * Layer 2 integrations — Angular / Svelte / Solid / other
 * ============================================================ */

export declare function angularMaterial<S extends Schema<any, any>>(schema: S, options?: BindOptions): AngularAdapter;
export declare function primeNG<S extends Schema<any, any>>(schema: S, options?: BindOptions): AngularAdapter;
export declare function ngZorro<S extends Schema<any, any>>(schema: S, options?: BindOptions): AngularAdapter;
export declare function angularCDK<S extends Schema<any, any>>(schema: S, options?: BindOptions): AngularAdapter;

export declare function shadcnSvelte<S extends Schema<any, any>>(schema: S, options?: BindOptions): SvelteStore<Infer<S>>;
export declare function skeleton<S extends Schema<any, any>>(schema: S, options?: BindOptions): SvelteStore<Infer<S>>;
export declare function flowbiteSvelte<S extends Schema<any, any>>(schema: S, options?: BindOptions): SvelteStore<Infer<S>>;
export declare function bitsUI<S extends Schema<any, any>>(schema: S, options?: BindOptions): SvelteStore<Infer<S>>;

export declare function parkUI<S extends Schema<any, any>>(schema: S, valueSignal: [() => any, (v: any) => void], options?: BindOptions): SolidAdapter<Infer<S>>;
export declare function kobalte<S extends Schema<any, any>>(schema: S, valueSignal: [() => any, (v: any) => void], options?: BindOptions): SolidAdapter<Infer<S>>;
export declare function corvu<S extends Schema<any, any>>(schema: S, valueSignal: [() => any, (v: any) => void], options?: BindOptions): SolidAdapter<Infer<S>>;
export declare function suid<S extends Schema<any, any>>(schema: S, valueSignal: [() => any, (v: any) => void], options?: BindOptions): SolidAdapter<Infer<S>>;

export declare function forPreact<S extends Schema<any, any>>(schema: S, value: any, options?: ReactAdapterOptions): ReactAdapter<Infer<S>>;
export declare function alpine<S extends Schema<any, any>>(schema: S, options?: BindOptions): AlpineAdapter;
export declare function vanilla<S extends Schema<any, any>>(schema: S, inputEl: HTMLElement, options?: BindOptions): VanillaAdapter;

/* ============================================================
 * Layer 2 integrations — backend
 * ============================================================ */

export interface ExpressOptions {
  source?: 'body' | 'query' | 'params';
  status?: number;
}

export interface BackendMiddleware {
  (req: any, res: any, next: () => void): Promise<any>;
}

export declare function express<S extends Schema<any, any>>(schema: S, options?: ExpressOptions): BackendMiddleware;
export declare function fastify<S extends Schema<any, any>>(schema: S, options?: { status?: number }): (request: any, reply: any) => Promise<any>;
export declare function hono<S extends Schema<any, any>>(schema: S, options?: { status?: number }): (c: any, next: () => Promise<void>) => Promise<any>;
export declare function koa<S extends Schema<any, any>>(schema: S, options?: { status?: number }): (ctx: any, next: () => Promise<void>) => Promise<any>;
export declare function nest<S extends Schema<any, any>>(schema: S, options?: { status?: number }): (value: any) => Promise<any>;
export declare function next<S extends Schema<any, any>>(
  schema: S,
  handler: (req: any, validated: Infer<S>, ctx?: any) => any,
  options?: { status?: number },
): (req: any, ctx?: any) => Promise<any>;
export declare function remix<S extends Schema<any, any>>(
  schema: S,
  handler: (validated: Infer<S>, args?: any) => any,
  options?: { status?: number },
): (args: any) => Promise<any>;
export declare function nuxt<S extends Schema<any, any>>(
  schema: S,
  handler: (validated: Infer<S>, event?: any) => any,
  options?: { status?: number },
): (event: any) => Promise<any>;
export declare function deno<S extends Schema<any, any>>(schema: S, options?: any): S;
export declare function bun<S extends Schema<any, any>>(schema: S, options?: any): S;

/* ============================================================
 * Presets — field presets + form presets with exact shapes
 * ============================================================ */

export interface Presets {
  email: StringSchema;
  password: StringSchema;
  fullName: StringSchema;
  firstName: StringSchema;
  lastName: StringSchema;
  username: StringSchema;
  age: NumberSchema;
  role: StringSchema;
  phone: StringSchema;
  url: StringSchema;
  uuid: StringSchema;
  website: StringSchema;
  notes: StringSchema;
  slug: StringSchema;
  token: StringSchema;
  pin: StringSchema;
  otp: StringSchema;
  dob: DateSchema;
  country: StringSchema;
  postalCode: StringSchema;
  addressLine: StringSchema;
  city: StringSchema;
  state: StringSchema;
  terms: BooleanSchema;

  loginForm(overrides?: ObjectShape): ObjectSchema<{
    email: StringSchema;
    password: StringSchema;
  }>;
  registerForm(overrides?: ObjectShape): ObjectSchema<{
    fullName: StringSchema;
    email: StringSchema;
    password: StringSchema;
    confirm: StringSchema;
    age: NumberSchema;
    role: StringSchema;
    terms: BooleanSchema;
  }>;
  signupForm(overrides?: ObjectShape): ObjectSchema<{
    fullName: StringSchema;
    email: StringSchema;
    password: StringSchema;
    confirm: StringSchema;
    age: NumberSchema;
    role: StringSchema;
    terms: BooleanSchema;
  }>;
  resetPasswordForm(overrides?: ObjectShape): ObjectSchema<{
    email: StringSchema;
  }>;
  changePasswordForm(overrides?: ObjectShape): ObjectSchema<{
    current: StringSchema;
    password: StringSchema;
    confirm: StringSchema;
  }>;
  profileForm(overrides?: ObjectShape): ObjectSchema<{
    fullName: StringSchema;
    email: StringSchema;
    phone: StringSchema;
    website: StringSchema;
    notes: StringSchema;
  }>;
  addressForm(overrides?: ObjectShape): ObjectSchema<{
    addressLine: StringSchema;
    city: StringSchema;
    state: StringSchema;
    postalCode: StringSchema;
    country: StringSchema;
  }>;
  contactForm(overrides?: ObjectShape): ObjectSchema<{
    name: StringSchema;
    email: StringSchema;
    subject: StringSchema;
    message: StringSchema;
  }>;
  otpForm(overrides?: ObjectShape): ObjectSchema<{
    otp: StringSchema;
  }>;
  twoFactorForm(overrides?: ObjectShape): ObjectSchema<{
    otp: StringSchema;
    remember: BooleanSchema;
  }>;
  checkoutForm(overrides?: ObjectShape): ObjectSchema<{
    fullName: StringSchema;
    email: StringSchema;
    phone: StringSchema;
    cardNumber: StringSchema;
    cardExpiry: StringSchema;
    cardCvc: StringSchema;
    addressLine: StringSchema;
    city: StringSchema;
    postalCode: StringSchema;
    country: StringSchema;
  }>;
  apiKeyForm(overrides?: ObjectShape): ObjectSchema<{
    label: StringSchema;
    token: StringSchema;
    expiresAt: DateSchema;
  }>;

  userShape(): ObjectShape;
  userForm(overrides?: ObjectShape): ObjectSchema<{
    email: StringSchema;
    password: StringSchema;
    fullName: StringSchema;
    age: NumberSchema;
    role: StringSchema;
  }>;

  toRulesMap(shapeOrSchema: ObjectShape | ObjectSchema): Record<string, ((value: any) => true | string)[]>;
  toAsyncRulesMap(shapeOrSchema: ObjectShape | ObjectSchema): Record<string, ((value: any) => Promise<true | string>)[]>;
}

/* ============================================================
 * Mini re-exports
 * ============================================================ */

export * from './mini.js';

/* ============================================================
 * V factory
 * ============================================================ */

export interface VFactory {
  string(): StringSchema;
  number(): NumberSchema;
  boolean(): BooleanSchema;
  date(): DateSchema;
  array<Item extends Schema<any, any> = Schema<any, any>>(item?: Item): ArraySchema<Item>;
  object<Shape extends ObjectShape>(shape?: Shape): ObjectSchema<Shape>;
  alternatives<Tries extends readonly Schema<any, any>[] = readonly []>(
    ...schemas: Tries
  ): AlternativesSchema<Tries>;
  any(): AnySchema;
  ref(path: string, options?: RefOptions): Ref;

  rule(schema: Schema<any, any>): (value: any) => true | string;
  rules(schema: Schema<any, any>): ((value: any) => true | string)[];
  ruleAsync(schema: Schema<any, any>): (value: any) => Promise<true | string>;
  rulesAsync(schema: Schema<any, any>): ((value: any) => Promise<true | string>)[];
  toQuasarRules(schema: Schema<any, any>): ((value: any) => true | string)[];

  validate: typeof validate;
  validateAsync: typeof validateAsync;
  bind: typeof bind;
  forVue: typeof forVue;
  forReact: typeof forReact;
  forSvelte: typeof forSvelte;
  forSolid: typeof forSolid;
  forAngular: typeof forAngular;
  forAlpine: typeof forAlpine;
  forVanilla: typeof forVanilla;
  adapter: typeof adapter;
  detectFramework: typeof detectFramework;
  adapters: Adapters;

  quasar: typeof quasar;
  vuetify: typeof vuetify;
  primevue: typeof primevue;
  elementPlus: typeof elementPlus;
  nuxtUI: typeof nuxtUI;
  antDesignVue: typeof antDesignVue;
  rekaUI: typeof rekaUI;
  mui: typeof mui;
  shadcn: typeof shadcn;
  mantine: typeof mantine;
  chakra: typeof chakra;
  antd: typeof antd;
  headlessUI: typeof headlessUI;
  radix: typeof radix;
  reactBootstrap: typeof reactBootstrap;
  angularMaterial: typeof angularMaterial;
  primeNG: typeof primeNG;
  ngZorro: typeof ngZorro;
  angularCDK: typeof angularCDK;
  shadcnSvelte: typeof shadcnSvelte;
  skeleton: typeof skeleton;
  flowbiteSvelte: typeof flowbiteSvelte;
  bitsUI: typeof bitsUI;
  parkUI: typeof parkUI;
  kobalte: typeof kobalte;
  corvu: typeof corvu;
  suid: typeof suid;
  forPreact: typeof forPreact;
  alpine: typeof alpine;
  vanilla: typeof vanilla;

  express: typeof express;
  fastify: typeof fastify;
  hono: typeof hono;
  koa: typeof koa;
  nest: typeof nest;
  next: typeof next;
  remix: typeof remix;
  nuxt: typeof nuxt;
  deno: typeof deno;
  bun: typeof bun;

  config: typeof config;
  setLocale: typeof setLocale;
  getLocale: typeof getLocale;
  addLocale: typeof addLocale;
  getLocales: typeof getLocales;
  prettifyError: typeof prettifyError;

  presets: Presets;

  assert<S extends Schema<any, any>>(schema: S, value: unknown): Infer<S>;
  assertAsync<S extends Schema<any, any>>(schema: S, value: unknown): Promise<Infer<S>>;

  Ref: typeof Ref;
  Schema: typeof Schema;
  StringSchema: typeof StringSchema;
  NumberSchema: typeof NumberSchema;
  BooleanSchema: typeof BooleanSchema;
  DateSchema: typeof DateSchema;
  ArraySchema: typeof ArraySchema;
  ObjectSchema: typeof ObjectSchema;
  AlternativesSchema: typeof AlternativesSchema;
  AnySchema: typeof AnySchema;
}

export declare const V: VFactory;
export declare const presets: Presets;
export declare function createPresets(V: VFactory): Presets;

/* Namespace merge: lets users write `V.Infer<typeof schema>` alongside the value import. */
export declare namespace V {
  export type Infer<S> = import('./index.js').Infer<S>;
  export type InferInput<S> = import('./index.js').InferInput<S>;
  export type InferOutput<S> = import('./index.js').InferOutput<S>;
}

export default V;
