export interface Id<Kind extends string> {
  readonly kind: Kind;
  readonly value: string;
}
