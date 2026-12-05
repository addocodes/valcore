/**
 * Valcore — TypeScript declarations.
 */

/* ============================================================
 * Core types
 * ============================================================ */

export interface ValidationResult<T = any> {
  valid: boolean;
  error: string | null;
  errors: string[];
  value: T;
  failedOver?: boolean;
}

export interface ValidateContext {
  parent?: any;
  path?: string;
  context?: any;
}

export type RuleFn = (value: any, ctx: ValidateContext) => true | string | undefined | void;

export type CustomValidatorFn = (value: any, ctx: ValidateContext) => boolean | string | Promise<boolean | string>;
export type ExternalValidatorFn = (value: any, ctx: ValidateContext) => boolean | string | Promise<boolean | string>;

/* ============================================================
 * Ref
 * ============================================================ */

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
 * Base Schema
 * ============================================================ */

export declare class Schema {
  required(message?: string): this;
  optional(): this;
  default(value: any | ((parent: any, ctx: ValidateContext) => any)): this;
  failover(value: any | (() => any)): this;
  label(name: string): this;
  allowNull(): this;
  allowEmptyString(): this;
  abortEarly(enabled?: boolean): this;
  errorCode(code: string): this;
  custom(fn: CustomValidatorFn, message?: string): this;
  external(fn: ExternalValidatorFn): this;
  transform(fn: (value: any) => any): this;
  when(
    ref: string | Ref,
    options: { is?: any; not?: any; then?: (schema: any) => any; otherwise?: (schema: any) => any }
  ): this;
  validate(value: any, ctx?: ValidateContext): ValidationResult;
  validateAsync(value: any, ctx?: ValidateContext): Promise<ValidationResult>;
  isValid(value: any, ctx?: ValidateContext): boolean;
  isValidAsync(value: any, ctx?: ValidateContext): Promise<boolean>;
}

/* ============================================================
 * String
 * ============================================================ */

export interface WordsConfig { min?: number; max?: number; message?: string; split?: RegExp; }
export interface HexOptions { byteAligned?: boolean; }
export interface Base64Options { paddingRequired?: boolean; }
export interface IpOptions { version?: ('ipv4' | 'ipv6')[]; cidr?: 'required' | 'forbidden' | 'optional'; }
export interface UriOptions { scheme?: string | string[]; allowRelative?: boolean; relativeOnly?: boolean; }
export interface DomainOptions { minDomainSegments?: number; }

export declare class StringSchema extends Schema {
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
  valid(...values: any[]): this;
  invalid(...values: any[]): this;
  in(values: any[], message?: string): this;
  notIn(values: any[]): this;
  password(minLength?: number, message?: string): this;
}

/* ============================================================
 * Number / Boolean / Date
 * ============================================================ */

export declare class NumberSchema extends Schema {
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

export declare class BooleanSchema extends Schema {
  strict(): this;
  truthy(...values: any[]): this;
  falsy(...values: any[]): this;
}

export declare class DateSchema extends Schema {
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
 * Array / Object / Alternatives / Any
 * ============================================================ */

export declare class ArraySchema extends Schema {
  items(schema: Schema): this;
  orderedItems(schemas: Schema[]): this;
  min(n: number, message?: string): this;
  max(n: number, message?: string): this;
  length(n: number, message?: string): this;
  unique(message?: string): this;
}

export type ObjectShape = Record<string, Schema>;

export declare class ObjectSchema extends Schema {
  constructor(shape?: ObjectShape);
  keys(shape: ObjectShape): this;
  unknown(allow?: boolean): this;
  stripUnknown(): this;
  strict(): this;
  dependency(key: string, requires: string | string[], message?: string): this;
  rename(from: string, to: string): this;
}

export declare class AlternativesSchema extends Schema {
  try(...schemas: Schema[]): this;
}

export declare class AnySchema extends Schema {
  valid(...values: any[]): this;
  invalid(...values: any[]): this;
}

/* ============================================================
 * Rule helpers
 * ============================================================ */

export declare function rule(schema: Schema): (value: any) => true | string;
export declare function rules(schema: Schema): ((value: any) => true | string)[];
export declare function ruleAsync(schema: Schema): (value: any) => Promise<true | string>;
export declare function rulesAsync(schema: Schema): ((value: any) => Promise<true | string>)[];

/* ============================================================
 * Adapters
 * ============================================================ */

export interface BindOptions {
  value?: any;
  id?: string;
  abortEarly?: boolean;
  label?: string;
  transform?: (v: any) => any;
}

export interface BoundField {
  validate(value: any): ValidationResult;
  validateAsync(value: any): Promise<ValidationResult>;
  rule(value: any): true | string;
  rules: ((value: any) => true | string)[];
  state: { value: any; error: string | null; errors: string[]; valid: boolean; touched: boolean };
  inputProps: Record<string, any>;
  errorProps: Record<string, any>;
  readonly error: string | null;
  readonly errors: string[];
  readonly valid: boolean;
}

export declare function bind(schema: Schema, options?: BindOptions): BoundField;
export declare function validate(schema: Schema, value: any, ctx?: ValidateContext): ValidationResult;
export declare function validateAsync(schema: Schema, value: any, ctx?: ValidateContext): Promise<ValidationResult>;

export interface VueAdapterOptions { label?: string; abortEarly?: boolean; vue?: { computed: (fn: () => any) => any }; }
export interface VueAdapter extends BoundField { value: any; check(value: any): ValidationResult; }
export declare function forVue(schema: Schema, valueRef: { value: any }, options?: VueAdapterOptions): VueAdapter;

export interface ReactAdapterOptions { label?: string; abortEarly?: boolean; onChange?: (v: any) => void; }
export interface ReactAdapter {
  state: { value: any; error: string | null; errors: string[]; valid: boolean };
  validate(value: any): ValidationResult;
  validateAsync(value: any): Promise<ValidationResult>;
  readonly error: string | null;
  readonly errors: string[];
  readonly valid: boolean;
  onChange(e: any): void;
  onBlur(e: any): void;
  inputProps: Record<string, any>;
  errorProps: Record<string, any>;
}
export declare function forReact(schema: Schema, value: any, options?: ReactAdapterOptions): ReactAdapter;

export interface SvelteStore {
  subscribe(fn: (state: { value: any; valid: boolean; error: string | null; errors: string[] }) => void): () => void;
  set(value: any): void;
  update(fn: (value: any) => any): any;
  setAsync(value: any): Promise<void>;
  readonly value: any;
  readonly error: string | null;
  readonly errors: string[];
  readonly valid: boolean;
}
export declare function forSvelte(schema: Schema, options?: BindOptions): SvelteStore;

export interface SolidAdapter {
  value: any;
  readonly error: string | null;
  readonly errors: string[];
  readonly valid: boolean;
  validate(value: any): ValidationResult;
  validateAsync(value: any): Promise<ValidationResult>;
  set(value: any): void;
  inputProps(): Record<string, any>;
  errorProps(): Record<string, any>;
}
export declare function forSolid(schema: Schema, valueSignal: [() => any, (v: any) => void], options?: BindOptions): SolidAdapter;

export interface AngularError { valcore: { error: string | null; errors: string[] } }
export interface AngularAdapter {
  validate(control: { value: any }): AngularError | null;
  validatorFn(): (control: { value: any }) => AngularError | null;
  validateAsync(): (control: { value: any }) => Promise<AngularError | null>;
  groupValidatorFn(): (group: { controls: Record<string, { value: any }> }) => AngularError | null;
}
export declare function forAngular(schema: Schema, options?: BindOptions): AngularAdapter;

export interface AlpineAdapter {
  validate(value: any): true | string;
  xData(initialValue?: any): { value: any; error: string | null; errors: string[]; valid: boolean; validate(): boolean; validateAsync(): Promise<boolean>; init(): void; };
  xModel(): Record<string, string>;
}
export declare function forAlpine(schema: Schema, options?: BindOptions): AlpineAdapter;

export interface VanillaAdapter { validate(): void; validateAsync(): Promise<void>; destroy(): void; }
export declare function forVanilla(schema: Schema, inputEl: HTMLElement, options?: BindOptions): VanillaAdapter;

export type Framework = 'vue' | 'react' | 'svelte' | 'solid' | 'angular' | 'alpine' | 'vanilla';
export declare function detectFramework(scope?: any): Framework;

export interface AdapterOptions extends BindOptions { framework?: Framework; }
export declare function adapter(schema: Schema, valueOrRef: any, options?: AdapterOptions): any;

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
 * Presets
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

  loginForm(overrides?: ObjectShape): ObjectSchema;
  registerForm(overrides?: ObjectShape): ObjectSchema;
  signupForm(overrides?: ObjectShape): ObjectSchema;
  resetPasswordForm(overrides?: ObjectShape): ObjectSchema;
  changePasswordForm(overrides?: ObjectShape): ObjectSchema;
  profileForm(overrides?: ObjectShape): ObjectSchema;
  addressForm(overrides?: ObjectShape): ObjectSchema;
  contactForm(overrides?: ObjectShape): ObjectSchema;
  otpForm(overrides?: ObjectShape): ObjectSchema;
  twoFactorForm(overrides?: ObjectShape): ObjectSchema;
  checkoutForm(overrides?: ObjectShape): ObjectSchema;
  apiKeyForm(overrides?: ObjectShape): ObjectSchema;

  userShape(): ObjectShape;
  userForm(overrides?: ObjectShape): ObjectSchema;

  toRulesMap(shapeOrSchema: ObjectShape | ObjectSchema): Record<string, ((value: any) => true | string)[]>;
  toAsyncRulesMap(shapeOrSchema: ObjectShape | ObjectSchema): Record<string, ((value: any) => Promise<true | string>)[]>;
}

/* ============================================================
 * V factory
 * ============================================================ */

export interface VFactory {
  string(): StringSchema;
  number(): NumberSchema;
  boolean(): BooleanSchema;
  date(): DateSchema;
  array(): ArraySchema;
  object(shape?: ObjectShape): ObjectSchema;
  alternatives(): AlternativesSchema;
  any(): AnySchema;
  ref(path: string, options?: RefOptions): Ref;
  rule(schema: Schema): (value: any) => true | string;
  rules(schema: Schema): ((value: any) => true | string)[];
  ruleAsync(schema: Schema): (value: any) => Promise<true | string>;
  rulesAsync(schema: Schema): ((value: any) => Promise<true | string>)[];
  toQuasarRules(schema: Schema): ((value: any) => true | string)[];

  /* adapters */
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

  /* presets */
  presets: Presets;

  /* helpers */
  assert<T = any>(schema: Schema, value: any): T;
  assertAsync<T = any>(schema: Schema, value: any): Promise<T>;

  /* classes (for instanceof) */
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
export default V;
