export interface Id<Kind extends string> {
  readonly kind: Kind;
  readonly value: string;
}

// this comment must be rejected
