export interface Id<Kind extends string> {
  readonly kind: Kind;
  readonly value: string;
}

export type Result<Value, Failure> =
  | { readonly ok: true; readonly value: Value }
  | { readonly ok: false; readonly error: Failure };

export type FieldErrors<Field extends string> = Readonly<
  Partial<Record<Field, readonly string[]>>
>;

export interface InvalidInput<Field extends string> {
  readonly code: "invalid-input";
  readonly fields: FieldErrors<Field>;
}

export interface Unavailable {
  readonly code: "unavailable";
}

export function succeed<Value>(value: Value): Result<Value, never> {
  return { ok: true, value };
}

export function fail<Failure>(error: Failure): Result<never, Failure> {
  return { ok: false, error };
}

export interface Page<Item> {
  readonly items: readonly Item[];
  readonly next: string | null;
}

export interface Unauthenticated {
  readonly code: "unauthenticated";
}

export interface Forbidden {
  readonly code: "forbidden";
}

export interface RateLimited {
  readonly code: "rate-limited";
}

export interface NotFound {
  readonly code: "not-found";
}
