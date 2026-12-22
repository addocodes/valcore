/**
 * Valcore — mini functional API type declarations.
 */

export interface MiniDescriptor {
  kind: 'string' | 'number' | 'boolean' | 'date' | 'array' | 'object' | 'any';
  rules: MiniRule[];
  item?: MiniDescriptor;
  shape?: Record<string, MiniDescriptor>;
}

export type MiniRule =
  | { type: 'required'; msg?: string }
  | { type: 'min' | 'max' | 'length' | 'multiple'; n: number; msg?: string }
  | { type: 'pattern'; re: RegExp; msg?: string }
  | { type: 'email' | 'url' | 'uuid' | 'alphanum' | 'integer' | 'positive' | 'negative' | 'port' | 'past' | 'future' | 'iso' | 'unique'; msg?: string }
  | { type: 'oneOf' | 'notIn'; values: any[]; msg?: string }
  | { type: 'items'; schema: MiniDescriptor }
  | { type: 'strict' };

export type Operator = (d: MiniDescriptor) => MiniDescriptor;

export declare function string(): MiniDescriptor;
export declare function number(): MiniDescriptor;
export declare function boolean(): MiniDescriptor;
export declare function date(): MiniDescriptor;
export declare function array(item?: MiniDescriptor): MiniDescriptor;
export declare function object(shape: Record<string, MiniDescriptor>): MiniDescriptor;
export declare function any(): MiniDescriptor;

export declare function required(msg?: string): Operator;
export declare function min(n: number, msg?: string): Operator;
export declare function max(n: number, msg?: string): Operator;
export declare function length(n: number, msg?: string): Operator;
export declare function pattern(re: RegExp, msg?: string): Operator;
export declare function email(msg?: string): Operator;
export declare function url(msg?: string): Operator;
export declare function uuid(msg?: string): Operator;
export declare function alphanum(msg?: string): Operator;
export declare function integer(msg?: string): Operator;
export declare function positive(msg?: string): Operator;
export declare function negative(msg?: string): Operator;
export declare function multiple(n: number, msg?: string): Operator;
export declare function port(msg?: string): Operator;
export declare function past(msg?: string): Operator;
export declare function future(msg?: string): Operator;
export declare function iso(msg?: string): Operator;
export declare function oneOf(values: any[], msg?: string): Operator;
export declare function notIn(values: any[], msg?: string): Operator;
export declare function items(schema: MiniDescriptor): Operator;
export declare function unique(msg?: string): Operator;
export declare function strict(d: MiniDescriptor): MiniDescriptor;

export declare function pipe(base: MiniDescriptor, ...ops: Operator[]): MiniDescriptor;

export interface MiniResult {
  valid: boolean;
  error: string | null;
  errors: string[];
  details: Array<{ message: string; code?: string }>;
  value: any;
}

export declare function toValidator(desc: MiniDescriptor): (value: any) => MiniResult;
