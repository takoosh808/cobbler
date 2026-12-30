import type { Id } from "../../shared";

export type Role = "business" | "developer";

export interface Account {
  readonly id: Id<"account">;
  readonly role: Role;
  readonly confirmedAdult: true;
}
